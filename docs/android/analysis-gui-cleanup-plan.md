# Piano di Pulizia e Semplificazione GUI — Modalità Analisi e Revisione (Android)

**Riferimento UI analizzato:** Screenshot Xiaomi (`media_1796243569454_916ea043.jpg`)  
**Obiettivo:** Eliminare righe di tab duplicate, pulsanti e sottomenu ridondanti nella modalità Analisi/Revisione mobile, liberare spazio verticale per mosse e analisi, e rendere l'esperienza touch più pulita e diretta.

---

## Panoramica delle Modifiche Richieste

1. **Rimozione della prima riga con le tab aperte (`Coach | Analisi vs G... | + | ☰`)** e spostamento del **menu a panino (`☰`)** sulla stessa riga di **`Analysis | Moves`** come terza iconcina selezionabile a destra.
2. **Rimozione di `CoachBubble` (`GothamChess ELO 1400`)** dalla modalità Analisi/Revisione (resta attivo solo durante le partite vere e proprie in `BoardGame` / `BoardCoach`).
3. **Eliminazione del doppio livello di tab (`Analysis | Database | Annotate | Info` + `Engines | Report | Logs`)**:
   - Rimozione completa del tab **`Annotate`** e del sub-tab **`Logs`**.
   - Sostituzione del layer intermedio con una **singola barra piatta** direttamente sotto `Analysis | Moves | ☰`:
     **`Engines` | `Report` | `Database` | `Info`** (più `Practice` solo se il file è un repertorio).
4. **Semplificazione di `Engines`**: singolo spazio dedicato esclusivamente ad **avviare/spegnere Stockfish al massimo ELO** per i consigli sulla mossa migliore (niente multi-engine, niente card extra, niente drag handle, niente selettori superflui su mobile).
5. **Riordino `Moves` ↔ `Info`**:
   - Spostare la **colonna verticale di sinistra di `Moves`** (`BoardControls`: snapshot camera, play from here, clear drawings, edit position, **salva `.pgn`**, flip board) dentro la sezione **`Info`** (dove è tematicamente coerente).
   - Spostare i simboli dell'header di `Moves` (occhio nascondi mosse, vista tabella, commenti, varianti) **sotto alla scritta dell'apertura a sinistra** (o comunque integrati in modo compatto nella parte alta/sinistra liberando completamente la colonna laterale), dando **tutta la larghezza** alla sequenza delle mosse sottostanti.

---

## Piano di Implementazione Fase per Fase

### Fase 1 — Rimozione Barra Tab Aperte & Integrazione `☰` accanto a `Analysis | Moves`
**Target Files:**
- [src/components/tabs/BoardsPage.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/tabs/BoardsPage.tsx)
- [src/components/Sidebar.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/Sidebar.tsx)

**Modifiche:**
1. In `BoardsPage.tsx` (su mobile `isMobile`):
   - Rimuovere la riga superiore con le tab aperte (`showTopTabsRow` e `landscapeHeader` che duplicano la lista tab già presente nel drawer `☰`).
   - Quando `tab.type === "new"` in Landscape, mantenere un piccolo pulsante `☰` inline nell'angolo in alto a destra per aprire il drawer.
2. In `MobileBoardShell` (`BoardsPage.tsx`):
   - Affiancare al `SegmentedControl` (`Analysis | Moves`) una **terza iconcina selezionabile `☰`** (`ActionIcon` alta `36px`, stesso livello e stile del `SegmentedControl`) che apre il drawer con navigazione e lista schede (`+ New Tab` e cambio scheda).
   - Rimuovere la logica/stile di `landscapeHeader` sopra il `SegmentedControl`, guadagnando ~`40px` di altezza netta in verticale su tutta l'app mobile.

---

### Fase 2 — Rimozione `CoachBubble` dalla Modalità Analisi/Revisione
**Target Files:**
- [src/components/boards/BoardAnalysis.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/boards/BoardAnalysis.tsx)

**Modifiche:**
1. Rimuovere il componente `<CoachBubble ... />` e l'import/hook associato (`node` solo se usato per altro) da `BoardAnalysis.tsx`.
2. Verificare che `CoachBubble` rimanga invece regolarmente attivo in `BoardGame.tsx` e `BoardCoach.tsx` durante le partite reali.
3. Guadagno immediato in verticale su `Analysis`: ~`56px`–`64px` recuperati sopra i tab.

---

### Fase 3 — Appiattimento dei Sottomenu (`Engines | Report | Database | Info`) & Rimozione `Annotate` e `Logs`
**Target Files:**
- [src/components/boards/BoardAnalysis.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/boards/BoardAnalysis.tsx)
- [src/components/panels/analysis/AnalysisPanel.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/panels/analysis/AnalysisPanel.tsx)
- [src/state/atoms.ts](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/state/atoms.ts) (verifica valori default `currentTabSelectedAtom` / `currentAnalysisTabAtom`)

