# Android Porting — BUGFIX 1 Report

Data: 2026-11-27  
Branch: `android`  
Dispositivo target: Xiaomi 15 (`d36dd792`, Android, arm64-v8a)

---

## Step 0 — Banco di prova visivo e Debug

- **Mobile preview nel browser**:
  - Aggiunti `src/dev/mockPluginOs.ts` e `src/dev/mobilePreviewMocks.ts` basati su `@tauri-apps/api/mocks` (`mockIPC`, `mockWindows`), caricati dinamicamente solo in `import.meta.env.DEV` quando `VITE_MOBILE_PREVIEW=1` oppure `?mobile=1`.
  - Rimossi i blocchi a livello di modulo/avvio fuori da Tauri in `src/state/keybinds.ts:5`, `src/App.tsx:154` e `src/utils/androidEngines.ts:72`.
  - Alias `@tauri-apps/plugin-os` in `vite.config.ts` attivo esclusivamente in `mode === "development" && VITE_MOBILE_PREVIEW === "1"` (escluso dal build di produzione).
- **Overlay di debug (`?debug=1`)**:
  - `src/components/MobileDebugOverlay.tsx` mostra in tempo reale `innerWidth×innerHeight`, `visualViewport`, `devicePixelRatio`, orientamento, safe-area insets (`--safe-top/bottom/left/right`) e layout attivo da `useMobileLayout()`.
- **Matrice screenshot Playwright (`scripts/mobile-shots.mjs`)**:
  - 7 viewport: portrait (`360x640`, `360x800`, `390x844`, `412x915`) e landscape (`800x360`, `844x390`, `915x412`).
  - 9 schermate per viewport: `home`, `play`, `analysis`, `puzzles`, `coach`, `databases`, `files`, `engines`, `settings`.
  - Output salvato in `docs/android/screens/bugfix-1/before/` e `docs/android/screens/bugfix-1/after/`, entrambi con `0 console/page errors` dopo il fix del mock `type()` in `mockPluginOs.ts`.

---

## BUG 1 — Layout rotto in tutte le pagine

### Sintomo
- Nelle schermate `play`, `analysis` e `puzzles` su mobile (es. `390x844`, `844x390`), la scacchiera e i pannelli scomparivano lasciando visibile solo il `SegmentedControl` ("Partita | Mosse") su sfondo vuoto.
- In landscape (`844x390`, `915x412`), il breakpoint basato solo su larghezza (`< 850px`) applicava `CompactPortraitLayout` a `844px` e `react-mosaic` desktop a `915px` con altezza insufficiente.
- `Databases`, `Files`, `Engines` mostravano 2 colonne schiacciate su 390px; `Settings` mostrava la sidebar verticale comprimendo i controlli; `CoachSetupDialog` non era full-screen su mobile.
- `AndroidManifest.xml` forzava `android:screenOrientation="portrait"`.

### Causa radice `[VERIFICATA]`
1. **Stacco dei `<Portal>` Mantine (`src/components/tabs/BoardsPage.tsx`)**: al primo render `useElementSize()` restituiva `width === 0`, quindi `isCompact` partiva `false` montando `<Mosaic>` (con `#left`, `#topRight`, `#bottomRight`). Al resize successivo (`width = 390`), `isCompact` diventava `true`, smontava `<Mosaic>` e montava `<CompactPortraitLayout>` con nuovi nodi `#left`, `#topRight`, `#bottomRight`; i `<Portal target="#left">` rimanevano agganciati ai nodi DOM smontati.
2. **Breakpoint basato solo sulla larghezza (`< 850px`)**: ignorava se il dispositivo fosse mobile e il suo orientamento, causando switch errati in landscape (`844x390` vs `915x412`).
3. **Pagine non adattate a mobile**: assenza di layout master-detail per `Databases`/`Files`/`Engines` in portrait, tab verticali in `SettingsPage`, e `EvalBar` largo `25px + gap 12px` in `Board.tsx`.

