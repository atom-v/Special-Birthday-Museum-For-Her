/**
 * Raised 3D Pastel Atrium Skylight Pavilion ceiling for the Memory Gallery.
 * Features a distinct matte warm blush-pink main ceiling with recessed cream-and-gold perimeter stepped coves,
 * four graceful golden arches rising from the symmetrical pillars (x = +/-2.55, z = -6.2 / -11.8),
 * a multi-tiered raised skylight with alternating pastel lavender and blush-pink tinted glass panes framed by
 * 3D gold mullions, and suspended miniature 3D gold stars, pastel hearts & warm fairy drops.
 */
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { WALL_HEIGHT } from "../config/museumConfig.ts";
import { mats, shared } from "./props.tsx";

export const GALLERY_CHANDELIER_POSITIONS: readonly [number, number][] = [
  [-7.35, -3.25],
  [7.35, -3.25],
  [-7.35, -14.75],
  [7.35, -14.75],
];

const CEIL = WALL_HEIGHT; // 4.4 m
const INSIDE_EYE = new THREE.Vector3(0, 3.6, -9);

/** Rectangular flat ceiling cutout plate centered in XY before Rx(+90 deg) rotation. */
function makeCeilingCutoutPlate(outerW: number, outerD: number, holeW: number, holeD: number): THREE.ShapeGeometry {
  const ox = outerW / 2;
  const oz = outerD / 2;
  const ix = holeW / 2;
  const iz = holeD / 2;

  const shape = new THREE.Shape();
  shape.moveTo(-ox, -oz);
  shape.lineTo(ox, -oz);
  shape.lineTo(ox, oz);
  shape.lineTo(-ox, oz);
  shape.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-ix, -iz);
  hole.lineTo(-ix, iz);
  hole.lineTo(ix, iz);
  hole.lineTo(ix, -iz);
  hole.closePath();
  shape.holes.push(hole);

  return new THREE.ShapeGeometry(shape);
}

/** Creates an inward-facing (FrontSide visible from below inside the room) quad or triangle mesh geometry. */
function makeInwardPanel(pts: THREE.Vector3[]): THREE.BufferGeometry {
  const c = pts.reduce((acc, p) => acc.add(p), new THREE.Vector3()).divideScalar(pts.length);
  const toInside = INSIDE_EYE.clone().sub(c);

  const e1 = pts[1].clone().sub(pts[0]);
  const e2 = pts[2].clone().sub(pts[0]);
  const normal = new THREE.Vector3().crossVectors(e1, e2);
  const flip = normal.dot(toInside) < 0;

  const ordered = flip ? [...pts].reverse() : pts;
  const verts: number[] = [];
  const pushTri = (a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3) => {
    verts.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z);
  };
  pushTri(ordered[0], ordered[1], ordered[2]);
  if (ordered.length === 4) {
    pushTri(ordered[0], ordered[2], ordered[3]);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  geom.computeVertexNormals();
  return geom;
}

/** Merges multiple non-indexed panel geometries cleanly into a single draw call per tint color. */
function mergeGeoms(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  for (const g of list) totalVerts += g.attributes.position.count;
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  let offset = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array as Float32Array, offset * 3);
    norm.set(g.attributes.normal.array as Float32Array, offset * 3);
    offset += g.attributes.position.count;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
  return merged;
}

/** Builds a clean extruded rectangular cove collar. */
function makeRectRimExtrude(outerW: number, outerD: number, innerW: number, innerD: number, depth: number): THREE.ExtrudeGeometry {
  const ox = outerW / 2;
  const oz = outerD / 2;
  const ix = innerW / 2;
  const iz = innerD / 2;

  const outer = new THREE.Shape();
  outer.moveTo(-ox, -oz);
  outer.lineTo(ox, -oz);
  outer.lineTo(ox, oz);
  outer.lineTo(-ox, oz);
  outer.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-ix, -iz);
  hole.lineTo(-ix, iz);
  hole.lineTo(ix, iz);
  hole.lineTo(ix, -iz);
  hole.closePath();
  outer.holes.push(hole);

  return new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: false });
}

