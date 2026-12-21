import type { AppSettings, MemoryGallery, StyleConfig, Track } from '../types';

export const SITE_INFO = {
  id: 'mori',
  name: "SOFT.SIGNAL // MORI'S",
  unlockCode: '1102',
  birthday: { month: 4, day: 27 },
  friendSince: '2005-04-27',
  version: 8,
  mapsItalyLink: 'https://maps.app.goo.gl/ys9YyTHhyMTGGzjo8',
  mapsItalyEmbed:
    'https://www.google.com/maps/d/u/2/embed?mid=1xCEaxyusZXprX3tg1Ce0ZscNLjPbYjk&ehbc=2E312F',
  mapsJapanLink: 'https://maps.app.goo.gl/Z8WpcupBGokrsPoN8',
  mapsJapanEmbed:
    'https://www.google.com/maps/d/u/2/embed?mid=1EXKpzqMBNPKgYwg8gIV52kOlgmQVrnI&ehbc=2E312F',
};

export const STORAGE_KEYS = {
  tracks: 'mori_tracks_v2',
  coverOverrides: 'mori_cover_over_v1',
  galleries: 'mori_galleries_v2',
  pacBest: 'mori_pacman_best_v1',
  diary: 'nfc_private_diary_v1',
  diaryDraft: 'nfc_private_diary_draft_v1',
  diaryBlur: 'nfc_private_diary_blur_v1',
  cookie: 'mori_cookie_v2',
  todo: 'mori_todo_v2',
  sites: 'francesca_sites_v1',
  habits: 'soft_signal_habits_v1',
  habitLog: 'soft_signal_habit_log_v1',
  countdowns: 'soft_signal_countdowns_v1',
  wishlist: 'moris_items_wishlist_v1',
  style: 'soft_signal_style_v1',
  layout: 'soft_signal_home_layout_v1',
  pinSite: 'soft_signal_pin_v1',
  pinDiary: 'rm_diary_pin_v1',
  settings: 'rm_settings_v1',
  readmeSeen: 'rm_seen_v1',
  sessionUnlocked: 'mori_unlocked_session_v1',
};

export const DEFAULT_STYLE: StyleConfig = {
  ownerName: '',
  primaryColor: '#a98bec',
  secondaryColor: '#22b3a0',
  bgMode: 'image',
  bgRef: '',
  showPetGif: true,
  homeHeroColor: 'primary',
};

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'classico',
  size: 'normale',
  calm: false,
  sound: true,
};

export const DEFAULT_TRACKS: Track[] = [
  {
    id: 'song-1',
    title: 'dance to this',
    artist: 'troye sivan ft. ariana grande',
    src: 'assets/audio/canzone1.mp3',
    cover: 'assets/foto/cover1.jpg',
  },
];

export const DEFAULT_MEMORIES: MemoryGallery[] = [
  {
    id: 'mem-1',
    title: 'mare',
    date: '',
    thumb: 'assets/foto/mare1.jpg',
    photos: [
      'assets/foto/mare1.jpg',
      'assets/foto/mare2.jpg',
      'assets/foto/mare3.jpg',
      'assets/foto/mare4.jpg',
      'assets/foto/mare5.jpg',
    ],
    description: '',
    trackId: 'song-1',
    isDefault: true,
  },
];

export const FORTUNES = [
  'sei una cacona bakona',
  'anche se sei piena di difetti, ti amo lo stesso e sono contenta di essere me',
  'spero che oggi tu sia grata della giornata che stai vivendo anche se molto probabilmente farà schifo',
  "tratta bene i parents perché meritano rispetto, anche se sono dei rincoglioniti, tu aiutali senza essere troppo una 'so tutto io', abbi pazienza",
  'dedica almeno 5/10 minuti ai tuoi parents dai',
  'oggi sei bellissima, come sempre',
  'sei fortunata ad avere lorenzo e giulia, ricordatelo, non fare minchiate',
  'hai fatto cacca oggi?',
  'mangia il giusto amo, devi mantenerti!!!',
];

export const DIARY_MOODS = [
  'φ(*￣0￣) chill bro',
  '^_^ happy',
  '(´。＿。｀) overthinker',
  '(╬▔皿▔)╯ POWER',
  '(￣_￣|||) tired',
];

export const DIARY_PROMPTS = [
  'una cosa che oggi mi ha fatto sorridere...',
  'se potessi dire una cosa senza conseguenze, direi...',
  'oggi sono grata per...',
  "una cosa che sto rimandando e perché...",
  "la canzone che mi descrive oggi è...",
  'una persona a cui penso e cosa vorrei dirle...',
  'cosa mi farebbe stare meglio adesso?',
  'una piccola vittoria di oggi...',
  'una paura che ho e cosa direbbe la me di tra un anno...',
  'il momento migliore della giornata è stato...',
  'una cosa che voglio fare prima della fine del mese...',
  "oggi mi sono sentita... perché...",
];

