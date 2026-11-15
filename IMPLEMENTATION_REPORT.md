# Implementation Report: Allenamento con Coach (Coach Training Mode)

**Data**: 15 Novembre 2026  
**Repository**: `en-croissant` (Tauri + React + TypeScript + Mantine + Chessground)  
**Branch**: `feat/chesscom-overhaul`  

---

## 1. Obiettivo & Visione del Progetto

Aggiungere a En Croissant una nuova modalità di gioco e allenamento completa denominata **"Allenamento con Coach"**, ispirata alle funzionalità di "Play Coach" di chess.com ma progettata e implementata **100% da zero, in modo originale e locale**, rispettando rigorosi vincoli di proprietà intellettuale, integrità della scacchiera (Chessground) e architettura frontend-first.

---

## 2. Rispetto dei Vincoli Fondamentali

1. **Vincoli di Contenuto & Legalità**:
   - Zero asset grafici, audio, sprite o loghi proprietari.
   - Nessun testo, linea o algoritmo copiato da terzi.
   - Tre coach originali (*Aurelio - Il Maestro*, *Lampo - Il Fulmine*, *Professore - Il Professore*) con avatar SVG vettoriali procedurali originali, stili di gioco differenziati e battute bilingui (IT ed EN).
   - Voce opzionale basata unicamente su `window.speechSynthesis` locale di sistema (nessuna chiamata cloud, nessuna clonazione vocale).
   - Supporto per pack utente caricati localmente da file JSON (`appDataDir/coaches/*.json`) con validazione Zod.
2. **Frontend-First**:
   - Implementazione 100% nel frontend TypeScript/React.
   - Nessuna modifica necessaria al backend Rust in `src-tauri/`, riusando i comandi UCI standard `commands.getBestMoves` e `commands.stopEngine` con chiavi distinte `(tab, "coach_opponent")` e `(tab, "coach_analyst")`.
3. **Regola d'Oro sulla Scacchiera**:
   - Chessground possiede in via esclusiva il `transform` di `piece` e `square`.
   - Nessun elemento estraneo iniettato in `cg-board`.
   - Nessuna regola CSS o JS con selettori generici su `.piece` o `.square`.
   - Frecce e cerchi del coach renderizzati unicamente tramite le auto-shapes native (`drawable.autoShapes`) del tree store.
   - I fix precedenti (WAAPI `composite: 'add'` per il pendolo del drag e pulsazione `opacity/drop-shadow` per lo scacco) rimangono intatti e verificati.

---

## 3. Fasi Implementative

### Fase 0 — Discovery & Decisioni Architetturali
- Identificati i punti di aggancio in `src/utils/tabs.ts` (`tabSchema`), `src/components/tabs/BoardsPage.tsx` (dispatch Mosaic), `src/components/tabs/NewTabHome.tsx` (cards) e `src/components/boards/Board.tsx`.
- Definita l'architettura a doppio processo motore (`coach_opponent` e `coach_analyst`) gestiti tramite il backend Tauri esistente.

### Fase 1 — Foundation: Personas & State (`src/coach/personas/`, `src/coach/state/`)
- Definiti gli schemi Zod e tipi TypeScript in `types.ts` (`Mood`, `CommentaryEvent`, `AssistanceLevel`, `StyleProfile`, `VoicePack`, `CoachPersona`).
- Creati i 3 pack persona originali in `packs/` (`aurelio.ts`, `lampo.ts`, `professore.ts`).
- Creato `registry.ts` con caricatore di pack personalizzati e validatore.
- Creati gli atomi Jotai persistiti in `state/coach.ts`.
- Suite di test: `schema.test.ts` (8 test) e `registry.test.ts` (7 test). Commit: `188f463c`.

