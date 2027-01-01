/**
 * Automated navigation / collision test (runs in Node, no browser needed).
 *
 *   npx esbuild scripts/nav-test.ts --bundle --platform=node --format=esm --outfile=/tmp/nav-test.mjs && node /tmp/nav-test.mjs
 *
 * Verifies, using the exact same collision code the game uses:
 *  1. Every room centre is reachable from the spawn point (grid flood-fill with the player radius).
 *  2. A scripted walk Entrance → Gallery → Memories → Celebration → Favorite Gallery Room and back succeeds.
 *  3. Walking straight at walls never lets the player escape the museum footprint.
 *  4. Furniture does not sit inside any doorway.
 */
import { collisionWorld as world } from "../src/game/CollisionWorld.ts";
import { LAYOUT, PLAYER_RADIUS as R, ROOMS, VIDEO_SPEAKER_OFFSET, WALLS, getRoomAt } from "../src/config/museumConfig.ts";

let failed = 0;
const check = (ok: boolean, msg: string) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${msg}`);
  if (!ok) failed++;
};

// 1. Flood fill -------------------------------------------------------------
const STEP = 0.1;
const key = (ix: number, iz: number) => `${ix},${iz}`;
const start = { ix: Math.round(LAYOUT.spawn.x / STEP), iz: Math.round(LAYOUT.spawn.z / STEP) };
const seen = new Set<string>([key(start.ix, start.iz)]);
const queue = [start];
while (queue.length) {
  const { ix, iz } = queue.pop()!;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = ix + dx;
    const nz = iz + dz;
    const k = key(nx, nz);
    if (seen.has(k)) continue;
    const x = nx * STEP;
    const z = nz * STEP;
    if (!world.isInsideMuseum(x, z) || world.collides(x, z, R)) continue;
    seen.add(k);
    queue.push({ ix: nx, iz: nz });
  }
}
const reachable = (x: number, z: number) => seen.has(key(Math.round(x / STEP), Math.round(z / STEP)));
for (const room of ROOMS) {
  const cx = (room.minX + room.maxX) / 2;
  const cz = (room.minZ + room.maxZ) / 2;
  // (the Favorite Gallery Room's exact centre is its heart pedestal, so also probe a point beside it)
  check(reachable(cx, cz) || reachable(cx - 2, cz) || reachable(cx, cz + 2), `flood-fill reaches centre of ${room.name}`);
}
check(reachable(LAYOUT.cake.x, LAYOUT.cake.z + 2.4), "can stand 2.4 m in front of the cake table");
check(reachable(-8.9, -40.0) && reachable(-5.2, -38.0), "can stand in front of the Photo Booth and relocated Welcome Easel");
check(reachable(LAYOUT.video.x, LAYOUT.video.z - VIDEO_SPEAKER_OFFSET), "cleared Celebration Room north speaker spot is walkable");
check(reachable(LAYOUT.video.x, LAYOUT.video.z + VIDEO_SPEAKER_OFFSET), "cleared Celebration Room south speaker spot is walkable");
check(reachable(LAYOUT.surpriseVideo.x - 2.2, LAYOUT.surpriseVideo.z), "can stand in front of the Surprise Room video display");
check(reachable(LAYOUT.gramophone.x, LAYOUT.gramophone.z - 1.8), "can stand in front of the Vintage Gramophone");
check(reachable(17.0, -35.1) && reachable(13.2, -35.1) && reachable(20.6, -35.1), "can walk cleanly through and around the Vintage Music Lounge chairs");
check(reachable(14.2, -31.4) && reachable(20.6, -44.6), "cleared Favorite Gallery flower vase corners are walkable");
check(reachable(LAYOUT.pedestal.x - 1.8, LAYOUT.pedestal.z), "can stand in front of the final pedestal");
check(reachable(LAYOUT.galleryReturn.x, LAYOUT.galleryReturn.z), "gallery return point is walkable");

// 2. Scripted walk (simulated key input at 60 fps, walking speed) ------------
function walk(p: { x: number; z: number }, tx: number, tz: number, speed = 3.0): boolean {
  for (let i = 0; i < 60 * 40; i++) {
    const dx = tx - p.x;
    const dz = tz - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.15) return true;
    const s = Math.min(speed / 60, d);
    world.move(p, (dx / d) * s, (dz / d) * s, R);
  }
  return false;
}
const route: [number, number, string][] = [
  [0, 6, "Entrance centre"],
  [0, 0, "A→B doorway"],
  [0, -9, "Gallery centre"],
  [0, -18, "B→C doorway"],
  [0, -23, "Memories centre"],
  [0, -28, "C→D doorway"],
  [0, -33, "Celebration entry"],
  [4, -36.5, "past cake table (east)"],
  [9, -38, "toward E door"],
  [12, -38, "D→E doorway"],
  [15, -38, "Favorite Gallery entry"],
  [15.5, -34, "Favorite Gallery corner"],
  [18.5, -34, "around Favorite centerpiece"],
  [20.2, -38, "toward Surprise Room doorway"],
  [22, -38, "E→F doorway"],
  [25.6, -38, "Surprise Room entry"],
  [28, -34.2, "Surprise Room promenade"],
];
const p = { x: LAYOUT.spawn.x, z: LAYOUT.spawn.z };
for (const [x, z, label] of route) check(walk(p, x, z), `forward route: reached ${label}`);
for (const [x, z, label] of [...route].reverse().slice(1)) check(walk(p, x, z), `reverse route: reached ${label}`);
check(walk(p, LAYOUT.spawn.x, LAYOUT.spawn.z), "reverse route: back at entrance spawn");

// 3. Wall bashing -----------------------------------------------------------
let escaped = 0;
let inSolid = 0;
let seed = 1234;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
for (let trial = 0; trial < 400; trial++) {
  const room = ROOMS[Math.floor(rnd() * ROOMS.length)];
  const q = { x: room.minX + 1 + rnd() * (room.maxX - room.minX - 2), z: room.minZ + 1 + rnd() * (room.maxZ - room.minZ - 2) };
  if (world.collides(q.x, q.z, R)) continue;
  let ang = rnd() * Math.PI * 2;
  for (let i = 0; i < 600; i++) {
    if (i % 90 === 0) ang += (rnd() - 0.5) * 2.5;
    const sp = 5.6 / 60; // run speed, worst case
    world.move(q, Math.cos(ang) * sp, Math.sin(ang) * sp, R);
    if (!world.isInsideMuseum(q.x, q.z)) escaped++;
    if (world.collides(q.x, q.z, R * 0.98)) inSolid++;
  }
}
check(escaped === 0, `random run-walks never leave the museum (escapes: ${escaped})`);
check(inSolid === 0, `random run-walks never end up inside a solid (violations: ${inSolid})`);

// Huge single-frame step (frame hitch) must not tunnel through a wall
const t = { x: 0, z: 3 };
world.move(t, 0, -8, R); // tries to go straight through the A/B doorway then onward
check(world.isInsideMuseum(t.x, t.z), "large single-frame move stays inside the museum");
const t2 = { x: -3, z: 6 };
world.move(t2, 0, -8, R); // aims at solid wall at z=0 (x=-3 is not in the doorway)
check(t2.z >= 0.15 + R - 0.02, `large move into a wall is stopped (z=${t2.z.toFixed(2)})`);

// 4. Doorways are clear ------------------------------------------------------
for (const w of WALLS) {
  for (const d of w.doors) {
    const pts = [-0.9, -0.5, 0, 0.5, 0.9].map((o) => d.at + o);
    const clear = pts.every((a) => (w.axis === "x" ? !world.collides(a, w.c, R) : !world.collides(w.c, a, R)));
    check(clear, `doorway ${w.id} @ ${d.at} has ≥1.8 m of clear collision-free width`);
  }
}
check(getRoomAt(LAYOUT.spawn.x, LAYOUT.spawn.z)?.id === "entrance", "spawn is inside the Entrance Hall");

console.log(failed === 0 ? "\nALL NAVIGATION TESTS PASSED" : `\n${failed} TEST(S) FAILED`);
process.exit(failed === 0 ? 0 : 1);
