# Guida al Restyling e Potenziamento "Chess.com Overhaul" per En Croissant

Questo documento illustra l'architettura, le novità e le modalità di utilizzo del restyling applicato ad **En Croissant**, sviluppato sul branch Git `feat/chesscom-overhaul`.

---

## 1. Principi Guida: Non Distruttività e Reversibilità Totale

L'intero intervento è stato progettato nel pieno rispetto del codebase originale:
- **Nessun asset originale sovrascritto o rimosso**: temi scacchiera, set di pezzi, suoni ed engine preesistenti sono intatti.
- **Selettore globale persistente (`uiThemeMode`)**:
  - `default` (**Base / Vanilla**): l'interfaccia, i colori, i margini e i comportamenti ritornano all'aspetto originale al 100%. Il Coach Virtuale scompare e lo stile Mantine/CSS standard viene ripristinato.
  - `enhanced` (**Avanzata / Restyling**): attiva l'estetica scura ergonomica ispirata a Chess.com, i badge animati, le micro-transizioni sulla scacchiera e il Coach Virtuale.
- **Posizione del selettore**: accessibile in qualsiasi momento da **Impostazioni (Settings) -> Aspetto (Appearance) -> Modalità Interfaccia**.

---

## 2. Nuove Funzionalità e Asset Introdotti

### A. Estetica & Tema Globale Chess.com
- **Palette Scura ad Alto Contrasto**:
  - Sfondo principale: `#262421`
  - Superfici/Pannelli: `#302E2B`
  - Accento interattivo e pulsanti: Verde Chess.com `#81B64C` (con hover `#97C85F`)
  - Bordo arrotondato uniforme a **12px** e ombreggiature soffuse.
- **Animazioni Scacchiera**:
  - Transizione fluida sui pezzi (`piece:not(.dragging) { transition: transform 0.18s cubic-bezier(0.2, 0, 0, 1); }`).
  - Evidenziazione ultima mossa con tono giallo pastello `#F5F682`.
  - Casella Re sotto scacco con sfumatura radiale e pulsazione d'allerta (`#e04040`).
- **Badge di Valutazione Mosse**:
  - Badge circolari dinamici (`!!`, `!`, `?`, `??`, `?!`, `!?`) posizionati nell'angolo superiore destro della casella con effetto rimbalzo morbido (*badge-pop*).
- **Fisica del Pendolo e Cardine Dinamico dei Pezzi (`usePendulumPhysics`)**:
  - Quando un pezzo viene afferrato con il mouse, il punto di presa relativo viene rilevato e impostato come cardine (*pivot point* / `transform-origin`).
  - Durante il movimento del cursore, un motore fisico basato su un oscillatore armonico smorzato calcola l'inerzia in tempo reale a 60/120fps: spostando il pezzo a destra, la base arretra a sinistra per inerzia; rallentando o fermando il cursore, il pezzo oscilla avanti e indietro prima di stabilizzarsi verticalmente come un vero pendolo fisico.
  - Al sollevamento con il mouse il pezzo riceve un leggero ingrandimento tattile (`scale: 1.12`) e una profonda ombra realistica (`drop-shadow`), simulando il sollevamento tridimensionale dal piano della scacchiera.
  - Può essere attivato o disattivato in qualsiasi momento in **Impostazioni -> Scacchiera -> Fisica del Pendolo per i Pezzi in Presa (Cardine)**.

### B. Nuovi Asset Grafici e Audio
Tutti i nuovi asset risiedono in cartelle dedicate e isolate:

1. **Set Pezzi "Neo Modern"** (`public/pieces/neo-modern/`):
   - 12 icone vettoriali SVG pulite, ad alto contrasto e ben visibili sia su schermi scuri che chiari.
   - Registrato in `src/components/settings/PiecesSelect.tsx` e collegato via `public/pieces/neo-modern.css`.
2. **Temi Scacchiera SVG**:
   - `tournament-green.svg` (`#EBECD0` / `#739552`) - Il classico verde da torneo stile Chess.com.
   - `classic-wood.svg` (`#E0C49F` / `#9C6A3C`) - Legno caldo naturale con venature sottili.
   - `slate-modern.svg` (`#CED4DA` / `#495057`) - Ardesia neutra ad alta leggibilità.
   - Registrati in `src/chessground/Chessground.tsx` e `src/components/settings/BoardSelect.tsx`.
3. **Pacchetto Effetti Sonori "Modern Pack"** (`sound/modern-pack/` e `public/sounds/modern-pack/`):
   - File generati in formato `.mp3` e `.ogg` con modeling acustico ad alta fedeltà:
     - `Move`: impatto secco e netto su legno.
     - `Capture`: impatto plastico e risonante con rimbalzo pezzo catturato.
     - `Check`: accordo d'allerta a campana/glockenspiel.
     - `Castle`: sequenza ritmica doppia di arrocco (Re + Torre).
     - `Promote`: nota trionfale ascendente.
     - `GameStart` e `GameEnd`: jingle acustici di inizio e conclusione match.
   - Registrato nel menu a tendina suoni (`src/components/settings/SoundSelect.tsx`).

