/**
 * Smooth proximity-animated luxury ivory, blush-pink & champagne-gold museum double doors
 * (and single-door support for narrow openings) used across museum doorways, featuring
 * blush-tinted reflective glass upper inset panels with central golden cameo medallions
 * and completely opaque lower panels and frames.
 * Purely visual & non-colliding so existing doorway navigation and transitions stay untouched.
 */
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { audio } from "../audio/AudioManager.ts";
import { WALLS } from "../config/museumConfig.ts";
import { damp, prefersReducedMotion } from "../utils/transitions.ts";
import { player } from "./player.ts";
import { mats, shared } from "./props.tsx";
import { getState } from "./store.ts";

interface PortalSpec {
  id: string;
  axis: "x" | "z";
  c: number;
  at: number;
  width: number;
  height: number;
}

const MAX_OPEN_RAD = Math.PI * 0.486; // ~87.5°, swings wide inside doorway & clears adjacent walls
const OPEN_DIST = 4.4;
const CLOSE_DIST = 5.2;
const HINGE_INSET = 0.04; // Shifts hinge pin 4 cm clear of DoorFrame jamb so leaf thickness never clips into jamb
const CENTER_SEAM_GAP = 0.012; // 12 mm per leaf cleanly covered by the 26 mm center astragal (zero overlap)

export interface DoorOrnamentTextures {
  upperTex: THREE.CanvasTexture;
  lowerTex: THREE.CanvasTexture;
}

function drawFourPointStar(g: CanvasRenderingContext2D, cx: number, cy: number, rOuter: number, rInner: number): void {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rr = i % 2 === 0 ? rOuter : rInner;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  g.fill();
}

/** Procedural glass reflection & opaque lower blush-pink coffer textures shared across museum doors. */
export function createDoorOrnamentTextures(): DoorOrnamentTextures {
  // Upper inset glass sheen texture (subtle blush-crystal tone + diagonal light reflection streaks & bevel rim)
  const uc = document.createElement("canvas");
  uc.width = 512;
  uc.height = 768;
  const ug = uc.getContext("2d")!;

  // Clear dark base so emissiveMap adds light reflection streaks & bevel gleam without milky washout
  ug.fillStyle = "#080306";
  ug.fillRect(0, 0, 512, 768);

  // Subtle diagonal glass light reflection bands for realistic pane gleam across viewing angles
  const gleam1 = ug.createLinearGradient(70, 90, 290, 290);
  gleam1.addColorStop(0, "rgba(255, 255, 255, 0)");
  gleam1.addColorStop(0.45, "rgba(255, 250, 253, 0.55)");
  gleam1.addColorStop(0.55, "rgba(255, 252, 254, 0.68)");
  gleam1.addColorStop(1, "rgba(255, 255, 255, 0)");
  ug.fillStyle = gleam1;
  ug.beginPath();
  ug.moveTo(0, 270);
  ug.lineTo(290, 0);
  ug.lineTo(430, 0);
  ug.lineTo(0, 410);
  ug.closePath();
  ug.fill();

  const gleam2 = ug.createLinearGradient(250, 320, 420, 480);
  gleam2.addColorStop(0, "rgba(255, 255, 255, 0)");
  gleam2.addColorStop(0.5, "rgba(255, 250, 253, 0.45)");
  gleam2.addColorStop(1, "rgba(255, 255, 255, 0)");
  ug.fillStyle = gleam2;
  ug.beginPath();
  ug.moveTo(150, 768);
  ug.lineTo(512, 418);
  ug.lineTo(512, 504);
  ug.lineTo(238, 768);
  ug.closePath();
  ug.fill();

  // Delicate polished perimeter chamfer catchlight inside the golden glazing bead
  ug.strokeStyle = "rgba(255, 245, 250, 0.42)";
  ug.lineWidth = 12;
  ug.strokeRect(8, 8, 496, 752);

  const upperTex = new THREE.CanvasTexture(uc);
  upperTex.colorSpace = THREE.SRGBColorSpace;
  upperTex.needsUpdate = true;

  // Lower blush-pink raised coffer panel texture (completely opaque)
  const lc = document.createElement("canvas");
  lc.width = 512;
  lc.height = 384;
  const lg = lc.getContext("2d")!;

  const lGrad = lg.createLinearGradient(0, 0, 0, 384);
  lGrad.addColorStop(0, "#fae0ea");
  lGrad.addColorStop(0.5, "#f7cce0");
  lGrad.addColorStop(1, "#f4bfd4");
  lg.fillStyle = lGrad;
  lg.fillRect(0, 0, 512, 384);

  lg.strokeStyle = "#d9b36a";
  lg.lineWidth = 10;
  lg.strokeRect(20, 20, 472, 344);
  lg.strokeStyle = "rgba(217, 179, 106, 0.65)";
  lg.lineWidth = 3.5;
  lg.strokeRect(38, 38, 436, 308);

  // Subtle center diamond emblem
  lg.save();
  lg.translate(256, 192);
  lg.strokeStyle = "rgba(217, 179, 106, 0.65)";
  lg.lineWidth = 3;
  lg.beginPath();
  lg.moveTo(0, -48);
  lg.lineTo(66, 0);
  lg.lineTo(0, 48);
  lg.lineTo(-66, 0);
  lg.closePath();
  lg.stroke();
  lg.fillStyle = "#d9b36a";
  drawFourPointStar(lg, 0, 0, 18, 6);
  lg.restore();

  const lowerTex = new THREE.CanvasTexture(lc);
  lowerTex.colorSpace = THREE.SRGBColorSpace;
  lowerTex.needsUpdate = true;

  return { upperTex, lowerTex };
}

