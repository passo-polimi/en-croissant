# Allenamento con Coach (Coach Training Mode)

"Allenamento con Coach" è una nuova modalità interattiva integrata in En Croissant. Permette di disputare partite contro avversari bot con forza e stile calibrati, accompagnati da un coach virtuale dotato di personalità propria, commenti in tempo reale, suggerimenti graduali, protezione anti-svista e analisi riepilogativa finale.

L'implementazione è **100% originale**, eseguita localmente senza dipendere da servizi terzi o asset proprietari di Chess.com.

---

## 1. I Coach Disponibili

La modalità include **GothamChess** come coach di default più i 3 coach originali di En Croissant, oltre al supporto completo per importare/esportare pack personalizzati via UI:

| Coach | Titolo | Stile & Profilo | Range Elo | Repertorio Principale |
| :--- | :--- | :--- | :--- | :--- |
| **GothamChess** (`gothamchess`) | *The Internet's Chess Teacher* | Didattico-tattico, enfatico, ama strutture pratiche e tattiche chiare | 400 – 2400 | Vienna Game, London System, Scotch, Caro-Kann, King's Indian, Slav |
| **Aurelio** (`aurelio`) | *Il Maestro* | Posizionale, solido, predilige finali, pazienza e strutture pedonali solide | 800 – 2200 | Gioco Piano, Ruy Lopez, Difesa Slava |
| **Lampo** (`lampo`) | *Il Fulmine* | Aggressivo, tattico, ama sacrifici d'iniziativa, attacchi diretti e aperture aperte | 600 – 2000 | Gambetto di Re, Attacco Fegatello, Difesa Siciliana |
| **Professore** (`professore`) | *Il Professore* | Didattico, equilibrato, focus sui principi di sviluppo e spiegazioni chiare | 900 – 2100 | Partita Spagnola, Difesa Francese, Gambetto di Donna |

*Nota sui pack importabili*: Puoi importare altri coach (o crearne di nuovi con il pulsante **"Importa Coach JSON"** nel dialog di configurazione, o scaricando un template tramite **"Esporta Template JSON"**) salvandoli in `<AppDataDir>/coaches/*.json` con eventuali immagini avatar o audio locali nella stessa cartella.

---

## 2. Funzionalità Live Durante la Partita

- **Eval Bar Live senza Spoiler**: La barra laterale di valutazione (`EvalBar`) si aggiorna in tempo reale ad ogni mossa e anche durante la riflessione dell'analista Stockfish, ma **le frecce spoiler del motore restano nascoste** sulla scacchiera durante il gioco (attivabili/disattivabili a scelta tramite toggle dedicato o livello *Assistita*).
- **Valutazione Mossa con Simbolini Classici**: Ad ogni mossa vengono calcolati `winProbBefore`, `winProbAfter`, `bestUci`, eventuale sacrificio reale e `AnnotationHint` sulla casella di arrivo e nella notazione (`MoveCell`):
  - `!!` Brillante, `!` Grande Mossa, `★` Migliore, `✓` Eccellente/Buona, `📖` Teoria, `?!` Imprecisione, `?` Errore, `??` Svista Grave, `⊗` Occasione Mancata (Miss), `□` Mossa Forzata.
  - Il toggle **"Mostra tutti i simbolini"** consente di decidere se visualizzare anche `★`, `✓` e `📖` oltre alle annotazioni critiche.
- **Mostra Perché & Cosa Minaccia?**:
  - Dopo un'imprecisione, errore, svista o miss, il pulsante **"Mostra perché"** disegna sulla board una freccia **verde** per la mossa migliore alternativa e una **rossa** per la confutazione avversaria, accompagnate dalla variante PV in formato SAN leggibile.
  - Il pulsante **"Cosa minaccia?"** interroga l'analista sull'altra parte (usando la mossa nulla / `swapMove`) per evidenziare in rosso l'attacco più pericoloso dell'avversario.
- **Rollback & Riprova da Qui (Time-Travel Review)**:
  - Pulsante rapido **"Ritira"** per annullare l'ultimo turno completo.
  - Cliccando su qualsiasi mossa passata nella `GameNotation` o usando `MoveControls`, l'avversario bot si mette in pausa automatica e appare il banner **"Stai ispezionando una mossa precedente"** con il pulsante **"Riprova da qui"** (tronca la partita a quel punto e fa ripartire il gioco da lì) o **"Torna all'ultima mossa"**. Tutti i contatori e la precisione sono derivati in tempo reale dalla mainline senza drift dopo il rollback.
- **Scelta Motore Bot Avversario**: Nel setup iniziale puoi scegliere se usare Stockfish modulato sul profilo del coach oppure un motore umano locale installato come **Maia Chess** o **Rodent IV** per le mosse del bot, mantenendo Stockfish come analista dedicato per Eval Bar e simbolini.

---

## 3. Livelli di Assistenza

All'avvio di una partita è possibile scegliere tra tre modalità:

1. **Sfida (Challenge)**
   - Il coach osserva in silenzio durante il match.
   - Nessun suggerimento in partita e nessun takeback consentito.
   - Analisi approfondita, conteggio mosse e precisione nel report di fine partita.