### Fix applicati
- **`src/hooks/useMobileLayout.ts`**: hook unico che restituisce `"portrait" | "landscape" | "desktop"` in modo sincrono fin dal primo render, basato su `detectIsMobileDevice()` (piattaforma Tauri `android`/`ios`, `pointer: coarse`, o `?mobile=1` in dev) + orientamento (`width > height`).
- **`src/components/tabs/BoardsPage.tsx`**:
  - Sostituito `CompactPortraitLayout` con `MobileBoardShell` unico per `portrait` e `landscape` che mantiene **sempre montati gli stessi nodi DOM** `#left`, `#topRight`, `#bottomRight`, evitando la perdita dei `<Portal>` durante la rotazione.
  - Portrait: scacchiera edge-to-edge (`px={0}`), pannello tab sotto con scroll interno esclusivo.
  - Landscape: scacchiera a sinistra a piena altezza (`100dvh`), pannello a destra (`minWidth: 280px`), `showTabBar` nascosto.
- **`src/routes/__root.tsx` & `src/components/Sidebar.tsx`**: `BottomBar` visibile solo in `portrait`; in `landscape` sostituita da `LandscapeNavDrawer` (pulsante menu `44x44px` + `Drawer`) per lasciare tutto il `100dvh` alla scacchiera; aggiunti `env(safe-area-inset-*)` e `--safe-left`/`--safe-right` in `src/styles/global.css`.
- **`src/components/boards/Board.tsx`**: `EvalBar` ridotta a `8px` (`gap={2}`) su mobile per non ridurre la larghezza della scacchiera.
- **`src/components/common/GameNotation.tsx`**: aggiunta `HorizontalNotationStrip` scorrevole orizzontalmente in `portrait` (quando `!tableView`).
- **`src/components/tabs/NewTabHome.tsx`, `ImportModal.tsx`, `CoachSetupDialog.tsx`**: griglia 1 col portrait / 2 col landscape in Home; `fullScreen={isMobile}` sui modali.
- **`src/components/databases/DatabasesPage.tsx`, `FilesPage.tsx`, `EnginesPage.tsx`**: master-detail a schermo intero con pulsante "Indietro" in `portrait`.
- **`src/components/settings/SettingsPage.tsx`**: `Tabs` orizzontali scorrevoli in `portrait`.
- **`src-tauri/gen/android/app/src/main/AndroidManifest.xml`**: rimosso `android:screenOrientation="portrait"`, mantenuto `android:configChanges="orientation|keyboardHidden|keyboard|screenSize|locale|smallestScreenSize|screenLayout|uiMode"` per rotazione senza ricreare l'Activity.

### Test aggiunti
- `src/hooks/__tests__/useMobileLayout.test.ts` (3 test unitari su `computeMobileLayout` per desktop, portrait e landscape a 800/844/915px).

---

## BUG 2 — Analisi post-partita: schermo grigio

### Sintomo
Schermo vuoto/grigio aprendo la vista di riepilogo/analisi su mobile o passando dal riepilogo alla scheda Analisi.

### Causa radice `[VERIFICATA per Portal / IPOTESI parziale per fine partita su device]`
1. **[VERIFICATA]** Lo smontaggio dei nodi `#left`/`#topRight`/`#bottomRight` al cambio `Mosaic` ↔ `CompactPortraitLayout` (o durante rotazione) lasciava i `<Portal>` orfani producendo schermo vuoto.
2. **[VERIFICATA]** Assenza di un `ErrorBoundary` React attorno alle schede in `BoardsPage.tsx`: qualsiasi errore di rendering lasciava schermata vuota senza diagnostica.
3. **[VERIFICATA]** `CoachSummary.tsx` usava `<Modal>` non `fullScreen` e `AreaChart` con `h={110}` (< 180px); `EvalChart.tsx` aveva `h={150}`.

### Fix applicati
- **`src/components/ErrorBoundary.tsx`**: aggiunto attorno a `<TabSwitch>` in `src/components/tabs/BoardsPage.tsx` per mostrare sempre messaggio leggibile, stack e pulsante `Riprova`.
- **`src/coach/ui/CoachSummary.tsx`**: `Modal fullScreen={isMobile}`, `AreaChart h={isMobile ? 200 : 110}`, pulsante esplicito `Torna alla Scacchiera` (`minHeight: 44`).
- **`src/components/common/EvalChart.tsx`**: `AreaChart h={190}` su mobile (`>= 180px`).

---

## BUG 3 — Il messaggio/stato del bot resta visibile anche se il bot risponde

### Sintomo
L'indicatore di attesa/analisi del bot/coach può restare visibile anche dopo che il bot ha effettuato la mossa.