/** Shared hook returning blush-tinted physical glass upper material & opaque lower panel material. */
export function useMuseumDoorMaterials(): { upperMat: THREE.MeshPhysicalMaterial; lowerMat: THREE.MeshStandardMaterial } {
  const { upperTex, lowerTex, upperMat, lowerMat } = useMemo(() => {
    const { upperTex: uTex, lowerTex: lTex } = createDoorOrnamentTextures();
    const uMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#fae2ec"),
      emissive: new THREE.Color("#fff8fb"),
      emissiveMap: uTex,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.21,
      roughness: 0.04,
      metalness: 0.06,
      ior: 1.52,
      reflectivity: 0.96,
      specularIntensity: 1.0,
      specularColor: new THREE.Color("#fff6fa"),
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      depthWrite: false,
    });
    const lMat = new THREE.MeshStandardMaterial({
      map: lTex,
      roughness: 0.52,
      metalness: 0.05,
    });
    return { upperTex: uTex, lowerTex: lTex, upperMat: uMat, lowerMat: lMat };
  }, []);

  useEffect(
    () => () => {
      upperTex.dispose();
      lowerTex.dispose();
      upperMat.dispose();
      lowerMat.dispose();
    },
    [upperTex, lowerTex, upperMat, lowerMat]
  );

  return { upperMat, lowerMat };
}

/** Non-overlapping hollow rectangular frame built from four edge-fitted strips (zero z-fighting). */
function HollowRectFrame({
  cx,
  cy,
  w,
  h,
  barW,
  barH,
  depth,
  material,
}: {
  cx: number;
  cy: number;
  w: number;
  h: number;
  barW: number;
  barH: number;
  depth: number;
  material: THREE.Material;
}) {
  const innerSpan = Math.max(0.01, w - barW * 2);
  return (
    <group>
      <mesh geometry={shared.geo.box} material={material} position={[cx - (w - barW) / 2, cy, 0]} scale={[barW, h, depth]} />
      <mesh geometry={shared.geo.box} material={material} position={[cx + (w - barW) / 2, cy, 0]} scale={[barW, h, depth]} />
      <mesh geometry={shared.geo.box} material={material} position={[cx, cy + (h - barH) / 2, 0]} scale={[innerSpan, barH, depth]} />
      <mesh geometry={shared.geo.box} material={material} position={[cx, cy - (h - barH) / 2, 0]} scale={[innerSpan, barH, depth]} />
    </group>
  );
}

