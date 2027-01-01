/**
 * Museum layout — single source of truth for BOTH rendering and collision.
 *
 * Coordinates: x = right, z = "south" (the player spawns at +z and walks toward -z),
 * y = up. Units are metres. Rooms are rectangles measured between wall centre-lines.
 *
 *   Entrance Hall  (z   0 →  12)
 *        │ door
 *   Memory Gallery (z -18 →   0)
 *        │ door
 *   Special Memories (z -28 → -18)
 *        │ door
 *   Birthday Celebration Room (z -48 → -28) ──door──▶ Favorite Gallery Room (x 12 → 22)
 *
 * Because wall meshes and wall colliders are generated from the same segment list,
 * a doorway that is visible is ALWAYS a doorway that can be walked through.
 *
 * This file is intentionally free of three.js imports so it can be unit-tested in Node.
 */

export const WALL_T = 0.3;
export const HT = WALL_T / 2;
export const WALL_HEIGHT = 4.4;
export const DOOR_WIDTH = 3.2;
export const DOOR_HEIGHT = 2.9;
export const EYE_HEIGHT = 1.65;
export const PLAYER_RADIUS = 0.4;

export type StyleName = "cream" | "blush" | "rose" | "lavender" | "ivory";
export type RoomId = "entrance" | "gallery" | "memories" | "celebration" | "surprise" | "surprise-room";

export interface Door {
  /** Coordinate of the door centre along the wall axis. */
  at: number;
  width: number;
  height: number;
  /** Plaque text visible from the +normal side / -normal side. */
  labelPos?: string;
  labelNeg?: string;
}

export interface Wall {
  id: string;
  /** "x": wall runs along x at z = c.  "z": wall runs along z at x = c. */
  axis: "x" | "z";
  c: number;
  from: number;
  to: number;
  doors: Door[];
  /** Style of the +normal face (+z for x-walls, +x for z-walls). */
  pos: StyleName;
  /** Style of the -normal face. */
  neg: StyleName;
}

export interface Room {
  id: RoomId;
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floor: "checkerPink" | "wood" | "carpet" | "checkerLav" | "pearl";
  light: string;
}

const door = (at: number, labelPos?: string, labelNeg?: string): Door => ({
  at,
  width: DOOR_WIDTH,
  height: DOOR_HEIGHT,
  labelPos,
  labelNeg,
});

export const ROOMS: Room[] = [
  { id: "entrance", name: "Entrance Hall", minX: -6, maxX: 6, minZ: 0, maxZ: 12, floor: "checkerPink", light: "#ffe6c9" },
  { id: "gallery", name: "Memory Gallery", minX: -10, maxX: 10, minZ: -18, maxZ: 0, floor: "wood", light: "#ffd9e8" },
  { id: "memories", name: "Special Memories Room", minX: -7, maxX: 7, minZ: -28, maxZ: -18, floor: "carpet", light: "#ffc9a8" },
  { id: "celebration", name: "Birthday Celebration Room", minX: -12, maxX: 12, minZ: -48, maxZ: -28, floor: "checkerLav", light: "#ffe0ef" },
  { id: "surprise", name: "Musical Room", minX: 12, maxX: 22, minZ: -46, maxZ: -30, floor: "pearl", light: "#f2d8ff" },
  { id: "surprise-room", name: "Surprise Room", minX: 22, maxX: 34, minZ: -46, maxZ: -30, floor: "pearl", light: "#f6dff8" },
];