### Fase 2 — Opponent with Style (`src/coach/opponent/`)
- Creato modello sigmoide standard Lichess in `winProb.ts` per la conversione centipawns/mate in win-percentage (0..100).
- Creato `strength.ts` con mappatura Elo -> parametri motore (depth, movetime, multiPv), tolleranza di perdita winProb (`getMaxLossTolerance`), temperatura softmax (`getSoftmaxTemperature`) e ritardo umano (`calculateThinkingDelay`).
- Creato `opening.ts` (`getBookMove`) per la navigazione del repertorio d'apertura del coach.
- Creato `selectMove.ts` con estrazione feature stilistiche (catture, scacchi, solidità, semplificazioni, sacrifici) e campionamento softmax con RNG iniettabile.
- Creato hook `useCoachOpponent.ts`.
- Test: `selectMove.test.ts` (10 test) e gate simulation con 3 PGN validi e legali (`gateSimulation.test.ts`). Commit: `c6df5a4a`.

### Fase 3 — Analista & Suggeritore (`src/coach/analyst/`)
- Creato `classifyMove.ts`: calcolo delta win-percentage (`loss = winProbBefore - winProbAfter`), classificazione canonica (*book, forced, brilliant, best, excellent, good, inaccuracy, mistake, blunder*) e accuratezza della partita.
- Creato `explain.ts`: generatore di spiegazioni contestuali strutturate bilingue (*allows-mate, delivers-mate, hangs-piece, allows-capture, missed-tactic, weakens-king, gives-check, good-development, controlled-center, generic*).
- Creato `hints.ts`: 3 livelli di suggerimenti progressivi (Livello 1: Idea tematica; Livello 2: Cerchio paleBlue sulla casella di partenza; Livello 3: Freccia verde completa).
- Creato `useCoachAnalyst.ts`: analisi think-ahead con cancellazione rapida e invalidazione tramite `positionId`.
- Gate Fase 3: `classifyAndExplain.test.ts` con 16 posizioni FEN note testate. Commit: `e2052128`.

### Fase 4 — Commentatore & UI del Coach (`src/coach/commentary/`, `src/coach/ui/`)
- Creato `commentary/engine.ts`: motore di commenti con buffer anti-ripetizione circolare (8 turni), interpolazione template bilingue (`{coach}`, `{move}`, `{loss}`, `{best}`, ecc.) e selezione d'umore per coach.
- Creato `commentary/tts.ts`: controller di sintesi vocale di sistema locale.
- Creato `ui/CoachAvatar.tsx`: componente SVG reattivo con 6 espressioni (*neutral, happy, thinking, worried, surprised, proud*) e accessori per ciascun coach.
- Creato `ui/CoachPanel.tsx`: fumetto del coach, avatar reattivo, badge di pensiero, controlli interattivi (Suggerimento, Ritira, Abbandona, Toggle TTS).
- Creato `ui/CoachPicker.tsx`: griglia di selezione coach con indicatori di stile (aggressività, solidità, tattica) e range Elo.
- Creato `ui/CoachSetupDialog.tsx`: finestra modale di configurazione partita (coach, colore, livello di assistenza, slider Elo).
- Creato `ui/CoachSummary.tsx`: modale di fine partita con precisione comparata, conteggio mosse, momenti chiave, commento finale e pulsante "Analizza Partita".
- Test: `commentary.test.ts` (5 test). Commit: `dd929baa`.

### Fase 5 — Integrazione come Nuova Modalità (`src/coach/ui/BoardCoach.tsx`, `Tabs`, `Home`)
- Esteso `tabSchema` in `src/utils/tabs.ts` con il tipo `"coach"`.
- Aggiornato `src/components/tabs/BoardsPage.tsx` con dispatch al layout Mosaic per `BoardCoach`.
- Aggiornato `src/components/tabs/BoardTab.tsx` con icona dedicata `IconSparkles`.
- Aggiunta card "Allenamento con Coach" nella home `src/components/tabs/NewTabHome.tsx`.
- Aggiunte traduzioni complete in `src/translation/it-IT.json` e `src/translation/en-US.json`.
- Implementato `BoardCoach.tsx` con orchestrazione completa: board, blunder guard interattivo per la modalità Friendly, riavvolgimento takeback a 2 semimosse, transizione automatica all'analisi PGN. Commit: `ddb47ea1`.

