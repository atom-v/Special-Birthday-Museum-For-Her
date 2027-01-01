/**
 * All visitor-facing copy lives here so it is easy to customise.
 */
export const messageConfig = {
  recipient: "Special Guest",
  museumTitle: "A Special 3D Memory Museum",
  welcomeSubtitle: "An Interactive 3D Gallery Experience",
  subtitle: "Crafted as an interactive 3D gallery demo",

  /** Final reveal (Favorite Gallery Room) */
  finalTitle: "Celebrating Cherished Moments!",
  finalMessage:
    "May every day be filled with warmth, wonderful memories, and endless reasons to smile.",

  /** Shown while / after the cake celebration plays */
  cakeTitle: "Make a Celebration Wish!",
  cakeMessage: "Make a wish — this entire 3D gallery is celebrating joyful moments today.",

  /** Large banner in the celebration room */
  banner: "INTERACTIVE 3D GALLERY",
  bannerName: "Memory Museum",

  /** Interaction prompts */
  prompts: {
    photo: "E — View Memory",
    cake: "E — Blow Out Candles & Celebrate",
    cakeRelight: "E — Relight Birthday Candles",
    cannon: "E — Launch Confetti Cannon",
    video: "E — Watch Showcase Video",
    final: "E — Read Special Message",
    gift: "E — Open Surprise Gift",
    giftOpened: "E — Read Celebration Wish",
    favoritePedestal: "E – Discover Favorite",
    favoriteFrame: "E – Discover Favorite",
    gramophone: "Press E to Listen",
    birthdayLetter: "E — Read Gallery Note",
  },

  /** Stationery letter triggered at the Celebration Photo Booth */
  birthdayLetter: {
    eyebrow: "A Warm Gallery Note",
    salutation: "Dear Visitor,",
    paragraphs: [
      "Welcome to this interactive 3D Memory Museum! ✨",
      "Every room in this virtual space was crafted to celebrate meaningful moments, quiet nostalgia, and the small joys that stay with us over time.",
      "Take your time wandering through each gallery—explore the framed highlights, light up the celebration room, listen to a melody on the vintage gramophone, and enjoy the atmosphere.",
      "Wishing you peaceful days ahead, bright new adventures, and countless reasons to smile along the way.",
    ],
    signature: "— Interactive 3D Gallery",
  },

  /** Special messages inside the interactive Celebration Room gift displays */
  giftMessages: {
    "gift-stage-left": {
      tag: "Surprise I · Golden Wishes",
      title: "Wishes Filled with Light",
      body: "May every morning greet you with warmth, gentle laughter, and reasons to feel deeply inspired.",
    },
    "gift-stage-right": {
      tag: "Surprise II · Sweet Memories",
      title: "Moments to Treasure",
      body: "Here is to every shared smile, every unforgettable day behind us, and all the bright chapters waiting ahead.",
    },
    "gift-lounge-left": {
      tag: "Surprise III · Pastel Dreams",
      title: "Shine Brightest Today",
      body: "Wishing you a year overflowing with joy, quiet peace, proud milestones, and dreams coming true one by one.",
    },
    "gift-lounge-right": {
      tag: "Surprise IV · Endless Smiles",
      title: "Celebrated & Cherished",
      body: "Today and always, may joy surround you like golden confetti and every wish you whisper find its way to you.",
    },
  },
} as const;
