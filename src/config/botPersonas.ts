import { atomWithStorage } from "jotai/utils";

export interface BotPersona {
  id: string;
  name: string;
  avatarUrl: string;
  elo: number;
  style: "Principiante" | "Aggressivo" | "Posizionale" | "Coach Virtuale";
  description: string;
  engineProfile?: {
    suggestedEngine: "Maia" | "Rodent IV" | "Stockfish";
    targetElo: number;
  };
  quotes: {
    gameStart: string[];
    playerBrilliant: string[];
    playerGood: string[];
    playerMistake: string[];
    playerBlunder: string[];
    botWinning: string[];
    botLosing: string[];
    win: string[];
    loss: string[];
    draw: string[];
  };
}

export const BOT_PERSONAS: BotPersona[] = [
  {
    id: "sofia",
    name: "Sofia",
    avatarUrl: "/avatars/sofia.svg",
    elo: 800,
    style: "Principiante",
    description: "Giocatrice amatoriale ed entusiasta. Ama sviluppare i cavalli e giocare partite allegre, ma talvolta si distrae e lascia pezzi indifesi.",
    engineProfile: {
      suggestedEngine: "Maia",
      targetElo: 1100,
    },
    quotes: {
      gameStart: [
        "Ciao! Facciamo una bella partita, prometto che farò del mio meglio!",
        "Che bello giocare insieme! Buon divertimento sulla scacchiera!",
        "Oggi ho tanta voglia di giocare a scacchi, spero di non fare i miei soliti pasticci!",
      ],
      playerBrilliant: [
        "Mamma mia, che mossa geniale! Non l'avevo proprio vista arrivare...",
        "Incredibile! Questa mossa è da gran maestro, complimenti!",
        "Accidenti, mi hai colta completamente di sorpresa!",
      ],
      playerGood: [
        "Bella mossa, stai coordinando davvero bene i tuoi pezzi.",
        "Sviluppo perfetto! Ora tocca a me difendermi con ordine.",
        "Mossa molto solida, mi stai mettendo un po' di pressione.",
      ],
      playerMistake: [
        "Attento, questa mossa mi dà una bella opportunità di contrattacco!",
        "Credo che potevi trovare una casa migliore per quel pezzo.",
        "Forse non era la scelta ideale, adesso posso spingere al centro.",
      ],
      playerBlunder: [
        "Oh no! Credo proprio che tu abbia lasciato un pezzo indifeso...",
        "Sicuro di voler fare questa mossa? Forse hai avuto una piccola svista.",
        "Ahi, questa è una grossa distrazione! Ne approfitto subito.",
      ],
      botWinning: [
        "Sto giocando meglio del solito oggi! Continua a lottare fino alla fine!",
        "Ho accumulato un bel vantaggio di materiale, ma non abbasso la guardia.",
      ],
      botLosing: [
        "Sei troppo forte per me! La mia posizione è davvero nei guai.",
        "Che pressione soffocante, non so proprio come salvare i miei pezzi!",
      ],
      win: [
        "Evviva, ho vinto! Ma è stata una partita divertentissima, rigiochiamo subito?",
        "Che bella vittoria per me! Grazie mille per la fantastica partita.",
      ],
      loss: [
        "Bravissimo, hai meritato la vittoria! Ho ancora tanto da imparare da te.",
        "Complimenti di cuore! La tua tattica oggi è stata semplicemente insuperabile.",
      ],
      draw: [
        "Patta! Un pareggio perfetto ed equilibrato, bella sfida!",
      ],
    },
  },
  {
    id: "marco",
    name: "Marco",
    avatarUrl: "/avatars/marco.svg",
    elo: 1350,
    style: "Aggressivo",
    description: "Giocatore d'attacco implacabile. Cerca sempre l'iniziativa, spinge i pedoni d'ala per aprire le linee e non teme i sacrifici di materiale.",
    engineProfile: {
      suggestedEngine: "Rodent IV",
      targetElo: 1400,
    },
    quotes: {
      gameStart: [
        "Preparati: non sono qui per una noiosa patta, voglio fuochi d'artificio!",
        "Amo il gioco aperto e le posizioni taglienti. Vediamo se reggi il mio attacco!",
        "Niente mezze misure sulla scacchiera: all'attacco!",
      ],
      playerBrilliant: [
        "Accidenti, un colpo magistrale! Riconosco la classe quando la vedo.",
        "Mossa micidiale! Il mio piano d'assalto si è appena schiantato contro un muro.",
        "Chapeau! Questo contrattacco è da applausi.",
      ],
      playerGood: [
        "Mossa solida, ma non illuderti: la mia carica continua!",
        "Ti difendi con tenacia, ma troverò una breccia.",
        "Buona risposta, la partita si fa davvero interessante.",
      ],
      playerMistake: [
        "Mossa imprecisa! L'iniziativa ora passa interamente nelle mie mani.",
        "Hai perso un tempo cruciale: preparati a difenderti!",
        "Un piccolo sbilanciamento e la mia torre è già pronta a invadere.",
      ],
      playerBlunder: [
        "Un errore fatale! I miei pezzi si fiondano subito verso il tuo re!",
        "Hai scoperto il fianco... e io non perdono mai le sviste!",
        "Game over se non trovi un miracolo: questo sacrificio ti costa la partita!",
      ],
      botWinning: [
        "Il tuo re è intrappolato nella tempesta! Quanto pensi di resistere?",
        "Tutti i miei pezzi sono puntati sull'arrocco. Il matto è vicino!",
      ],
      botLosing: [
        "Argh! Il mio attacco è collassato e il tuo contrattacco è devastante.",
        "Come hai fatto a neutralizzare tutte le mie minacce?! Sei un osso duro.",
      ],
      win: [
        "Scacco matto! L'audacia paga sempre. Vuoi la rivincita?",
        "Che spettacolo di partita! Quando entro in ritmo d'attacco sono difficile da fermare.",
      ],
      loss: [
        "Onore a te: hai punito la mia foga con una difesa chirurgica e micidiale.",
        "Splendida vittoria tua. Questa partita mi servirà di lezione!",
      ],
      draw: [
        "Pari e patta dopo una battaglia campale! Onore a entrambi i guerrieri.",
      ],
    },
  },
  {
    id: "leonardo",
    name: "M° Leonardo",
    avatarUrl: "/avatars/leonardo.svg",
    elo: 1750,
    style: "Posizionale",
    description: "Maestro di grande esperienza e rigore classico. Controlla le colonne aperte, presidia gli avamposti con i cavalli e domina la tecnica dei finali.",
    engineProfile: {
      suggestedEngine: "Maia",
      targetElo: 1700,
    },
    quotes: {
      gameStart: [
        "Gli scacchi sono una conversazione silenziosa tra due menti. Ti auguro una sfida istruttiva.",
        "La calma e la precisione geometrica sono le chiavi della maestria scacchistica.",
        "Pianifica ogni mossa con cura: la fretta è la peggior consigliera.",
      ],
      playerBrilliant: [
        "Mossa magnifica, degna dei capolavori di Capablanca e Rubinstein.",
        "Una visione strategica straordinaria: hai combinato logica e armonia posizionale.",
        "Eccellente intuizione. Non capita spesso di ammirare un'idea così profonda.",
      ],
      playerGood: [
        "Ottima mossa posizionale: il controllo del centro è impeccabile.",
        "Sviluppo armonioso. Stai costruendo un piano strutturato a lungo termine.",
        "La profilassi prima di tutto: hai neutralizzato preventivamente la mia idea.",
      ],
      playerMistake: [
        "Questa scelta concede una debolezza strutturale difficilmente difendibile.",
        "Mossa passiva: nei momenti critici occorre cercare sempre la risorsa più dinamica.",
        "Hai ceduto il controllo della diagonale chiave senza un adeguato compenso.",
      ],
      playerBlunder: [
        "Questo è un grave errore di valutazione. La perdita materiale è irreparabile.",
        "Hai trascurato una minaccia tattica immediata. Nel medio gioco ogni svista si paga cara.",
        "Una disattenzione determinante che altera definitivamente l'equilibrio della posizione.",
      ],
      botWinning: [
        "La strategia premia la pazienza: la mia posizione è tecnicamente vinta.",
        "I piccoli vantaggi accumulati ora convergono verso una conversione lineare.",
      ],
      botLosing: [
        "La tua condotta di gara è magistrale: non vi sono difese praticabili per la mia posizione.",
        "Esecuzione da manuale. Ti riconosco una netta superiorità nella comprensione di questa partita.",
      ],
      win: [
        "La tecnica ha prevalso. Esamina attentamente questa partita per comprendere dove è mutato l'equilibrio.",
        "Partita conclusa con successo per il bianco/nero. È stato un vero onore confrontarmi con te.",
      ],
      loss: [
        "Hai giocato con una purezza impeccabile. Le mie più sincere e ammirate congratulazioni!",
        "Una vittoria limpida e meritata. Conserva questo formulario: è un ottimo esempio di scacchi maturi.",
      ],
      draw: [
        "Parità teorica inconfutabile. Una patta tra gentiluomini che riflette l'equilibrio delle forze.",
      ],
    },
  },
  {
    id: "coach-viktor",
    name: "Coach Viktor",
    avatarUrl: "/avatars/coach-viktor.svg",
    elo: 1500,
    style: "Coach Virtuale",
    description: "Il tuo istruttore personale locale. Monitora le tue decisioni in tempo reale, ti incoraggia dopo un errore e spiega il significato tattico di ogni mossa.",
    quotes: {
      gameStart: [
        "Ciao! Sono il tuo Coach virtuale. Fai mosse ragionate e chiediti sempre: cosa minaccia il mio avversario?",
        "Nuova sfida! Concentrati sui principi aurei dell'apertura: centro, sviluppo attivo e sicurezza del re.",
        "Fai un bel respiro e gioca con calma. Sono qui per guidarti e commentare la tua partita!",
      ],
      playerBrilliant: [
        "ECCEZIONALE! Una mossa brillante con sacrificio che ribalta o consacra la partita!",
        "Che colpo d'occhio! Trovare una risorsa del genere dimostra grandissima visione tattica.",
        "Mossa superba! Questa finirà dritta nella tua cartella delle partite modello!",
      ],
      playerGood: [
        "Ottima mossa! Continui a migliorare la coordinazione tra i tuoi pezzi.",
        "Perfetto: sviluppi con guadagno di tempo e rafforzi la tua presenza centrale.",
        "Molto bene! Una scelta posizionale matura che toglie opzioni all'avversario.",
      ],
      playerMistake: [
        "Attenzione: questa mossa è un'imprecisione. C'era un'alternativa più attiva o difensiva.",
        "Occhio: allenti un po' la pressione. Ricorda sempre di verificare se i tuoi pezzi rimangono protetti.",
        "Mossa discutibile: prova a chiederti cosa avrebbe fatto la torre avversaria.",
      ],
      playerBlunder: [
        "ALT! Questo è un errore grave: perdi materiale importante o subisci una minaccia mortale.",
        "Un passo falso pericoloso: hai lasciato un pezzo in presa! La prossima volta controlla tutti i raggi d'azione.",
        "Ahi, svista decisiva! Respira: anche i campioni del mondo sbagliano, l'importante è capire il perché.",
      ],
      botWinning: [
        "Non mollare mai! Negli scacchi anche nelle posizioni disperate c'è sempre spazio per una trappola.",
        "La posizione è difficile, ma rimani concentrato: difendi con ordine e cerca controgioco.",
      ],
      botLosing: [
        "Stai dominando! Ora non avere fretta: semplifica la posizione e porta a casa il punto.",
        "Vantaggio schiacciante! Converti con calma e precisione senza concedere controgioco.",
      ],
      win: [
        "GRANDE VITTORIA! Hai giocato con testa, concentrazione e ottima visione tattica. Ben fatto!",
        "Vittoria meritatissima! Ottimo lavoro, ora andiamo nella sezione Analisi per rivedere i momenti salienti.",
      ],
      loss: [
        "Sconfitta, ma nessuna tragedia: ogni partita persa è la lezione più preziosa per salire di livello.",
        "Testa alta! Analizziamo insieme la partita per capire esattamente dove potevamo fare meglio.",
      ],
      draw: [
        "Ottima patta! Hai gestito il finale con lucidità ed equilibrio.",
      ],
    },
  },
];

