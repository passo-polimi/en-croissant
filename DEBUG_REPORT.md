# Report di Debug: En Croissant (Mod Stile Chess.com)

Questo documento traccia l'analisi scientifica, le evidenze diagnostiche, la causa radice, il fix e la verifica dei bug riscontrati durante l'implementazione delle animazioni e dello stile Chess.com sulla scacchiera Chessground.

---

## Bug 1: Pezzo bloccato visivamente durante il drag (animazione "pendolo")

### Causa radice
**Ipotesi confermata: H1c (Loop JS che sovrascrive la proprietà `transform` con coordinate stale di pickup).**

L'hook `usePendulumPhysics.ts` tentava di intercettare le traslazioni di Chessground definendo un accessor `Object.defineProperty` sulla proprietà `transform` dell'istanza `CSSStyleDeclaration` (`draggingPiece.style`).
Al contempo, il loop della fisica a 60 FPS in `requestAnimationFrame(stepPhysics)` sovrascriveva continuamente la proprietà inline tramite:
```ts
el.style.setProperty("transform", `${rawTranslateRef.current} rotate(...) scale(1.12)`);
```
Su Chromium / WebView2, `CSSStyleDeclaration` è un platform object WebIDL. L'invocazione di `setProperty` nel loop di fisica interferiva con l'accessor ridefinito, e la race condition tra il RAF di Chessground (`processDrag`) e il RAF della fisica impediva l'aggiornamento di `rawTranslateRef.current`. Di conseguenza, la fisica riscriveva ad ogni frame le coordinate di partenza (`translate(x0, y0)`), inchiodando visivamente il pezzo alla casella di presa pur continuando a far oscillare l'angolo del pendolo in loco, finché al rilascio (`pointerup`) la rimozione dell'hook provocava un teletrasporto istantaneo alla destinazione.

### Evidenze empiriche
- **Dataset analizzato**: 2.192 eventi registrati con lo strumento di diagnostica `debugPieceDrag.ts` su 58 tentativi di drag nell'app Tauri (`piece-log.json`).
- **Tabella A/B**:
  - **Pendolo attivo (pre-fix)**: 28 blocchi su 28 drag con spostamento tra caselle (> 1 casella di distanza dal mouse, 100% di failure rate nei drag a medio/lungo raggio).
  - **Pendolo disattivato (kill-switch `dbg_noPendulum=1`)**: 0 blocchi su 30 tentativi (0% di errore).
- **Stato DOM durante il blocco (`DRAG-STUCK`)**:
  - `inline`: congelato su coordinate fisse di pickup (es. `translate(614px, 865.906px) rotate(0deg) scale(1.12)`).
  - `distFromCursor`: in continua crescita (fino a oltre 1.000 px).
  - `anims`: vuoto o contenente esclusivamente `filter:running` (drop-shadow).
  - `node` ID: invariato per tutta la durata del drag (escludendo H2: sostituzione del nodo DOM).
  - Eventi: propagazione bubble/capture integra senza `defaultPrevented` (escludendo H3: cancellazione eventi).
- **Spiegazione dell'intermittenza**:
  Nei micro-spostamenti inferiori a 1 casella (click rapidi o rilasci entro 1-2 frame), `distFromCursor` non superava la soglia di stallo prima del rilascio, oppure Chessground completava la scrittura prima che l'hook entrasse a regime.

### Fix
- **Commit**: `19960547` (`fix(phase-4): use additive WAAPI composition to decouple pendulum tilt from chessground transform`)
- **File modificati**:
  - `src/chessground/usePendulumPhysics.ts`
  - `src/styles/enhancedTheme.css`
- **Soluzione adottata**:
  1. *Singolo scrittore (`Single Writer`)*: Chessground possiede in modo esclusivo `el.style.transform` (`translate(x,y)`). Rimosso qualsiasi `Object.defineProperty` e ogni scrittura a `transform`.
  2. *Composizione Additiva WAAPI (`composite: 'add'`)*: La rotazione del pendolo attorno al cardine (`transform-origin: 50% 15%`) e lo zoom `scale(1.12)` vengono applicati mediante Web Animations API nativa con composizione additiva. Il motore del browser somma geometricamente `translate(x, y)` di Chessground + `rotate(θ) scale(1.12)`.
  3. *Rete di sicurezza CSS*: Aggiunto `animation: none !important; transition: none !important;` su `piece.dragging`.
  4. *Cleanup*: Chiamata immediata a `anim.cancel()` su `mouseup`, `touchend`, `touchcancel`, `blur`, `Escape` e disconnessione nodo.