// Walls. X-walls are extended by half a thickness so corners close; Z-walls stop where they meet an X-wall.
export const WALLS: Wall[] = [
  { id: "A-south", axis: "x", c: 12, from: -6 - HT, to: 6 + HT, doors: [], pos: "cream", neg: "cream" },
  { id: "A/B", axis: "x", c: 0, from: -10 - HT, to: 10 + HT, doors: [door(0, "Memory Gallery", "Entrance Hall")], pos: "cream", neg: "blush" },
  { id: "B/C", axis: "x", c: -18, from: -10 - HT, to: 10 + HT, doors: [door(0, "Special Memories", "Memory Gallery")], pos: "blush", neg: "rose" },
  { id: "C/D", axis: "x", c: -28, from: -12 - HT, to: 12 + HT, doors: [door(0, "Celebration Room", "Special Memories")], pos: "rose", neg: "lavender" },
  { id: "D-north", axis: "x", c: -48, from: -12 - HT, to: 12 + HT, doors: [], pos: "lavender", neg: "lavender" },
  { id: "E-south", axis: "x", c: -30, from: 12 + HT, to: 22 + HT, doors: [], pos: "ivory", neg: "ivory" },
  { id: "E-north", axis: "x", c: -46, from: 12 + HT, to: 22 + HT, doors: [], pos: "ivory", neg: "ivory" },

  { id: "A-west", axis: "z", c: -6, from: HT, to: 12 - HT, doors: [], pos: "cream", neg: "cream" },
  { id: "A-east", axis: "z", c: 6, from: HT, to: 12 - HT, doors: [], pos: "cream", neg: "cream" },
  { id: "B-west", axis: "z", c: -10, from: -18 + HT, to: -HT, doors: [], pos: "blush", neg: "blush" },
  { id: "B-east", axis: "z", c: 10, from: -18 + HT, to: -HT, doors: [], pos: "blush", neg: "blush" },
  { id: "C-west", axis: "z", c: -7, from: -28 + HT, to: -18 - HT, doors: [], pos: "rose", neg: "rose" },
  { id: "C-east", axis: "z", c: 7, from: -28 + HT, to: -18 - HT, doors: [], pos: "rose", neg: "rose" },
  { id: "D-west", axis: "z", c: -12, from: -48 + HT, to: -28 - HT, doors: [], pos: "lavender", neg: "lavender" },
  { id: "D/E", axis: "z", c: 12, from: -48 + HT, to: -28 - HT, doors: [door(-38, "Celebration Room", "Musical Room")], pos: "ivory", neg: "lavender" },
  { id: "E/F", axis: "z", c: 22, from: -46 + HT, to: -30 - HT, doors: [door(-38, "Musical Room", "Surprise Room")], pos: "ivory", neg: "ivory" },
  { id: "F-south", axis: "x", c: -30, from: 22 + HT, to: 34 + HT, doors: [], pos: "ivory", neg: "lavender" },
  { id: "F-north", axis: "x", c: -46, from: 22 + HT, to: 34 + HT, doors: [], pos: "lavender", neg: "ivory" },
  { id: "F-east", axis: "z", c: 34, from: -46 + HT, to: -30 - HT, doors: [], pos: "ivory", neg: "ivory" },
];

/** Key positions shared by rendering, interaction and tests. */
export const LAYOUT = {
  spawn: { x: 0, z: 9.5, yaw: 0 },
  galleryReturn: { x: 0, z: -15.2, yaw: Math.PI },
  cake: { x: 0, z: -40 },
  video: { x: -9.0, z: -40.0, rotY: Math.PI / 2 },
  pedestal: { x: 17.5, z: -38 },
  gramophone: { x: 17.0, z: -31.8, rotY: Math.PI },
  surpriseRoomCenter: { x: 28.0, z: -38.0 },
  surpriseVideo: { x: 30.0, z: -38.0, rotY: -Math.PI / 2 },
} as const;

/** Symmetrical local X offset of the two tower speakers flanking LAYOUT.video. */
export const VIDEO_SPEAKER_OFFSET = 2.15;

/** Rear-wall Celebration Room balloon arch coordinates & span (clears FlowerTables, vases, and north banner). */
export const CELEBRATION_ARCH = { x: 6.32, z: -46.95 } as const;

/** East wall (D/E) Celebration Room Photo Booth centered squarely on the 2 gold wainscot panels left of the Musical Room doorway. */
export const CELEBRATION_PHOTO_BOOTH = { x: 11.32, z: -42.86, rotY: -Math.PI / 2 } as const;

