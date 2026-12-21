window.SITE = {
  id: "mori",
  name: "SOFT.SIGNAL // MORI'S",
  unlockCode: "1102", // serve anche per "ho dimenticato il PIN" del diario (uguale a SECRET_CODE in app_mori.js)
  birthday: { month: 4, day: 27 }, // mese 1-12 (4 = aprile)
  friendSince: "2005-04-27",

  // Colori base del sito (cambia questi per ogni persona/sito)
  colors: {
    pink: "#a98bec",
    pinkSoft: "#d9c8fb",
    green: "#22b3a0",
    shellBg: "#d9dcd6",
    panelBg: "#eceee9",
    ink: "#2a2147",
    borderDark: "#3b2f63"
  },

  // Alza "version" quando aggiorni: fa comparire il pallino "Novità"
  version: 7,
  changelog: [
    {
      v: 7,
      date: "14/12/2026",
      items: [
        "tolta la funzione offline e il messaggio in alto",
        "il sito chiede al telefono di non cancellare i tuoi dati anche se non lo apri per tanto",
        "icona del sito sulla schermata Home al posto dell'iniziale"
      ]
    },
    {
      v: 6,
      date: "10/12/2026",
      items: [
        "testo piccolo, normale o grande (impostazioni)",
        "i bottoni non lasciano più macchie di colore quando li tocchi",
        "backup completo: salva anche la wishlist items e i siti, e ti dice cosa ha salvato",
        "wishlist items: foto quadrata che ritagli tu, scheda ordinata e bottone indietro sempre visibile",
        "read-me riscritto con le info aggiornate"
      ]
    },
    {
      v: 5,
      date: "09/12/2026",
      items: [
        "backup completo: ora salva anche brani, gallerie, todo, buoni, bucket list e il resto",
        "salvataggio offline: scarica tutte le foto e gli mp3"
      ]
    },
    {
      v: 4,
      date: "07/12/2026",
      items: [
        "PIN separato per il diario",
        "nuovi temi, testo grande, meno animazioni e suoni on/off",
        "bottone 'scrivimi' su WhatsApp / Telegram",
        "salvataggio offline completo di foto e mp3",
        "link YouTube -> MP3 nella sezione suonerie"
      ]
    }
  ],

  // BACKUP: cosa finisce nel file json.
  // Regola: ogni chiave di localStorage che inizia con uno di questi prefissi viene salvata.
  // Se aggiungi sezioni nuove, usa sempre il prefisso "mori_" per le chiavi e finiscono nel backup da sole.
  // (impostazioni e PIN del diario li aggiunge già readme.js)
  // "moris_" = Style wishlist (la sua chiave e' moris_style_wishlist_v1, con una S in piu' rispetto a "mori_")
  storagePrefixes: ["mori_", "moris_", "nfc_", "francesca_sites_", "soft_signal_"],
  // database IndexedDB con le foto/mp3 aggiunti da te (deve combaciare con BLOB_DB_NAME in app_mori.js)
  dbNames: ["mori_blobs_v1"],

  // "Scrivimi" (senza server: apre wa.me o t.me con testo già pronto)
  contact: {
    whatsapp: "393519190662", // es. "393331234567" (senza +)
    defaultText: "ciao troia come stai"
  },

  // Endpoint opzionale per YouTube -> MP3 (es. funzione Vercel/Netlify o istanza Cobalt)
  // Deve accettare POST { url } e restituire il file audio (o { url: "https://..." })
  ytToMp3Endpoint: "",

  letter: {
    heading: "buon natale mori ⋆✴︎˚｡⋆,",
    paragraphs: [
      "questo spazio è tutto tuo: musica per staccare o concentrarti, gallerie foto, minigiochi, un diario privato e qualche strumento rapido per la quotidianità.",
      "spero che quest'anno tu potrai riscattarti!! ANDRAI IN GIAPPONE!!!",
      "buon natale! sii felice ♥"
    ],
    signature: "ti voglio bene, serena☆"
  },

  tracks: [
    {
      id: "song-1",
      title: "dance to this",
      artist: "troye sivan ft. ariana grande",
      src: "assets/audio/canzone1.mp3",
      cover: "assets/foto/cover1.jpg"
    }
  ],

  memories: [
    {
      id: "mem-1",
      title: "mare",
      date: "",
      thumb: "assets/foto/mare1.jpg",
      photos: [
        "assets/foto/mare1.jpg",
        "assets/foto/mare2.jpg",
        "assets/foto/mare3.jpg",
        "assets/foto/mare4.jpg",
        "assets/foto/mare5.jpg"
      ],
      description: "",
      trackId: "song-1"
    }
  ],

  fortunes: [
    "sei una cacona bakona",
    "anche se sei piena di difetti, ti amo lo stesso",
    "oggi sei bellissima, come sempre"
  ]
};