/** Luxury ivory, blush-pink & champagne-gold museum door leaf with transparent upper glass inset & opaque lower coffer panel. */
export function OpaqueMuseumDoorLeaf({
  sideSign,
  width,
  height,
  upperPanelMat,
  lowerPanelMat,
  includeAstragal = false,
  astragalOffset = 0,
  includeHingeBarrel = false,
}: {
  /** +1 for left hinge (extends +x), -1 for right hinge (extends -x). */
  sideSign: 1 | -1;
  width: number;
  height: number;
  upperPanelMat: THREE.Material;
  lowerPanelMat: THREE.MeshStandardMaterial;
  includeAstragal?: boolean;
  astragalOffset?: number;
  includeHingeBarrel?: boolean;
}) {
  const cx = sideSign * (width / 2);
  const depth = 0.056;
  const stileW = Math.min(0.11, width * 0.12);
  const topRailH = Math.min(0.15, height * 0.06);
  const bottomRailH = Math.min(0.16, height * 0.06);
  const midRailH = Math.min(0.14, height * 0.052);
  const innerW = Math.max(0.22, width - stileW * 2);

  // Lower coffer panel bounds (completely opaque)
  const lowerH = Math.max(0.32, height * 0.25);
  const lowerY = bottomRailH + lowerH / 2;
  const midRailY = bottomRailH + lowerH + midRailH / 2;

  // Upper glass inset window & golden stepped frame bounds
  const upperBottomY = bottomRailH + lowerH + midRailH;
  const upperH = Math.max(0.55, height - topRailH - upperBottomY);
  const upperY = upperBottomY + upperH / 2;

  const outerBezelW = innerW - 0.06;
  const outerBezelH = upperH - 0.06;
  const stepIvoryW = innerW - 0.116;
  const stepIvoryH = upperH - 0.116;
  const insetMargin = Math.min(0.18, innerW * 0.34, upperH * 0.24);
  const glassW = Math.max(0.14, innerW - insetMargin);
  const glassH = Math.max(0.38, upperH - insetMargin);
  const cameoScale = Math.min(1, glassW / 1.05, glassH / 1.35);

  const handleX = sideSign * (width - stileW / 2);
  const astragalX = sideSign * (width + astragalOffset);
  const barrelOffset = includeHingeBarrel ? 0.036 : 0;
  const stileLX = sideSign * (barrelOffset + (stileW - barrelOffset) / 2);
  const stileLW = Math.max(0.02, stileW - barrelOffset);
  const kickBottomH = 0.036;
  const upperBodyH = Math.max(0.1, height - kickBottomH);
  const stepToInnerGoldW = Math.max(0.004, (stepIvoryW - (glassW + 0.028)) / 2);
  const stepToInnerGoldH = Math.max(0.004, (stepIvoryH - (glassH + 0.028)) / 2);

  return (
    <group>
      {/* Cylindrical ivory pivot heel & gold hinge knuckles centered on pivot axis (zero jamb clipping) */}
      {includeHingeBarrel && (
        <group>
          <mesh geometry={shared.geo.cylLow} material={mats.gold} position={[0, kickBottomH / 2, 0]} scale={[0.0355, kickBottomH, 0.0355]} />
          <mesh geometry={shared.geo.cyl} material={mats.ivory} position={[0, kickBottomH + upperBodyH / 2, 0]} scale={[0.0345, upperBodyH, 0.0345]} />
          {[height * 0.14, height * 0.5, height * 0.86].map((ky) => (
            <mesh key={ky} geometry={shared.geo.cylLow} material={mats.gold} position={[0, ky, 0]} scale={[0.0365, 0.085, 0.0365]} />
          ))}
        </group>
      )}

      {/* Bottom brass kick sweep sitting strictly below upper stiles & bottom rail */}
      <mesh
        geometry={shared.geo.box}
        material={mats.gold}
        position={[sideSign * (barrelOffset + (width - barrelOffset) / 2), kickBottomH / 2, 0]}
        scale={[width - barrelOffset, kickBottomH, depth + 0.016]}
      />

      {/* Vertical stiles framing left/right leaf edges cleanly above the bottom kick plate */}
      <mesh
        geometry={shared.geo.box}
        material={mats.ivory}
        position={[stileLX, kickBottomH + upperBodyH / 2, 0]}
        scale={[stileLW, upperBodyH, depth + 0.014]}
      />
      <mesh
        geometry={shared.geo.box}
        material={mats.ivory}
        position={[sideSign * (width - stileW / 2), kickBottomH + upperBodyH / 2, 0]}
        scale={[stileW, upperBodyH, depth + 0.014]}
      />

      {/* Horizontal rails recessed 2 mm inside stile thickness to prevent coplanar seam z-fighting */}
      <mesh geometry={shared.geo.box} material={mats.ivory} position={[cx, height - topRailH / 2, 0]} scale={[innerW, topRailH, depth + 0.01]} />
      <mesh geometry={shared.geo.box} material={mats.ivory} position={[cx, midRailY, 0]} scale={[innerW, midRailH, depth + 0.01]} />
      <mesh
        geometry={shared.geo.box}
        material={mats.ivory}
        position={[cx, kickBottomH + (bottomRailH - kickBottomH) / 2, 0]}
        scale={[innerW, Math.max(0.02, bottomRailH - kickBottomH), depth + 0.01]}
      />

      {/* Center champagne-gold horizontal molding bands mounted flush on both lock rail faces (zero overlap) */}
      {([-1, 1] as const).map((face) => (
        <mesh
          key={`mg-${face}`}
          geometry={shared.geo.box}
          material={mats.gold}
          position={[cx, midRailY, face * ((depth + 0.01) / 2 + 0.0025)]}
          scale={[innerW, 0.026, 0.005]}
        />
      ))}

      {/* Outer ivory margin surrounding window bezel without overlapping stiles, rails, or inner glass frames */}
      <HollowRectFrame
        cx={cx}
        cy={upperY}
        w={innerW}
        h={upperH}
        barW={Math.max(0.01, (innerW - outerBezelW) / 2)}
        barH={Math.max(0.01, (upperH - outerBezelH) / 2)}
        depth={depth}
        material={mats.ivory}
      />

      {/* Upper stepped gold outer bezel, ivory trim step, and inner gold glazing fillet (strictly non-overlapping annuli) */}
      <HollowRectFrame
        cx={cx}
        cy={upperY}
        w={outerBezelW}
        h={outerBezelH}
        barW={0.028}
        barH={0.028}
        depth={depth + 0.012}
        material={mats.gold}
      />
      <HollowRectFrame
        cx={cx}
        cy={upperY}
        w={stepIvoryW}
        h={stepIvoryH}
        barW={stepToInnerGoldW}
        barH={stepToInnerGoldH}
        depth={depth + 0.018}
        material={mats.ivory}
      />
      <HollowRectFrame
        cx={cx}
        cy={upperY}
        w={glassW + 0.028}
        h={glassH + 0.028}
        barW={0.014}
        barH={0.014}
        depth={depth + 0.024}
        material={mats.gold}
      />

      {/* Transparent blush-tinted museum glass pane fitted cleanly inside the golden decorative borders */}
      <mesh
        geometry={shared.geo.box}
        material={upperPanelMat}
        position={[cx, upperY, 0]}
        scale={[glassW, glassH, 0.006]}
        renderOrder={2}
      />

      {/* Preserved central champagne-gold cameo ornament & delicate corner accents suspended cleanly in the glass */}
      <group position={[cx, upperY, 0]} scale={cameoScale}>
        <mesh geometry={shared.geo.torus} material={mats.gold} scale={[0.24, 0.3, 0.16]} />
        <mesh geometry={shared.geo.torus} material={mats.gold} scale={[0.195, 0.25, 0.13]} />
        <mesh geometry={shared.geo.octa} material={mats.gold} scale={[0.022, 0.08, 0.019]} />
        <mesh geometry={shared.geo.octa} material={mats.gold} scale={[0.08, 0.022, 0.015]} />
        <mesh geometry={shared.geo.sphereLow} material={mats.blush} scale={[0.018, 0.018, 0.022]} />
        {([-0.155, 0.155] as const).map((oy) => (
          <group key={oy} position={[0, oy, 0]}>
            <mesh geometry={shared.geo.octa} material={mats.gold} scale={[0.011, 0.036, 0.017]} />
            <mesh geometry={shared.geo.octa} material={mats.gold} scale={[0.036, 0.011, 0.014]} />
          </group>
        ))}
      </group>
      {([-1, 1] as const).map((sx) =>
        ([-1, 1] as const).map((sy) => (
          <group
            key={`${sx}${sy}`}
            position={[cx + sx * (glassW / 2 - 0.038), upperY + sy * (glassH / 2 - 0.038), 0]}
          >
            <mesh geometry={shared.geo.box} material={mats.gold} position={[-sx * 0.02, 0, 0]} scale={[0.048, 0.01, 0.018]} />
            <mesh geometry={shared.geo.box} material={mats.gold} position={[0, -sy * 0.02, 0]} scale={[0.01, 0.048, 0.014]} />
            <mesh geometry={shared.geo.sphereLow} material={mats.gold} position={[sx * 0.008, sy * 0.008, 0]} scale={[0.012, 0.012, 0.02]} />
          </group>
        ))
      )}

      {/* Non-overlapping lower ivory margin, raised gold bezel ring & opaque blush-pink coffer panel */}
      <HollowRectFrame
        cx={cx}
        cy={lowerY}
        w={innerW}
        h={lowerH}
        barW={0.03}
        barH={0.025}
        depth={depth}
        material={mats.ivory}
      />
      <HollowRectFrame
        cx={cx}
        cy={lowerY}
        w={innerW - 0.06}
        h={lowerH - 0.05}
        barW={0.025}
        barH={0.025}
        depth={depth + 0.012}
        material={mats.gold}
      />
      <mesh
        geometry={shared.geo.box}
        material={lowerPanelMat}
        position={[cx, lowerY, 0]}
        scale={[innerW - 0.11, lowerH - 0.1, depth + 0.02]}
      />

      {/* Light-tight center meeting astragal covering seam between double doors */}
      {includeAstragal && (
        <mesh
          geometry={shared.geo.box}
          material={mats.gold}
          position={[astragalX, height / 2, 0]}
          scale={[0.024, height - 0.004, depth + 0.024]}
        />
      )}

      {/* Premium champagne-gold museum pull-bar door handles mounted flush on the vertical meeting stile */}
      {([-1, 1] as const).map((face) => {
        const zBase = face * (depth / 2 + 0.014);
        const barZ = face * (depth / 2 + 0.064);
        return (
          <group key={face}>
            {/* Decorative gold escutcheon backplate */}
            <mesh geometry={shared.geo.box} material={mats.gold} position={[handleX, 1.07, zBase]} scale={[0.056, 0.34, 0.014]} />
            {/* Rounded upper/lower handle finials & horizontal standoffs */}
            <mesh geometry={shared.geo.cylLow} material={mats.gold} position={[handleX, 1.24, zBase]} rotation={[Math.PI / 2, 0, 0]} scale={[0.028, 0.016, 0.028]} />
            <mesh geometry={shared.geo.cylLow} material={mats.gold} position={[handleX, 0.9, zBase]} rotation={[Math.PI / 2, 0, 0]} scale={[0.028, 0.016, 0.028]} />
            <mesh geometry={shared.geo.cylLow} material={mats.gold} position={[handleX, 1.18, (zBase + barZ) / 2]} rotation={[Math.PI / 2, 0, 0]} scale={[0.014, 0.05, 0.014]} />
            <mesh geometry={shared.geo.cylLow} material={mats.gold} position={[handleX, 0.96, (zBase + barZ) / 2]} rotation={[Math.PI / 2, 0, 0]} scale={[0.014, 0.05, 0.014]} />
            {/* Sleek vertical champagne-gold museum pull handle */}
            <mesh geometry={shared.geo.cylLow} material={mats.gold} position={[handleX, 1.07, barZ]} scale={[0.016, 0.3, 0.016]} />
            <mesh geometry={shared.geo.sphereLow} material={mats.gold} position={[handleX, 1.22, barZ]} scale={0.022} />
            <mesh geometry={shared.geo.sphereLow} material={mats.gold} position={[handleX, 0.92, barZ]} scale={0.022} />
          </group>
        );
      })}
    </group>
  );
}