/** Builds a sloped trapezoidal/hipped 3D glass pavilion pane grid (alternating blush & lavender panes) + gold mullion struts. */
function buildAtriumGlassAndMullions() {
  const blushPanes: THREE.BufferGeometry[] = [];
  const lavenderPanes: THREE.BufferGeometry[] = [];
  const bars: { a: THREE.Vector3; b: THREE.Vector3; radius: number }[] = [];

  // Tier 1: Lower Atrium Lantern Sloped Skirt (y = 4.70 -> 5.18)
  const y1 = CEIL + 0.3; // 4.70
  const y2 = CEIL + 0.78; // 5.18
  const hx1 = 2.04, hz1 = 2.29; // base rectangle 4.08 x 4.58
  const hx2 = 1.24, hz2 = 1.44; // mid lantern cornice 2.48 x 2.88

  const tier1Corners = [
    { b: new THREE.Vector3(-hx1, y1, -9 - hz1), t: new THREE.Vector3(-hx2, y2, -9 - hz2) }, // NW
    { b: new THREE.Vector3(hx1, y1, -9 - hz1), t: new THREE.Vector3(hx2, y2, -9 - hz2) },   // NE
    { b: new THREE.Vector3(hx1, y1, -9 + hz1), t: new THREE.Vector3(hx2, y2, -9 + hz2) },   // SE
    { b: new THREE.Vector3(-hx1, y1, -9 + hz1), t: new THREE.Vector3(-hx2, y2, -9 + hz2) }, // SW
  ];

  for (let side = 0; side < 4; side++) {
    const c0 = tier1Corners[side];
    const c1 = tier1Corners[(side + 1) % 4];
    bars.push({ a: c0.b, b: c0.t, radius: 0.032 });

    // Subdivide each sloped wall cleanly into 3 glass bays framed by gold mullions
    const divs = 3;
    for (let k = 0; k < divs; k++) {
      const t0 = k / divs;
      const t1 = (k + 1) / divs;
      const b0 = c0.b.clone().lerp(c1.b, t0);
      const b1 = c0.b.clone().lerp(c1.b, t1);
      const u0 = c0.t.clone().lerp(c1.t, t0);
      const u1 = c0.t.clone().lerp(c1.t, t1);

      const pane = makeInwardPanel([b0, b1, u1, u0]);
      if ((side + k) % 2 === 0) blushPanes.push(pane);
      else lavenderPanes.push(pane);

      if (k > 0) bars.push({ a: b0, b: u0, radius: 0.02 });
    }
  }

  // Tier 2: Upper Pyramidal Lantern Skylight Cap (y = 5.20 -> 5.56)
  const y3 = CEIL + 0.8; // 5.20
  const y4 = CEIL + 1.16; // 5.56
  const hx3 = 1.24, hz3 = 1.44;
  const hx4 = 0.28, hz4 = 0.34; // small top crown cap 0.56 x 0.68

  const tier2Corners = [
    { b: new THREE.Vector3(-hx3, y3, -9 - hz3), t: new THREE.Vector3(-hx4, y4, -9 - hz4) },
    { b: new THREE.Vector3(hx3, y3, -9 - hz3), t: new THREE.Vector3(hx4, y4, -9 - hz4) },
    { b: new THREE.Vector3(hx3, y3, -9 + hz3), t: new THREE.Vector3(hx4, y4, -9 + hz4) },
    { b: new THREE.Vector3(-hx3, y3, -9 + hz3), t: new THREE.Vector3(-hx4, y4, -9 + hz4) },
  ];

  for (let side = 0; side < 4; side++) {
    const c0 = tier2Corners[side];
    const c1 = tier2Corners[(side + 1) % 4];
    bars.push({ a: c0.b, b: c0.t, radius: 0.028 });

    // Split each upper roof slope into 2 symmetrical panes
    for (let k = 0; k < 2; k++) {
      const b0 = c0.b.clone().lerp(c1.b, k / 2);
      const b1 = c0.b.clone().lerp(c1.b, (k + 1) / 2);
      const u0 = c0.t.clone().lerp(c1.t, k / 2);
      const u1 = c0.t.clone().lerp(c1.t, (k + 1) / 2);

      const pane = makeInwardPanel([b0, b1, u1, u0]);
      if ((side + k + 1) % 2 === 0) blushPanes.push(pane);
      else lavenderPanes.push(pane);

      if (k === 1) bars.push({ a: b0, b: u0, radius: 0.018 });
    }
  }

  // Seal top lantern peak cleanly with an inward-facing crown pane
  blushPanes.push(
    makeInwardPanel([
      new THREE.Vector3(-hx4, y4, -9 - hz4),
      new THREE.Vector3(hx4, y4, -9 - hz4),
      new THREE.Vector3(hx4, y4, -9 + hz4),
      new THREE.Vector3(-hx4, y4, -9 + hz4),
    ])
  );

  // Build horizontal mid-cornice & upper peak bars + sloped mullions
  const up = new THREE.Vector3(0, 1, 0);
  const struts = bars.map(({ a, b, radius }) => {
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const dir = b.clone().sub(a);
    const len = dir.length();
    const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.normalize());
    return {
      pos: [mid.x, mid.y, mid.z] as [number, number, number],
      quat: [quat.x, quat.y, quat.z, quat.w] as [number, number, number, number],
      scale: [radius, len + 0.02, radius] as [number, number, number],
    };
  });

  // Curved golden corner arches rising gracefully from all 4 pillar capitals up to mid-lantern cornice
  const arches = [
    { sx: -1, sz: -1 },
    { sx: 1, sz: -1 },
    { sx: 1, sz: 1 },
    { sx: -1, sz: 1 },
  ].map(({ sx, sz }) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 2.24, CEIL - 0.14, -9 + sz * 2.49),
      new THREE.Vector3(sx * 2.02, CEIL + 0.14, -9 + sz * 2.26),
      new THREE.Vector3(sx * 1.64, CEIL + 0.56, -9 + sz * 1.86),
      new THREE.Vector3(sx * 1.24, y2, -9 + sz * 1.44),
    ]);
    return new THREE.TubeGeometry(curve, 18, 0.036, 8, false);
  });

  // Gentle decorative arched tie ribs connecting pillar capitals along the 4 sides of the atrium opening
  const sideArches = [
    [new THREE.Vector3(-2.18, CEIL - 0.12, -6.54), new THREE.Vector3(0, CEIL + 0.24, -6.68), new THREE.Vector3(2.18, CEIL - 0.12, -6.54)],
    [new THREE.Vector3(-2.18, CEIL - 0.12, -11.46), new THREE.Vector3(0, CEIL + 0.24, -11.32), new THREE.Vector3(2.18, CEIL - 0.12, -11.46)],
    [new THREE.Vector3(-2.18, CEIL - 0.12, -6.54), new THREE.Vector3(-2.06, CEIL + 0.24, -9.0), new THREE.Vector3(-2.18, CEIL - 0.12, -11.46)],
    [new THREE.Vector3(2.18, CEIL - 0.12, -6.54), new THREE.Vector3(2.06, CEIL + 0.24, -9.0), new THREE.Vector3(2.18, CEIL - 0.12, -11.46)],
  ].map((pts) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.032, 8, false));

  return {
    blushGlass: mergeGeoms(blushPanes),
    lavenderGlass: mergeGeoms(lavenderPanes),
    struts,
    arches: [...arches, ...sideArches],
  };
}