/** Celebration Room Birthday Welcome Easel positioned directly on the marked X floor tile on the center-left floor. */
export const CELEBRATION_WELCOME_EASEL = { x: -6.32, z: -39.23, rotY: 0.72 } as const;

/** Uniform scale multiplier for only the "Welcome" portrait photo frame on the 1.0x tripod stand (1.5x * 1.6 = 2.4x original size). */
export const WELCOME_EASEL_FRAME_SCALE = 2.4;

/** Six symmetrical perimeter showcase pedestal placements in the Favorite Gallery Room. */
export const FAVORITE_PEDESTAL_SPOTS = [
  { x: 16.1, z: -43.9, rotY: 0 },
  { x: 18.9, z: -43.9, rotY: 0 },
  { x: 20.55, z: -40.8, rotY: -Math.PI / 2 },
  { x: 20.55, z: -35.2, rotY: -Math.PI / 2 },
  { x: 18.9, z: -32.1, rotY: Math.PI },
  { x: 16.1, z: -32.1, rotY: Math.PI },
] as const;

/** Four symmetrical reserved reveal pedestals in the Surprise Room. */
export const SURPRISE_PEDESTAL_SPOTS = [
  { x: 25.4, z: -43.5, rotY: 0 },
  { x: 30.6, z: -43.5, rotY: 0 },
  { x: 25.4, z: -32.5, rotY: Math.PI },
  { x: 30.6, z: -32.5, rotY: Math.PI },
] as const;

/** Uniform 20% scale upgrade for the Favorite Gallery Vintage Music Lounge armchairs. */
export const LOUNGE_CHAIR_SCALE = 1.2;

/** Two upholstered listening chairs in the Favorite Gallery Vintage Music Lounge facing the gramophone. */
export const LOUNGE_CHAIR_SPOTS = [
  { x: 14.8, z: -35.1, rotY: Math.atan2(2.2, 3.3), variant: "blush" },
  { x: 19.2, z: -35.1, rotY: Math.atan2(-2.2, 3.3), variant: "lavender" },
] as const;

/** Left-side decorative ensemble placements inside the Musical Room (clear of doors, drapes & gramophone lounge). */
export const MUSICAL_CORNER = {
  piano: { x: 14.55, z: -43.15, rotY: 0.36 },
  pianoStool: { x: 14.92, z: -42.18 },
  mic: { x: 16.9, z: -42.75, rotY: -0.35 },
  vinylCabinet: { x: 18.65, z: -45.6 },
  plantWest: { x: 13.3, z: -44.7 },
  plantEast: { x: 19.68, z: -45.56 },
} as const;

// ---------------------------------------------------------------------------
// Wall segmentation (shared by renderer and collision)
// ---------------------------------------------------------------------------

export interface Segment {
  a: number;
  b: number;
}

export function wallSegments(wall: Wall): Segment[] {
  const doors = [...wall.doors].sort((p, q) => p.at - q.at);
  const out: Segment[] = [];
  let cursor = wall.from;
  for (const d of doors) {
    const start = d.at - d.width / 2;
    if (start - cursor > 0.001) out.push({ a: cursor, b: start });
    cursor = d.at + d.width / 2;
  }
  if (wall.to - cursor > 0.001) out.push({ a: cursor, b: wall.to });
  return out;
}

export interface Box {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}
export interface Circle {
  x: number;
  z: number;
  r: number;
}

export function segmentBox(wall: Wall, seg: Segment): Box {
  return wall.axis === "x"
    ? { minX: seg.a, maxX: seg.b, minZ: wall.c - HT, maxZ: wall.c + HT }
    : { minX: wall.c - HT, maxX: wall.c + HT, minZ: seg.a, maxZ: seg.b };
}

const box = (x: number, z: number, hx: number, hz: number): Box => ({
  minX: x - hx,
  maxX: x + hx,
  minZ: z - hz,
  maxZ: z + hz,
});

