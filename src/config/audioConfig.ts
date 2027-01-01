/**
 * Audio configuration.
 *
 * Put your audio files in `public/assets/audio/` using the base names below.
 * The audio manager tries each extension in `extensions` in order, so
 * `Romantice_Happy_Birthday.mp3` (or .m4a / .ogg / .wav) will all work.
 *
 * Missing files never block the experience — the museum simply stays silent.
 */
export const audioConfig = {
  /** Relative path (no leading slash) so it works from any deploy sub-path. */
  basePath: "assets/audio/",
  extensions: ["mp3", "m4a", "ogg", "wav"],

  tracks: {
    /** Plays when the visitor enters the museum. */
    background: { name: "Romantic Happy Birthday (Arranged by Miranda Wong) Piano Cover", volume: 0.85, loop: true },
    /** Celebration song played cleanly on candle blow-out in the Birthday Celebration Room. */
    celebration: { name: "A_Gentle_Smile", url: "assets/audio/A_Gentle_Smile.mp3", volume: 0.9, loop: false },
  },

  /** Optional one-shot effect played when the cake celebration starts. */
  sfx: {
    celebrate: { name: "celebration-pop", volume: 0.8 },
  },

  loadTimeoutMs: 7000,
} as const;