### Fase 6 — Robustezza, Edge Cases & Performance
- Gestito il caso di assenza di motori con alert chiaro e fallback su mosse pseudo-casuali legali senza blocchi.
- Cancellazione pulita delle ricerche e dei processi motore su unmount della scheda o resize (`commands.stopEngine`).
- Verifica dell'integrità del transform su `cg-board`. Commit: `745faec3`.

### Fase 7 — Documentazione & Validazione
- Redatti `COACH_MODE.md` e `IMPLEMENTATION_REPORT.md`.

---

## 4. Risultati della Suite di Test

Tutti i test unitari passano regolarmente:
```
✓ src/coach/personas/__tests__/schema.test.ts (8 tests)
✓ src/coach/personas/__tests__/registry.test.ts (7 tests)
✓ src/coach/opponent/__tests__/selectMove.test.ts (10 tests)
✓ src/coach/opponent/__tests__/gateSimulation.test.ts (3 tests)
✓ src/coach/analyst/__tests__/classifyAndExplain.test.ts (16 tests)
✓ src/coach/commentary/__tests__/commentary.test.ts (5 tests)
✓ src/utils/tests/clock.test.ts (16 tests)
✓ src/utils/tests/score.test.ts (10 tests)
✓ src/utils/tests/markdown.test.tsx (3 tests)
✓ src/utils/tests/timeControl.test.ts (4 tests)
✓ src/utils/tests/chessops.test.ts (5 tests)
✓ src/utils/tests/chess.test.ts (8 tests)
✓ src/utils/tests/store.test.ts (29 tests)
✓ src/utils/tests/misc.test.ts (1 test)
✓ src/utils/tests/variation.test.ts (1 test)

Test Files  15 passed (15)
     Tests  126 passed (126)
```

Type-check e build di produzione Vite:
```
$ tsc --noEmit && vite build
✓ 9414 modules transformed.
dist/index.html                     0.91 kB
dist/assets/index-Cg5sm7vy.css    415.08 kB
dist/assets/index-CIU4f6WV.js   5,234.16 kB
✓ built in 5.43s (0 errors)
```

---

## 5. File Aggiunti e Modificati

### File Aggiunti:
- `COACH_MODE.md`
- `IMPLEMENTATION_REPORT.md`
- `src/coach/personas/types.ts`
- `src/coach/personas/registry.ts`
- `src/coach/personas/loadUserPacks.ts`
- `src/coach/personas/packs/aurelio.ts`
- `src/coach/personas/packs/lampo.ts`
- `src/coach/personas/packs/professore.ts`
- `src/coach/personas/__tests__/schema.test.ts`
- `src/coach/personas/__tests__/registry.test.ts`
- `src/coach/state/coach.ts`
- `src/coach/analyst/winProb.ts`
- `src/coach/analyst/classifyMove.ts`
- `src/coach/analyst/explain.ts`
- `src/coach/analyst/hints.ts`
- `src/coach/analyst/useCoachAnalyst.ts`
- `src/coach/analyst/__tests__/classifyAndExplain.test.ts`
- `src/coach/opponent/strength.ts`
- `src/coach/opponent/opening.ts`
- `src/coach/opponent/selectMove.ts`
- `src/coach/opponent/useCoachOpponent.ts`
- `src/coach/opponent/__tests__/selectMove.test.ts`
- `src/coach/opponent/__tests__/gateSimulation.test.ts`
- `src/coach/commentary/engine.ts`
- `src/coach/commentary/tts.ts`
- `src/coach/commentary/__tests__/commentary.test.ts`
- `src/coach/ui/CoachAvatar.tsx`
- `src/coach/ui/CoachPanel.tsx`
- `src/coach/ui/CoachPicker.tsx`
- `src/coach/ui/CoachSetupDialog.tsx`
- `src/coach/ui/CoachSummary.tsx`
- `src/coach/ui/BoardCoach.tsx`

### File Modificati:
- `src/utils/tabs.ts`
- `src/components/tabs/BoardsPage.tsx`
- `src/components/tabs/BoardTab.tsx`
- `src/components/tabs/NewTabHome.tsx`
- `src/translation/it-IT.json`
- `src/translation/en-US.json`
