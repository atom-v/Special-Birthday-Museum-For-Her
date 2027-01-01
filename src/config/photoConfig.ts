/**
 * Photo configuration — 10 frames in the Memory Gallery + 6 in the Special Memories Room.
 *
 * Replace the files in `public/assets/photos/` (sample-01.jpg … sample-10.jpg, sample-21.jpg … sample-26.jpg)
 * with your own photographs. Titles / captions / dates below are generic demo placeholders — edit them freely.
 * If an image file is missing, a clearly-labelled generated placeholder is shown instead.
 *
 * position  = point on the wall surface (the frame is hung just in front of it)
 * rotationY = direction the frame faces (0 faces +z, PI faces -z, PI/2 faces +x, -PI/2 faces -x)
 */
import { HT } from "./museumConfig.ts";

export type FrameStyle = "gold" | "rose" | "lavender" | "ivory";
export type PhotoRoom = "gallery" | "memories";

export interface PhotoConfig {
  id: string;
  /** Relative path (no leading slash) so deploys under a sub-path still work. */
  image: string;
  title: string;
  caption: string;
  date?: string;
  position: [number, number, number];
  rotation: [number, number, number];
  room: PhotoRoom;
  /** Visible frame opening size in metres. */
  size: [number, number];
  /** Optional uniform X/Y scale multiplier applied around the frame centre. */
  scale?: number;
  style: FrameStyle;
}

// Memory Gallery frames are scaled 30% larger over the prior 1.4x size (1.82x base)
// and centered at GALLERY_Y = 2.47 m so all enlarged frames & overhead lights clear wall trim, crown, balloons, and vases.
export const GALLERY_Y = 2.47;
export const GALLERY_SCALE = 1.82;

// Special Memories frames are scaled up 30% over the previous 1.2x size (1.56x base)
// and positioned vertically so enlarged portrait frames clear the wall chair-rail trim.
const MEMORIES_Y = 2.25;
const MEMORIES_SCALE = 1.56;

const sizes: [number, number][] = [
  [1.2, 0.9],
  [0.9, 1.2],
  [1.5, 1.0],
  [1.0, 1.0],
  [1.3, 0.95],
  [0.95, 1.25],
];
const styles: FrameStyle[] = ["gold", "rose", "lavender", "ivory"];

interface Slot {
  num: number;
  p: [number, number, number];
  rotY: number;
  room: PhotoRoom;
}

const wallZ = (c: number, side: 1 | -1) => c + side * HT; // surface of an x-wall
const wallX = (c: number, side: 1 | -1) => c + side * HT; // surface of a z-wall

