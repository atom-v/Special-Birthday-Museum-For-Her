/**
 * Collision-aware movement for a first-person visitor.
 *
 * The visitor is modelled as a vertical cylinder (a circle on the x/z plane).
 * Walls and furniture are axis-aligned boxes / circles. Movement is applied in
 * small sub-steps and the circle is pushed out of anything it overlaps, which
 * gives natural wall-sliding, no corner trapping and no tunnelling.
 *
 * The visitor's height is constant (flat floors) so falling through the floor is
 * impossible by construction.
 *
 * No three.js import: this module is unit-testable in plain Node.
 */
import {
  FURNITURE_BOXES,
  FURNITURE_CIRCLES,
  ROOMS,
  WALLS,
  segmentBox,
  wallSegments,
  type Box,
  type Circle,
} from "../config/museumConfig.ts";

export interface Vec2 {
  x: number;
  z: number;
}

export class CollisionWorld {
  boxes: Box[] = [];
  circles: Circle[] = [];

  constructor() {
    for (const wall of WALLS) {
      for (const seg of wallSegments(wall)) this.boxes.push(segmentBox(wall, seg));
    }
    this.boxes.push(...FURNITURE_BOXES);
    this.circles.push(...FURNITURE_CIRCLES);
  }

  /** True if a circle at (x,z) with radius r overlaps any solid. */
  collides(x: number, z: number, r: number): boolean {
    for (const b of this.boxes) {
      const cx = Math.max(b.minX, Math.min(x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
      const dx = x - cx;
      const dz = z - cz;
      if (dx * dx + dz * dz < r * r - 1e-6) return true;
    }
    for (const c of this.circles) {
      const dx = x - c.x;
      const dz = z - c.z;
      const rr = r + c.r;
      if (dx * dx + dz * dz < rr * rr - 1e-6) return true;
    }
    return false;
  }

  /** Is the point inside the union of room rectangles (wall centre-line to centre-line)? */
  isInsideMuseum(x: number, z: number): boolean {
    for (const r of ROOMS) {
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) return true;
    }
    return false;
  }

  /** Push the circle out of all overlapping solids (mutates p). */
  resolve(p: Vec2, r: number): void {
    for (let iter = 0; iter < 4; iter++) {
      let hit = false;
      for (const b of this.boxes) {
        const cx = Math.max(b.minX, Math.min(p.x, b.maxX));
        const cz = Math.max(b.minZ, Math.min(p.z, b.maxZ));
        let dx = p.x - cx;
        let dz = p.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        hit = true;
        if (d2 > 1e-10) {
          const d = Math.sqrt(d2);
          const push = (r - d) / d;
          p.x += dx * push;
          p.z += dz * push;
        } else {
          // Centre is inside the box: leave through the nearest face.
          const l = p.x - b.minX;
          const rt = b.maxX - p.x;
          const t = p.z - b.minZ;
          const bt = b.maxZ - p.z;
          const m = Math.min(l, rt, t, bt);
          if (m === l) p.x = b.minX - r;
          else if (m === rt) p.x = b.maxX + r;
          else if (m === t) p.z = b.minZ - r;
          else p.z = b.maxZ + r;
          dx = 0;
          dz = 0;
        }
      }
      for (const c of this.circles) {
        let dx = p.x - c.x;
        let dz = p.z - c.z;
        const rr = r + c.r;
        const d2 = dx * dx + dz * dz;
        if (d2 >= rr * rr) continue;
        hit = true;
        if (d2 < 1e-10) {
          dx = 1;
          dz = 0;
        }
        const d = Math.sqrt(Math.max(d2, 1e-10));
        const push = (rr - d) / d;
        p.x += dx * push;
        p.z += dz * push;
      }
      if (!hit) break;
    }
  }

  /**
   * Move p by (dx,dz) with sub-stepping. Never leaves the museum footprint:
   * if something goes wrong, the last valid position is restored.
   */
  move(p: Vec2, dx: number, dz: number, r: number): void {
    const dist = Math.hypot(dx, dz);
    if (dist < 1e-9) {
      this.resolve(p, r);
      return;
    }
    const steps = Math.max(1, Math.ceil(dist / 0.08));
    const sx = dx / steps;
    const sz = dz / steps;
    for (let i = 0; i < steps; i++) {
      const lastX = p.x;
      const lastZ = p.z;
      p.x += sx;
      p.z += sz;
      this.resolve(p, r);
      if (!this.isInsideMuseum(p.x, p.z)) {
        p.x = lastX;
        p.z = lastZ;
        break;
      }
    }
  }
}

export const collisionWorld = new CollisionWorld();
