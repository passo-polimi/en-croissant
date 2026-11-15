# Piano di Implementazione: Restyling & Customizzazione "En Croissant" (Stile Chess.com)

## 1. Obiettivo del Progetto
Trasformare l'interfaccia grafica (UI/UX), gli asset sonori/visivi e l'esperienza di gioco/allenamento di **En Croissant** (client desktop open-source basato su Tauri + React/TypeScript) per avvicinarla all'estetica, alla fluidità e all'interattività di **Chess.com**, garantendo **al 100% la reversibilità** verso il tema e la configurazione originale ("Vanilla") tramite un selettore di temi/profili integrato e un sistema di backup sicuro.

---

## 2. Architettura e Reversibilità (Regola d'Oro)
Per evitare modifiche distruttive e consentire il ripristino istantaneo alla versione base:
1. **Branch Git Dedicato:** Tutte le modifiche devono avvenire su un branch separato (es. `feat/chesscom-overhaul`).
2. **Design Pattern "Theme/Skin Provider":** Non sovrascrivere direttamente i file originali di En Croissant. Creare una directory isolata (es. `src/themes/modern-chess/`) e gestire il passaggio tra `Classic (Default)` e `Modern Overhaul` tramite lo stato globale (Zustand/Jotai/Context già presenti nell'app).
3. **Asset Isolation:** I nuovi set di pezzi, scacchiere, suoni e avatar dei bot devono essere aggiunti come *opzioni aggiuntive* nei rispettivi registri/configurazioni, lasciando intatti quelli predefiniti.

---

## 3. Fasi di Implementazione per gli Agenti

### Fase 1: Analisi del Repository e Setup dell'Ambiente
* **Obiettivo:** Mappare la struttura del progetto En Croissant e preparare l'infrastruttura per i temi.
* **Task per gli Agenti:**
  1. Scansionare la root del progetto (`package.json`, `src-tauri/`, `src/`).
  2. Identificare lo stack frontend (React, Mantine UI / Tailwind / CSS Modules) e la gestione dello stato (es. Jotai atoms in `src/state/`).
  3. Individuare dove risiedono gli asset attuali (`public/pieces/`, `public/sounds/`, `src/styles/`).
  4. Creare un file di configurazione `src/config/uiMode.ts` che esponga un flag persistente `uiThemeMode: 'default' | 'enhanced'`.
  5. Aggiungere un toggle rapido nelle Impostazioni (`Settings -> Appearance`) chiamato **"Modalità Interfaccia: Base / Avanza (Restyling)"** per passare istantaneamente da una versione all'altra.

### Fase 2: Restyling Grafico (UI/UX & Micro-animazioni)
* **Obiettivo:** Rendere l'interfaccia più pulita, moderna, arrotondata e reattiva.
* **Task per gli Agenti:**
  1. **Palette & Tipografia:** Creare un override del tema Mantine/CSS attivo solo quando `uiThemeMode === 'enhanced'`. Introdurre bordi più arrotondati (`border-radius: 12px`), ombre morbide, contrasti più caldi (es. sfondi scuri tipo `#262421` / `#302E2B` e accenti verde brillante `#81B64C`).
  2. **Pulizia Layout:** Semplificare le barre laterali riducendo l'affollamento visivo; raggruppare i controlli secondari in menu a scomparsa o tab pulite.
  3. **Animazioni Scacchiera & Feedback:**
     * Migliorare la fluidità dello scorrimento dei pezzi (`transition` CSS / Framer Motion).
     * Aggiungere badge visivi diretti sulla casella di arrivo per la valutazione delle mosse (es. icone stile *Brillante `!!`*, *Ottima `!`*, *Errore grave `??`*) durante la Game Review.
     * Evidenziare con animazioni morbide l'ultima mossa effettuata e lo scacco al re.

### Fase 3: Integrazione Asset (Pezzi, Scacchiere e Suoni)
* **Obiettivo:** Aggiungere pacchetti grafici e sonori ad alta definizione ispirati agli standard moderni (stile Neo/Wood/Glass).
* **Task per gli Agenti:**
  1. **Set di Pezzi:** Creare `public/pieces/neo-modern/` contenente file `.svg` vettoriali puliti (dal Re al Pedone, bianchi e neri) e registrarli nella lista dei set disponibili senza rimuovere `cburnett` o `alpha`.
  2. **Temi Scacchiera:** Aggiungere nuovi preset colori (es. *Verde Torneo* `#EBECD0` / `#739552`, *Legno Classico*, *Ardesia*) nel selettore delle scacchiere.
  3. **Pacchetto Audio:** Creare `public/sounds/modern-pack/` con file `.mp3`/`.ogg` nitidi per: mossa standard, cattura, arrocco, scacco, promozione, inizio/fine partita. Collegare il pacchetto al selettore audio esistente.

### Fase 4: Bot con Personalità e Sistema "Coach Virtuale" Locale
* **Obiettivo:** Replicare l'esperienza di sfida contro personaggi/allenatori e la revisione guidata completamente offline.
* **Task per gli Agenti:**
  1. **Configurazione Motori Umani (Maia & Rodent IV):**
     * Predisporre uno script/downloader o una guida integrata nella sezione *Engines* per configurare **Maia Chess** (reti neurali 1100–1900 Elo) e **Rodent IV** (motore con file `.txt` di personalità).
  2. **Profili "Personaggi / Coach" (`src/config/botPersonas.ts`):**
     * Creare un file JSON/TS strutturato che associa a ciascun motore/personalità:
       * `id`, `nome`, `eloStimato`, `stileDiGioco` (es. Aggressivo, Solido, Posizionale, Principiante).
       * `avatarUrl` (illustrazioni vettoriali locali in `public/avatars/`).
       * `frasiContestuali`: array di battute in italiano per inizio partita, mossa brillante del giocatore, errore grave del giocatore, vittoria, sconfitta.
  3. **UI Sfida & Coach:**
     * Quando `uiThemeMode === 'enhanced'`, mostrare nella schermata di gioco contro CPU un riquadro con l'avatar del personaggio scelto e un fumetto dinamico che commenta l'andamento della partita in base alla valutazione del motore (delta centipawn).
     * Nella fase di analisi post-partita, tradurre le variazioni di valutazione in spiegazioni testuali comprensibili (es. *"Hai lasciato un pezzo indifeso"*, *"Ottima mossa di sviluppo"*).

### Fase 5: Testing, Build e Verifica di Reversibilità
* **Obiettivo:** Assicurarsi che l'app compili senza errori e che il ritorno alla versione base sia perfetto.
* **Task per gli Agenti:**
  1. Eseguire `pnpm build` / `cargo tauri build` (o i comandi equivalenti nel `package.json`) per verificare l'assenza di errori TypeScript o Rust.
  2. Testare il cambio runtime da `Enhanced` a `Default` e viceversa, verificando che nessun asset o layout si rompa.
  3. Documentare nel `README_CUSTOM.md` come aggiornare o ripristinare il repository.