---

## 3. Bot con Personalità & Coach Virtuale Locale

### A. Modulo `botPersonas` (`src/config/botPersonas.ts`)
Sono disponibili 4 personalità distinte, ciascuna con stile, avatar vettoriale (`public/avatars/`) e dialoghi in italiano:
- **Sofia (1100)**: avatar ragazza con sciarpa e berretto. Stile aggressivo e tattico ("*Attacco subito, non mi piace aspettare!*").
- **Marco (1500)**: avatar ragazzo con occhiali e camicia. Giocatore solido e posizionale ("*La strategia a lungo termine batte sempre la fretta.*").
- **Leonardo (1900)**: avatar maestro anziano con barba e cravatta. Giocatore profondo e implacabile ("*Nel finale ogni mossa deve essere precisa come un bisturi.*").
- **Coach Viktor (2200)**: avatar mentore con baffi e taccuino. Analista didattico e motivante ("*Trova la logica dietro ogni mossa.*").

### B. Componente "Fumetto Coach" (`src/components/coach/CoachBubble.tsx`)
- Integrato nella barra dell'analisi (`BoardAnalysis`) e durante le partite (`BoardGame`).
- Mostra il commento in tempo reale basato su:
  - Valutazione centipawn / matti fornita dal motore UCI (es. commenta se la posizione è equilibrata, in netto vantaggio per il Bianco o per il Nero).
  - Annotazioni di mossa (`Brillante`, `Ottima`, `Imprecisione`, `Errore grave`).
- È **minimizzabile** con un clic su `_` per non ingombrare la visuale di gioco e riapribile in qualsiasi momento.
- Permette di cambiare al volo l'avatar/personalità preferita direttamente dal selettore integrato.

### C. Tab "Motori Umani & Bot" (`HumanBotEnginesTab.tsx`)
Nel modale di aggiunta motore (**Impostazioni -> Motori -> Aggiungi Motore**), è stata aggiunta una 4ª scheda dedicata:
- **Maia Chess (1100 - 1900)**: istruzioni passo-passo per scaricare i pesi neurali di Maia (addestrati su milioni di partite umane Lichess) ed eseguirli su `lc0`.
- **Rodent IV**: istruzioni per impostare le personalità storiche e umane (`.personality` / file `.ini`).
- Pulsante rapido per aprire direttamente la cartella locale dei motori di En Croissant su Windows/macOS/Linux.

---

## 4. Come Personalizzare o Sostituire gli Asset

### Sostituzione dei Pezzi Scacchi
1. Accedi alla cartella `public/pieces/neo-modern/`.
2. I file sono denominati secondo la convenzione Lichess/Chessground:
   - `wP.svg`, `wN.svg`, `wB.svg`, `wR.svg`, `wQ.svg`, `wK.svg` (Bianco)
   - `bP.svg`, `bN.svg`, `bB.svg`, `bR.svg`, `bQ.svg`, `bK.svg` (Nero)
3. È possibile sovrascrivere o arricchire questi file con qualsiasi altro set SVG compatibile.

### Aggiunta o Modifica delle Scacchiere
1. I file SVG delle scacchiere si trovano in `public/board/`.
2. Per aggiungere una nuova scacchiera:
   - Inserisci il file SVG in `public/board/nuova-scacchiera.svg`.
   - Registra il nome e l'identificatore in `src/chessground/Chessground.tsx` (all'interno di `BOARD_COORDINATE_COLORS` e `boardImage()`).
   - Aggiungi l'opzione in `src/components/settings/BoardSelect.tsx`.

### Aggiunta di Nuove Personalità Bot
1. Inserisci il nuovo avatar vettoriale in `public/avatars/mio-avatar.svg`.
2. Apri `src/config/botPersonas.ts` e aggiungi un nuovo oggetto alla lista `BOT_PERSONAS` specificando `id`, `name`, `rating`, `avatar`, `style`, e le citazioni contestuali (`quotes`).

---

## 5. Gestione Git e Reversibilità

Il lavoro risiede sul branch dedicato `feat/chesscom-overhaul`.

### Per tornare immediatamente alla versione Vanilla:
Puoi semplicemente impostare la modalità su `Base (Vanilla)` nelle impostazioni dell'app, oppure via Git:
```bash
git checkout master
```

### Per fondere le modifiche nel branch principale:
```bash
git checkout master
git merge feat/chesscom-overhaul
```

---

## 6. Verifica e Test

Il progetto è stato validato con i controlli automatici:
- `pnpm build-vite` (`tsc --noEmit && vite build`): **0 errori di tipo**, bundle generato con successo.
- `pnpm test` (`vitest run`): **77 su 77 test unitari superati** (100% pass).
- `pnpm lint` (`tsc --noEmit && oxlint`): superato con successo.