**Modifiche:**
1. Eliminare il layer di tab ridondante (`Analysis | Database | Annotate | Info`) e rimuovere **`Annotate`** (`AnnotationPanel`) e **`Logs`** (`LogsPanel`) su mobile (e/o in `BoardAnalysis`).
2. Creare un'unica barra piatta direttamente sotto `Analysis | Moves | ☰` con 4 tab chiare e compatte (più `Practice` solo per i repertori):
   - **`Engines`** (vista semplificata Stockfish Max ELO — vedi Fase 4)
   - **`Report`** (`ReportPanel`, invariato)
   - **`Database`** (`DatabasePanel`, invariato)
   - **`Info`** (`InfoPanel` + `BoardControls` — vedi Fase 5)
3. Aggiornare eventuali fallback di `currentTabSelectedAtom` (es. se era salvato su `"annotate"` o `"analysis"`, mappare a `"engines"`).

---

### Fase 4 — Semplificazione Sezione `Engines` (Solo Stockfish Max ELO On/Off + Best Move)
**Target Files:**
- [src/components/panels/analysis/AnalysisPanel.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/panels/analysis/AnalysisPanel.tsx)
- [src/components/panels/analysis/BestMoves.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/panels/analysis/BestMoves.tsx)
- [src/state/atoms.ts](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/state/atoms.ts) / [src/utils/engines.ts](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/utils/engines.ts)

**Modifiche:**
1. Su mobile (`isMobile`), sostituire la lista multi-motore con drag-and-drop, `EngineSummary`, `EngineSelection` popover e `Manage Engines` con un **singolo pannello pulito dedicato a Stockfish al massimo ELO**:
   - Individuare automaticamente il motore Stockfish disponibile (es. `bundled:stockfish` o il primo motore Stockfish caricato).
   - Assicurare che i parametri UCI su questo toggle usino la forza massima (`UCI_LimitStrength = false` / massimo ELO disponibile) e mostrino subito le linee di best move + frecce sulla scacchiera.
   - Offrire un **singolo controllo chiaro On/Off** (Play/Stop / Switch) + visualizzazione pulita della valutazione e delle migliori varianti (`BestMoves` semplificato senza icona `target`, `pin`, `drag grip` o configurazioni multi-engine ingombranti), mantenendo `TablebaseInfo` quando applicabile (<= 7/8 pezzi).

---

### Fase 5 — Spostamento `BoardControls` in `Info` & Nuovo Header Compatto di `Moves`
**Target Files:**
- [src/components/boards/BoardAnalysis.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/boards/BoardAnalysis.tsx)
- [src/components/boards/BoardControls.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/boards/BoardControls.tsx)
- [src/components/panels/info/InfoPanel.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/panels/info/InfoPanel.tsx)
- [src/components/common/GameNotation.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/common/GameNotation.tsx)

**Modifiche:**
1. **`BoardControls` dentro `InfoPanel`:**
   - Aggiungere a `BoardControls` una prop `layout?: "vertical" | "horizontal"` (o `compact`).
   - Rimuovere `controls={<BoardControls ... />}` da `<GameNotation />` in `BoardAnalysis.tsx` (su mobile), eliminando completamente la colonna verticale di sinistra che rubava larghezza alle mosse.
   - Inserire `<BoardControls layout="horizontal" ... />` in cima (o in una card dedicata) dentro `InfoPanel.tsx`, così **Salva PGN**, Snapshot, Modifica posizione, Gira scacchiera, Pulisci disegni e Gioca da qui si trovano nella sezione `Info`.
2. **Nuovo `NotationHeader` in `GameNotation.tsx` (vista `Moves`):**
   - Posizionare i controlli di visualizzazione notazione (occhio nascondi mosse, vista tabella, commenti, varianti) in una riga compatta **sotto al nome dell'apertura a sinistra** (invece che affiancati a destra a comprimere il titolo), lasciando al titolo dell'apertura tutta la larghezza e dando alla lista delle mosse sottostante il **100% della larghezza** del pannello (senza colonna laterale).

---

### Fase 6 — Verifica Finale & Test su Emulatore + Xiaomi
1. **Typecheck & Unit Test:** `pnpm exec tsc --noEmit`, `pnpm test -- --run`, `pnpm build-vite`.
2. **Verifica Visuale su LDPlayer (`emulator-5564`)**:
   - Catturare screenshot in Portrait e Landscape della schermata `Analysis` (`Engines`, `Report`, `Database`, `Info`) e `Moves`.
   - Verificare:
     - Assenza della prima riga di tab aperte.
     - Menu `☰` sulla stessa riga di `Analysis | Moves` e apertura corretta del drawer schede.
     - Assenza di `CoachBubble`, `Annotate` e `Logs`.
     - Pannello `Engines` con singolo toggle Stockfish Max ELO funzionante.
     - Sezione `Info` con pulsanti azioni (`Save PGN` funzionante!).
     - Sezione `Moves` a tutta larghezza con simboli sotto l'apertura a sinistra.
3. **Build finale `arm64`** e installazione su Xiaomi (`d36dd792`).