export const HABIT_SUGGESTIONS = [
  { name: 'drink water', emoji: '(￣▽￣)ノ' },
  { name: 'read', emoji: '(｀・ω・´)' },
  { name: 'move / sport', emoji: '(ง•̀•́)ง' },
  { name: 'skincare', emoji: '(◕‿◕)' },
  { name: 'meditate', emoji: '( ˘▾˘)' },
  { name: 'write in diary', emoji: '(✎·_·)' },
  { name: 'sleep before 11pm', emoji: '(∪｡∪)zzz' },
  { name: 'no social 1h', emoji: '(¬_¬)' },
  { name: '3 things grateful', emoji: 'q(≧▽≦q)' },
  { name: 'walk outside', emoji: '(〜￣▽￣)〜' },
];

export const COUNTDOWN_SUGGESTIONS = [
  { title: 'birthday', emoji: '(* ^ ω ^)' },
  { title: 'trip', emoji: '(≧∇≦)/' },
  { title: 'exam', emoji: '(；一_一)' },
  { title: 'anniversary', emoji: '(♥ω♥*)' },
  { title: 'school start', emoji: '(•̀ᴗ•́)و' },
  { title: 'concert', emoji: '(ﾉ◕ヮ◕)ﾉ*:･ﾟ' },
  { title: 'special event', emoji: 'q(≧▽≦q)' },
  { title: 'end of chapter', emoji: '(｡•́︿•̀｡)' },
];

export const CHANGELOG = [
  {
    v: 8,
    date: '21/12/2026',
    items: [
      'pac-man anni ’80 rifatto: parte solo premendo PLAY al centro, countdown 3-2-1, musica originale ed effetti waka-waka',
      'pou classico in 4 stanze e giochi extra originali (GALAGA, PEGGLE, BLOCK BLASTER)',
      'diario originale con scotch in alto, preferite, privacy e foto',
      'bottone stella solido e ben visibile + dock rapido integrato e layout mobile più arioso',
    ],
  },
  {
    v: 7,
    date: '14/12/2026',
    items: [
      'il sito chiede al telefono di non cancellare i tuoi dati anche se non lo apri per tanto',
      'icona del sito sulla schermata Home',
    ],
  },
  {
    v: 6,
    date: '10/12/2026',
    items: [
      'testo piccolo, normale o grande (impostazioni)',
      'backup completo: salva anche wishlist items, siti, foto e brani',
    ],
  },
];

export const EGG_MESSAGES = {
  led: 'hai trovato il segreto n.1 ✦ sei la più fica di tutte <3.',
  title: 'segreto n.2 ★ sei la persona più incredibile del mondo, ricordatelo!! ( ˘ ³˘)♥',
};

export const LETTER_PARAGRAPHS = [
  'questo spazio è tutto tuo: musica per staccare o concentrarti, gallerie foto, minigiochi, un diario privato e qualche strumento rapido per la quotidianità.',
  "spero che quest'anno tu potrai riscattarti!! ANDRAI IN GIAPPONE!!! AIUTO!!!! TROPPO HAPPY!! spero che ti cambierà la vita come hai sempre immaginato e desiderato!!!",
  'non ti fare mettere i piedi in testa da degli uomini inutili!!!!',
  'buon natale! sii felice',
];

export const ASCII_ART = `⠀⠀⠀⠀⠀⠀⠀⠀⢀⡠⣄⠤⣦⣀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⢠⢖⡽⣒⠳⡍⡞⠱⠟⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⣴⣫⢏⣞⠒⠉⠉⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⢀⡴⢧⣳⠊⠁⠀⠀⢀⣠⠤⣴⢶⡦⣤⣄⣀⠀⠀⠀⠀⠀
⠀⣮⣽⡋⠁⠀⠀⢠⡞⣽⣎⠿⠘⠃⠛⡶⢭⣟⢿⣄⠀⠀⠀
⣸⣷⡳⠀⠀⠀⣸⣯⣟⠃⠈⠀⠀⠀⠀⠀⠀⠈⠿⣞⣿⡄⠀
⣿⣾⡗⠀⠀⣰⣿⣳⠃⠀⢀⣴⣿⣿⣷⣶⣄⠀⠀⠹⣯⣿⡀
⣿⣿⡇⠀⠀⣿⣿⣿⠂⠀⢸⣿⣿⠛⠻⣿⣿⡀⠀⠀⣿⣿⣇
⢿⣿⣇⠀⠀⢘⣿⣿⡆⠀⠀⠈⠀⠀⢀⣿⣿⠟⠀⠀⣿⣿⡿
⠸⣿⣿⣆⠀⠀⠻⣿⣿⣷⣦⣤⣠⣴⣿⣿⡿⠁⠀⢰⣿⣿⡇
⠀⠹⣿⣿⣦⡀⠀⠈⠛⠿⢿⣿⣿⠿⠿⠋⠁⠀⣰⣿⣿⠗⠀
⠀⠀⠙⢿⣿⣿⣦⣄⡀⠀⠀⠀⠀⠀⠀⣀⣤⣾⣿⣿⠏⠀⠀
⠀⠀⠀⠀⠙⠿⣿⣿⣿⣿⣷⣶⣶⣿⣿⣿⣿⡿⠟⠁⠀⠀⠀`;