### Verifica
- Test con 20 tentativi veloci e 20 lenti eseguito con successo.
- Riscontro utente: *"top funziona perfettamente!"*.
- Nessuna regressione sui 77 test unitari della suite Vitest.

---

## Bug 2: Evidenziazione dello scacco (`square.check`) disallineata nell'angolo della board

### Causa radice
**Ipotesi confermata: K1 (Proprietà `transform` di `square.check` sovrascritta da `@keyframes` CSS).**

Chessground posiziona ciascun elemento `<square>` (inclusi `square.check`, `square.last-move`, `square.selected`) tramite uno stile inline `transform: translate(x, y)` calcolato in base alla casella da evidenziare.
In `enhancedTheme.css`, la classe `html[data-ui-theme="enhanced"] cg-board square.check` applicava l'animazione:
```css
animation: chesscom-check-pulse 1.3s infinite ease-in-out;
```
con i seguenti keyframe:
```css
@keyframes chesscom-check-pulse {
  0%, 100% {
    opacity: 0.95;
    transform: scale(1);
  }
  50% {
    opacity: 0.65;
    transform: scale(0.98);
  }
}
```
In conformità alle specifiche CSS Transforms e Animations, qualsiasi proprietà animata da `@keyframes` sostituisce completamente il valore inline dell'elemento. Di conseguenza, `transform: translate(x, y)` veniva scartato dal motore di rendering del browser e rimpiazzato da `scale(...)`. Poiché gli elementi `<square>` sono posizionati con `position: absolute; top: 0; left: 0`, la perdita della componente `translate` faceva collassare l'alone rosso nell'angolo in alto a sinistra della scacchiera:
- In orientamento normale: casella a8 `(0, 0)`.
- In orientamento capovolto (Nero): casella h1 `(0, 0)`.

La causa appartiene alla **stessa identica famiglia del Bug 1**: interferenza CSS/JS esterna sulla proprietà `transform` che appartiene in modo esclusivo a Chessground.

### Evidenze empiriche
- **Diagnostica DOM su re nero sotto scacco (e7)**:
  - `cgKey`: `'e7'` (la logica di scacchi e la chiave di Chessground erano perfettamente corrette, escludendo K2).
  - `inline`: `'translate(450px, 900px)'` (coordinate corrette calcolate da Chessground per e7).
  - `computed`: `'matrix(0.999975, 0, 0, 0.999975, 0, 0)'` (la traslazione a 450px, 900px era azzerata a 0, 0 a causa dell'animazione).
  - `anims`: `'chesscom-check-pulse'` (conferma dell'animazione colpevole).
  - `offsetFromBoardOrigin`: `'0,0'` (elemento visualizzato nell'angolo in alto a sinistra).

### Fix
- **Commit**: `86394389` (`fix(check-highlight): remove transform from check pulse animation to preserve chessground translation`)
- **File modificati**: `src/styles/enhancedTheme.css`
- **Soluzione adottata**:
  - Rimosso qualsiasi riferimento a `transform` (e `scale`) da `@keyframes chesscom-check-pulse`.
  - La pulsazione morbida dello scacco stile Chess.com è ottenuta modulando esclusivamente `opacity` (da 0.95 a 0.55) e un leggero `filter: drop-shadow(...)`.
  - In questo modo `transform: translate(...)` rimane al 100% sotto il controllo di Chessground, garantendo che l'alone rosso rimanga perfettamente centrato e ancorato sul re in qualsiasi orientamento (normale o capovolto) e dopo ogni ridimensionamento.

### Verifica
- Con il fix applicato, `transform: translate(x, y)` viene preservato integralmente.
- L'alone dello scacco è centrato sul re in scacco in entrambi gli orientamenti.
- L'effetto scompare regolarmente quando lo scacco cessa o viene parato.
- Nessuna regressione sui 77 test unitari della suite Vitest.


---