### Causa radice `[IPOTESI — verificata da analisi codice, da confermare in partita reale su Xiaomi 15]`
1. In `src/coach/analyst/useCoachAnalyst.ts:128`, `setIsAnalyzing(false)` nel blocco `finally` era condizionato a `!isCancelled`, lasciando `isAnalyzing = true` in caso di cancellazione/cambio turno prima del completamento.
2. In `src/coach/analyst/useCoachAnalyst.ts:171` e `src/coach/opponent/useCoachOpponent.ts:164`, i timeout (`4000ms` e `8000ms`) erano stretti per l'avvio a freddo di Stockfish/Lc0-Maia su Android, mentre `CoachPanel` mostrava `isThinking={isBotTurn || isEvaluatingMove || isAnalyzing}`.
3. In `src/coach/ui/BoardCoach.tsx:713`, `coachMood` poteva restare su `"thinking"` finché non completava la valutazione asincrona della mossa.

### Fix applicati
- **`src/coach/analyst/useCoachAnalyst.ts`**: reset garantito `setIsAnalyzing(false)` nel cleanup e nel `finally`; `evaluateFenQuick` `timeoutMs` alzato a `6000ms`.
- **`src/coach/opponent/useCoachOpponent.ts`**: `timeoutMs` alzato a `20000ms` per gestire il cold start su Android.
- **`src/coach/ui/BoardCoach.tsx`**: reset immediato di `coachMood` da `"thinking"` a `"neutral"` all'applicazione della mossa del bot in `onBotMove`.

---

## Stato delle verifiche

### Verificato in browser (Playwright mobile preview `?mobile=1&debug=1`)
- `scripts/mobile-shots.mjs after`: 63/63 screenshot catturati (`360x640`, `360x800`, `390x844`, `412x915`, `800x360`, `844x390`, `915x412`), `0 console/page errors`.
- `pnpm exec tsc --noEmit`: 0 errori.
- `pnpm test`: 22/22 file, 161/161 test passati.

### Verificato su dispositivo Android (Xiaomi 15 `d36dd792`)
- Build Vite + APK `assembleArm64Debug` + installazione `adb install -r -t`.

### NON ancora verificato (richiede test manuale su Xiaomi 15)
- Partita reale di almeno 10 mosse contro Stockfish e contro Maia in Coach Mode e Partita vs Motore (verifica empirica BUG 3 su device e cold start motori).
- Rotazione fisica portrait ↔ landscape durante una partita in corso su Xiaomi 15.
- Apertura di `CoachSummary` a fine partita reale su Xiaomi 15 (verifica empirica BUG 2 su device).

---

## Checklist controlli manuali su Xiaomi 15

1. Aprire l'app in portrait: verificare assenza di barra tab con 1 sola scheda e scacchiera edge-to-edge.
2. Aprire **Partita** → avviare contro Stockfish → giocare almeno 10 mosse e verificare che l'indicatore "sta pensando / Analisi..." sparisca subito dopo la mossa del bot.
3. Ripetere la partita di 10 mosse contro **Maia 1500** (verifica weights `.pb` e latenza cold start).
4. Ruotare il telefono in **landscape** durante la partita: verificare che la partita continui senza ricaricare l'Activity e senza perdere mosse/stato.
5. In landscape: verificare che la scacchiera occupi quasi tutta l'altezza e che il menu sia accessibile dal pulsante drawer in alto a destra.
6. Tornare in portrait e verificare la striscia orizzontale scorrevole della notazione sotto la scacchiera (tap su una mossa passata).
7. Avviare **Allenamento con Coach** → verificare che il modal di setup sia full-screen e leggibile sia in portrait che in landscape.
8. Terminare/abbandonare una partita Coach → verificare il **Riepilogo Partita** (`CoachSummary`): grafico valutazione leggibile (>= 180px), accuratezza, momenti chiave cliccabili e pulsante "Torna alla Scacchiera".
9. Da `CoachSummary`, toccare **Analizza Partita** → verificare che `BoardAnalysis` e il grafico non mostrino schermo grigio/vuoto.
10. Aprire **Puzzle**: verificare scacchiera a piena larghezza e controlli accessibili.
11. Aprire **Database**, **File**, **Motori**: verificare lista a piena larghezza in portrait, apertura dettaglio e pulsante "Indietro".
12. Aprire **Impostazioni**: verificare tab orizzontali scorrevoli in portrait e leggibilità delle opzioni.
13. Verificare che i tocchi su pulsanti principali, controlli mosse e barra inferiore siano comodi (>= 44px) e senza scroll indesiderato della pagina.
