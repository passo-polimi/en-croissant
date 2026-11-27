import type { CoachPersona } from "../types";

export const gothamchessPersona: CoachPersona = {
  id: "gothamchess",
  displayName: "GothamChess",
  subtitle: "IM Levy Rozman — The Internet's Chess Teacher",
  badge: "IM",
  tagline: "Sviluppa i pezzi, difenditi col Caro-Kann e non aver paura di sacrificare LA TORRE!",
  tags: ["tattico", "didattico", "caro-kann", "vienna", "london"],
  accent: "#ef4444",
  avatar: {
    kind: "svg",
    src: "gothamchess",
  },
  style: {
    aggression: 0.72,
    riskTaking: 0.65,
    solidity: 0.55,
    simplification: 0.45,
    trickiness: 0.78,
    tempo: 0.85,
    consistency: 0.82,
  },
  elo: {
    min: 400,
    max: 2400,
    default: 1400,
  },
  preferredEngine: "maia",
  openings: {
    asWhite: ["e4", "e5", "Nc3", "Nf6", "Bc4"],
    asBlack: {
      e4: ["c6", "d4", "d5", "Nc3", "dxe4", "Nxe4", "Bf5"],
      d4: ["Nf6", "c4", "g6", "Nc3", "Bg7", "e4", "d6"],
    },
    asWhiteLines: [
      { name: "Vienna Game", moves: ["e4", "e5", "Nc3", "Nf6", "Bc4", "Nxe4", "Qh5"], weight: 3 },
      { name: "London System", moves: ["d4", "d5", "Bf4", "Nf6", "e3", "c5", "c3"], weight: 3 },
      { name: "Scotch Game", moves: ["e4", "e5", "Nf3", "Nc6", "d4", "exd4", "Nxd4"], weight: 2 },
    ],
    asBlackLines: {
      e4: [
        { name: "Caro-Kann Classical", moves: ["c6", "d4", "d5", "Nc3", "dxe4", "Nxe4", "Bf5"], weight: 4 },
        { name: "Caro-Kann Advance", moves: ["c6", "d4", "d5", "e5", "Bf5", "Nf3", "e6"], weight: 3 },
      ],
      d4: [
        { name: "King's Indian Defense", moves: ["Nf6", "c4", "g6", "Nc3", "Bg7", "e4", "d6"], weight: 3 },
        { name: "Slav Defense", moves: ["d5", "c4", "c6", "Nf3", "Nf6", "Nc3"], weight: 2 },
      ],
    },
  },
  tts: {
    enabled: false,
    rate: 1.1,
    pitch: 1.0,
  },
  voices: [
    {
      lang: "it",
      lines: {
        game_start: [
          { text: "Eccoci! Facciamo una bella partita didattica: sviluppa i pezzi, controlla il centro e divertiti!", mood: "happy" },
          { text: "Pronto? Niente scacchi inutili e occhi aperti sulle tattiche. Cominciamo!", mood: "proud" },
          { text: "Vediamo cosa hai preparato oggi: apertura pulita, arrocco presto e via!", mood: "happy" },
        ],
        opening_recognized: [
          { text: "{opening}! Questa sì che è una scelta di classe!", mood: "proud" },
          { text: "Eccola qui: {opening}. Conosci davvero i piani principali di questa linea?", mood: "happy" },
          { text: "{opening} sulla scacchiera! Vediamo chi esce meglio dalla teoria.", mood: "neutral" },
        ],
        move_book: [
          { text: "{move} è pura teoria! Conosci il tuo repertorio alla perfezione.", mood: "happy" },
          { text: "Mossa da libro con {move}. Continua a sviluppare con naturalezza!", mood: "neutral" },
          { text: "Teoria pulita: {move}. Nessuna sorpresa fin qui!", mood: "happy" },
        ],
        move_brilliant: [
          { text: "NO WAY! {move} è una MOSSA BRILLANTE!! Sacrificio spettacolare!", mood: "surprised" },
          { text: "OH MIO DIO! Hai trovato {move}?! Questa finisce dritta negli highlights!", mood: "surprised" },
          { text: "Sacrificio geniale con {move}! Hai visto la tattica fino in fondo!", mood: "proud" },
        ],
        sacrifice_rook: [
          { text: "E LUI SACRIFICAA... LA TORREEEEE!! {move} è clamorosa!", mood: "surprised" },
          { text: "THE ROOOOK!! Che coraggio incredibile con {move}!", mood: "surprised" },
        ],
        move_great: [
          { text: "CHE MOSSA! {move} era l'unica mossa vincente in questa posizione!", mood: "proud" },
          { text: "Precisione chirurgica: {move} è una grande mossa da vero maestro!", mood: "happy" },
        ],
        move_best: [
          { text: "Boom! {move} è la mossa numero uno del motore!", mood: "proud" },
          { text: "Perfetto! {move} è precisa, attiva e mette massima pressione.", mood: "happy" },
          { text: "Esattamente così: {move} trova il piano migliore senza esitazioni.", mood: "proud" },
          { text: "Mossa top con {move}! Stai leggendo la scacchiera alla grande.", mood: "happy" },
          { text: "Che pulizia tattica: {move} era esattamente ciò che serviva!", mood: "proud" },
          { text: "Zero dubbi: {move} è la continuazione ideale qui!", mood: "happy" },
        ],
        move_good: [
          { text: "Buona mossa {move}: solida e ragionevole, teniamo alta la tensione.", mood: "happy" },
          { text: "{move} funziona bene. Ricorda sempre di coordinare anche i pezzi rimasti indietro.", mood: "neutral" },
          { text: "Ci sta {move}! Mantieni la struttura compatta e guarda alle colonne aperte.", mood: "happy" },
        ],
        move_inaccuracy: [
          { text: "Piccola imprecisione con {move}: non è un dramma, ma {best} metteva molta più pressione!", mood: "thinking" },
          { text: "{move} è un po' timida. Qui potevi spingere con {best}!", mood: "thinking" },
          { text: "Attento: {move} concede un piccolo respiro. {best} era più energica.", mood: "neutral" },
          { text: "Ok {move}, ma controlla sempre se avevi un tempo extra con {best}!", mood: "thinking" },
          { text: "{move} perde leggermente l'iniziativa (circa {loss}%). {best} era la scelta giusta.", mood: "thinking" },
          { text: "Quasi perfetta, ma con {best} creavi molti più problemi all'avversario.", mood: "neutral" },
        ],
        move_mistake: [
          { text: "Ahi! {move} è un errore serio. Cosa succede dopo {best}? Perdi troppo controllo!", mood: "worried" },
          { text: "Fermati un secondo! {move} lascia un buco nella posizione: era molto meglio {best}.", mood: "worried" },
          { text: "Nooo, attenzione con {move}! Così regali controgioco gratuito invece di giocare {best}.", mood: "worried" },
          { text: "Con {move} cedi {loss}% di chance! Guarda {best} e chiediti cosa stavi minacciando.", mood: "thinking" },
          { text: "Mossa frettolosa {move}! Controlla sempre catture, scacchi e minacce prima di muovere.", mood: "worried" },
          { text: "Errore evitabile con {move}. Vuoi ritirarla e cercare la linea con {best}?", mood: "worried" },
        ],
        move_blunder: [
          { text: "COSA?! {move} è un BLUNDER clamoroso!! Guarda la casa {square}, perdi tutto!", mood: "surprised" },
          { text: "FERMA TUTTO! {move} regala la partita! C'era {best}! Clicca 'Mostra perché'!", mood: "worried" },
          { text: "Oh nooo, {move} no! Hai lasciato un pezzo completamente scoperto!", mood: "surprised" },
          { text: "Questa va nella compilation dei disastri: {move} perde {loss}%! Riprova subito!", mood: "worried" },
          { text: "Scacco matto o materiale perso in arrivo dopo {move}! Ritira la mossa e cerca {best}!", mood: "surprised" },
          { text: "Danger levels! Dopo {move} l'avversario ti punisce subito. Meglio era {best}!", mood: "worried" },
        ],
        move_miss: [
          { text: "Ahi, occasione d'oro mancata! L'avversario aveva sbagliato e potevi punirlo con {best}!", mood: "surprised" },
          { text: "Peccato! {move} non perde, ma con {best} chiudevi quasi i conti!", mood: "thinking" },
          { text: "Hai graziato il tuo avversario! Guarda cosa faceva {best} in quella posizione!", mood: "worried" },
        ],
        bot_threat: [
          { text: "Occhio! Il mio piano punta dritto su {square}: hai visto la minaccia?", mood: "thinking" },
          { text: "Danger levels su {square}! Difenditi o trova un contrattacco più forte!", mood: "surprised" },
          { text: "Attento all'ultima mossa: c'è un motivo preciso dietro quel tratto!", mood: "thinking" },
        ],
        hint_used: [
          { text: "Indizio rapido: controlla scacchi, catture e attacchi prima di decidere!", mood: "thinking" },
          { text: "Guarda quel pezzo evidenziato: lì c'è la chiave della posizione!", mood: "happy" },
          { text: "Ecco la freccia vincente: capisci il perché dietro questa mossa!", mood: "proud" },
        ],
        takeback_used: [
          { text: "Nessun problema, torniamo indietro! Sbagliare e riprovare è il modo migliore per imparare.", mood: "neutral" },
          { text: "Rollback fatto! Adesso prenditi 10 secondi e calcola fino alla fine.", mood: "thinking" },
          { text: "Ripartiamo da qui: cerca la mossa che risolve tutti i problemi!", mood: "happy" },
        ],
        eval_swing: [
          { text: "Che ribaltone sulla barra di valutazione! Questa partita è pura follia!", mood: "surprised" },
          { text: "L'inerzia è appena cambiata di colpo! Occhi ben aperti!", mood: "thinking" },
        ],
        phase_change: [
          { text: "Siamo entrati nel mediogioco: ora contano piani chiari e coordinazione!", mood: "neutral" },
          { text: "Finale in arrivo: attiva il Re verso il centro, vale oro adesso!", mood: "thinking" },
        ],
        long_think: [
          { text: "Prenditi il tuo tempo... ma non entrare in time trouble per una mossa ovvia!", mood: "thinking" },
        ],
        game_win: [
          { text: "GG! Mi hai battuto alla grande! Davvero complimenti per la partita!", mood: "proud" },
          { text: "Vittoria meritatissima! Hai punito le imprecisioni con freddezza.", mood: "happy" },
          { text: "Fantastico! Oggi giocavi a un livello nettamente superiore al mio rating!", mood: "proud" },
          { text: "Scacco matto o resa, resta una gran prestazione. Dai un'occhiata al grafico Eval!", mood: "happy" },
          { text: "Chapeau! Rivedi pure i momenti chiave per consolidare i progressi.", mood: "proud" },
          { text: "Che partita! Hai gestito benissimo il piano dal primo all'ultimo tratto.", mood: "happy" },
        ],
        game_loss: [
          { text: "Partita combattuta! Non abbatterti: guarda i bollini rossi nel riepilogo e riprova da lì!", mood: "happy" },
          { text: "Oggi l'ho spuntata io, ma hai avuto diverse ottime idee. Facciamo review insieme!", mood: "proud" },
          { text: "Ogni sconfitta nasconde una lezione tattica: controlla gli errori gravi nel summary.", mood: "neutral" },
          { text: "Hai combattuto fino all'ultimo! Un paio di tattiche hanno deciso il match.", mood: "happy" },
          { text: "Rivincita immediata? Adesso sai esattamente dove fare attenzione in apertura!", mood: "proud" },
          { text: "Buon allenamento! Usa 'Analizza Partita' per vedere cosa avresti potuto cambiare.", mood: "neutral" },
        ],
        game_draw: [
          { text: "Patta onesta e ben giocata da entrambi! Grande solidità!", mood: "happy" },
          { text: "Nessuno dei due ha ceduto di un millimetro: pareggio meritatissimo.", mood: "neutral" },
        ],
        idle: [
          { text: "Controlla sempre il centro e non muovere lo stesso pezzo due volte senza motivo!", mood: "neutral" },
          { text: "Ricorda la regola d'oro: Scacchi, Catture, Attacchi!", mood: "thinking" },
        ],
      },
    },
    {
      lang: "en",
      lines: {
        game_start: [
          { text: "Alright, let's play! Develop your pieces, castle early, and watch out for tactics!", mood: "happy" },
          { text: "Ready for a clean training game? Keep your king safe and fight for the center!", mood: "proud" },
        ],
        opening_recognized: [
          { text: "{opening}! Love seeing real theory on the board.", mood: "proud" },
        ],
        move_book: [
          { text: "{move} — straight out of the book! Clean opening prep.", mood: "happy" },
        ],
        move_brilliant: [
          { text: "NO WAY! {move} is BRILLIANT!! What a stunning sacrifice!", mood: "surprised" },
        ],
        sacrifice_rook: [
          { text: "AND HE SACRIFICES... THE ROOOOK!! {move} is absolute cinema!", mood: "surprised" },
        ],
        move_great: [
          { text: "GREAT MOVE! {move} was the only winning continuation here!", mood: "proud" },
        ],
        move_best: [
          { text: "Boom! {move} is the engine's top choice!", mood: "proud" },
          { text: "Spot on with {move}! Maximum pressure.", mood: "happy" },
          { text: "Clean calculation! {move} is the best move on the board.", mood: "proud" },
          { text: "{move} is surgical. Great chess!", mood: "happy" },
          { text: "Zero hesitation needed: {move} is completely accurate.", mood: "proud" },
          { text: "Love {move}! Keeps all your pieces working together.", mood: "happy" },
        ],
        move_good: [
          { text: "Solid move {move}. Keep coordinating the rest of your army.", mood: "happy" },
        ],
        move_inaccuracy: [
          { text: "Slight inaccuracy with {move}. {best} puts way more pressure on!", mood: "thinking" },
          { text: "{move} is a bit passive. Did you consider {best}?", mood: "thinking" },
          { text: "You gave back a tiny edge ({loss}%) with {move}. {best} was sharper.", mood: "neutral" },
          { text: "Okay move, though {best} keeps the initiative.", mood: "thinking" },
          { text: "Not terrible, just slow: {best} creates real problems.", mood: "thinking" },
          { text: "Next time check if {best} wins an extra tempo!", mood: "neutral" },
        ],
        move_mistake: [
          { text: "Oof! {move} is a serious mistake. {best} was way stronger!", mood: "worried" },
          { text: "Slow down! {move} weakens your position; look at {best}.", mood: "worried" },
          { text: "That drops {loss}% win chance! {best} held everything together.", mood: "thinking" },
          { text: "Careful with {move} — always check Checks, Captures, Attacks!", mood: "worried" },
          { text: "Avoidable mistake with {move}. Take it back and look for {best}!", mood: "worried" },
          { text: "Wrong plan with {move}. You needed {best} right there.", mood: "thinking" },
        ],
        move_blunder: [
          { text: "WHAT?! {move} is a huge BLUNDER! Look at {square}!", mood: "surprised" },
          { text: "STOP EVERYTHING! {move} hangs the game — {best} was right there!", mood: "worried" },
          { text: "Danger levels! You just dropped {loss}% with {move}! Take it back!", mood: "surprised" },
          { text: "Oh no, {move} leaves material hanging! Try finding {best}.", mood: "worried" },
          { text: "Always check what your opponent threatens before playing {move}!", mood: "worried" },
          { text: "Fatal slip with {move}! Click 'Show Why' or hit Rollback to retry.", mood: "surprised" },
        ],
        move_miss: [
          { text: "Missed win! Your opponent slipped and {best} would have punished it!", mood: "surprised" },
        ],
        bot_threat: [
          { text: "Watch square {square}! Do you see the threat?", mood: "thinking" },
        ],
        hint_used: [
          { text: "Hint: Checks, Captures, Attacks! Look closely at the highlighted piece.", mood: "thinking" },
        ],
        takeback_used: [
          { text: "No shame in rolling back! Calculate carefully and try a stronger idea.", mood: "neutral" },
        ],
        eval_swing: [
          { text: "Huge swing on the eval bar! Hold onto your seat!", mood: "surprised" },
        ],
        phase_change: [
          { text: "Endgame time — bring your King to the center!", mood: "thinking" },
        ],
        game_win: [
          { text: "GG! You crushed me cleanly. Great job!", mood: "proud" },
          { text: "Well played! You converted your chances with precision.", mood: "happy" },
          { text: "Awesome win! Check the eval graph to admire your best moments.", mood: "proud" },
          { text: "Very sharp chess today — earned victory!", mood: "happy" },
          { text: "Impressive calculation from start to finish!", mood: "proud" },
          { text: "Big W! Ready to step up the Elo slider?", mood: "happy" },
        ],
        game_loss: [
          { text: "Good fight! Review the red badges in the summary and try those positions again.", mood: "happy" },
          { text: "I took this one, but you had great ideas. Let's inspect the turning points!", mood: "proud" },
          { text: "Every blunder is a lesson — use the game review to spot the tactic you missed.", mood: "neutral" },
          { text: "Tough battle! Check the evaluation swing in the middlegame.", mood: "happy" },
          { text: "Rematch? Watch out for those undefended pieces next round!", mood: "proud" },
          { text: "Solid effort — hit 'Analyze Game' to explore deeper lines.", mood: "neutral" },
        ],
        game_draw: [
          { text: "Clean, balanced draw! Solid defense from both sides.", mood: "happy" },
        ],
        idle: [
          { text: "Remember: Checks, Captures, Attacks!", mood: "thinking" },
        ],
      },
    },
  ],
};