2. **Amichevole (Friendly)**
   - Commenti e reazioni del coach mossa dopo mossa.
   - **Protezione Anti-Blunder (Blunder Guard)**: se l'utente gioca una svista grave che perde materiale netto o consente matto forzato, il coach interviene chiedendo se si desidera rigiocare la mossa o confermarla.
   - Ritiri mossa (Takeback) illimitati.
3. **Assistita (Assisted)**
   - Tutto ciò che è incluso in *Amichevole*.
   - **Suggerimenti progressivi a 3 livelli**:
     - *Livello 1 (Idea)*: spunto strategico o tattico senza rivelare la mossa esatta.
     - *Livello 2 (Cerchio)*: evidenziazione visiva della casella di partenza del pezzo migliore (target circle Chessground).
     - *Livello 3 (Freccia)*: freccia completa della mossa migliore calcolata dal motore (arrow Chessground).

---

## 4. Sintesi Vocale di Sistema (TTS)

Il coach supporta la riproduzione vocale dei commenti tramite `window.speechSynthesis`.
- **Locale e Privato**: Nessuna chiamata di rete, nessuna clonazione vocale; utilizza i sintetizzatori vocali già presenti nel sistema operativo (Windows, macOS, Linux).
- **Disattivato di Default**: Può essere attivato o disattivato in qualsiasi momento cliccando sull'icona dell'altoparlante nel pannello del coach.
- **Riconoscimento Lingua**: Seleziona automaticamente le voci di sistema corrispondenti alla lingua dell'applicazione (`it-IT` o `en-US`).

---

## 5. Riepilogo di Fine Partita (Coach Summary)

Al termine del match (matto, patta o abbandono), compare la finestra modale riepilogativa:
- **Precisione Comparata**: calcolo percentuale standard dell'accuratezza del giocatore e del coach.
- **Ripartizione Mosse**: conteggio delle mosse classificate (Brillante, Migliore, Eccellente, Buona, Libro, Imprecisione, Errore, Svista).
- **Momenti Chiave**: 1-3 momenti critici con la mossa giocata, la classificazione e la spiegazione tattica strutturata.
- **Commento Conclusivo**: frase finale del coach coerente con il risultato.
- **Pulsante "Analizza Partita"**: clona la partita con il relativo PGN e la apre istantaneamente nella scheda di analisi standard di En Croissant.

---

## 6. Come Creare un Pack Coach Personalizzato

È possibile aggiungere coach personalizzati inserendo file JSON nella directory:
```
<AppDataDir>/coaches/*.json
```
(Su Windows: `%APPDATA%\en-croissant\coaches\mio_coach.json`).

All'avvio, l'applicazione rileva e convalida automaticamente i file JSON tramite schema Zod (`coachPersonaSchema`).

### Esempio di Pack JSON: `valchiria.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "id": "valchiria",
  "displayName": "La Valchiria",
  "tagline": "L'attacco è la migliore difesa. Nessuna pietà per i pezzi sospesi!",
  "tags": ["iper-aggressivo", "tattico", "gambetti"],
  "accent": "#ef4444",
  "avatar": {
    "kind": "svg",
    "src": "valchiria"
  },
  "style": {
    "aggression": 0.95,
    "riskTaking": 0.85,
    "solidity": 0.20,
    "simplification": 0.30,
    "trickiness": 0.90,
    "tempo": 0.80,
    "consistency": 0.75
  },
  "elo": {
    "min": 1000,
    "max": 2400,
    "default": 1700
  },
  "openings": {
    "asWhite": ["e4", "e5", "f4"],
    "asBlack": {
      "e4": ["e4", "c5", "Nf3", "d6"]
    }
  },
  "voices": [
    {
      "lang": "it",
      "lines": {
        "game_start": [
          { "text": "Preparati! Sulla scacchiera non faccio prigionieri.", "mood": "happy" }
        ],
        "move_best": [
          { "text": "Notevole! Questa spinta mette davvero sotto pressione la mia posizione.", "mood": "proud" }
        ],
        "move_blunder": [
          { "text": "Un errore fatale! I miei pezzi sono pronti a colpire.", "mood": "surprised" }
        ],
        "idle": [
          { "text": "Il tempo scorre... troverai la via per sfondare?", "mood": "neutral" }
        ]
      }
    }
  ]
}
```

---

## 7. Architettura & Conformità Tecnica

- **Nessuna regressione sulla Board**: Rispetto rigoroso della proprietà di `transform` da parte di Chessground. Frecce e cerchi sono renderizzati unicamente tramite `drawable.autoShapes` nel tree store. Il drag, il pendolo WAAPI e l'highlight dello scacco funzionano fluidamente.
- **Backend-Zero (100% Frontend)**: Tutta la logica di intelligenza di gioco, campionamento softmax con tolleranza d'errore, classificazione delta win-prob e generazione spiegazioni è implementata in TypeScript puro e modulare nel frontend, riusando i comandi Tauri UCI (`getBestMoves`, `stopEngine`).
- **Nessun asset esterno o violazione di copyright**: Design dei personaggi originale, grafiche SVG native, codici colore Mantine e testi bilingui composti ex novo.