/**
 * Furniture colliders. None of these sit in a doorway or on the straight
 * corridor between two doors — every room can be crossed with wide clearance.
 */
export const FURNITURE_BOXES: Box[] = [
  // Gallery benches
  box(-6, -9, 0.4, 1.05),
  box(6, -9, 0.4, 1.05),
  // Special Memories loveseats
  box(-3.9, -23, 0.55, 1.15),
  box(3.9, -23, 0.55, 1.15),
  // Flower tables in the celebration room
  box(-5, -47.1, 0.9, 0.45),
  box(5, -47.1, 0.9, 0.45),
  // Celebration room photo booth (east wall, flush facing inward toward room center)
  box(CELEBRATION_PHOTO_BOOTH.x, CELEBRATION_PHOTO_BOOTH.z, 0.72, 1.45),
  // Celebration room corner flower urn pedestals (flush against corner walls)
  box(-11.32, -28.68, 0.53, 0.53),
  box(11.32, -28.68, 0.53, 0.53),
  box(-11.32, -47.32, 0.53, 0.53),
  box(11.32, -47.32, 0.53, 0.53),
  // Celebration room entrance lanterns (flush against south wall)
  box(-2.35, -28.45, 0.3, 0.32),
  box(2.35, -28.45, 0.3, 0.32),
  // Musical Room Vintage Gramophone centerpiece, north-wall vinyl display cabinet & flush east corner planter
  box(LAYOUT.gramophone.x, LAYOUT.gramophone.z, 0.44, 0.44),
  box(MUSICAL_CORNER.vinylCabinet.x, MUSICAL_CORNER.vinylCabinet.z, 0.74, 0.24),
  box(MUSICAL_CORNER.plantEast.x, MUSICAL_CORNER.plantEast.z, 0.29, 0.26),
  // Surprise Room reserved exhibition pedestals, Birthday Video TV stand & flanking tower speakers
  ...SURPRISE_PEDESTAL_SPOTS.map((p) => box(p.x, p.z, 0.4, 0.4)),
  box(LAYOUT.surpriseVideo.x, LAYOUT.surpriseVideo.z, 0.45, 1.5),
  box(LAYOUT.surpriseVideo.x, LAYOUT.surpriseVideo.z - VIDEO_SPEAKER_OFFSET, 0.3, 0.34),
  box(LAYOUT.surpriseVideo.x, LAYOUT.surpriseVideo.z + VIDEO_SPEAKER_OFFSET, 0.3, 0.34),
];

function welcomeEaselWingCircle(localX: number, localZ = 0.04): Circle {
  const c = Math.cos(CELEBRATION_WELCOME_EASEL.rotY);
  const s = Math.sin(CELEBRATION_WELCOME_EASEL.rotY);
  return {
    x: Number((CELEBRATION_WELCOME_EASEL.x + localX * c + localZ * s).toFixed(3)),
    z: Number((CELEBRATION_WELCOME_EASEL.z - localX * s + localZ * c).toFixed(3)),
    r: 0.43,
  };
}

