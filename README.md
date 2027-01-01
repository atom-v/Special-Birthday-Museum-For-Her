# A Special 3D Memory Museum — Interactive 3D Gallery

A first-person 3D interactive memory museum built with React, Three.js, React Three Fiber, and Tailwind CSS. Walk smoothly through six connected rooms in the browser, view framed memories, celebrate at a rotating multi-tier cake with synchronized audio, open interactive gift boxes and a popup stationery note, watch a showcase video, and listen to a persistent vintage gramophone playlist.

> **Live Demo:** [https://birthday-museum1.netlify.app](https://birthday-museum1.netlify.app)  
> **Demo Passcode:** `1234`  
> **First-person view only:** The camera acts as the visitor's eyes with a deterministic circle-vs-box/circle collision cylinder (`CollisionWorld.ts`), smooth head-bob (optional), and zero avatar model.

---

## Features

### Connected 3D Rooms
1. **Entrance Hall** — Welcome sign above the gallery archway, grand decorative entrance doors, columns, floral stands, chandeliers, and pastel balloons.
2. **Memory Gallery** — Main exhibition hall with **10 interactive framed photographs** (`sample-01.jpg` – `sample-10.jpg`), central benches, pillars, streamers, and overhead chandeliers.
3. **Special Memories Room** — Intimate carpeted gallery with **6 interactive framed photographs** (`sample-21.jpg` – `sample-26.jpg`), loveseats, corner lanterns, and bunting garlands.
4. **Birthday Celebration Room** — Centerpiece celebration hall featuring:
   - **Rotating Cake & Synced Audio:** A 3D multi-tier cake with 7 candles on a raised stage (`BirthdayCake.tsx`). Blowing out the candles launches confetti cannons, bursts sparkles and hearts, spins the cake smoothly, and plays `A_Gentle_Smile.mp3` while preserving the background music loop position. You can also relight the candles afterward.
   - **Popup Stationery Letter (Photo Booth):** East-wall Celebration Photo Booth (`CelebrationPhotoBooth`) opens an interactive parchment stationery letter (`BirthdayLetterModal`).
   - **Interactive Gift Displays & Confetti Cannons:** Four openable surprise gift stations with animated hinged lids and four interactive pink-and-gold confetti cannons around the cake stage.
   - **Welcome Easel:** Floor-standing wooden easel displaying `sample-welcome.jpg`.
5. **Musical Room** — Vintage Music Lounge featuring an interactive **3D Antique Brass & Mahogany Gramophone** (`VintageGramophone.tsx`) with spinning vinyl, animated tonearm, horn visualizer, Louis-XV armchairs, mounted wall vinyls, and a **3-track sample playlist**:
   - **Sample Melody 1** (`sample-track-1.mp3`)
   - **Sample Melody 2** (`sample-track-2.mp3`)
   - **Sample Melody 3** (`sample-track-3.mp3`)
   - **Persistent Background Playback:** Closing the gramophone modal keeps the active track playing seamlessly as you explore other rooms until you manually pause or stop it (and automatically pauses/resumes around the video player or cake celebration song).
6. **Surprise Room** — Pearl-floored showcase wing with four illuminated crystal-dome display pedestals and a **Showcase Video Screen** flanked by tower speakers (`VideoDisplay.tsx` / `VideoViewer.tsx`) supporting both desktop (`sample-video.mp4`) and mobile-optimized (`sample-video-mobile.mp4`) streams with poster artwork (`sample-video-poster.jpg`).

### Lighting, Audio & Responsive Support
- **Custom Multi-Zone Lighting:** ACES Filmic tone mapping (`toneMappingExposure: 1.15`) paired with per-room hemisphere, ambient, point, and spotlight rigs (including warm overhead cake spotlights, Celebration Room pink/lavender/gold washes, photo-booth accent lighting, and Musical Room sconces).
- **Graphics & Motion Settings:** `Low`, `Medium`, and `High` quality presets in the Settings panel (`⚙`), adjustable look sensitivity, volume/mute controls, and an optional gentle head-bob toggle (automatically disabled when `prefers-reduced-motion: reduce` is enabled).
- **Mobile Landscape Support:** `OrientationGuard` detects touch devices (`pointer: coarse`) held in portrait mode, prompts visitors to rotate to landscape (attempting fullscreen and Screen Orientation API lock where supported), and resumes automatically once horizontal.

---

## How to Use This Website

### 1. Unlock & Enter
1. On the passcode screen (`PasswordScreen`), enter the 4-digit demo passcode **`1234`** using the on-screen circular keypad or your keyboard number keys (`0`–`9`, `Backspace`, `Esc`/`Delete`).
2. On the welcome screen (`WelcomeScreen`), click **`ENTER THE MUSEUM`** to load all photos and audio, unlock browser playback, and enter the Entrance Hall.

### 2. Desktop Controls (Keyboard & Mouse)
| Control | Action |
| --- | --- |
| **Click anywhere** | Capture the mouse (pointer lock); falls back automatically to **click-and-drag** look if a browser/iframe blocks pointer lock |
| **Mouse** | Look around (pitch-clamped, never rolls) |
| **`W A S D`** or **Arrow keys** | Walk |
| **`Shift`** | Run |
| **`E`** | Interact with the highlighted object centered in the crosshair (also closes Photo, Gift, and Favorite modals) |
| **`←` / `→`** *(inside Photo Viewer)* | Browse to the previous or next framed photo |
| **`M`** | Mute / unmute all museum audio |
| **`Esc`** | Close any open modal/Settings, or toggle Pause and release the mouse |

### 3. Mobile Controls (Touch & Landscape)
1. **Rotate to Landscape:** Turn your phone or tablet horizontally (or tap **`Switch to Landscape`** when prompted).
2. **Walk:** Drag the **left virtual joystick**.
3. **Look Around:** Drag anywhere else on the screen.
4. **Run:** Tap **`RUN`** above the action button to toggle running speed.
5. **Interact:** Aim the center dot at an exhibit until the button glows **`✦`**, then tap the large circular **Interact** button.
6. **HUD Controls (top-right):** Toggle mute/volume (`♪`), fullscreen (`⛶`), Settings (`⚙`), or Pause (`❚❚`).

### 4. Interactive Exhibits by Room
- **Framed Photos** *(Memory Gallery & Special Memories Room)*: Look at any wall frame and press **`E`** (or tap **`✦`**) to open the high-resolution Photo Viewer (`E — View Memory`).
- **Birthday Cake** *(Birthday Celebration Room)*: Look at the cake and press **`E`** (`E — Blow Out Candles & Celebrate`) to trigger the candle blow-out, confetti cannons, cake rotation, and `A_Gentle_Smile.mp3`. Press **`E`** again afterward (`E — Relight Birthday Candles`) to relight the candles.
- **Confetti Cannons** *(Birthday Celebration Room)*: Aim at any of the 4 floor cannons and press **`E`** (`E — Launch Confetti Cannon`).
- **Gift Displays** *(Birthday Celebration Room)*: Aim at any of the 4 gift stations and press **`E`** (`E — Open Surprise Gift` / `E — Read Celebration Wish`) to open the lid and read the message card.
- **Celebration Photo Booth** *(Birthday Celebration Room, East Wall)*: Aim at the floral arch backdrop and press **`E`** (`E — Read Gallery Note`) to open the popup stationery letter.
- **Vintage Gramophone** *(Musical Room)*: Aim at the gramophone centerpiece and press **`E`** (`Press E to Listen`) to open the 3-track player. Play, pause, stop, scrub, switch between `Sample Melody 1–3`, and close the modal—music keeps playing across rooms.
- **Showcase Video Screen** *(Surprise Room)*: Aim at the video screen and press **`E`** (`E — Watch Showcase Video`) to play the demo video (automatically pauses background/gramophone audio while open and resumes on close).

---

## Local Setup & Commands

Requires **Node.js** (v20+ recommended) and **npm**.

```bash
# 1. Install dependencies
npm install

# 2. Start the development server
npm run dev

# 3. Type-check (optional)
npx tsc --noEmit

# 4. Build for production (outputs single-file bundle to dist/index.html + copies public/)
npm run build

# 5. Preview the production build locally
npm run preview
```

### Navigation & Collision Test (Node)
Verifies doorway clearances, walkable flood-fill across all 6 rooms, round-trip navigation, and wall/furniture collision without needing a browser:

```bash
npx esbuild scripts/nav-test.ts --bundle --platform=node --format=esm --outfile=dist-nav-test.mjs && node dist-nav-test.mjs
```

> **Debug mode:** Append `?debug` to the URL in the browser to expose `window.__museum` (`getState`, `setState`, `player`, `teleportPlayer`).

---

## Media Assets & Folder Structure

All sample assets are included so the demo runs out of the box. You can replace them in place or customize filenames in `src/config/`.

| Folder / File | Purpose | Config File |
| --- | --- | --- |
| `public/assets/photos/sample-01.jpg` … `sample-10.jpg` | Memory Gallery frames (10) | `src/config/photoConfig.ts` |
| `public/assets/photos/sample-21.jpg` … `sample-26.jpg` | Special Memories Room frames (6) | `src/config/photoConfig.ts` |
| `public/assets/photos/sample-welcome.jpg` | Celebration Room Welcome Easel portrait | `src/game/CelebrationRoomDecor.tsx` |
| `public/assets/video/sample-video.mp4` | Primary desktop showcase video (H.264/AAC) | `src/config/videoConfig.ts` |
| `public/assets/video/sample-video-mobile.mp4` | Fast-start mobile video (falls back to `sample-video.mp4`) | `src/config/videoConfig.ts` |
| `public/assets/video/sample-video-poster.jpg` | Poster image for the video player | `src/config/videoConfig.ts` |
| `public/assets/audio/Romantic Happy Birthday (Arranged by Miranda Wong) Piano Cover.mp3` | Background museum music (loops on entry) | `src/config/audioConfig.ts` |
| `public/assets/audio/A_Gentle_Smile.mp3` | Cake celebration song (synced to cake spin) | `src/config/audioConfig.ts` |
| `public/music/sample-track-1.mp3` … `sample-track-3.mp3` | Musical Room gramophone playlist (`Sample Melody 1–3`) | `src/config/musicConfig.ts` |
| `public/album-art/` | Optional cover artwork for gramophone tracks | `src/config/musicConfig.ts` |

*Note: Background/celebration audio in `public/assets/audio/` also supports `.m4a`, `.ogg`, or `.wav`. Missing photos fall back to clearly labelled generated placeholders, a missing video shows an instructional fallback card, and missing audio stays silent without blocking gameplay.*

---

## Customising & Architecture

- **Copy, titles, letter & gift messages:** `src/config/messageConfig.ts`
- **Museum passcode (`MUSEUM_PASSCODE`):** `src/game/store.ts`
- **Photos, captions, sizes & wall slots:** `src/config/photoConfig.ts`
- **Gramophone playlist tracks:** `src/config/musicConfig.ts`
- **Room dimensions, walls, doors & colliders:** `src/config/museumConfig.ts`

```text
src/
  App.tsx                     Root shell, overlays, global keyboard bridge
  audio/
    AudioManager.ts           Web Audio API manager, gapless loop, celebration sync, video/gramophone ducking
    GramophonePlayer.ts       Persistent app-level gramophone audio & playlist state
    GaplessAudioPlayer.ts     Seamless looping buffer player
    soundEffects.ts           Procedural UI and celebration sound effects
  components/                 PasswordScreen, WelcomeScreen, LoadingScreen, OrientationGuard,
                              GameHUD, InteractionPrompt, PauseOverlay, SettingsPanel,
                              TouchControls, PhotoViewer, VideoViewer, GiftMessageModal,
                              BirthdayLetterModal, MusicPlayerModal, CelebrationOverlay,
                              FinalMessage, FavoriteModal, TransitionVeil, ErrorScreen
  config/                     museumConfig, photoConfig, videoConfig, audioConfig,
                              musicConfig, messageConfig, favoritesConfig
  game/                       GameScene, FirstPersonController, CollisionWorld, InteractionManager,
                              MuseumEnvironment, Walls, PortalDoors, PhotoFrame, BirthdayCake,
                              CelebrationRoomDecor, FavoriteGalleryRoom, VintageGramophone,
                              SurpriseRoom, VideoDisplay, CelebrationEffects, store, actions, player, input
public/
  assets/                     photos/, video/, audio/, favorites/, fonts/, models/, textures/
  music/                      Gramophone playlist MP3 tracks
  album-art/                  Optional track artwork
scripts/
  nav-test.ts                 Node flood-fill, route walk, and doorway collision test
```

## Deploying to Netlify

- **Git deploy:** `netlify.toml` is already configured (`command = "npm run build"`, `publish = "dist"`).
- **Manual drag & drop:** Run `npm run build` and upload the generated `dist/` directory. All asset paths are relative so sub-path deployments also work cleanly.
