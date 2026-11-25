# Implementation Plan v2 — Ripristino, Upgrade Live & Coach Style Chess.com per En Croissant

> **Scopo**: Sistemare tutti i bug che attualmente bloccano la modalità **"Allenamento con Coach"**, integrare **Eval Bar live**, **simbolini di valutazione mossa live** (`!!`, `!`, `★`, `✓`, `?!`, `?`, `??`, `⊗`, `□`, `Book`), **rollback completo per ritentare qualsiasi mossa**, e introdurre un sistema modulare di **Persona Pack stile Chess.com** partendo da **GothamChess** (IM Levy Rozman), predisposto per importare facilmente altri coach in futuro tramite JSON.
>
> **Lingua**: risposte all'utente in italiano; codice, identificatori e commenti tecnici in inglese; testi UI tramite i18n (`it-IT.json` / `en-US.json`).

---

## 0. Analisi dell'Esistente: Bug Trovati & Repo Open-Source Utili

### 0.1 Diagnosi dei 7 Bug Critici Attuali nel Codice

Un audit diretto del codice in `src/coach/`, `src/components/boards/` e `src-tauri/src/chess.rs` spiega perché oggi la modalità Coach non funziona come atteso:

1. **[CRITICO] `useCoachAnalyst.ts` e `useCoachOpponent.ts` non ricevono i risultati dal motore (`getBestMoves` vs `events.bestMovesPayload`)**
   - In `src-tauri/src/chess.rs` (`get_best_moves`), Tauri restituisce `Ok(Some(...))` **solo** se esiste già una ricerca attiva con parametri identici. Su ogni nuova posizione, il backend avvia/riavvia Stockfish, ritorna `Ok(None)` (`res.data === null`) — o rimane in attesa sul loop `reader.next_line()` alla prima esecuzione — e invia **tutti** gli aggiornamenti incrementali e finali (`progress: 100.0`) tramite l'evento Tauri **`events.bestMovesPayload`**.
   - Entrambi gli hook in `src/coach/` controllano invece solo `res.data` della Promise e **non sottoscrivono mai `events.bestMovesPayload.listen(...)`** (a differenza di `src/components/boards/EvalListener.tsx`). Risultato: l'Analyst resta sempre `null` e il Bot si blocca appena esce dal libro d'apertura.

2. **[CRITICO] Prospettiva Bianco/Nero invertita in `src/coach/opponent/selectMove.ts`**
   - `parse_uci_attrs` in `src-tauri/src/chess.rs` (righe 238-240) normalizza **sempre** `best_moves.score` dal punto di vista del **Bianco** (`if turn == Color::Black { best_moves.score = invert_score(...) }`).
   - `selectMove.ts` estrae `moverColor = pos.turn`, ma non lo applica a `c.cp` / `c.mate`: quando il bot gioca col Nero, interpreta un `+5.0` per il Bianco come `+5.0` a favore proprio, rischiando di scegliere di proposito le mosse peggiori.

3. **[CRITICO] Simbolini live mai calcolati né applicati (`winProbAfter === winProbBefore` e `setAnnotation` assente)**
   - In `BoardCoach.tsx`, `handleHumanMove` imposta `winProbAfter = winProbBefore`, legge un `pos` *stale* dalla closure React precedente all'aggiornamento di `TreeStore`, e **non chiama mai `store.getState().setAnnotation(...)`**.
   - Inoltre `<Board />` (`Board.tsx` + `AnnotationHint.tsx`) ed i nodi in notazione (`MoveCell.tsx`) renderizzano **già** automaticamente i badge colorati stile Chess.com sulla casa di arrivo appena `currentNode.annotations[0]` viene valorizzato, ma nessun hook in Coach Mode scrive né `score` né `annotations` sul nodo dopo la valutazione post-mossa.

4. **[CRITICO] Eval Bar assente/inattiva in `BoardCoach.tsx`**
   - `<Board />` include già `<EvalBar score={currentNode.score || null} orientation={orientation} />` controllato da `currentEvalOpenAtom`.
   - In `BoardCoach.tsx`, nessuno chiama `store.getState().setScore(...)` all'arrivo degli eventi `bestMovesPayload`, e `evalOpen` non viene assicurato attivo all'avvio della scheda Coach.
   - Nota: popolando `currentNode.score` direttamente tramite l'Analyst senza scrivere in `engineMovesFamily` (o tenendo disattivato `showArrows` durante la partita), si ottiene **Eval Bar + simbolini live SENZA spoilerare le frecce delle mosse suggerite** (le frecce appaiono solo su esplicito Hint di Livello 3 o click su "Mostra perché").

