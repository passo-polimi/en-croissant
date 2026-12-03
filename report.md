# Audit Completo — En Croissant (Porting Android & Codebase)

**Data audit:** 2026-12-03  
**Workspace:** [chesscom_clone](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone)  
**Branch attuale:** `android` (working tree con modifiche recenti già compilate e installate su dispositivo)  
**Dispositivo testato dal vivo (ADB + Chrome DevTools):** Xiaomi `24129PN74G` (`d36dd792`, Android 15, `1200x2670`, `520 dpi`), pacchetto `org.encroissant.app` (`PID 7114`)  
**Nota operativa:** Nessun file sorgente è stato modificato durante questo audit. Prima di applicare qualsiasi modifica proposta verrà creato il branch `restiling` a partire dallo stato attuale, come richiesto.

---

## Indice

1. [Executive Summary](#1-executive-summary)
2. [Parte 1 — Analisi Grafica & Omogeneità Mobile (Riferimento: Pagina `Analysis`)](#2-parte-1--analisi-grafica--omogeneità-mobile-riferimento-pagina-analysis)
   - [2.1 Il Modello di Riferimento (`BoardAnalysis`)](#21-il-modello-di-riferimento-boardanalysis)
   - [2.2 Problemi Grafici Trasversali (Osservati dal Vivo su Xiaomi)](#22-problemi-grafici-trasversali-osservati-dal-vivo-su-xiaomi)
   - [2.3 Audit Schermata per Schermata & Modifiche per Omogeneità](#23-audit-schermata-per-schermata--modifiche-per-omogeneità)
3. [Parte 2 — Analisi Tecnica, Porting Android, Bug & Refusi di Codice](#3-parte-2--analisi-tecnica-porting-android-bug--refusi-di-codice)
   - [2.1 Matrice Riepilogativa per Severità](#31-matrice-riepilogativa-per-severità)
   - [2.2 Backend Rust (`src-tauri/src/`, `Cargo.toml`, `capabilities/`)](#32-backend-rust-src-taurisrc-cargotoml-capabilities)
   - [2.3 Layer Nativo Android (`src-tauri/gen/android/` & `.gitignore`)](#33-layer-nativo-android-src-taurigenandroid--gitignore)
   - [2.4 Frontend Tecnico, Ciclo di Vita, Memoria, Bundle & i18n (`src/`)](#34-frontend-tecnico-ciclo-di-vita-memoria-bundle--i18n-src)
   - [2.5 Elenco Completo Refusi, File Orfani e Artefatti Residui](#35-elenco-completo-refusi-file-orfani-e-artefatti-residui)
   - [2.6 Osservazioni da `logcat` & WebView su Xiaomi](#36-osservazioni-da-logcat--webview-su-xiaomi)
4. [Parte 3 — Piano di Intervento Proposto (Branch `restiling`)](#4-parte-3--piano-di-intervento-proposto-branch-restiling)

---

## 1. Executive Summary

L'app su Android è **stabile nell'uso base** (zero errori console JS durante l'intera navigazione su Xiaomi, motori Stockfish 17 e Maia/Lc0 funzionanti su ARM64, DB DuckDB da 10M partite caricabile senza crash dopo il fix `allowNativeHeapPointerTagging="false"`, salvataggio PGN SAF funzionante). Tuttavia, l'audit approfondito — visivo su dispositivo reale e statico su tutto lo stack React/TypeScript + Rust + Kotlin/Gradle — ha evidenziato **due grandi aree di intervento**:

1. **Frammentazione Grafica rispetto ad `Analysis`:**
   - Oggi convivono **3 sistemi di navigazione mobile incompatibili**: la barra unica a icone + `☰` inline di `Analysis` (riferimento), il `SegmentedControl` (`Play | Moves`, `Coach | Moves`, `Puzzle | Moves`) + `☰` delle altre 3 modalità scacchiera, e un pulsante `☰` **flottante (`position: fixed`)** in portrait su tutte le pagine secondarie (che in landscape diventa improvvisamente una barra laterale sinistra).
   - Su Xiaomi il pulsante `☰` flottante **si sovrappone direttamente ai controlli dell'utente**: copre il tasto rosso `✕` di eliminazione del primo account su `/accounts` e la parte destra della casella `Search` su `/settings`.
   - Il file [`enhancedTheme.css`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/styles/enhancedTheme.css#L66-L83) forza con `!important` lo sfondo **verde** su tutti i bottoni Mantine `filled` e `light`, trasformando in verde bottoni semanticamente rossi (`Delete`, `Resign`), gialli (`Indizio`) e arancioni (`Cosa minaccia?`) — verificato dal vivo nella schermata Coach — e rendendo quasi invisibile il bottone `Import` quando disabilitato.
   - `HumanBotEnginesTab` è ancora visibile su Android e propone di scaricare `lc0.exe` (binario Windows!), mentre `Settings` mostra opzioni rimosse (`Database`, `Annotate`) o solo desktop (`Title Bar`, `Preview on hover`, `Scroll with mouse wheel`).

2. **Criticità Tecniche, Stabilità Release e Debito Accumulato:**
   - **Release Android (R8/ProGuard):** [`proguard-rules.pro`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/gen/android/app/proguard-rules.pro#L1-L21) non ha nessuna regola `-keep` per `MainActivity$AndroidBridge`; in build release R8 rimuoverebbe `@JavascriptInterface`, rompendo modalità immersiva e calcolo safe-area.
   - **Versioning Android:** `.gitignore:30` esclude l'intera cartella `src-tauri/gen/`: tutto il codice nativo Android custom (`MainActivity.kt`, `AndroidManifest.xml`, `build.gradle.kts`, `proguard-rules.pro`) **non è tracciato da Git**.
   - **Concorrenza Rust:** [`chess.rs`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/chess.rs#L265-L363) e [`game.rs`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/game.rs#L687-L858) mantengono guardie di shard `DashMap` attraverso punti `.await` (rischio deadlock in `kill_engines` + panic TOCTOU su `.unwrap()`).
   - **Tasto Indietro Android & Ciclo di Vita Motori:** `window.__handleAndroidBack` ([`__root.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/routes/__root.tsx#L419-L468)) **non controlla se un Modal o il Drawer è aperto**, quindi premere Indietro con un modal aperto distrugge la scheda sottostante o chiude l'app; inoltre chiudere una scheda dal Drawer ([`Sidebar.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/Sidebar.tsx#L205-L211)) o cambiare scheda (`EvalListener`) **non termina Stockfish/Lc0**, e tutti e 4 i motori bundled Android sono forzati a `loaded: true` (rischio spawn di 3× Lc0 + Stockfish contemporanei).
   - **SAF `content://` residui & Memoria:** `vision.rs`, `game.rs` (`NamedTempFile::new()` -> `/data/local/tmp`), `db/mod.rs` (`convert_pgn`), `fs.rs` (`file_exists` che cancella file SAF dai Recent Files) e `pgn.rs` (`delete_game`) hanno ancora percorsi incompatibili con `content://`. DuckDB non ha limiti `memory_limit`/`threads` su Android e `MainActivity.extractBundledAssets()` estrae ~64 MB **sincronamente sul main thread** in `onCreate()`.
   - **Refusi / Dead Code / Bundle / i18n:** Esistono oltre 20 file orfani (inclusa l'intera cartella `database/`, `annotation/` + 7 pacchetti `@tiptap/*`, `BottomBar`, `EngineSelection`, `LogsPanel`), un bundle JS unico da ~4.9 MB senza code splitting, **59 chiavi mancanti** in `it-IT.json` e decine di stringhe italiane hardcoded (anche quando l'app è impostata in inglese).

---

## 2. Parte 1 — Analisi Grafica & Omogeneità Mobile (Riferimento: Pagina `Analysis`)

### 2.1 Il Modello di Riferimento (`BoardAnalysis`)

Osservata dal vivo su Xiaomi (tab `Engines`, `Report`, `Info`, `Moves`), la schermata [`BoardAnalysis.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/boards/BoardAnalysis.tsx#L276-L393) definisce con chiarezza l'identità visiva ideale dell'app Android:

| Principio | Implementazione in `BoardAnalysis` (Gold Standard) |
|---|---|
| **Navigazione unica senza doppie barre** | `MobileBoardShell` con `hidePaneSwitch={true}` ([`BoardsPage.tsx:599`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/tabs/BoardsPage.tsx#L599)): nessuna barra tab in alto, nessuna bottom bar, nessuna riga duplicata `Analysis \| Moves`. |
| **Barra superiore del pannello compatta a icone** | Un'unica riga dentro il `<Paper withBorder>`: `<Tabs.List grow>` con sole icone (`1.2rem`) + accento verde inferiore sulla tab attiva + `<LandscapeNavDrawer inline />` (`☰`) allineato a destra. |
| **Zero sovrapposizioni** | Il pulsante `☰` è sempre inline nel flusso del layout, mai `position: fixed` sopra i contenuti. |
| **`Moves` a piena larghezza** | Nessuna striscia verticale di controlli a sinistra delle mosse: `Starting Position` + 4 icone compatte sotto al nome apertura, tabella mosse full-width, `MoveControls` (4 bottoni larghi `<< < > >>`) ancorati in fondo. |
| **Controlli scacchiera orizzontali** | `BoardControls` spostato in orizzontale (`layout="horizontal"`) dentro la tab `Info` ([`BoardAnalysis.tsx:220-228`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/boards/BoardAnalysis.tsx#L220-L228)). |
| **Gerarchia pulita e leggibile** | In `Engines`: CTA primaria (`Generate report`), card `Accuracy`, singola card `Stockfish` pulita; in `Report`: `EvalChart` + `GameStats` scrollabili fluidamente. |

*(Unico micro-dettaglio migliorabile anche su `Analysis`: la linea di bordo inferiore di `Tabs.List` si interrompe prima del pulsante `☰` inline — applicare il `borderBottom` al `<Group>` contenitore la renderà continua fino al bordo destro.)*

---

### 2.2 Problemi Grafici Trasversali (Osservati dal Vivo su Xiaomi)

1. **Tre shell di navigazione in conflitto ([`__root.tsx:474-482`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/routes/__root.tsx#L474-L482), [`BoardsPage.tsx:476-501`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/tabs/BoardsPage.tsx#L476-L501)):**
   - **Analysis (`/`):** barra unica a icone + `☰` inline.
   - **Play / Coach / Puzzles (`/`):** `SegmentedControl` testuale (`Play | Moves`, `Coach | Moves`, `Puzzle | Moves`) + `☰` inline.
   - **Pagine secondarie (`/accounts`, `/files`, `/databases`, `/engines`, `/settings`):** pulsante `☰` **flottante fixed** in portrait (44×44 scuro in alto a destra) che in landscape sparisce e viene sostituito da una `AppShell.Navbar` verticale a sinistra (`3.5rem`).
   - **Soluzione unificata:** eliminare sia il `☰` flottante (`showLandscapeMenu`) sia la sidebar rail landscape (`showLandscapeRail`) su mobile, introducendo un componente unico `<MobilePageHeader>` con `☰` inline per tutte le pagine non-scacchiera + Home, e attivando `hidePaneSwitch={true}` con barra unica a icone + `☰` inline per tutte e 4 le modalità scacchiera (`Analysis`, `Play`, `Coach`, `Puzzles`).

2. **Override CSS distruttivo in [`enhancedTheme.css:66-83`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/styles/enhancedTheme.css#L66-L83):**
   - `html[data-ui-theme="enhanced"] .mantine-Button-root[data-variant="filled"]` e `[data-variant="light"]` sovrascrivono con `!important` il colore di **tutti** i pulsanti Mantine.
   - **Confermato dal vivo su Xiaomi:**
     - Nella schermata Coach (`14_coach_board.png`), `Indizio` (`color="yellow"`) e `Cosa minaccia?` (`color="orange"`) vengono renderizzati **entrambi verdi**.
     - I bottoni distruttivi `Delete` / `Remove` / `Resign` (`color="red"`) diventano verdi.
     - Nell'`ImportModal` (`15_import_modal.png`), il bottone `Import` disabilitato perde sfondo e bordo, apparendo come testo grigio fluttuante.
     - Inoltre `html[data-ui-theme="enhanced"] body { background-color: var(--chess-bg-canvas) !important; }` (riga 29) rompe il tema `Light` se `Enhanced` è attivo.
   - **Soluzione:** configurare il verde scacchiera tramite `primaryColor` Mantine (o applicare l'override solo ai bottoni senza colore esplicito e `:not([data-disabled="true"])`) e rispettare `data-mantine-color-scheme="dark"`.

3. **Safe-Area inferiore non gestita su Drawer e Modal Full-Screen ([`global.css:95-99`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/styles/global.css#L95-L99), [`Sidebar.tsx:155-157`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/Sidebar.tsx#L155-L157)):**
   - Il safe-area superiore (`--safe-top`) è applicato bene, ma manca `padding-bottom: calc(12px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))` sui corpi dei Modal full-screen e del Drawer. I pulsanti in fondo rischiano sovrapposizione con la barra gesture di Android.

4. **Lingua mista Italiano / Inglese (confermato su Xiaomi con app in `English (US)`):**
   - `Settings -> Home` mescola titoli inglesi con sottotitoli italiani (`"Scegli quali sezioni mostrare nella schermata iniziale"`, `"Mostra la lista dei file recenti..."`).
   - `Settings -> Coach`, `CoachSetupDialog`, `CoachPanel`, `CoachSummary` e `HumanBotEnginesTab` sono al 100% hardcoded in italiano anche quando la lingua dell'app è inglese.

---

### 2.3 Audit Schermata per Schermata & Modifiche per Omogeneità

#### 1. Home (`NewTabHome`) & Modali di Ingresso
- **File:** [`NewTabHome.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/tabs/NewTabHome.tsx), [`BoardsPage.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/tabs/BoardsPage.tsx), [`ImportModal.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/tabs/ImportModal.tsx), [`CreateRepertoireModal.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/tabs/CreateRepertoireModal.tsx), [`ConfirmChangesModal.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/tabs/ConfirmChangesModal.tsx)
- **Problemi rilevati (codice + Xiaomi):**
  - Header orfano in `BoardsPage.tsx:224-236`: sulla Home compare una striscia vuota con il solo `☰` a destra senza titolo né branding.
  - Le card in portrait (`cols={1}`, icone `60px`, `p="lg"`) sono molto alte: abilitando tutte le 6 sezioni + Recent Files serve molto scroll.
  - `RecentFileRow` (`py={6}`) ha un'area touch leggermente ridotta (`< 44px`).
  - `CreateRepertoireModal.tsx:91-95` manca di `fullScreen={isMobile}` e `centered`; `ConfirmChangesModal.tsx:64-93` non è centrato e ha stringhe inglesi hardcoded (`"Unsaved Changes"`, `"Close Without Saving"`).
  - `ImportModal.tsx` (`15_import_modal.png`): bottone `Import` disabilitato senza contorno/sfondo; `data-autofocus` su `Textarea`/`TextInput` fa aprire subito la tastiera virtuale Android coprendo metà modale.
- **Modifiche per omogeneità:**
  - Introdurre `<MobilePageHeader title="En Croissant" />` con `☰` inline dentro `NewTabHome` (rimuovendo la riga ad-hoc in `BoardsPage.tsx`).
  - Compattare le card su mobile (griglia `2` colonne compatta in portrait o righe orizzontali con icona `32-36px` e superficie cliccabile; `3` colonne in landscape).
  - Portare `RecentFileRow` a `minHeight: 44px`.
  - Uniformare tutti i modal: `fullScreen={isMobile}` su `CreateRepertoireModal` e `ImportModal` (senza `data-autofocus` su mobile), `centered` + bottoni `fullWidth` su `ConfirmChangesModal`.

#### 2. Play Mode (`BoardGame`)
- **File:** [`BoardGame.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/boards/BoardGame.tsx), [`OpponentForm.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/boards/OpponentForm.tsx), [`GameInfo.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/common/GameInfo.tsx), [`CoachBubble.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/coach/CoachBubble.tsx)
- **Problemi rilevati (codice + Xiaomi `11_play_setup.png`, `12_play_moves.png`):**
  - Barra superiore diversa da `Analysis`: usa `SegmentedControl` (`Play | Moves`) + `☰`.
  - In `Moves` (`12_play_moves.png`), `BoardControls` è ancora una colonna verticale a sinistra di `GameNotation` (mangia ~50px di larghezza ed è incoerente con `Analysis`).
  - In **landscape** durante `settingUp` (`BoardGame.tsx:734-748`), `Player 1` e `Player 2` vengono affiancati in orizzontale dentro un pannello largo ~300px: ogni campo diventa ~120px e il form risulta inutilizzabile (controlla `!isPortrait` invece di `!isMobile`).
  - In portrait setup (`11_play_setup.png`), `Time Settings` è tagliato a metà dal bordo del pannello scrollabile senza indicazione evidente che `Player 2 (Black)` sta sotto.
  - `CoachBubble` compare anche durante `settingUp` in landscape (`BoardGame.tsx:668`), ha colori scuri hardcoded (`#302E2B` in `CoachBubble.tsx:189-370`) che stonano in tema Light, `lang: "it"` hardcoded, e bug `inputColor === pos?.turn` (`BoardGame.tsx:822`) che è sempre `false` quando si sceglie colore `"random"`.
  - Durante la partita attiva, `GameInfo` mostra campi editabili (Date/Site/Event/Result) che occupano spazio utile, mentre la riga inferiore (`Resign`, `Analyze`, `Engine Logs`) è stretta su schermi 360px e include `Engine Logs` (strumento debug desktop).
- **Modifiche per omogeneità:**
  - Passare a `hidePaneSwitch={true}` con barra unica a icone identica ad `Analysis`: **`Play` (`IconSwords`) | `Info & Controls` (`IconInfoCircle`) | `Moves` (`IconListNumbers`) | `☰`**.
  - Spostare `BoardControls` in orizzontale (`layout="horizontal"`) dentro la tab `Info` (assieme a `GameInfo` e opzionale `Engine Logs`), rendendo `Moves` pulito e full-width esattamente come in `Analysis`.
  - Impilare `OpponentForm` verticalmente per tutto `isMobile` (sia portrait che landscape), magari con switch compatto `White | Black` o accordion compatti per evitare scroll infinito in setup.
  - Rimuovere `CoachBubble` da `settingUp` e sostituire le stringhe inglesi hardcoded (`Swap Sides`, `Abort`, `Resign`, `Analyze`, `Engine Logs`) con chiavi i18n.

#### 3. Coach Mode (`src/coach/ui/*`)
- **File:** [`BoardCoach.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/coach/ui/BoardCoach.tsx), [`CoachPanel.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/coach/ui/CoachPanel.tsx), [`CoachSetupDialog.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/coach/ui/CoachSetupDialog.tsx), [`CoachSummary.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/coach/ui/CoachSummary.tsx), [`EngineNoticeOverlay.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/coach/ui/EngineNoticeOverlay.tsx)
- **Problemi rilevati (codice + Xiaomi `13_coach_setup.png`, `14_coach_board.png`):**
  - Barra superiore diversa da `Analysis`: `SegmentedControl` (`Coach | Moves`) + `☰`.
  - Manca completamente `BoardControls` (impossibile ruotare la scacchiera o fare snapshot).
  - Nella tab `Moves` (`BoardCoach.tsx:1197-1218`), `MoveControls` è montato **SOPRA** `GameNotation` (al contrario di `Analysis`, `Play` e `Puzzles` che lo mettono **SOTTO**), `GameNotation` ha un doppio bordo `Paper`, non mostra `topBar`, e nasconde il bottone `"Nuova Partita"` dentro la tab `Moves`!
  - L'avviso **Blunder Guard** (`BoardCoach.tsx:1100-1153`) viene renderizzato dentro `#left` *sopra* la scacchiera, schiacciando la scacchiera in portrait!
  - `EngineNoticeOverlay.tsx:80-95` usa `position: fixed; top: calc(var(--safe-top) + 46px)` (residuo della vecchia tab bar in alto), finendo sopra la scacchiera.
  - Touch target troppo piccoli in `CoachPanel.tsx` (`size="compact-xs"` = 22px per `Cosa minaccia?`/`Mostra perché`, `size="xs"` = 30px per `Indizio`/`Ritira`/`Abbandona`, `Switch size="xs"`).
  - `CoachSetupDialog` (`13_coach_setup.png`): bottoni `Annulla` e `Inizia Partita` allineati a destra anziché bilanciati full-width, label del selettore motore troncata (`"...stile umano per Goth"`), e nessun link rapido per cambiare Coach direttamente dal setup (es. link "Cambia in Impostazioni" o picker inline compatto).
  - 100% stringhe hardcoded in italiano su tutti e 7 i file della cartella `coach/ui/`.
- **Modifiche per omogeneità:**
  - Passare a `hidePaneSwitch={true}` con barra unica a icone stile `Analysis`: **`Coach` (`IconSparkles`) | `Info & Controls` (`IconInfoCircle`) | `Moves` (`IconListNumbers`) | `☰`**.
  - Allineare la tab `Moves` ad `Analysis`: `GameNotation topBar` full-width senza doppio bordo + `MoveControls` **sotto**.
  - Spostare Blunder Guard ed `EngineNoticeOverlay` come banner inline dentro `CoachPanel` (mai sopra o schiacciando la scacchiera).
  - Aumentare i touch target dei controlli principali in `CoachPanel` a `minHeight: 38px`, aggiungere bottoni `fullWidth` su `CoachSetupDialog`, e internazionalizzare tutte le stringhe via `useTranslation()`.

#### 4. Puzzles (`src/components/puzzles/*`)
- **File:** [`Puzzles.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/puzzles/Puzzles.tsx), [`PuzzleBoard.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/puzzles/PuzzleBoard.tsx), [`AddPuzzle.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/puzzles/AddPuzzle.tsx)
- **Problemi rilevati:**
  - Usa `SegmentedControl` (`Puzzle | Moves`, label `"Puzzle"` hardcoded) + `☰` anziché barra unica a icone.
  - `Puzzles.tsx` **non usa affatto `useMobileLayout()`**:
    - La riga statistiche (`Puzzles.tsx:465-523`) mette fino a **5 card** (`Rating`, `Time`, `Accuracy`, `Streak`, `AvgTime`) in un singolo `<Group grow>` orizzontale — si comprimono e sbordano su 360px portrait e 280px landscape.
    - L'indicatore di turno (`fz="1.75rem"`, riga 549) + 3 `ActionIcon` piccole (`28px`) vanno a capo male su schermi stretti.
    - Le impostazioni stanno in un `Accordion` macchinoso con `SimpleGrid cols={2}` (riga 426) troppo stretto su mobile.
  - `PuzzleBoard.tsx:126-138` non centra la scacchiera (`margin: "0 auto"` mancante), quindi in portrait quando l'altezza limita la larghezza, la scacchiera si allinea a sinistra.
  - Stringhe inglesi hardcoded (`"Delete Puzzle Database"`, `"Theme"`, `"All themes"`, `"Puzzle Analysis"`).
- **Modifiche per omogeneità:**
  - Passare a `hidePaneSwitch={true}` con barra unica a icone stile `Analysis`: **`Puzzle` (`IconPuzzle`) | `Settings` (`IconSettings`) | `Moves` (`IconListNumbers`) | `☰`** (rimuovendo l'`Accordion` dal pannello principale).
  - Sostituire il `<Group grow>` a 5 card con una griglia compatta `SimpleGrid cols={{ base: 3, xs: 4 }}` o chip metriche su 2 righe pulite.
  - Centrare `PuzzleBoard` (`margin: "0 auto"`), ridimensionare il titolo turno a `fz="md"` e portare gli `ActionIcon` a `size="lg"`.

#### 5. Files (`src/components/files/*`)
- **File:** [`FilesPage.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/files/FilesPage.tsx), [`FileCard.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/files/FileCard.tsx), [`GamePreview.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/databases/GamePreview.tsx), [`Modals.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/files/Modals.tsx)
- **Problemi rilevati (codice + Xiaomi `03_files.png`):**
  - Header con titolo gigante desktop + pulsante `☰` flottante in alto a destra (e rail laterale in landscape).
  - **Difetto evidente su Xiaomi (`03_files.png`):** il bottone `Create Folder` va a capo **da solo** su una seconda riga sotto `Search` + `Create File`, sprecando spazio verticale!
  - I 5 chip filtro (`Game`, `Repertoire`, `Tournament`, `Puzzle`, `Other`) vanno su 2 righe; quando la cartella è vuota appare un grande rettangolo grigio vuoto senza messaggio né CTA ("Crea il tuo primo file").
  - Bordi esterni `borderWidth: 2` + padding doppi (`px="md"`) più pesanti rispetto ad `Analysis` (`1px`).
  - In `FileCard.tsx:70-78` i bottoni `Open` e `Edit` sono `ActionIcon size="sm"` (`22px`, troppo piccoli per il tocco).
  - In `GamePreview.tsx:66`, `<Group align="end" grow>` affianca **scacchiera e notazione** anche su smartphone portrait (360px -> ~140px ciascuna!).
  - Tutti e 3 i modali in `Modals.tsx` (`CreateModal`, `EditModal`, `CreateDirectoryModal`) mancano di `fullScreen={isMobile}` e usano `SimpleGrid cols={3}` che schiaccia le etichette.
- **Modifiche per omogeneità:**
  - Usare `<MobilePageHeader title={t("Files.Title")} />` (con pulsante Indietro a sinistra quando un file è selezionato in portrait, azioni `+ File` / `+ Folder` e `☰` inline).
  - Tenere `Search` + `+ File` + `+ Folder` su una singola riga `wrap="nowrap"` e rendere i 5 chip filtro una striscia orizzontale scrollabile (`flexWrap: "nowrap", overflowX: "auto"`).
  - Aggiungere uno stato vuoto pulito con CTA, rendere `GamePreview` verticale su portrait (scacchiera sopra, controlli/mosse sotto), e aggiungere `fullScreen={isMobile}` + `cols={{ base: 2, sm: 3 }}` ai 3 modali.

#### 6. Databases (`src/components/databases/*`)
- **File:** [`DatabasesPage.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/databases/DatabasesPage.tsx), [`DatabaseView.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/databases/DatabaseView.tsx), [`GameFilters.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/databases/GameFilters.tsx), [`GameTable.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/databases/GameTable.tsx), [`GridLayout.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/databases/GridLayout.tsx), [`ScoutfishQueryModal.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/databases/ScoutfishQueryModal.tsx), [`useGameCollection.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/databases/useGameCollection.tsx)
- **Problemi rilevati (codice + Xiaomi `04_databases.png`):**
  - Stesso header desktop + `☰` flottante (che in `DatabaseView` copre i titoli lunghi dei database).
  - Su Xiaomi (`04_databases.png`), l'apertura della lista DB rimane su skeleton per >1.5s perché `get_databases()` apre e legge i metadati DuckDB di un file da 10M partite sul momento.
  - In `DatabasesPage.tsx`: `PlayerMerger` (riga 695) mette 2 campi ricerca + bottone `Merge` su una sola riga (`<Group grow>` -> inutilizzabile su 360px); `ScrollArea h="100%"` dopo il bottone `Back` (righe 319-330) spinge i bottoni inferiori fuori viewport.
  - In `DatabaseView.tsx` / `GameFilters.tsx:334`: **6 dropdown filtro** dentro `<Group wrap="nowrap">` **senza `overflowX: "auto"`** -> sbordano fuori dallo schermo a destra!
  - In `GameTable.tsx:101-205`: **7 colonne + checkbox** su uno schermo da 360px; `onRowDoubleClick` è scomodo su touch.
  - In `GridLayout.tsx:19-27`: in portrait impila `search` + `table` + `preview` in uno stesso `Stack` scrollabile: toccare una partita aggiorna l'anteprima *fuori schermo sotto*, dando zero feedback visivo all'utente.
  - `ScoutfishQueryModal` (`size="80%"`) e i modali in `useGameCollection.tsx` mancano di `fullScreen={isMobile}` / `centered` e hanno stringhe inglesi hardcoded.
- **Modifiche per omogeneità:**
  - Usare `<MobilePageHeader>` sia in `DatabasesPage` sia in `DatabaseView` (con freccia Indietro verso `/databases` e `☰` inline).
  - In `DatabaseView`, usare una barra tab a icone + `☰` coerente con `Analysis` (`Games | Players | Tournaments`), abilitare `overflowX: "auto"` su `GameFilters`, ridurre le colonne visibili di `GameTable` su mobile (`White vs Black`, `Result`, `Date`), e trasformare `GridLayout` portrait in master-detail (tap su riga -> apre anteprima con pulsante Indietro).
  - Impilare `PlayerMerger` verticalmente su mobile, correggere il flex height della `ScrollArea` (`flex: 1, minHeight: 0`), aggiungere `fullScreen={isMobile}` a `ScoutfishQueryModal`.

#### 7. Engines (`src/components/engines/*`)
- **File:** [`EnginesPage.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/engines/EnginesPage.tsx), [`AddEngine.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/engines/AddEngine.tsx), [`HumanBotEnginesTab.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/engines/HumanBotEnginesTab.tsx), [`EngineForm.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/engines/EngineForm.tsx)
- **Problemi rilevati (codice + Xiaomi `05_engines.png`):**
  - Stesso header desktop + `☰` flottante e doppio bordo esterno `2px` (`05_engines.png`).
  - Le card mostrano all'utente il path tecnico interno `bundled:stockfish` / `bundled:lc0` anziché un badge pulito `"Bundled (ARM64)"`.
  - **Bug critico Android in [`AddEngine.tsx:99, 164-166`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/engines/AddEngine.tsx#L99) + [`HumanBotEnginesTab.tsx:35-36, 99-119`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/engines/HumanBotEnginesTab.tsx#L35-L36):** la tab `"Human Bots"` è visibile su Android ma scarica `lc0-v0.32.1-windows-cpu-openblas.zip` (`lc0.exe`!), completamente ineseguibile su Android; anche la tab `"Local"` (binari arbitrari) è bloccata da Android W^X/SELinux.
  - Nel dettaglio motore (`EnginesPage.tsx`): presenti controlli desktop-only (`SyzygyPath` directory picker con placeholder `/path/to/tb`, box immagine `5rem`, `Edit JSON` senza `fullScreen={isMobile}`) e stesso bug `ScrollArea h="100%"` dopo il bottone Back.
- **Modifiche per omogeneità:**
  - Usare `<MobilePageHeader title={t("Engines.Title")} />` (con Back nel dettaglio portrait e `+` / `☰` inline) e togliere il doppio contenitore con bordo `2px`.
  - Nascondere `HumanBotEnginesTab` e `Local` su Android (lasciando `Cloud` + eventuale vista informativa dei motori bundled inclusi).
  - Sostituire il sottotitolo `bundled:*` con un badge pulito (`Built-in`), nascondere `SyzygyPath` desktop su Android se non supportato, e applicare `fullScreen={isMobile}` a `JSONModal`.

#### 8. Accounts / User (`src/components/home/*`)
- **File:** [`AccountsPage.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/home/AccountsPage.tsx), [`AccountCards.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/home/AccountCards.tsx), [`PersonalCard.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/home/PersonalCard.tsx), [`OverviewPanel.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/home/PersonalCardPanels/OverviewPanel.tsx), [`RatingsPanel.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/home/PersonalCardPanels/RatingsPanel.tsx), [`OpeningsPanel.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/home/PersonalCardPanels/OpeningsPanel.tsx)
- **Problemi rilevati (codice + Xiaomi `02_accounts.png`):**
  - **Sovrapposizione grave verificata dal vivo (`02_accounts.png`):** la pagina non ha alcun header, quindi il pulsante `☰` flottante copre **esattamente sopra** il tasto rosso `✕` di eliminazione del primo giocatore (`GiuseppeSos`), rendendolo quasi impossibile da premere!
  - Le card account (`02_accounts.png`) non riempiono la larghezza dello schermo (lasciano ~20% di spazio vuoto a destra perché usano `<Group>` invece di `Stack`/`SimpleGrid`).
  - Gli `ActionIcon` di edit/delete (`AccountCards.tsx:109-142`) sono `size="sm"` (`22px`).
  - `RatingsPanel.tsx:128-140` inserisce **3 `Select` affiancati** in `<Group grow>` (~95px ciascuno su portrait); `PersonalCard.tsx:86-94` posiziona `FideInfo` con `pos="absolute" right={0}` rischiando collisione con il `<Select>` centrale.
  - **Link rotto in [`OpeningsPanel.tsx:60`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/home/PersonalCardPanels/OpeningsPanel.tsx#L60):** apre una tab Analysis impostando `"database"`, che è stato rimosso da `BoardAnalysis` e viene silenziosamente reindirizzato a `"engines"`.
- **Modifiche per omogeneità:**
  - Aggiungere `<MobilePageHeader title={t("SideBar.User")} />` con `☰` inline -> risolve immediatamente la sovrapposizione su `✕`.
  - Espandere le `AccountCard` a `100%` su mobile (`SimpleGrid cols={{ base: 1, sm: 2 }}`), alzare i bottoni Edit/Delete a `size="lg"`, impilare i selettori di `RatingsPanel`/`OverviewPanel` in `SimpleGrid cols={{ base: 1, xs: 2 }}`, e sistemare/rimuovere `OpeningsPanel -> database`.

#### 9. Settings (`src/components/settings/*`)
- **File:** [`SettingsPage.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/settings/SettingsPage.tsx), [`BoardSelect.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/settings/BoardSelect.tsx), [`PiecesSelect.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/settings/PiecesSelect.tsx), [`SoundSelect.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/settings/SoundSelect.tsx), [`ThemeButton.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/settings/ThemeButton.tsx), [`FontSizeSlider.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/settings/FontSizeSlider.tsx)
- **Problemi rilevati (codice + Xiaomi `07_settings_home.png` .. `10_settings_coach.png`):**
  - **Sovrapposizione grave verificata dal vivo (`07_settings_home.png`–`10_settings_coach.png`):** il pulsante `☰` flottante copre la parte destra della barra di ricerca `Search`!
  - **Tab attiva fuori vista (`09_settings_appearance.png`, `10_settings_coach.png`):** toccando o navigando verso una tab più a destra (`Appearance`, `Coach`), la `Tabs.List` orizzontale non fa auto-scroll per mostrarla e taglia a metà `"Anar..."`.
  - **In landscape mobile:** la `Tabs.List` verticale di Settings si affianca alla `SideBar` rail di `__root.tsx`, creando **due sidebar verticali affiancate** (~230px sprecati!).
  - **Impostazioni morte o desktop-only ancora visibili su Android:**
    - `Title Bar (Native / Custom)` visibile in `09_settings_appearance.png` (inutile su Android).
    - `default-panel-tab` (`SettingsPage.tsx:510-530`) offre `Database` e `Annotate` (rimossi!) invece di `Engines`, `Report`, `Info`, `Moves`.
    - `Preview board on hover` (`line 467`) e `Scroll through moves with mouse wheel` (`line 483`) non hanno senso su touch.
    - `Immersive Landscape Mode` (`line 1155`) è fuori dall'array `settings`, quindi non compare nella ricerca.
  - **Incoerenze nei controlli:** `BoardSelect` (`w="12rem"`, `withinPortal={false}`), `PiecesSelect` (`onMouseOver` desktop, `withinPortal={false}`), `SoundSelect` (`w="10rem"`, `withinPortal={true}`), `ThemeButton` senza `fullWidth={isMobile}` (al contrario di `UiModeToggle`), `FontSizeSlider` vicino al divisore inferiore (`09_settings_appearance.png`).
  - **Lingua mista (`07` e `10`):** sottotitoli italiani hardcoded anche in lingua inglese.
- **Modifiche per omogeneità:**
  - Mettere `Search` e `<LandscapeNavDrawer inline />` sulla **stessa riga `<Group wrap="nowrap">`** (zero sovrapposizioni!).
  - Su mobile (portrait e landscape), usare una barra superiore di tab compatta coerente con `Analysis` (icone + scroll automatico sulla tab attiva `scrollIntoView({ inline: "center" })`, senza seconda sidebar in landscape).
  - Nascondere su Android `Title Bar`, `preview-board`, `scroll-moves`; aggiornare `defaultPanelTab` a `engines | report | info | moves`; inserire `immersiveLandscape` tra le impostazioni ricercabili; uniformare `w={isMobile ? "100%" : "12rem"}` + `withinPortal={true}` sui selettori e `fullWidth={isMobile}` su `ThemeButton`; localizzare tutte le stringhe.

---

## 3. Parte 2 — Analisi Tecnica, Porting Android, Bug & Refusi di Codice

### 3.1 Matrice Riepilogativa per Severità

| Severità | # | Area | Problema Principale | File Chiave |
|---|---|---|---|---|
| **Critical** | C1 | Rust Concurrency | `DashMap` shard lock tenuto attraverso `.await` (deadlock in `kill_engines` + panic TOCTOU `.unwrap()`) | [`chess.rs:265-363`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/chess.rs#L265-L363), [`game.rs:687-858`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/game.rs#L687-L858) |
| **Critical** | C2 | Android Release | ProGuard/R8 rimuove `@JavascriptInterface` (`AndroidBridge`) in build release | [`proguard-rules.pro`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/gen/android/app/proguard-rules.pro#L1-L21), [`MainActivity.kt:52-80`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/gen/android/app/src/main/java/org/encroissant/app/MainActivity.kt#L52-L80) |
| **Critical** | C3 | Android Back UX | `__handleAndroidBack` ignora Modal/Drawer aperti, distrugge la tab attiva o chiude l'app, salta `ConfirmChangesModal` | [`__root.tsx:419-468`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/routes/__root.tsx#L419-L468) |
| **Critical** | C4 | Android SAF / FS | Fallimenti `content://` e `/data/local/tmp` in `vision.rs`, `game.rs`, `db/mod.rs`, `fs.rs` (`file_exists` cancella Recent Files SAF), `pgn.rs` (`delete_game`) | [`vision.rs:59`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/vision.rs#L59), [`game.rs:1146`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/game.rs#L1146), [`fs.rs:225`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/fs.rs#L225), [`pgn.rs:215`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/pgn.rs#L215) |
| **Critical** | C5 | Engine Lifecycle | Tutti e 4 i motori Android forzati a `loaded: true` (3× Lc0 + SF); chiusura tab da Drawer (`Sidebar.tsx`) e switch tab (`EvalListener`) non fermano i motori | [`androidEngines.ts`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/utils/androidEngines.ts#L4-L70), [`atoms.ts:153-171`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/state/atoms.ts#L153-L171), [`Sidebar.tsx:205-211`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/Sidebar.tsx#L205-L211) |
| **Critical** | C6 | Repo / Git | `src-tauri/gen/` è in `.gitignore`: tutto il codice Android nativo custom non è versionato | [`.gitignore:30`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/.gitignore#L30) |
| **High** | H1 | Android Startup | `MainActivity.extractBundledAssets()` copia ~64 MB **sincronamente sul main thread** in `onCreate()` (rischio ANR) senza swap atomico né versionamento | [`MainActivity.kt:20-50, 88`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/gen/android/app/src/main/java/org/encroissant/app/MainActivity.kt#L20-L50) |
| **High** | H2 | Rust DB / RAM | DuckDB senza `memory_limit`/`threads`/pool cap su Android + I/O bloccante su worker Tokio senza `spawn_blocking` | [`db/mod.rs:98-114`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/db/mod.rs#L98-L114), [`puzzle.rs:21-31`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/puzzle.rs#L21-L31) |
| **High** | H3 | Rust Engines | `kill_all_active_engines` non chiude `GameManager`; `BaseEngine.logs` cresce all'infinito; `analyze_game` non controlla cancel nel loop e ha `assert_eq!` panic | [`lib.rs:121-128`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/lib.rs#L121-L128), [`process.rs:79`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/engine/process.rs#L79), [`chess.rs:543-610`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/chess.rs#L543-L610) |
| **High** | H4 | Frontend Arch | Regressione Desktop in `AnalysisPanel.tsx:102` + >20 file orfani + `HumanBotEnginesTab` che scarica `lc0.exe` su Android + `enhancedTheme.css` `!important` | [`AnalysisPanel.tsx:102`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/panels/analysis/AnalysisPanel.tsx#L102), [`HumanBotEnginesTab.tsx:35`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/engines/HumanBotEnginesTab.tsx#L35), [`enhancedTheme.css:66`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/styles/enhancedTheme.css#L66) |
| **High** | H5 | Frontend RAM/Boot | Bundle JS monolitico (~4.9 MB, zero code splitting, 16 traduzioni + 250 bandiere SVG + TipTap orfano); `atomFamily` senza eviction; `getDocumentDir()` fallback `homeDir()` crasha su Android | [`vite.config.ts`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/vite.config.ts), [`atoms.ts:688`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/state/atoms.ts#L688), [`directories.ts:32-43`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/utils/directories.ts#L32-L43) |
| **High** | H6 | Rust OAuth & Sec | `oauth.rs` riutilizza porta/PKCE/CSRF, ha `.unwrap()` panic, non usa deep link mobile; `"csp": null` e scope FS `**` in `tauri.conf.json` | [`oauth.rs:31-130`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/oauth.rs#L31-L130), [`tauri.conf.json:93`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/tauri.conf.json#L93) |
| **Medium** | M1 | Build / Packaging | Nessun `[profile.release]`/`[profile.dev]` in `Cargo.toml` (`libapp_lib.so` debug = 1.21 GB/ABI); `sourcemap: "inline"` genera JS debug da 29.67 MB; `x86_64` privo di motori; 3 crate inutilizzati | [`Cargo.toml`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/Cargo.toml), [`vite.config.ts:113-114`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/vite.config.ts#L113-L114) |
| **Medium** | M2 | Rust Perf & Edge | `clock_interval` emette eventi ogni 100ms anche senza orologio; `sysinfo::System::new_all()` su Android; `opening.rs:61` panic `.expect`; `Sides::Any` SQL bug; `puzzle.rs:150` cancella DB legacy leggendo info | [`game.rs:1237`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/game.rs#L1237), [`lib.rs:354`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/lib.rs#L354), [`opening.rs:61`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/opening.rs#L61) |
| **Medium** | M3 | i18n & Lifecycle | 59 chiavi mancanti in `it-IT.json` + stringhe IT/EN hardcoded; `createMenu` invocato anche su Android; mutazione in-place in `NewTabHome.tsx`; listener leak in `App.tsx` | [`it-IT.json`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/translation/it-IT.json), [`App.tsx:237-304`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/App.tsx#L237-L304), [`NewTabHome.tsx:192`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/tabs/NewTabHome.tsx#L192) |
| **Low** | L1 | Hygiene & Tests | `println!`/`eprintln!` residui in Rust; ~150 MB di artefatti sporchi nella root del repo; test mancanti su `__handleAndroidBack`, cleanup motori e SAF | [`chess.rs:818`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/chess.rs#L818), [`db/mod.rs:831`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/db/mod.rs#L831) |

---

### 3.2 Backend Rust (`src-tauri/src/`, `Cargo.toml`, `capabilities/`)

1. **[Critical] Deadlock `DashMap` + TOCTOU `.unwrap()` ([`chess.rs:265-268, 346-363`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/chess.rs#L265-L363), [`game.rs:687-858`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/game.rs#L687-L858)):**
   - `get_mut(&key)` / `get(game_id)` tengono il lock sincrono dello shard `DashMap` mentre attendono `.lock().await` / `.write().await`. Quando `kill_engines` invia `quit`, il task lettore (`chess.rs:456`) chiama `state.engine_processes.remove(&key)` sullo stesso shard -> **deadlock**. Inoltre `chess.rs:346, 359` chiamano `.unwrap()` dopo uno `sleep(50ms)` -> **panic** se la chiave è stata rimossa nel frattempo.
   - **Fix:** estrarre `Arc::clone(&*guard)`, droppare la guardia `DashMap`, e solo dopo fare `.await`.

2. **[Critical] Percorsi Android SAF (`content://`) e `/data/local/tmp` ancora scoperti:**
   - [`game.rs:1039, 1125-1146`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/game.rs#L1125-L1146): `apply_opening_book` usa `NamedTempFile::new()?` (fallisce con `EACCES` su `/data/local/tmp`) e `File::open`/`PolyglotBook::load` diretti su `content://`. Usare `NamedTempFile::new_in(app.path().app_cache_dir()?)` + `crate::fs::open_readable_file`.
   - [`vision.rs:58-73`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/vision.rs#L58-L73): `recognize_chess_image` passa `content://` a `ImageReader::open(path)` -> fallisce sempre con `ENOENT`. Inoltre `static MODEL` (60 MB safetensors -> ~120 MB in RAM F32) non viene mai scaricato dopo l'uso.
   - [`db/mod.rs:299-307`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/db/mod.rs#L299-L307): `convert_pgn` apre `File::open(&file_path)` e deduce `.bz2`/`.zst` dall'estensione del path (che su `content://` non c'è -> rilevare dai magic bytes `BZh` / `0x28 0xB5 0x2F 0xFD`).
   - [`fs.rs:225-244`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/fs.rs#L225-L244): `file_exists` e `get_file_metadata` usano `std::path::Path::exists()`, restituendo sempre `false` per `content://` -> **`NewTabHome.tsx:127-137` cancella automaticamente tutti i file SAF da `recentFilesAtom`!**
   - [`pgn.rs:215-250`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/pgn.rs#L215-L250): `delete_game` su `content://` apre contemporaneamente FD in lettura e scrittura senza troncare e ignora l'errore di `set_len(end)` -> lascia byte spazzatura in fondo al PGN. Uniformare al pattern cache-tempfile di `write_game`.

3. **[High] DuckDB su Android (RAM, thread, `spawn_blocking`):**
   - [`db/mod.rs:98-114`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/db/mod.rs#L98-L114), [`puzzle.rs:21-31`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/puzzle.rs#L21-L31): nessun `memory_limit` (default DuckDB = 80% RAM), nessun limite `threads`, pool `r2d2` default a 10 connessioni. Su Android impostare `memory_limit = "256MB"`, `threads = "2"`, `max_size(2)`.
   - Comandi pesanti (`convert_pgn`, `get_games`, `export_to_pgn`, `compact_database`, estrazione archivi in `download_file`, `puzzle.rs`) eseguono I/O sincrono dentro `async fn` senza `tokio::task::spawn_blocking`, bloccando il runtime Tokio; `puzzle.rs` riapre una nuova connessione DuckDB a ogni singola query.

4. **[High] Ciclo di vita motori e memoria log:**
   - [`lib.rs:121-128`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/lib.rs#L121-L128): `kill_all_active_engines` chiude `engine_processes` ma dimentica i motori dentro `state.game_manager`.
   - [`chess.rs:144-148, 256-288`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/chess.rs#L256-L288): `kill_engines` fa `?` su `write_all(b"quit\n")`: se un processo è già morto (broken pipe), il ciclo si interrompe lasciando vivi tutti gli altri motori e le entry nella mappa; inoltre il filtro `starts_with(&tab)` può terminare motori di altre tab con prefisso comune.
   - [`chess.rs:543-610`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/chess.rs#L543-L610): `analyze_game` non controlla `cancel_flag` durante l'attesa delle righe UCI, perde cleanup di `analysis_cancel_flags`/`progress_state` in caso di errore, e ha un `assert_eq!` (riga 598) che può causare panic in produzione.
   - [`engine/process.rs:79, 135-141`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/engine/process.rs#L79): `BaseEngine.logs: Vec<EngineLog>` cresce **senza limite** per tutta la sessione -> usare un `VecDeque` limitato (es. 1.000 righe).

5. **[High] OAuth Lichess & Configurazione Sicurezza Tauri:**
   - [`oauth.rs:31-130`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/oauth.rs#L31-L130): riusa sempre la stessa porta/PKCE/CSRF dal boot (seconda chiamata fallisce il bind), fa `.unwrap()` su token exchange ed `emit`, e su Android `127.0.0.1` non riporta in primo piano l'app (serve deep link `encroissant://callback`).
   - [`tauri.conf.json:38, 54-60, 93`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/tauri.conf.json#L38-L93): `"csp": null` disattiva completamente la CSP; `assetProtocol.scope` e `fs`/`opener` hanno `**`; `aixchess.duckdb_extension` è nei resources globali anche su Android; [`capabilities/migrated.json`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/capabilities/migrated.json) è un residuo Tauri v1.

6. **[Medium] Profili Cargo, Dipendenze Inutilizzate e Bug Secondari Rust:**
   - [`Cargo.toml`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/Cargo.toml): mancano `[profile.release]` (`lto = "thin"`, `strip = true`, `codegen-units = 1`) e `[profile.dev.package."*"]` (attualmente `libapp_lib.so` debug pesa **1.21 GB** per ABI!).
   - Crate inutilizzati da rimuovere: `rayon`, `btoi`, `lazy-regex`; `lazy_static` + `once_cell` sostituibili con `std::sync::LazyLock`.
   - [`game.rs:1237, 1308-1337`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/game.rs#L1237): timer ogni **100ms** che emette `ClockUpdateEvent` anche in partite **senza orologio** (spreco CPU/batteria Android).
   - [`lib.rs:354-357`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/lib.rs#L354-L357): `memory_size()` chiama `sysinfo::System::new_all()` (scansiona processi/dischi/rete -> lento e genera denial SELinux su Android); usare `System::new_with_specifics(RefreshKind::new().with_memory())`.
   - [`opening.rs:61`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/opening.rs#L61): `.expect("opening without pgn")` va in **panic** su `"Starting Position"`, `"Empty Board"` e aperture FRC; `get_opening_from_setup` fa scan lineare `O(N)` per ogni semimossa invece di `HashMap`.
   - [`db/mod.rs:1, 246, 648-656, 867, 1227`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/db/mod.rs#L246): `load_aixchess_extension` non è gated con `not(android)` (warning compilatore) e `mod aix_udf` non è gated con `android` (1.285 righe compilate inutilmente su desktop); `get_player` è uno stub morto; `Sides::Any` SQL permette `p1 vs p1`; `delete_database` non rimuove `.wal`; `fs.rs:45` `.parse().unwrap()` panic su token e collisione `.download.tmp`; `puzzle.rs:150-154` cancella silenziosamente DB legacy leggendone le info.
   - **[Low]** 5 `println!`/`eprintln!` debug residui (`chess.rs:818`, `db/mod.rs:831`, `db/pgn.rs:375, 519`, `oauth.rs:98`).

---

### 3.3 Layer Nativo Android (`src-tauri/gen/android/` & `.gitignore`)

1. **[Critical] R8/ProGuard rompe `AndroidBridge` in Release ([`proguard-rules.pro`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/gen/android/app/proguard-rules.pro#L1-L21), [`build.gradle.kts:46-56`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/gen/android/app/build.gradle.kts#L46-L56)):**
   - Tutte le regole keep sono commentate: in build release R8 rimuoverà `setImmersive` e `getStatusBarHeightDp` in `MainActivity$AndroidBridge`.
   - **Fix immediato:**
     ```proguard
     -keepclassmembers class org.encroissant.app.MainActivity$AndroidBridge {
         @android.webkit.JavascriptInterface <methods>;
     }
     ```

2. **[Critical] `src-tauri/gen/` ignorata da Git ([`.gitignore:30`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/.gitignore#L30)):**
   - Tutto il codice nativo Android scritto finora (`MainActivity.kt`, `AndroidManifest.xml`, `build.gradle.kts`, `proguard-rules.pro`, `jniLibs/arm64-v8a/libstockfish.so`, `liblc0.so`, `maia_weights`) non è versionato e andrebbe perso con un clone pulito o `tauri android init`.
   - **Fix:** tracciare selettivamente i file custom Android (tramite eccezioni `!src-tauri/gen/android/...` in `.gitignore` mantenendo ignorati `build/`, `.gradle/`, `libapp_lib.so` e `assets/assets/`) oppure automatizzare la patch via script versionato.

3. **[High] `extractBundledAssets()` sincrono sul Main Thread ([`MainActivity.kt:20-50, 88`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/gen/android/app/src/main/java/org/encroissant/app/MainActivity.kt#L20-L50)):**
   - Copia ~64 MB (`vision/chessq-lite-v4.safetensors` 60.22 MB + `maia_weights` 3.65 MB) in `onCreate()` sul thread UI -> rischio freeze/ANR al primo avvio.
   - Il check `outFile.exists() && outFile.length() > 0L` accetta file troncati se l'app viene killata a metà copia e impedisce futuri aggiornamenti dei pesi.
   - **Fix:** spostare in background thread/coroutine, scrivere su `.tmp` + `renameTo` atomico, e confrontare un marker di versione (`BuildConfig.VERSION_CODE`).

4. **[High] Packaging APK & Emulatori `x86_64`:**
   - `libstockfish.so` (76.3 MB) e `liblc0.so` (20.4 MB) esistono solo per `arm64-v8a` (assenti in `x86_64`).
   - In debug, [`vite.config.ts:113-114`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/vite.config.ts#L113-L114) imposta `sourcemap: "inline"` -> il file `assets/assets/App-*.js` nell'APK debug esplode a **29.67 MB**, rallentando il parsing WebView.

5. **[Medium] Dettagli `MainActivity.kt`, `AndroidManifest.xml` e Gradle:**
   - `appWebView` non viene azzerato in `onDestroy()` (memory leak potenziale).
   - `getStatusBarHeightDp()` (`MainActivity.kt:68-74`) usa la reflection deprecata `getIdentifier("status_bar_height")` (non copre cutout più alti della status bar né l'inset inferiore della gesture bar -> passare a `ViewCompat.getRootWindowInsets` esponendo sia `top` sia `bottom`).
   - `AndroidManifest.xml:16`: aggiungere `density|fontScale` a `android:configChanges` per evitare la distruzione dell'Activity (e dei motori) al cambio font di sistema.
   - `build.gradle.kts`: rimuovere la dipendenza duplicata `lifecycle-process:2.10.0` (riga 82, già in `tauri.build.gradle.kts:4`) e aggiornare Java target da `VERSION_1_8` a `VERSION_17`.
   - `AndroidManifest.xml:13`: `android:allowNativeHeapPointerTagging="false"` resta necessario finché DuckDB non gestisce i puntatori taggati Scudo ARM64 su Android 15 (documentare con commento esplicito nel manifest).

---

### 3.4 Frontend Tecnico, Ciclo di Vita, Memoria, Bundle & i18n (`src/`)

1. **[Critical] Tasto Indietro Android (`__handleAndroidBack`) vs Modal/Drawer/Master-Detail ([`__root.tsx:419-468`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/routes/__root.tsx#L419-L468)):**
   - Se è aperto qualsiasi Mantine `Modal`, `Drawer`, `Popover` o `Menu` (es. `ImportModal`, `CoachSetupDialog`, `ReportModal`, `LandscapeNavDrawer`), premere Indietro **non chiude il modal**, ma chiude la scheda sottostante (uccidendo i motori) o esce dall'app!
   - Non verifica `dirty` (`ConfirmChangesModal`) e non pulisce `sessionStorage.removeItem(oldId)`.
   - Da `/databases/$databaseId` salta direttamente a `/` invece di tornare a `/databases`; nelle viste dettaglio portrait (`/files`, `/databases`, `/engines`) esce dalla pagina invece di tornare alla lista.
   - **Fix:** priorità gerarchica: (1) chiudi Modal/Drawer aperto (via stack handler o evento `Escape` sul dialog attivo), (2) torna da dettaglio a lista o da `/databases/$id` a `/databases`, (3) torna a `/` dalle pagine secondarie, (4) chiudi/sostituisci scheda tramite utility condivisa con check `dirty` + `sessionStorage` cleanup, (5) esci dall'app solo su singola `New Tab`.

2. **[Critical] Leak processi motori (`LandscapeNavDrawer`, `EvalListener`, `androidEngines`):**
   - [`Sidebar.tsx:205-211`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/Sidebar.tsx#L205-L211): chiudere una scheda dal menu laterale **non chiama `killEngines` né `abortGame`** -> Stockfish/Lc0 restano vivi in background!
   - [`EvalListener.tsx:139-256`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/boards/EvalListener.tsx#L139-L256): cambiando scheda su `BoardsPage` (`keepMounted={false}`), `EngineListener` si smonta ma non invia `stopEngine`/`killEngine` al backend Rust -> Stockfish continua a calcolare al 100% CPU sulla vecchia scheda!
   - [`androidEngines.ts`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/utils/androidEngines.ts#L4-L70) + [`atoms.ts:153-171`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/state/atoms.ts#L153-L171): tutti e 4 i motori bundled (`Stockfish`, `Maia 1100`, `Maia 1500`, `Maia 1900`) sono forzati a `loaded: true` ad ogni avvio. `AnalysisPanel` mobile li nasconde ma `EvalListener` li monta tutti e 4 (`enableAllAtom` può avviare 3× Lc0 + Stockfish contemporaneamente!).
   - **Fix:** estrarre una singola funzione `closeTabSafe` usata da `BoardsPage`, `LandscapeNavDrawer` e `__handleAndroidBack`; aggiungere cleanup `stopEngine` allo smontaggio di `EngineListener`; impostare `loaded: true` **solo** per `bundled-stockfish-android` (lasciando i 3 Maia a `loaded: false, enabled: false` — Coach e Play li leggono comunque da `enginesAtom`).

3. **[High] Regressione Desktop in `AnalysisPanel.tsx`:**
   - [`BoardAnalysis.tsx:378`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/boards/BoardAnalysis.tsx#L378) passa `<AnalysisPanel mode="engines" />` sia su mobile sia su desktop, e [`AnalysisPanel.tsx:102`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/panels/analysis/AnalysisPanel.tsx#L102) fa `if (isMobile || mode === "engines") return ...`. Risultato: le righe `156-337` (multi-engine, drag-and-drop, `EngineSelection`, `LogsPanel`) sono diventate **dead code irraggiungibile anche su desktop**. Decidere se ripristinarle solo su desktop (`if (isMobile)`) o rimuovere definitivamente il ramo morto.

4. **[High] `getDocumentDir()` rischio crash su Android ([`directories.ts:32-43`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/utils/directories.ts#L32-L43)):**
   - Se `documentDir()` fallisce su Android, il fallback chiama `homeDir()` che lancia `UnsupportedPlatform`, bloccando il root router loader (`App.tsx:90`). Su Android/iOS risolvere sotto `resolve(await appDataDir(), "files")`.

5. **[High] Memory Leak `atomFamily` & Bundle Monolitico (~4.9 MB):**
   - [`atoms.ts:688, 735`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/state/atoms.ts#L688): `bestMovesFamily` e `firstEngineWithLinesFamily` sono indicizzati per `{ fen, gameMoves }` senza mai chiamare `setShouldRemove` / `.remove()`: ogni mossa navigata alloca atomi permanenti in RAM. Anche le ~20 family per-tab non vengono pulite alla chiusura delle schede.
   - `dist/assets/App-*.js` pesa **4.13 MB** (+ `index-*.js` 747 KB): zero route splitting (`tanstackRouter({ autoCodeSplitting: true })` assente), tutte le 16 lingue JSON importate staticamente in [`src/index.tsx:7-22`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/index.tsx#L7-L22), `import * as Flags from "mantine-flagpack"` (`FideInfo.tsx:14`, `PersonalCard.tsx:16`) importa ~250 SVG di bandiere, `@mantine/tiptap` + `@tiptap/*` (~400 KB) sono ancora inclusi pur essendo orfani. Inoltre `vite` e `@vitejs/plugin-react` sono in `dependencies` anziché `devDependencies` in [`package.json:56, 88`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/package.json#L56).

6. **[Medium] Race condition, mutazioni, chiamate desktop su Android & i18n:**
   - [`App.tsx:237-244, 285-304`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/App.tsx#L237-L304): possibili listener leak se unmount avviene prima del resolve di `listen()`; `posthog.init()` eseguito anche con `telemetryEnabled === false` (`App.tsx:182-192`).
   - [`__root.tsx:376`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/routes/__root.tsx#L376): `createMenu(menuActions)` gira inutilmente anche su Android/iOS (disabilitare con `isMobile ? null : [...]`).
   - [`NewTabHome.tsx:192-269`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/tabs/NewTabHome.tsx#L192-L269): mutazione in-place di `tab.name` e `tab.type` dentro `setTabs`.
   - [`BoardControls.tsx:129-162`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/boards/BoardControls.tsx#L129-L162): `takeSnapshot` usa `document.querySelector(".cg-wrap")` (può catturare una board errata) e manca di `.catch()`.
   - [`ImportModal.tsx:168`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/tabs/ImportModal.tsx#L168): i PGN incollati creano file `import_<ts>.pgn` nella cache temporanea che non vengono mai eliminati alla chiusura della scheda; inoltre riga 116 chiama `readTextFile(file)` diretto su `content://`.
   - **i18n:** `en-US.json` ha **723 chiavi**, `it-IT.json` ne ha **673** (**59 chiavi mancanti**, inclusi `Errors.*`, `Settings.Keybinds.Actions.*`, `Home.Personal.*_zero`), più tutte le stringhe hardcoded in Coach UI, `SettingsPage`, `NewTabHome`, `BoardGame`, `Puzzles`, `ConfirmChangesModal`, `BoardControls`.

---

### 3.5 Elenco Completo Refusi, File Orfani e Artefatti Residui

#### File Sorgenti Orfani / Dead Code in `src/`
- **Cartella `src/components/panels/annotation/` (2 file):** `AnnotationPanel.tsx`, `AnnotationEditor.tsx` (0 import attivi; trascinano `@mantine/tiptap`, 6 pacchetti `@tiptap/*` e `@mantine/tiptap/styles.css` in `App.tsx:50`).
- **Cartella `src/components/panels/database/` (11 file):** `DatabasePanel.tsx`, `DatabaseLoader.tsx`, `GamesTable.tsx`, `NoDatabaseWarning.tsx`, `OpeningsTable.tsx`, `OpeningsTable.module.css`, `options/LichessOptionsPanel.tsx`, `options/LocalOptionsPanel.tsx`, `options/MastersOptionsPanel.tsx` (0 import runtime; spostare il solo tipo `LocalOptions` se la tab Database resta rimossa).
- **Sotto-componenti irraggiungibili di `AnalysisPanel`:** `src/components/panels/analysis/EngineSelection.tsx`, `src/components/panels/analysis/LogsPanel.tsx` (se si conferma la rimozione anche su desktop).
- **Navigazione mobile disattivata:** `BottomBar` in [`Sidebar.tsx:82-112`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/Sidebar.tsx#L82-L112) + `.bottomBar` in `Sidebar.module.css:39-73` + rami `showBottomFooter = false` in [`__root.tsx:479, 506-512, 552-556`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/routes/__root.tsx#L479) + ramo `isMobile` morto dentro `showTopTabsRow` in [`BoardsPage.tsx:240-358`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/tabs/BoardsPage.tsx#L240-L358).
- **Altri 5 file completamente orfani (0 import):**
  1. [`src/components/databases/SpeedBadge.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/databases/SpeedBadge.tsx)
  2. [`src/components/engines/EditEngine.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/engines/EditEngine.tsx)
  3. [`src/components/settings/SettingsNumberInput.tsx`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/settings/SettingsNumberInput.tsx)
  4. [`src/hooks/useGameTimer.ts`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/hooks/useGameTimer.ts)
  5. [`src/styles/theme.ts`](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/styles/theme.ts)
- **Import e props inutilizzati:** `IconFileText` in `BoardAnalysis.tsx:8`; `IconMessageCircle`/`IconSparkles`/`IconUserCheck`/`turn` in `CoachBubble.tsx:19-21, 47`; props `coaches`/`onUserPackImported` in `CoachSetupDialog.tsx:36, 48`; props `userAccuracy`/`coachAccuracy`/`keyMoments`/`evalSeries`/`onRetryMoment` in `CoachSummary.tsx:36-41`.
- **Asset audio duplicati:** `sound/` (38 file), `public/sound/` (38 duplicati) e `public/sounds/` (14 duplicati).

#### Artefatti Sporchi nella Root del Repository
- Binari/eseguibili pesanti non necessari nel repo: `en-croissant_0.16.1_x64-setup.exe` (105 MB), `aixchess.duckdb_extension` (47.4 MB), `En Croissant (Moddato).lnk`, `avvia_gioco.bat`, `scratch/`, `tsconfig.tsbuildinfo`.
- Numerosi file markdown di lavoro precedenti sparsi in root (`DEBUG_REPORT.md`, `implementation_plan.md`, `IMPLEMENTATION_REPORT.md`, `implementazione (2).md`, `implementazione-v1.md`, `piano_di_implementazione_en_croissant.md`, `en_croissant_restyling_plan.md`, `README_CUSTOM.md`, `COACH_MODE.md`).

---

### 3.6 Osservazioni da `logcat` & WebView su Xiaomi

Durante l'intera sessione di walkthrough live su Xiaomi (`d36dd792`, Android 15):
- **WebView JS Console / Unhandled Rejections:** `0` errori su tutte le route (`/`, `/accounts`, `/files`, `/databases`, `/engines`, `/settings`) e su tutte le modalità (`Play`, `Coach`, `Import`, `Analysis`).
- **Tasto Indietro `__handleAndroidBack()`:** testato con successo da `Play`, `Coach` e `Analysis` -> ritorno fluido a `Home` in un'unica mossa (`true`).
- **`logcat --pid=7114`:**
  - Nessun crash nativo, nessun errore DuckDB/Scudo TBI, nessun panic Rust.
  - Compaiono 5 warning SELinux `avc: denied { search } for name="/" dev="cgroup2"` su `tokio-rt-worker`: confermano la chiamata di `sysinfo` / rilevazione CPU/cgroup su Android 15 (mitigabile sostituendo `System::new_all()` con refresh solo memoria).
  - Rilevato caricamento skeleton prolungato (>1.5s) su `/databases` con `Lumbra's GigaBase.duckdb` (conferma l'utilità di cache metadati + `spawn_blocking` + limiti DuckDB).

---

## 4. Parte 3 — Piano di Intervento Proposto (Branch `restiling`)

Se approvi questo report, propongo di procedere ordinatamente creando prima il branch **`restiling`** (`git checkout -b restiling`) ed eseguendo i seguenti Work Package verificati con `tsc --noEmit`, `vitest`, `vite build`, build APK Android e test visivo su Xiaomi:

### WP-0 — Preparazione Branch & Sicurezza Git Android
- Creare branch `restiling` dallo stato attuale.
- Decidere il tracciamento Git selettivo dei file Android custom dentro `src-tauri/gen/android/` (`MainActivity.kt`, `AndroidManifest.xml`, `build.gradle.kts`, `proguard-rules.pro`).

### WP-1 — Stabilità Critica & Blocchi Release Android (Backend + Nativo + Lifecycle)
- Fix `DashMap` lock-across-`.await` + TOCTOU in `chess.rs` e `game.rs`; kill `GameManager` a uscita app; `VecDeque` limitato per `BaseEngine.logs`; stop timer 100ms senza orologio.
- Aggiungere regola `-keep` per `MainActivity$AndroidBridge` in `proguard-rules.pro`; spostare `extractBundledAssets()` fuori dal main thread con scrittura atomica + versionamento; esporre safe-area `top`/`bottom` da `WindowInsetsCompat`.
- Fix `__handleAndroidBack` per chiudere prima Modal/Drawer/dettaglio, poi navigazione, poi tab tramite utility condivisa `closeTabSafe` (usata anche in `LandscapeNavDrawer`), più cleanup `stopEngine` in `EvalListener` unmount.
- Impostare `loaded: true` solo su `bundled-stockfish-android` (lasciando Maia a `loaded: false`).
- Completare supporto SAF `content://` + `app_cache_dir()` in `vision.rs`, `game.rs`, `db/mod.rs` (`convert_pgn`), `fs.rs` (`file_exists`/`get_file_metadata`), `pgn.rs` (`delete_game`) e `directories.ts`.
- Configurare DuckDB `memory_limit`/`threads`/pool cap su Android + `spawn_blocking`.

### WP-2 — Unificazione Chrome Mobile & Fix `enhancedTheme.css`
- Rimuovere `☰` flottante (`showLandscapeMenu`) e sidebar rail landscape (`showLandscapeRail`) su mobile da `__root.tsx`.
- Creare componente condiviso `<MobilePageHeader>` (freccia Back opzionale + titolo/ricerca + azioni + `<LandscapeNavDrawer inline />`) con altezza uniforme, zero sovrapposizioni, touch target `>= 42px` e safe-area bottom su Drawer e Modal full-screen.
- Correggere `enhancedTheme.css` affinché i bottoni colorati (`red`, `yellow`, `orange`, `blue`) e i bottoni disabilitati mantengano i propri stili semantici e il tema `Light` resti integro.
- Rifinire il bordo continuo sotto `Tabs.List` + `☰` in `BoardAnalysis`.

### WP-3 — Omogeneizzazione Modalità Scacchiera (`Play`, `Coach`, `Puzzles` -> Stile `Analysis`)
- Abilitare `hidePaneSwitch={true}` per tutte e 4 le modalità in `BoardsPage.tsx` (eliminando il `SegmentedControl` mobile).
- **`Play` (`BoardGame`):** barra unica a icone (`Play | Info & Controls | Moves | ☰`), `BoardControls` orizzontale in `Info`, `Moves` full-width, `OpponentForm` sempre verticale su `isMobile`, rimozione `CoachBubble` da `settingUp` e `Engine Logs` da riga primaria mobile.
- **`Coach` (`BoardCoach`):** barra unica a icone (`Coach | Info & Controls | Moves | ☰`), `MoveControls` sotto `GameNotation` full-width, Blunder Guard ed `EngineNoticeOverlay` inline in `CoachPanel`, touch target `>= 38px`, bottoni bilanciati in `CoachSetupDialog`.
- **`Puzzles`:** barra unica a icone (`Puzzle | Settings | Moves | ☰`), rimozione `Accordion`, griglia statistiche compatta responsive, `PuzzleBoard` centrato.

### WP-4 — Omogeneizzazione Pagine Secondarie & Home (`Home`, `Accounts`, `Files`, `Databases`, `Engines`, `Settings`)
- Adottare `<MobilePageHeader>` su tutte le pagine (eliminando definitivamente gli overlap su `Accounts` e `Settings`).
- **`Home`:** card più compatte su mobile + `fullScreen={isMobile}` / `centered` su tutti i modali.
- **`Accounts`:** card full-width, selettori `RatingsPanel`/`OverviewPanel` impilati bene, rimozione link rotto `OpeningsPanel -> database`.
- **`Files`:** riga `Search + File + Folder` senza wrapping orfano, chip filtro scrollabili su 1 riga, stato vuoto con CTA, `GamePreview` verticale in portrait, modali full-screen.
- **`Databases`:** `GameFilters` scrollabile orizzontalmente, `GameTable` compatta su mobile, `GridLayout` master-detail in portrait, `PlayerMerger` impilato, `ScoutfishQueryModal` full-screen.
- **`Engines`:** nascondere `HumanBotEnginesTab` (`lc0.exe`) e `Local` su Android, badge `Built-in` al posto di `bundled:*`, fix scroll dettaglio, `JSONModal` full-screen.
- **`Settings`:** barra `Search` + `☰` inline, auto-scroll tab attiva, nessuna doppia sidebar in landscape, rimozione opzioni morte/desktop (`Title Bar`, `Database`/`Annotate`, `hover`, `wheel`), `defaultPanelTab` allineato a `engines/report/info/moves`, `ImmersiveLandscape` ricercabile, selettori uniformi.

### WP-5 — Pulizia Refusi, Bundle, i18n & Test
- Rimuovere file orfani (`BottomBar`, 5 file orfani, e — previa tua conferma su desktop — `AnnotationPanel` + TipTap / `DatabasePanel` / `EngineSelection` / `LogsPanel`), crate Rust inutilizzati (`rayon`, `btoi`, `lazy-regex`), `println!` residui e asset duplicati.
- Attivare profili `[profile.dev]` / `[profile.release]` in `Cargo.toml`, togliere `sourcemap: "inline"` in debug Android, abilitare TanStack Router code splitting + lazy i18n + eviction `atomFamily`.
- Internazionalizzare 100% di Coach UI / Settings / NewTabHome / Play / Puzzles e sincronizzare le 59 chiavi mancanti in `it-IT.json`.
- Aggiungere test Vitest per `__handleAndroidBack` (con Modal/Drawer), `closeTabSafe` e `androidEngines`.