/** Small 3D 5-point extruded gold star geometry. */
function makeStarGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? 0.072 : 0.031;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 });
  g.center();
  return g;
}

/** Small cute 3D extruded pastel heart geometry. */
function makeHeartGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.048);
  s.bezierCurveTo(0.068, -0.004, 0.066, 0.056, 0.032, 0.062);
  s.bezierCurveTo(0.012, 0.066, 0.0, 0.046, 0, 0.036);
  s.bezierCurveTo(0, 0.046, -0.012, 0.066, -0.032, 0.062);
  s.bezierCurveTo(-0.066, 0.056, -0.068, -0.004, 0, -0.048);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 });
  g.center();
  return g;
}



interface DropSpec {
  x: number;
  z: number;
  topY: number;
  len: number;
  kind: "star" | "heartPink" | "heartLav" | "fairy";
  rotY: number;
}

// Balanced ring of short hanging stars, hearts, and fairy-light teardrops clearing z = -9.0 fairy strand
const HANGING_DROPS: DropSpec[] = [
  { x: -1.16, z: -7.68, topY: CEIL + 0.78, len: 0.48, kind: "star", rotY: 0.4 },
  { x: 1.16, z: -7.68, topY: CEIL + 0.78, len: 0.56, kind: "star", rotY: -0.4 },
  { x: -1.16, z: -10.32, topY: CEIL + 0.78, len: 0.56, kind: "star", rotY: -0.35 },
  { x: 1.16, z: -10.32, topY: CEIL + 0.78, len: 0.48, kind: "star", rotY: 0.35 },

  { x: -0.52, z: -7.58, topY: CEIL + 0.78, len: 0.62, kind: "heartPink", rotY: 0.2 },
  { x: 0.52, z: -7.58, topY: CEIL + 0.78, len: 0.42, kind: "fairy", rotY: 0 },
  { x: -0.52, z: -10.42, topY: CEIL + 0.78, len: 0.42, kind: "fairy", rotY: 0 },
  { x: 0.52, z: -10.42, topY: CEIL + 0.78, len: 0.62, kind: "heartLav", rotY: -0.2 },

  { x: -1.24, z: -8.35, topY: CEIL + 0.78, len: 0.66, kind: "heartLav", rotY: 1.2 },
  { x: -1.24, z: -9.65, topY: CEIL + 0.78, len: 0.44, kind: "fairy", rotY: 0 },
  { x: 1.24, z: -8.35, topY: CEIL + 0.78, len: 0.44, kind: "fairy", rotY: 0 },
  { x: 1.24, z: -9.65, topY: CEIL + 0.78, len: 0.66, kind: "heartPink", rotY: -1.2 },

  { x: 0, z: -8.1, topY: CEIL + 1.15, len: 0.55, kind: "star", rotY: 0 },
  { x: 0, z: -9.9, topY: CEIL + 1.15, len: 0.55, kind: "star", rotY: Math.PI / 6 },
];