5. **[ALTO] Rollback sulle mosse bloccato e statistiche disallineate**
   - `BoardCoach.tsx` passa `disableVariations` a `<Board />`: in `Board.tsx` (riga 527), quando si torna indietro in una partita (`currentNode.children.length > 0`), `dests` diventa `undefined` e **la scacchiera si blocca**, impedendo di ritentare mosse da punti precedenti della notazione.
   - `handleTakeback` non resetta `activePositionRef` in `useCoachOpponent` (quindi se l'utente ritira una mossa e poi rigioca la stessa identica mossa, `positionId` coincide e il bot non risponde più!), non aggiorna `userMoveAccuracies` / `classificationsCount` / `keyMoments`, e `handleStartGame` non chiama `store.getState().reset()`.
   - Uscire e rientrare nella tab fa smontare `BoardCoach` (`keepMounted={false}` in `BoardsPage.tsx`) riaprendo il modal `CoachSetupDialog` a partita in corso.

6. **[MEDIO] `setShapes` in `src/state/store/tree.ts` è un toggle, non una sostituzione**
   - `setShapes(shapes)` in `tree.ts` gestisce solo `shapes[0]` come toggle on/off invece di impostare/sostituire una lista di shape (es. cerchio di hint + freccia di confutazione).

7. **[MEDIO] `loadUserCoachPacks()` mai collegato & doppione `CoachBubble` / `src/coach`**
   - `loadUserCoachPacks.ts` esiste ma `BoardCoach.tsx` usa solo `BUILTIN_COACHES`.
   - `coachMoveAccuracies` in `CoachSummary.tsx` non viene mai popolato (mostra sempre `100%`).
   - Coesistono due implementazioni separate (`src/components/coach/CoachBubble.tsx` + `src/config/botPersonas.ts` vs `src/coach/`).

---

### 0.2 Ricerca Repo Open-Source Esistenti (Cosa riusare / cosa evitare)

Abbiamo verificato lo stato dell'ecosistema open-source su GitHub per evitare di reinventare la ruota e rispettare la licenza **GPL-3.0** di En Croissant (`LICENSE`):

| Progetto / Risorsa | Licenza | Cosa fa già bene | Valutazione per En Croissant |
| :--- | :--- | :--- | :--- |
| **`franciscoBSalgueiro/en-croissant`** (già nel repo) | GPL-3.0 | Backend UCI Rust multi-istanza (`chess.rs`), `qsearch`/`naive_eval` per sacrifici, `EvalBar`, `AnnotationHint` (SVG badge stile Chess.com), `score.ts` (`getWinChance`, `getAccuracy`, `getAnnotation`), `TreeStore` + `chessops`. | **Base primaria (90% dell'infrastruttura c'è già)**. Il lavoro mancante è collegare `events.bestMovesPayload` e il flusso live al `TreeStore`. |
| **`WintrCat/wintrchess`** (ex `freechess`) | **GPL-3.0** (compatibile!) | Algoritmo open-source di Game Review stile Chess.com: `Brilliant` (sacrificio + eval tenuta), `Great` (unica mossa valida), `Best/Excellent/Good/Inaccuracy/Mistake/Blunder`, accuratezza e spiegazioni per posizione. | **Ottimo riferimento algoritmico** per potenziare `classifyMove.ts` (aggiunta *Great*, *Miss* `⊗`, *Brilliant* accurato). Non è drop-in come pacchetto npm perché costruito su Stockfish WASM + proprio stato web anziché Tauri Rust + `TreeStore`. |
| **`GuillaumeSD/Chesskit`** | **AGPL-3.0** | Game Review browser-side con Stockfish WASM, grafici eval, accuracy e badge. | **Solo consultazione logica**: AGPL-3.0 impone vincoli network-copyleft più restrittivi di GPL-3.0, e usa Next.js/MUI/WASM. |
| **`T-Julsgaard/Chess-Review`** / **`imrajyavardhan12/chess-review`** | Open Source (web) | Estensioni/app browser per classificazione mosse e review offline client-side. | Logica analoga a `WintrCat/wintrchess`, già coperta in modo più pulito da `chessops` + Rust UCI locale. |
| **`nescitus/rodent-iv`** & **Maia Chess (`lc0`)** | **GPL-3.0** | **Rodent IV**: motore UCI con file personalità `.txt` (aggressività, valore pezzi, rischio). **Maia**: reti neurali addestrate su partite umane (1100-1900 Elo) per commettere errori umani realistici. | **Riutilizzabili opzionalmente come motori UCI esterni** per il Bot avversario (mantenendo Stockfish come Analista per l'Eval Bar), oltre al nostro selettore stilistico integrato `selectMove`. |
| **`Pawn-Appetit/pawn-appetit`** | GPL-3.0 | Fork attivo di En Croissant focalizzato su database, UI e trainer aperture. | Non contiene un sistema Play Coach stile Chess.com pronto all'uso. |

### 0.3 Nota Trasparente sui Coach di Chess.com (GothamChess e futuri coach)

- **Vincolo tecnico/legale reale**: Chess.com non espone API pubbliche per i propri Celebrity Coaches (GothamChess, Danny, Hikaru, Magnus, Anna, Botez) e le loro voci ufficiali sono generate tramite voice cloning commerciale proprietario (ElevenLabs su licenza degli autori). Non è quindi possibile né consigliato fare scraping autenticato di Chess.com o ridistribuire nel repository audio/ritratti protetti da copyright.
- **Soluzione modulare "identica nell'uso e importabile"**:
  1. Progettiamo uno schema **`CoachPersona` v2** unico e auto-contenuto in JSON (`appDataDir/coaches/*.json` + cartella `assets/` locale) con importatore diretto dall'interfaccia (**"Importa Coach JSON"**).
  2. Distribuiamo **GothamChess (`gothamchess.json` / built-in iniziale)** come **primo profilo stile/personalità**:
     - Profilo scacchistico calibrato sulle sue caratteristiche note (stile attivo/tattico ma didattico, repertorio caratteristico: *Caro-Kann* e *King's Indian* col Nero, *London System* / *Vienna Game* col Bianco, fascia Elo regolabile 400–2400).
     - Testi e commenti **IT/EN scritti nel suo stile espressivo tipico** (enfasi su sviluppo, sacrifici tematici "THE ROOK!", scacchi inutili, punizione dei blunder) combinati con le spiegazioni concrete generate dal motore UCI.
     - Avatar SVG vettoriale stilizzato di default **+ supporto nativo a immagini/avatar locali e clip audio locali opzionali** mappati per evento: se tu o i tuoi amici volete associare in locale una foto o clip audio nella cartella `coaches/assets/`, l'app li carica automaticamente senza toccare il codice.
  3. In futuro, per aggiungere **Danny, Hikaru, Magnus, Anna, Antonio, ecc.** basterà importare un nuovo file `.json` con lo stesso identico schema (senza modificare una riga di TypeScript).

---

## 1. Architettura Target & Regole Invarianti

### 1.1 Regole Invarianti (Non Negoziabili)
1. **Regola d'oro Chessground**: Chessground è proprietario esclusivo di `el.style.transform` su `piece` e `square`. Il modulo Coach usa **solo** `drawable.autoShapes` (frecce/cerchi), `AnnotationHint` (già esistente fuori da `cg-board`), `EvalBar` (già esistente a lato board) e pannelli React fratelli. Drag con fisica del pendolo (`usePendulumPhysics` via WAAPI `composite: 'add'`) e highlight scacco (`opacity`/`drop-shadow`) **non devono regredire**.
2. **Frontend-First**: nessuna modifica necessaria al protocollo Rust `src-tauri/src/chess.rs`; riusiamo `commands.getBestMoves`, `events.bestMovesPayload`, `commands.stopEngine` e `commands.killEngine`.
3. **Single Source of Truth nell'Albero (`TreeStore`)**: mosse, valutazioni (`node.score`), badge (`node.annotations`), commenti/spiegazioni coach (`node.comment` o mappa per path/FEN) e statistiche sono **derivati dall'albero** — così rollback, takeback e "Analizza Partita" restano sempre 100% consistenti.
4. **Niente spoiler automatici**: in modalità Coach le frecce motore di `BestMoves` (`showArrowsAtom`) **non** compaiono durante il gioco; si vedono solo Eval Bar + simbolino sulla mossa giocata (le frecce compaiono solo con Hint Livello 3 o click su "Mostra perché").

### 1.2 Flusso Dati Live (Turn-Gating Pulito tra Analyst e Bot)

```
Posizione iniziale / cambio posizione (`currentFen`, `currentPly`)
   │
   ├─► [Se utente è a turno & non sta navigando nello storico]
   │      └─► CoachAnalyst (id: "coach_analyst", MultiPV=3, depth=12)
   │             ├── Stream `events.bestMovesPayload` -> aggiorna LIVE `store.setScore(ev[0].score)` => EvalBar reattiva!
   │             └── Salva `evalBefore` (White POV) + `bestLines` (MultiPV 1..3) in cache per `fenBefore`
   │
   ├─► [Utente gioca una mossa] -> `fenAfter`
   │      ├── Se in cache `bestLines` esiste una linea con `uciMoves[0] === playedUci` (con score affidabile) O dopo rapida valutazione post-mossa (~250ms, depth 10-12, `id: "coach_analyst"`):
   │      │      ├── Aggiorna `node.score` (EvalBar scatta in tempo reale)
   │      │      ├── `classifyMove` (con `evalBefore`, `evalAfter`, `bestLines`, `isBook`, `isSacrifice`, `opponentMissed`)
   │      │      ├── Scrive `node.annotations` -> compare il simbolino (`!!`, `!`, `★`, `✓`, `?!`, `?`, `??`, `⊗`, `□`) sulla casella e in notazione!
   │      │      ├── `explain` -> genera spiegazione concreta (pezzi/case + PV punizione)
   │      │      └── [Se Friendly + Blunder] -> Blunder Guard ("Vuoi ritirare o confermare?") prima di sbloccare il turno del Bot
   │      │
   └─► [Turno del Bot] (`!isUserTurn && !pendingBlunder && !isViewingHistory && !gameOver`)
          └── CoachOpponent (id: "coach_opponent", MultiPV=4-5)
                 ├── Controlla Opening Book del Coach (con varianti pesate)
                 ├── Altrimenti ascolta `events.bestMovesPayload` fino a completion/movetime
                 ├── Converte score da White POV -> Mover POV (`pos.turn === "black"`) -> `selectMove()` con stile del coach
                 ├── Gioca la mossa -> rapida eval di `fenAfter` -> aggiorna `EvalBar` + badge eventuale (se abilitato) -> passa il turno all'utente
```

---

## 2. Piano Dettagliato Fase per Fase

### Fase 0 — Riparazione Engine IPC, Prospettiva Score & Stabilità di Base
**Obiettivo**: Far sì che Bot e Analyst ricevano **realmente** i dati da Stockfish via Tauri, correggere l'inversione col Nero e stabilizzare `TreeStore` e cambio scheda.

**Interventi**:
1. **Nuovo helper condiviso `src/coach/engine/uciQuery.ts`**:
   - Wrapper pulito sopra `commands.getBestMoves`, `events.bestMovesPayload.listen(...)` e `commands.stopEngine`.
   - Gestisce:
     - sottoscrizione evento filtrata per `(tabId, engineId, fen, moves)`;
     - callback progressiva `onProgress(bestLines, progress)` per aggiornare l'**Eval Bar in tempo reale** già dai primi depth (depth 4 -> 6 -> 8 -> 12);
     - risoluzione della Promise finale quando `payload.progress >= 100` (o timeout/cancellazione con `AbortSignal`);
     - gestione immediata del fast-path se `commands.getBestMoves` ritorna `Some([progress, bestMoves])`.
2. **Aggiornamento `useCoachAnalyst.ts` e `useCoachOpponent.ts`**:
   - Sostituire le chiamate dirette rotte a `commands.getBestMoves` con `uciQuery`.
   - Fix `useCoachOpponent`: quando `!isBotTurn` o su takeback/rollback, resettare `activePositionRef.current = ""` così il bot risponde sempre se l'utente rigioca la stessa mossa!
   - Evitare conflitto CPU quando un solo Stockfish è configurato: fermare `coach_analyst` prima di avviare `coach_opponent` se usano lo stesso eseguibile (oppure riattivare l'analyst subito dopo la mossa del bot).
3. **Fix Prospettiva Bianco/Nero in `src/coach/opponent/selectMove.ts`**:
   - Aggiungere il parametro/gestione esplicita `scorePerspective?: "white" | "mover"` (default `"white"` perché `src-tauri/src/chess.rs` normalizza al Bianco).
   - Se `pos.turn === "black"` e `scorePerspective === "white"`, invertire il punteggio (`cp = -cp`, `mate = -mate`) prima di calcolare `scoreToWinProb`!
4. **Fix `TreeStore` in `src/state/store/tree.ts`**:
   - Aggiungere `setShapesReplace: (shapes: DrawShape[]) => void` (o aggiornare un flag per sostituire tutte le shape correnti invece del toggle singolo su `shapes[0]`) e `truncateAfterCurrent: () => void` / rollback helper per riprovare una mossa.
   - Aggiungere `setAnnotationAtPath` o assicurarsi che `setScore` / `setAnnotation` possano scrivere sul nodo appena giocato in modo atomico (`path`) senza rischi di race se l'utente clicca altrove.
5. **Persistenza stato sessione Coach per Tab (`src/coach/state/coach.ts`)**:
   - Creare `coachTabSessionFamily(tabId)` in memoria/sessionStorage con `{ isConfigured, config, activeCoachId, elo, assistanceLevel, userColor, showBotAnnotations }` così il cambio scheda su `BoardsPage` **non riapre mai** il modal di setup a partita in corso.
   - In `handleStartGame`, chiamare esplicitamente `store.getState().reset()` e impostare `headers` (`white`, `black`, `white_elo`, `black_elo`, `orientation`).

**Gate Fase 0**:
- Test unitario su `selectMove.ts` che verifica esplicitamente la selezione con `pos.turn === "black"` e score in White POV (il Nero sceglie la mossa con `-cp` maggiore a suo favore, non `+cp`).
- Test su mock di `events.bestMovesPayload` che verifica risoluzione e cancellazione di `uciQuery`.
- In dev (`pnpm dev`): il bot risponde regolarmente sia da Bianco che da Nero anche fuori dal libro, e cambiare tab non resetta/riapre il setup.

---

### Fase 1 — Eval Bar Live & Classificazione Mosse Raffinata (Stile Chess.com)
**Obiettivo**: Avere una **Eval Bar fluida e reattiva ad ogni mossa** (senza frecce spoiler) e una classificazione completa stile Chess.com (ispirata alle logiche open-source di `WintrCat/wintrchess` e `score.ts`).

**Interventi**:
1. **Eval Bar Live senza frecce spoiler (`BoardCoach.tsx` & `Board.tsx`)**:
   - All'avvio della modalità Coach, assicurarsi che `currentEvalOpenAtom` per il `tabId` sia `true` di default (lasciando comunque all'utente la possibilità di espandere/comprimere la barra).
   - Aggiungere prop opzionale `hideEngineArrows?: boolean` a `<Board />` (`src/components/boards/Board.tsx`, riga 244: `if (showArrows && !hideEngineArrows && evalOpen ...)`): in Coach Mode passiamo `hideEngineArrows` (a meno di toggle esplicito "Mostra frecce motore" in Assisted), così l'utente ha **Eval Bar live + simbolini mossa senza spoiler**, mentre `currentNode.shapes` (hint livello 2/3 e frecce di confutazione coach) resta sempre visibile!
   - Ogni aggiornamento progressivo (`onProgress`) dell'Analyst chiama `setScoreAtPath(targetPath, ev[0].score)` così la barra si muove fluidamente già durante il calcolo!
2. **Potenziamento `src/coach/analyst/classifyMove.ts`**:
   - Estendere le classificazioni supportate da `MoveClassification`:
     - **`book`**: mossa trovata nel dizionario aperture / ECO (`opening.ts` o ECO dataset già in En Croissant — verifichiamo `src/utils/chess.ts` / Rust `getOpeningFromFen`!).
     - **`forced`** (`□`): unica mossa legale nella posizione (`pos.allDests()` ha size 1).
     - **`brilliant`** (`!!`): mossa tra le migliori (`loss <= 2.5%` e valutazione risultante non perdente, es. `winProbAfter >= 45%`) che comporta un **sacrificio reale di materiale** (verificando con `chessops` o `qsearch`-like exchange check che il valore materiale ceduto non venga immediatamente recuperato in una cattura banale e che la posizione non fosse già `+8` vinta prima della mossa).
     - **`great`** (`!`): mossa unica o critica (`bestLine.winProb - secondBestLine.winProb >= 10%` e `playedUci === bestUci`, specialmente quando salva una posizione difficile o ribalta la partita — stessa filosofia di `score.ts:97-113`!).
     - **`best`** (`★`): `loss <= 2%` (non *great*/*brilliant*/*book*).
     - **`excellent`** (`✓`): `2% < loss <= 5%`.
     - **`good`**: `5% < loss <= 10%`.
     - **`inaccuracy`** (`?!`): `10% < loss <= 20%`.
     - **`mistake`** (`?`): `20% < loss <= 35%`.
     - **`blunder`** (`??`): `loss > 35%` (o passaggio da vittoria/parità a matto subito).
     - **`miss`** (`⊗`): la posizione prima della mossa offriva un netto vantaggio tattico/punizione (es. l'avversario aveva appena fatto un `mistake`/`blunder` con `bestLine.winProb >= 65%` o gap netto rispetto alla seconda mossa), ma l'utente ha giocato una mossa passiva perdendo gran parte del vantaggio (`loss >= 15%` senza andare sotto, o mancando un matto forzato).
3. **Analisi Live Post-Mossa con Think-Ahead Cache**:
   - Quando l'utente (o il bot) gioca una mossa da `fenBefore` a `fenAfter`:
     - Se `fenBefore` aveva già una cache `bestLines` (da MultiPV=3 mentre l'utente pensava) e `playedUci === bestLines[0].uciMoves[0]`, conosciamo subito `bestUci` e possiamo comunque lanciare una rapida analisi di conferma (`depth: 10`, `movetime: 250ms`) su `fenAfter` (o usare la valutazione dal PV se già profonda >= 10).
     - Appena arriva la valutazione di `fenAfter`, confrontiamo `evalBefore` (White POV) e `evalAfter` (White POV) -> normalizziamo al colore che ha appena mosso -> calcoliamo `classifyMove` + `accuracy`!
     - Memorizziamo i metadati ricchi per quel nodo (`classification`, `loss`, `accuracy`, `bestUci`, `refutationPv`, `explanation`) in una struttura indicizzata per nodo/path o FEN+ply sincronizzata con l'albero.

**Gate Fase 1**:
- Suite Vitest estesa su `classifyMove.ts`: almeno 20 posizioni reali che coprono `brilliant`, `great`, `best`, `excellent`, `good`, `book`, `inaccuracy`, `mistake`, `blunder`, `miss`, `forced`, sia per Bianco che per Nero.
- In dev: giocando una partita vs Bot, la Eval Bar a sinistra si aggiorna fluidamente ad ogni mossa dell'utente e del bot; nessuna freccia motore spoiler appare durante il turno.

---

### Fase 2 — Simbolini Live sulla Scacchiera e nella Notazione
**Obiettivo**: Vedere **in diretta** su ogni mossa il simbolino tipico stile Chess.com sia sulla casella di arrivo della scacchiera (`AnnotationHint.tsx`) sia accanto alla mossa in notazione (`MoveCell.tsx`).

**Interventi**:
1. **Estensione Retrocompatibile dei Badge (`src/utils/annotation.ts` & `src/components/boards/AnnotationHint.tsx`)**:
   - En Croissant usa già `AnnotationHint.tsx` per `!!`, `!`, `!?`, `?!`, `?`, `??`, `⊗`, `□` con i colori Chess.com (`ENHANCED_BADGE_COLORS`).
   - Aggiungiamo in modo pulito e retrocompatibile (senza alterare i NAG standard nell'export PGN se non standard, oppure usando annotazioni UI dedicate / estese):
     - **`★` (`Best`)**: badge verde `#81B64C` con stella bianca.
     - **`✓` (`Excellent`)**: badge verde-salvia `#96BC4B` con check/pollice.
     - **`📖` (`Book`)**: badge bronzo `#A88865` con icona libro aperta SVG.
     - (Manteniamo `!!` `#26C2A3`, `!` `#5B8BB0` / `#20A4F3` per *Great*, `!?`, `?!` `#F0C15C`, `?` `#FFA459`, `??` `#FA412D`, `⊗` `#E03B3B`, `□` `#4B88E5`).
   - Aggiungere opzione rapida nel pannello Coach (o nelle impostazioni Coach):
     - *"Mostra simboli su tutte le mosse"* (default **ON**: `Best`, `Excellent`, `Book`, `?!`, `?`, `??`, `⊗`, `!!`, `!`) vs *"Solo errori e mosse chiave"*.
     - *"Valuta anche le mosse del Bot"* (opzionale ON/OFF, utile per accorgersi subito quando il bot a Elo basso fa un `??` e cogliere l'opportunità!).
2. **Scrittura Live su `TreeNode.annotations` + Notazione**:
   - Appena completata la classificazione post-mossa di `node`, chiamare `setAnnotationAtPath(nodePath, symbol)` nello store Zustand.
   - In `Board.tsx` (`AnnotationHint`) e `MoveCell.tsx`, verificare che `currentShowCommentsAtom` sia `true` per il tab Coach (di default già `true`), così il badge poppa immediatamente con animazione CSS `.chess-annotation-badge` sulla casella di destinazione appena si muove!
   - Aggiungere un tooltip al passaggio del mouse sul badge o sulla mossa in notazione con la classificazione e perdita in centipawn/win% (es. *"Errore (?): perdi -1.8. Meglio era Cf3"*).

**Gate Fase 2**:
- Giocando in dev, ogni mossa giocata mostra entro ~300ms il badge colorato corretto sulla scacchiera e il simbolo corrispondente nella lista mosse a destra; navigando sulle mosse precedenti in notazione, i relativi badge vengono mostrati fedelmente sulla scacchiera.

---

### Fase 3 — Sistema Persona Pack "Chess.com-Style" + Primo Coach: GothamChess
**Obiettivo**: Risoluzione del caricamento pack esterni + creazione del sistema coach estensibile per poter importare facilmente altri coach in futuro + introduzione di **GothamChess** come primo coach giocabile.

**Interventi**:
1. **Estensione Schema `CoachPersona` (`src/coach/personas/types.ts`)**:
   - Aggiungere campi retrocompatibili opzionali allo schema Zod:
     - `subtitle?: string` (es. `"IM Levy Rozman — The Internet's Chess Teacher"`).
     - `badge?: string` (es. `"IM"`).
     - `avatar.kind`: `"svg" | "image" | "dataUrl"` — se `image` punta a un file relativo in `appDataDir/coaches/assets/...` (convertito via `convertFileSrc`), permette all'utente di inserire ritratti locali senza hardcodarli nel repo!
     - `customAudio?: Record<CommentaryEvent, string[]>` — percorsi opzionali locali di clip audio `.mp3`/`.wav` in `appDataDir/coaches/assets/...`, con fallback automatico a `window.speechSynthesis` se non presenti.
     - `openings`: supporto a **linee multiple pesate** (`asWhiteLines?: Array<{ name: string; moves: string[]; weight?: number }>` oltre ad `asWhite`/`asBlack`), così GothamChess può variare tra *Vienna Game*, *London System*, *Caro-Kann*, *King's Indian* anziché giocare sempre una sola linea fissa!
     - `lines`: aggiunta di eventi extra come `move_brilliant`, `move_great`, `move_miss`, `move_book`, `long_think`, `sacrifice_rook` ("THE ROOOOK!").
2. **Creazione Pack Built-in/Default: `gothamchess.ts`**:
   - Creare `src/coach/personas/packs/gothamchess.ts` (**`id: "gothamchess"`**, `displayName: "GothamChess"`, accent `#ef4444` / oro, badge `"IM"`, stile `aggression: 0.72`, `riskTaking: 0.65`, `solidity: 0.55`, `trickiness: 0.75`, `tempo: 0.85`, `consistency: 0.82`, range Elo `400 - 2400`, default `1400`).
   - Repertorio caratteristico autentico:
     - Col Bianco: alterna **London System** (`d4 d5 Bf4`), **Vienna Game / Gambit** (`e4 e5 Nc3`) e **Scotch** (`e4 e5 Nf3 Nc6 d4`).
     - Col Nero: **Caro-Kann Defense** contro `1.e4` (`c6 d5`), **King's Indian / Slav** contro `1.d4`.
   - Pack voci bilingui (**IT + EN**) scritte appositamente in tono espressivo, ironico e didattico nello stile tipico di Levy (es. su sacrifici di torre/donna, scacchi inutili, arrocco ritardato, gestione del centro, sbagli tipici da 800-1500 Elo), più un avatar SVG stilizzato originale (occhiali iconici + cuffie/camicia scura + corona/torre stilizzata, espressioni per tutti i 6 `Mood`).
   - Affiancare `gothamchess` come coach predefinito nella UI (insieme ad *Aurelio*, *Lampo* e *Professore* per varietà).
3. **Attivazione Caricatore Pack Utente & Importatore in UI**:
   - In `src/coach/personas/registry.ts` e `BoardCoach.tsx`, caricare `loadUserCoachPacks()` all'apertura della scheda/dialogo e fonderli con `mergeCoachPersonas(userPacks)`.
   - In `CoachPicker.tsx` / `CoachSetupDialog.tsx`:
     - Aggiungere pulsante **"Importa Coach (.json)"** (apre file picker Tauri `@tauri-apps/plugin-dialog`, valida con `validatePersonaPack`, copia in `appDataDir/coaches/` e lo rende subito disponibile!).
     - Aggiungere pulsante **"Esporta Template JSON"** (salva un file modello pronto da duplicare/modificare, ad es. basato su `gothamchess.json`, per creare facilmente *Danny*, *Hikaru*, *Magnus*, *Anna* in futuro senza toccare codice!).
     - Mostrare eventuali warning di validazione se un JSON importato ha errori di schema.
4. **Template Pronti Documentati (`COACH_MODE.md`)**:
   - Documentare la struttura esatta per aggiungere altri coach in futuro in 2 minuti tramite "Importa Coach (.json)".

**Gate Fase 3**:
- Test unitari su `gothamchessPersona` (schema Zod valido, linee it/en presenti per tutti gli eventi, repertorio multi-linea valido secondo `chessops`).
- Test di `getBookMove` multi-linea (sceglie varianti diverse in base a RNG/seed e riconosce *Caro-Kann*, *London*, *Vienna*).
- In dev: `GothamChess` appare come primo coach selezionabile con avatar reattivo; "Importa Coach (.json)" carica istantaneamente un file custom senza errori.

---

### Fase 4 — Rollback Flessibile sulle Mosse ("Ritira" + "Riprova da qui")
**Obiettivo**: Permettere all'utente sia di tornare indietro velocemente di un turno ("Ritira Mossa"), sia di cliccare **qualunque mossa passata** nella lista mosse / frecce di navigazione e **ritentarla live**, mantenendo statistiche e valutazione coerenti.

**Interventi**:
1. **Gestione Pulita dello Stato "Esplorazione Storico" (`isViewingHistory`)**:
   - In `BoardCoach.tsx`, confrontare `currentNode` con la foglia finale della partita principale (`mainlineEndNode`).
   - Se `currentNode !== mainlineEndNode`, l'utente sta ispezionando una mossa passata:
     - **Il Bot si mette in pausa automaticamente** (`isBotTurn` è `false`, eventuali ricerche `coach_opponent` vengono fermate con `stopEngine`) così il bot non gioca mentre l'utente studia una posizione vecchia!
     - Sulla scacchiera e sopra la notazione compare una barra compatta chiara: *"Stai visualizzando la mossa N — [Riprova da qui] [Torna alla partita attuale]"*.
2. **Due Modalità di Rollback Supportate (scelte automaticamente o con bottone chiaro)**:
   - **Azione 1 — "Ritira Mossa" (Takeback rapido nel `CoachPanel`)**:
     - Cancella subito `coach_opponent` e `coach_analyst`, rimuove `pendingBlunder` e le `shapes` di hint.
     - Se tocca all'utente (e ha giocato almeno una coppia di mosse), elimina le ultime **2 semimosse** (bot + utente); se invece il bot stava ancora pensando o la partita è appena finita sull'ultima mossa dell'utente, elimina **1 semimossa** riportando il turno all'utente!
     - Resetta `activePositionRef` in `useCoachOpponent` e riattiva l'analisi sulla posizione risultante.
   - **Azione 2 — "Riprova da questa mossa" (Rollback a qualsiasi punto dalla `GameNotation`)**:
     - L'utente clicca su una mossa qualsiasi passata in `GameNotation` (o usa `MoveControls`: inizio, indietro, avanti, fine), vede l'Eval Bar e il simbolino di quella posizione, e può:
       - Cliccare il pulsante **"Riprova da qui"** (che tronca i rami figli successivi a quel nodo e riprende la partita live esattamente da quel turno; se il nodo selezionato era dopo una mossa del bot, tocca subito all'utente giocare una mossa alternativa; se era dopo una mossa dell'utente, fa prima rollback di 1 ply se vuole cambiare quella mossa!).
       - **Oppure giocare direttamente un'altra mossa sulla scacchiera**: se togliamo `disableVariations` in Coach Mode con conferma/auto-troncamento (o gestendo `onBeforeMove` quando `isViewingHistory`), trascinare un pezzo alternativo da una posizione passata chiede *"Vuoi riprendere la partita da questa mossa?"* (o in modalità *Friendly*/*Assisted* sostituisce subito il seguito e continua il match con il Coach!).
3. **Statistiche & Summary 100% Derivati dal `TreeNode` (Zero Drift dopo Rollback)**:
   - Eliminare gli array `useState` separati (`userMoveAccuracies`, `classificationsCount`, `keyMoments`) che oggi restano sporchi dopo i rollback.
   - Salvare i metadati analizzati in una `Map<string, MoveReviewData>` (oppure estendere i dati associati ai nodi dell'albero per quella tab) indicizzata lungo la `mainline`: ad ogni render o fine partita, `userAccuracy`, `coachAccuracy`, `classificationsCount` e `keyMoments` vengono **ricalcolati deterministicamente dai nodi attualmente presenti nella partita**! Se ritiri 4 mosse o fai rollback a mossa 5, accuracy e riepilogo tornano istantaneamente fedeli al 100%.

**Gate Fase 4**:
- Test unitari sulla logica di rollback/troncamento dell'albero e sul ricalcolo deterministico di `userAccuracy` / `coachAccuracy` / `classificationsCount` dopo multiple chiamate di `takeback` e `rollbackToPly`.
- In dev: giocare 8 mosse -> cliccare mossa 3 in notazione -> provare una mossa diversa (o cliccare "Riprova da qui") -> il bot accetta il nuovo ramo e risponde subito, la Eval Bar e i simbolini si aggiornano pulitamente, e nessun errore rimane nelle statistiche finali.

---

### Fase 5 — Spiegazioni Concretizzate ("Mostra Perché"), Blunder Guard Reale & `CoachSummary`
**Obiettivo**: Rendere il feedback del Coach davvero istruttivo come su Chess.com e completare la chiusura partita.

**Interventi**:
1. **Potenziamento `src/coach/analyst/explain.ts` con Motivi Tattici Concreti & Traduzione SAN**:
   - Migliorare `explain()` ricevendo anche `bestLines` (PV) e convertendo i primi 2-3 plies del PV in notazione leggibile SAN (es. `12... Nxd5! 13. exd5 Qa5+`) anziché mostrare UCI grezzi (`g1f3`).
   - Rilevamento reale via `chessops` di:
     - **Pezzo in presa (`hangs-piece`)** con distinzione attaccanti vs difensori sulla casa (SEEN / static exchange check leggero);
     - **Forchetta / Doppio attacco (`fork`)**: un pezzo appena mosso (o la risposta migliore dell'avversario) attacca >= 2 pezzi di valore superiore o Re+pezzo;
     - **Matto concesso (`allows-mate`)** o **Matto mancato (`missed-mate`)**;
     - **Opportunità mancata (`missed-tactic`)** quando è `miss` `⊗` o `mistake`/`blunder` con delta > 200cp.
   - Integrazione fluida col tono della persona scelta: `[Frase caratteristica del coach (es. GothamChess)]` + `[Spiegazione scacchistica concreta della posizione]`.
2. **Bottone Interattivo "Mostra Perché" & "Vedi Punizione" (`CoachPanel.tsx`)**:
   - Quando l'ultima mossa è `?!`, `?`, `??` o `⊗`, nel fumetto del Coach compare un bottone **"Mostra perché"** (e in Friendly/Assisted anche **"Ritira e Riprova"**):
     - Disegna sulla scacchiera (tramite `shapes` di Chessground, senza toccare `style.transform`) la **freccia verde** della mossa migliore che avevi + la **freccia rossa** della mossa di confutazione dell'avversario (o il cerchio arancione sul pezzo indifeso)!
3. **Blunder Guard Post-Analisi Reale in Modalità `Friendly` e `Assisted`**:
   - Aspettare la rapida valutazione post-mossa (`fenAfter`) PRIMA di sbloccare il turno del Bot: se `classification === "blunder"` (o perdita > 35% winProb), il bot resta fermo, compare il banner **"Aspetta! {Coach} dice: ... Vuoi riprovare la mossa o giocarla comunque?"**:
     - *"Rigioca"*: chiama `rollback` di 1 semimossa, nessuna penalità nelle stats.
     - *"Conferma"*: sblocca immediatamente il turno del bot.
4. **Completamento `CoachSummary.tsx`**:
   - Calcolare realmente anche `coachAccuracy` (valutando ogni mossa del bot o riusando le eval di `TreeStore`).
   - Aggiungere **Grafico Eval della Partita** (usando `@mantine/charts` `AreaChart` già presente nelle dipendenze!) cliccabile: cliccare su un picco nel grafico porta direttamente a quella mossa con possibilità di "Riprova da qui" o aprire l'intera partita in **Analisi Standard** (con `score` e `annotations` già preservati nel `TreeStore`!).

**Gate Fase 5**:
- Test unitari su `explain.ts` per forchetta, pezzo indifeso con e senza difensori, traduzione PV UCI -> SAN, e `CoachSummary` accuracy duale.
- Flusso completo end-to-end verificato: mossa blunder -> blocco del bot -> avviso coach con spiegazione SAN + frecce "Mostra perché" -> click su "Rigioca" -> gioco di mossa migliore -> partita conclusa con riepilogo e grafico Eval.

---

### Fase 6 — Unificazione UI Duplicata & Supporto Opzionale Motori Umani (Maia / Rodent IV)
**Obiettivo**: Pulizia architetturale (eliminare la duplicazione `CoachBubble` vs `src/coach`) e integrazione opzionale dei motori umani open-source.

**Interventi**:
1. **Riconciliazione `src/components/coach/CoachBubble.tsx` & `src/config/botPersonas.ts`**:
   - Collegare `CoachBubble` (usata nella scheda `BoardAnalysis` e `BoardGame`) allo stesso registry `src/coach/personas/registry.ts` (o rimuovere la duplicazione mantenendo un solo elenco unificato di coach/bot) in modo che anche in Analisi/Gioco libero compaia lo stesso selettore coach (incluso GothamChess e i pack utente).
2. **Selezione Opzionale Motore Avversario vs Motore Analista (`CoachSetupDialog.tsx`)**:
   - Di default usa lo stesso Stockfish locale per entrambi (time-sliced senza conflitti).
   - Se l'utente ha configurato **Maia Chess** (es. Maia 1100/1500/1900) o **Rodent IV** nei Motori, permette nella Setup Dialog di selezionarlo come **"Motore Avversario (Stile Umano)"**, lasciando **Stockfish** come **"Motore Analista (Eval Bar & Badge)"**!
   - Aggiungere anche supporto esplicito alle impostazioni native UCI (`UCI_LimitStrength` + `UCI_Elo`) come opzione secondaria quando il motore lo supporta (mantenendo `selectMove` per il carattere stilistico e di apertura).
3. **Zero Regressioni su Chessground & Resize/Unmount**:
   - Stress-test con resize rapido della finestra Mosaic, chiusura tab durante pensiero del bot (`killEngine` / `stopEngine` su entrambi `"coach_opponent"` e `"coach_analyst"`), e verifica diretta che drag a pendolo e check highlight continuino a funzionare senza alcuna interferenza DOM.

**Gate Fase 6**:
- Nessun riferimento residuo a vecchi mock duplicati; pulizia console da warning/errori Tauri su chiusura tab a metà ricerca.

---

### Fase 7 — Documentazione, Suite di Test Completa & Nuova Build `.exe`
**Obiettivo**: Verificare tutto al 100%, aggiornare documentazione e preparare la build finale eseguibile.

**Interventi**:
1. **Suite di Test Completa**:
   - `vitest run`: tutti i test unitari (esistenti + nuovi su IPC/POV/classificazione/explain/rollback/pack GothamChess) verdi al 100%.
   - `pnpm build-vite` (`tsc --noEmit && vite build`): 0 errori TypeScript e build produzione pulita.
   - `oxlint`: controllo lint pulito sui file toccati.
2. **Documentazione Utente (`COACH_MODE.md`)**:
   - Aggiornare [COACH_MODE.md](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/COACH_MODE.md) con:
     - Guida ai simbolini live, Eval Bar e rollback/"Riprova da qui".
     - Come importare nuovi coach JSON (es. template pronti per creare altri coach stile Chess.com) e come associare avatar/audio locali personalizzati.
     - Come abbinare opzionalmente Maia Chess o Rodent IV.
3. **Verifica E2E Manuale & Compilazione `.exe` Aggiornata**:
   - Checklist test manuale per l'utente in `pnpm dev`.
   - Rebuild dell'installer `en-croissant_0.16.1_x64-setup.exe` pronto da condividere (usando `--no-sign` o skip updater artifacts se non serve firma cloud, evitando l'errore finale sulla chiave privata `TAURI_SIGNING_PRIVATE_KEY` visto nella build precedente!).

---

## 3. Idee Extra & Suggerimenti Progettuali Aggiuntivi

Ecco alcune migliorie aggiuntive pensate per rendere l'esperienza ancora più completa rispetto alla richiesta iniziale:

1. **"Indizio sul Tuo Errore" / Replay Guidato a Fine Partita**:
   - Oltre al Riepilogo finale, un tasto **"Ripassa i tuoi errori"** che carica i `keyMoments` (i tuoi `?`, `??`, `⊗`) uno dopo l'altro sulla scacchiera in modalità quiz interattiva (*"Qui avevi giocato Af4?? — trova la mossa migliore di GothamChess!"*) finché non trovi la risposta giusta! (Riusa esattamente la meccanica dei Puzzle/Practice già presente in En Croissant).
2. **Toggle "Mostra Simbolini": Tutte le mosse vs Solo Errori & Brillanti**:
   - Alcuni utenti vogliono vedere il bollino verde (`★`/`✓`) su *ogni* singola mossa; altri preferiscono un tabellone più pulito solo con `!!`, `!`, `?!`, `?`, `??`, `⊗`. Mettere un piccolo switch direttamente nella barra alta del `CoachPanel` accontenta entrambi al volo.
3. **Valutazione Live delle Minacce (Bottone "Cosa minaccia il Bot?")**:
   - En Croissant ha già in `EvalListener.tsx` la logica `swapMove(fen)` per calcolare le minacce dell'avversario! Aggiungendo un bottone **"Cosa minaccia?"** nel CoachPanel in modalità *Friendly*/*Assisted*, l'Analyst fa un rapido check a mossa nulla (`swapMove`) e disegna la freccia rossa della minaccia principale del bot spiegandola a parole!
4. **Riconoscimento Apertura ECO Live nel Pannello**:
   - Riutilizzare il componente `<OpeningName />` (già esistente in En Croissant in `src/components/common/OpeningName.tsx`) dentro il pannello Coach e far reagire il Coach appena si esce dalla teoria (*"Siamo usciti dalla Difesa Caro-Kann! Da qui inizia la vera partita."*).
5. **Modalità "Tempo Reale / Orologio opzionale con pausa automatica quando il Coach parla o stai facendo Rollback"**:
   - Se si attiva un controllo del tempo (es. 10+0), fermare automaticamente il clock durante Blunder Guard, spiegazioni e visualizzazione storico, così ci si può concentrare sull'apprendimento senza perdere per il tempo mentre si legge il consiglio.