const slots: Slot[] = [
  // ---- Memory Gallery (10 balanced frames: 2 North, 3 West, 3 East, 2 South) ----
  // North wall (z=-18), faces +z, 1 centered on each doorway flank
  { num: 1, p: [-5.8, GALLERY_Y, wallZ(-18, 1)], rotY: 0, room: "gallery" },
  { num: 2, p: [5.8, GALLERY_Y, wallZ(-18, 1)], rotY: 0, room: "gallery" },
  // West wall (x=-10), faces +x, 3 evenly spaced frames aligned with the central bench
  { num: 3, p: [wallX(-10, 1), GALLERY_Y, -4.2], rotY: Math.PI / 2, room: "gallery" },
  { num: 4, p: [wallX(-10, 1), GALLERY_Y, -9.0], rotY: Math.PI / 2, room: "gallery" },
  { num: 5, p: [wallX(-10, 1), GALLERY_Y, -13.8], rotY: Math.PI / 2, room: "gallery" },
  // East wall (x=10), faces -x, 3 evenly spaced frames symmetrical with the West wall
  { num: 6, p: [wallX(10, -1), GALLERY_Y, -4.2], rotY: -Math.PI / 2, room: "gallery" },
  { num: 7, p: [wallX(10, -1), GALLERY_Y, -9.0], rotY: -Math.PI / 2, room: "gallery" },
  { num: 8, p: [wallX(10, -1), GALLERY_Y, -13.8], rotY: -Math.PI / 2, room: "gallery" },
  // South wall (z=0), faces -z, 1 per doorway side clearing corner balloons and vases
  { num: 9, p: [-5.4, GALLERY_Y, wallZ(0, -1)], rotY: Math.PI, room: "gallery" },
  { num: 10, p: [5.4, GALLERY_Y, wallZ(0, -1)], rotY: Math.PI, room: "gallery" },

  // ---- Special Memories Room (6, unchanged) ----
  { num: 21, p: [-4.2, MEMORIES_Y, wallZ(-28, 1)], rotY: 0, room: "memories" },
  { num: 22, p: [4.2, MEMORIES_Y, wallZ(-28, 1)], rotY: 0, room: "memories" },
  { num: 23, p: [wallX(-7, 1), MEMORIES_Y, -21.4], rotY: Math.PI / 2, room: "memories" },
  { num: 24, p: [wallX(-7, 1), MEMORIES_Y, -24.6], rotY: Math.PI / 2, room: "memories" },
  { num: 25, p: [wallX(7, -1), MEMORIES_Y, -21.4], rotY: -Math.PI / 2, room: "memories" },
  { num: 26, p: [wallX(7, -1), MEMORIES_Y, -24.6], rotY: -Math.PI / 2, room: "memories" },
];

const pad = (n: number) => String(n).padStart(2, "0");

const PHOTO_CAPTIONS: Record<number, string> = {
  1: "Evening lights reflecting over calm water—a peaceful moment captured in soft focus. ✨",
  2: "Warm golden-hour sunlight and a relaxed candid frame from a favorite afternoon. ☀️",
  3: "Cozy keepsakes and warm nostalgia tucked neatly into a quiet gallery corner. 🧸",
  4: "A lighthearted snapshot from a busy day—small smiles make every routine brighter. 😊",
  5: "Celebration together in one frame—classic attire, warm laughter, and shared joy. ✨",
  6: "Timeless and serene, framed with soft blossoms and gentle afternoon light. 🌸",
  7: "Genuine smiles and warm company—memories feel brightest when shared together. 🥰",
  8: "A playful pause amidst festive details and warm, celebratory colors. 🌿",
  9: "A spontaneous moment of movement and joy captured mid-celebration. 💃",
  10: "Simple, timeless, and quietly joyful—a favorite highlight for the main gallery. 💫",
  21: "An early keepsake filled with charm, curiosity, and quiet nostalgia. ✨",
  22: "Bright eyes, gentle blooms, and an effortless smile from the early archives. 🌸",
  23: "A joyful childhood snapshot radiating warmth, wonder, and pure happiness. 🧸",
  24: "Full of personality and playful confidence—a classic memory worth framing. 😎",
  25: "Traditional colors and festive elegance preserved in a timeless portrait frame. 🌺",
  26: "Bright pastels and cheerful sunshine—a sweet reminder of happy days. 🌷",
};

export const photos: PhotoConfig[] = slots.map((slot) => {
  const n = slot.num;
  const origIdx = n - 1;
  return {
    id: `photo-${pad(n)}`,
    image: `assets/photos/sample-${pad(n)}.jpg`,
    title: slot.room === "gallery" ? `Cherished Moment ${pad(n)}` : `Special Memory ${pad(n - 20)}`,
    caption: PHOTO_CAPTIONS[n] ?? "Placeholder caption — edit this text in src/config/photoConfig.ts.",
    date: undefined,
    position: slot.p,
    rotation: [0, slot.rotY, 0],
    room: slot.room,
    size: sizes[origIdx % sizes.length],
    scale: slot.room === "memories" ? MEMORIES_SCALE : GALLERY_SCALE,
    style: styles[origIdx % styles.length],
  };
});