export function MemoryGalleryCeiling() {
  const geoms = useMemo(() => {
    // Central opening framed tightly by the 4 pillars (inner abacus faces +/-2.16, -6.59/-11.41)
    const holeW = 4.3;
    const holeD = 4.8;
    const pavilion = buildAtriumGlassAndMullions();

    return {
      // Main blush-pink outer ceiling plate
      outerCeiling: makeCeilingCutoutPlate(20, 18, holeW, holeD),
      // Recessed stepped cove skirt (y = 4.40 -> 4.70) around atrium base
      coveDrum: makeInwardPanel([
        new THREE.Vector3(-2.15, CEIL, -6.6),
        new THREE.Vector3(2.15, CEIL, -6.6),
        new THREE.Vector3(2.04, CEIL + 0.3, -6.71),
        new THREE.Vector3(-2.04, CEIL + 0.3, -6.71),
      ]),
      coveDrumN: makeInwardPanel([
        new THREE.Vector3(2.15, CEIL, -11.4),
        new THREE.Vector3(-2.15, CEIL, -11.4),
        new THREE.Vector3(-2.04, CEIL + 0.3, -11.29),
        new THREE.Vector3(2.04, CEIL + 0.3, -11.29),
      ]),
      coveDrumW: makeInwardPanel([
        new THREE.Vector3(-2.15, CEIL, -11.4),
        new THREE.Vector3(-2.15, CEIL, -6.6),
        new THREE.Vector3(-2.04, CEIL + 0.3, -6.71),
        new THREE.Vector3(-2.04, CEIL + 0.3, -11.29),
      ]),
      coveDrumE: makeInwardPanel([
        new THREE.Vector3(2.15, CEIL, -6.6),
        new THREE.Vector3(2.15, CEIL, -11.4),
        new THREE.Vector3(2.04, CEIL + 0.3, -11.29),
        new THREE.Vector3(2.04, CEIL + 0.3, -6.71),
      ]),
      // Stepped cream & gold cove trims around atrium opening
      atriumCreamRim: makeRectRimExtrude(holeW + 0.24, holeD + 0.24, holeW, holeD, 0.06),
      atriumGoldRim: makeRectRimExtrude(holeW + 0.08, holeD + 0.08, holeW - 0.14, holeD - 0.14, 0.085),
      // Pavilion glass & mullions
      blushGlass: pavilion.blushGlass,
      lavenderGlass: pavilion.lavenderGlass,
      struts: pavilion.struts,
      arches: pavilion.arches,
      star: makeStarGeo(),
      heart: makeHeartGeo(),
    };
  }, []);

  const matsCeil = useMemo(
    () => ({
      // Light pale blush-cream ceiling & soft pastel cove calibrated for smooth, glare-free lighting
      blushCeiling: new THREE.MeshStandardMaterial({
        color: "#fbeaf0",
        roughness: 0.92,
        metalness: 0,
      }),
      covePink: new THREE.MeshStandardMaterial({
        color: "#f5dbe6",
        roughness: 0.85,
        metalness: 0,
      }),
      blushGlass: new THREE.MeshStandardMaterial({
        color: "#f4abc9",
        roughness: 0.26,
        metalness: 0.05,
        transparent: true,
        opacity: 0.86,
        emissive: "#d978a4",
        emissiveIntensity: 0.12,
      }),
      lavenderGlass: new THREE.MeshStandardMaterial({
        color: "#c5aee8",
        roughness: 0.26,
        metalness: 0.05,
        transparent: true,
        opacity: 0.86,
        emissive: "#9d80d4",
        emissiveIntensity: 0.12,
      }),
      heartPink: new THREE.MeshStandardMaterial({
        color: "#f7a4c7",
        roughness: 0.45,
        emissive: "#d96a9a",
        emissiveIntensity: 0.16,
      }),
      heartLav: new THREE.MeshStandardMaterial({
        color: "#ceb6f4",
        roughness: 0.45,
        emissive: "#9f80d8",
        emissiveIntensity: 0.16,
      }),
      fairyGlow: new THREE.MeshBasicMaterial({
        color: "#fff1cf",
      }),
    }),
    []
  );

  useEffect(
    () => () => {
      geoms.outerCeiling.dispose();
      geoms.coveDrum.dispose();
      geoms.coveDrumN.dispose();
      geoms.coveDrumW.dispose();
      geoms.coveDrumE.dispose();
      geoms.atriumCreamRim.dispose();
      geoms.atriumGoldRim.dispose();
      geoms.blushGlass.dispose();
      geoms.lavenderGlass.dispose();
      geoms.arches.forEach((a) => a.dispose());
      geoms.star.dispose();
      geoms.heart.dispose();
      Object.values(matsCeil).forEach((m) => m.dispose());
    },
    [geoms, matsCeil]
  );

  return (
    <group>
      {/* 1. Matte Dusty Blush-Pink Surrounding Ceiling Plane (y = 4.40 m, crisp contrast under lighting) */}
      <mesh geometry={geoms.outerCeiling} material={matsCeil.blushCeiling} rotation={[Math.PI / 2, 0, 0]} position={[0, CEIL, -9]} />

      {/* 2. Stepped Cream & Gold Perimeter Cove Border along top of Memory Gallery walls */}
      {[-9.64, 9.64].map((x) => (
        <mesh key={`pcove-c-x-${x}`} geometry={shared.geo.box} material={mats.ivory} position={[x, CEIL - 0.018, -9]} scale={[0.26, 0.036, 17.54]} />
      ))}
      {[-0.36, -17.64].map((z) => (
        <mesh key={`pcove-c-z-${z}`} geometry={shared.geo.box} material={mats.ivory} position={[0, CEIL - 0.018, z]} scale={[19.02, 0.036, 0.26]} />
      ))}
      {[-9.52, 9.52].map((x) => (
        <mesh key={`pcove-g-x-${x}`} geometry={shared.geo.box} material={mats.gold} position={[x, CEIL - 0.03, -9]} scale={[0.06, 0.056, 17.08]} />
      ))}
      {[-0.48, -17.52].map((z) => (
        <mesh key={`pcove-g-z-${z}`} geometry={shared.geo.box} material={mats.gold} position={[0, CEIL - 0.03, z]} scale={[18.98, 0.056, 0.06]} />
      ))}

      {/* 3. Atrium Stepped Cream & Gold Curb + Pastel Cove Drum leading up to Glass Skylight */}
      <mesh geometry={geoms.atriumCreamRim} material={mats.ivory} rotation={[Math.PI / 2, 0, 0]} position={[0, CEIL + 0.015, -9]} />
      <mesh geometry={geoms.atriumGoldRim} material={mats.gold} rotation={[Math.PI / 2, 0, 0]} position={[0, CEIL + 0.025, -9]} />
      <mesh geometry={geoms.coveDrum} material={matsCeil.covePink} />
      <mesh geometry={geoms.coveDrumN} material={matsCeil.covePink} />
      <mesh geometry={geoms.coveDrumW} material={matsCeil.covePink} />
      <mesh geometry={geoms.coveDrumE} material={matsCeil.covePink} />

      {/* Crisp Golden Cornice Rings at Atrium Base (y = 4.70), Mid Lantern (y = 5.19), and Peak Crown (y = 5.56) */}
      {[
        { y: CEIL + 0.3, w: 4.12, d: 4.62, t: 0.06, h: 0.048 },
        { y: CEIL + 0.79, w: 2.52, d: 2.92, t: 0.055, h: 0.048 },
        { y: CEIL + 1.16, w: 0.62, d: 0.74, t: 0.048, h: 0.04 },
      ].map(({ y, w, d, t, h }) => (
        <group key={`cornice-${y}`} position={[0, y, -9]}>
          <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 0, -d / 2]} scale={[w + t, h, t]} />
          <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 0, d / 2]} scale={[w + t, h, t]} />
          <mesh geometry={shared.geo.box} material={mats.gold} position={[-w / 2, 0, 0]} scale={[t, h, d - t]} />
          <mesh geometry={shared.geo.box} material={mats.gold} position={[w / 2, 0, 0]} scale={[t, h, d - t]} />
        </group>
      ))}

      {/* 4. Raised 3D Pastel Lavender & Blush-Pink Glass Pavilion Panels + 3D Golden Mullions */}
      <mesh geometry={geoms.blushGlass} material={matsCeil.blushGlass} />
      <mesh geometry={geoms.lavenderGlass} material={matsCeil.lavenderGlass} />
      {geoms.struts.map((s, idx) => (
        <mesh key={`mullion-${idx}`} geometry={shared.geo.cylLow} material={mats.gold} position={s.pos} quaternion={s.quat} scale={s.scale} />
      ))}

      {/* Graceful Curved Golden Arches rising from all 4 Pillar Capitals + Arching Tie Ribs */}
      {geoms.arches.map((archGeo, idx) => (
        <mesh key={`arch-${idx}`} geometry={archGeo} material={mats.gold} />
      ))}

      {/* Peak Crown Finial Medallion inside Atrium Apex */}
      <group position={[0, CEIL + 1.155, -9]}>
        <mesh geometry={shared.geo.cyl} material={mats.gold} scale={[0.14, 0.03, 0.14]} />
        <mesh geometry={shared.geo.sphereLow} material={matsCeil.fairyGlow} position={[0, -0.03, 0]} scale={0.045} />
      </group>

      {/* 5. Delicate Suspended 3D Gold Stars, Pastel Hearts & Warm Fairy-Light Drops */}
      {HANGING_DROPS.map((d, idx) => {
        const yEnd = d.topY - d.len;
        return (
          <group key={`drop-${idx}`}>
            <mesh geometry={shared.geo.cylLow} material={mats.gold} position={[d.x, d.topY - d.len / 2, d.z]} scale={[0.0045, d.len, 0.0045]} />
            {d.kind === "star" && (
              <mesh geometry={geoms.star} material={mats.gold} position={[d.x, yEnd, d.z]} rotation={[0, d.rotY, 0]} />
            )}
            {d.kind === "heartPink" && (
              <mesh geometry={geoms.heart} material={matsCeil.heartPink} position={[d.x, yEnd, d.z]} rotation={[0, d.rotY, 0]} />
            )}
            {d.kind === "heartLav" && (
              <mesh geometry={geoms.heart} material={matsCeil.heartLav} position={[d.x, yEnd, d.z]} rotation={[0, d.rotY, 0]} />
            )}
            {d.kind === "fairy" && (
              <group position={[d.x, yEnd, d.z]}>
                <mesh geometry={shared.geo.sphereLow} material={matsCeil.fairyGlow} scale={[0.028, 0.038, 0.028]} />
                <mesh geometry={shared.geo.cylLow} material={mats.gold} position={[0, 0.034, 0]} scale={[0.012, 0.014, 0.012]} />
              </group>
            )}
          </group>
        );
      })}

    </group>
  );
}