export const FURNITURE_CIRCLES: Circle[] = [
  // Entrance columns + flower stands
  { x: -4.6, z: 7.5, r: 0.42 },
  { x: 4.6, z: 7.5, r: 0.42 },
  { x: -5.2, z: 2.4, r: 0.38 },
  { x: 5.2, z: 2.4, r: 0.38 },
  // Gallery corner vases & decorative pillars
  { x: -2.7, z: -0.9, r: 0.3 },
  { x: 2.7, z: -0.9, r: 0.3 },
  { x: -2.7, z: -17.1, r: 0.3 },
  { x: 2.7, z: -17.1, r: 0.3 },
  { x: -2.55, z: -6.2, r: 0.43 },
  { x: 2.55, z: -6.2, r: 0.43 },
  { x: -2.55, z: -11.8, r: 0.43 },
  { x: 2.55, z: -11.8, r: 0.43 },
  // Special Memories lamps
  { x: -6.3, z: -18.9, r: 0.3 },
  { x: 6.3, z: -18.9, r: 0.3 },
  { x: -6.3, z: -27.1, r: 0.3 },
  { x: 6.3, z: -27.1, r: 0.3 },
  // Celebration room: raised cake stage, cannons, balloon arch, lounges, gifts, aisle pedestals, corner balloon weights
  { x: LAYOUT.cake.x, z: LAYOUT.cake.z, r: 1.92 },
  { x: -2.95, z: -39.05, r: 0.28 },
  { x: 2.95, z: -39.05, r: 0.28 },
  { x: -2.95, z: -41.15, r: 0.28 },
  { x: 2.95, z: -41.15, r: 0.28 },
  { x: -CELEBRATION_ARCH.x, z: CELEBRATION_ARCH.z, r: 0.36 },
  { x: CELEBRATION_ARCH.x, z: CELEBRATION_ARCH.z, r: 0.36 },
  { x: -2.3, z: -44.4, r: 0.54 },
  { x: 2.3, z: -44.4, r: 0.54 },
  { x: -9.4, z: -34.4, r: 0.52 },
  { x: 9.4, z: -34.4, r: 0.52 },
  { x: -8.2, z: -31.8, r: 0.92 },
  { x: 8.2, z: -31.8, r: 0.92 },
  { x: -5.7, z: -32.9, r: 0.56 },
  { x: 5.7, z: -32.9, r: 0.56 },
  { x: -2.15, z: -30.4, r: 0.24 },
  { x: 2.15, z: -30.4, r: 0.24 },
  { x: -2.15, z: -33.3, r: 0.24 },
  { x: 2.15, z: -33.3, r: 0.24 },
  { x: -10.55, z: -30.55, r: 0.42 },
  { x: 10.55, z: -30.55, r: 0.42 },
  { x: -10.55, z: -45.45, r: 0.42 },
  { x: 10.55, z: -45.45, r: 0.42 },
  // Celebration room Birthday Welcome Easel footprint (1.0x tripod base + 2.4x wide portrait frame wings)
  { x: CELEBRATION_WELCOME_EASEL.x, z: CELEBRATION_WELCOME_EASEL.z, r: 0.64 },
  welcomeEaselWingCircle(-0.58),
  welcomeEaselWingCircle(0.58),
  // Musical Room balloon anchors, Vintage Music Lounge armchairs, and left-side musical instruments & planters
  { x: 20.75, z: -33.0, r: 0.16 },
  { x: 20.75, z: -43.0, r: 0.16 },
  { x: 14.8, z: -35.1, r: Number((0.58 * LOUNGE_CHAIR_SCALE).toFixed(2)) },
  { x: 19.2, z: -35.1, r: Number((0.58 * LOUNGE_CHAIR_SCALE).toFixed(2)) },
  { x: MUSICAL_CORNER.piano.x, z: MUSICAL_CORNER.piano.z, r: 0.82 },
  { x: MUSICAL_CORNER.pianoStool.x, z: MUSICAL_CORNER.pianoStool.z, r: 0.38 },
  { x: MUSICAL_CORNER.mic.x, z: MUSICAL_CORNER.mic.z, r: 0.42 },
  { x: MUSICAL_CORNER.plantWest.x, z: MUSICAL_CORNER.plantWest.z, r: 0.26 },
  // Surprise Room corner vases & balloon weights (center floor completely open & walkable)
  { x: 23.6, z: -31.4, r: 0.35 },
  { x: 23.6, z: -44.6, r: 0.35 },
  { x: 32.4, z: -31.4, r: 0.35 },
  { x: 32.4, z: -44.6, r: 0.35 },
  { x: 32.55, z: -34.4, r: 0.16 },
  { x: 32.55, z: -41.6, r: 0.16 },
];

export function getRoomAt(x: number, z: number): Room | null {
  for (const r of ROOMS) {
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) return r;
  }
  return null;
}