export function PortalDoors() {
  const portals = useMemo<PortalSpec[]>(() => {
    const out: PortalSpec[] = [];
    for (const w of WALLS) {
      w.doors.forEach((d, i) => {
        out.push({ id: `${w.id}-${i}`, axis: w.axis, c: w.c, at: d.at, width: d.width, height: d.height });
      });
    }
    return out;
  }, []);

  const { upperMat, lowerMat } = useMuseumDoorMaterials();

  const leftRefs = useRef<(THREE.Group | null)[]>([]);
  const rightRefs = useRef<(THREE.Group | null)[]>([]);
  const states = useRef(portals.map(() => ({ open: false, swingSide: -1 as 1 | -1, angle: 0 })));

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const reduced = prefersReducedMotion();

    for (let i = 0; i < portals.length; i++) {
      const p = portals[i];
      const st = states.current[i];
      const px = p.axis === "x" ? p.at : p.c;
      const pz = p.axis === "x" ? p.c : p.at;
      const dist = Math.hypot(player.x - px, player.z - pz);

      const wasOpen = st.open;
      const nextOpen = wasOpen ? dist <= CLOSE_DIST : dist <= OPEN_DIST;
      // Pick swing direction strictly away from the approaching player only when starting from a closed state
      // so turning or re-entering while partially open never flips doors abruptly through zero.
      if (nextOpen && !wasOpen && Math.abs(st.angle) <= 0.02) {
        const localZ = p.axis === "x" ? player.z - p.c : player.x - p.c;
        st.swingSide = localZ >= 0 ? -1 : 1;
      }
      if (nextOpen !== wasOpen && getState().phase === "playing") {
        audio.playSfx(nextOpen ? "doorOpen" : "doorClose");
      }
      st.open = nextOpen;

      const target = st.open ? MAX_OPEN_RAD * st.swingSide : 0;
      if (Math.abs(target - st.angle) > 0.0008) {
        const speed = reduced ? 28 : st.open ? 5.6 : 3.6;
        st.angle = Math.max(-MAX_OPEN_RAD, Math.min(MAX_OPEN_RAD, damp(st.angle, target, speed, dt)));
        if (Math.abs(target - st.angle) <= 0.001) st.angle = target;

        const l = leftRefs.current[i];
        const r = rightRefs.current[i];
        if (l) l.rotation.y = -st.angle;
        if (r) r.rotation.y = st.angle;
      }
    }
  });

  const inset = 0.02;
  return (
    <group>
      {portals.map((p, i) => {
        const halfClear = p.width / 2 - inset;
        const singleDoor = p.width < 1.8;
        const hingeX = halfClear - HINGE_INSET;
        const leafW = singleDoor ? p.width - (inset + HINGE_INSET) * 2 : hingeX - CENTER_SEAM_GAP;
        const leafH = p.height - inset - 0.01;
        const pos: [number, number, number] = p.axis === "x" ? [p.at, 0.004, p.c] : [p.c, 0.004, p.at];
        const rotY = p.axis === "x" ? 0 : Math.PI / 2;

        return (
          <group key={p.id} position={pos} rotation={[0, rotY, 0]}>
            <group ref={(el) => void (leftRefs.current[i] = el)} position={[-hingeX, 0, 0]}>
              <OpaqueMuseumDoorLeaf
                sideSign={1}
                width={leafW}
                height={leafH}
                upperPanelMat={upperMat}
                lowerPanelMat={lowerMat}
                includeAstragal={!singleDoor}
                astragalOffset={CENTER_SEAM_GAP}
                includeHingeBarrel
              />
            </group>
            {!singleDoor && (
              <group ref={(el) => void (rightRefs.current[i] = el)} position={[hingeX, 0, 0]}>
                <OpaqueMuseumDoorLeaf
                  sideSign={-1}
                  width={leafW}
                  height={leafH}
                  upperPanelMat={upperMat}
                  lowerPanelMat={lowerMat}
                  includeHingeBarrel
                />
              </group>
            )}
          </group>
        );
      })}
    </group>
  );
}