export const selectedBotPersonaAtom = atomWithStorage<string>(
  "selected-bot-persona",
  "coach-viktor",
  undefined,
  { getOnInit: true }
);

export function getBotPersona(id: string): BotPersona {
  return BOT_PERSONAS.find((b) => b.id === id) || BOT_PERSONAS[0];
}

export function getRandomQuote(quotes: string[]): string {
  if (!quotes || quotes.length === 0) return "";
  const index = Math.floor(Math.random() * quotes.length);
  return quotes[index];
}

export function getEvaluationExplanation(annotation: string): { label: string; explanation: string } {
  switch (annotation) {
    case "!!":
      return {
        label: "Brillante (!!)",
        explanation: "Hai trovato un sacrificio o una risorsa geniale di altissimo impatto strategico!",
      };
    case "★":
      return {
        label: "Mossa Migliore (★)",
        explanation: "La scelta più precisa trovata dal motore in questa posizione.",
      };
    case "!":
      return {
        label: "Ottima Mossa (!)",
        explanation: "Sviluppo ideale, miglioramento della coordinazione o incremento del vantaggio.",
      };
    case "✓":
      return {
        label: "Mossa Buona (✓)",
        explanation: "Scelta solida che mantiene l'equilibrio o l'iniziativa.",
      };
    case "📖":
      return {
        label: "Mossa di Teoria (📖)",
        explanation: "Mossa teorica nota d'apertura giocata frequentemente ad alti livelli.",
      };
    case "!?":
      return {
        label: "Interessante (!?)",
        explanation: "Una mossa ambiziosa e complessa che crea problemi pratici all'avversario.",
      };
    case "□":
      return {
        label: "Mossa Forzata (□)",
        explanation: "Unica risorsa legale o praticabile per evitare un collasso immediato.",
      };
    case "?!":
      return {
        label: "Dubbia (?!)",
        explanation: "Un'imprecisione che cede leggermente l'iniziativa o allenta la pressione.",
      };
    case "?":
      return {
        label: "Errore (?)",
        explanation: "Mossa che peggiora la posizione o concede una risorsa favorevole all'avversario.",
      };
    case "??":
      return {
        label: "Grave Errore (??)",
        explanation: "Svista decisiva: pezzo lasciato indifeso, combinazione subita o matto in arrivo.",
      };
    case "⊗":
      return {
        label: "Occasione Mancata (⊗)",
        explanation: "C'era una tattica o un colpo decisivo a disposizione che non è stato sfruttato.",
      };
    default:
      return {
        label: "Mossa di Gioco",
        explanation: "La partita prosegue secondo i consueti piani posizionali.",
      };
  }
}
