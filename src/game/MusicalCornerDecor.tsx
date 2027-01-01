/**
 * Left-side decorative musical showcase for the Musical Room:
 *  - Ivory-white & champagne-gold curved baby grand piano with open propped lid,
 *    brass harp strings, realistic keys, brass pedals, matching plush pink stool & warm light
 *  - Vintage 1950s golden capsule microphone on a small tiered circular stage platform
 *  - Organized ivory-and-gold vinyl record display cabinet with pastel LP sleeves
 *  - Subtle indoor potted plants & wall gold musical notes
 *
 * Purely decorative (zero E-key triggers, popups, or competing audio playback).
 */
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { HT, MUSICAL_CORNER } from "../config/museumConfig.ts";
import { BlobShadow, RoundRug, mats, shared } from "./props.tsx";
import { seededRandom } from "./textures.ts";
import { useGame } from "./store.ts";

/** Builds the asymmetric grand piano body/lid outline centered around keybed X and body Z. */
function makeGrandPianoShape(inset = 0): THREE.Shape {
  // Piano outline in XY (maps to XZ once rotated -PI/2 around X).
  // Front keyboard cheek sits around y = -0.78; curved tail sweeps back to y = +0.96.
  const s = new THREE.Shape();
  const l = -0.72 + inset;
  const r = 0.72 - inset;
  const front = -0.58 + inset;
  const cheekEnd = -0.18;
  const tailY = 0.94 - inset;

  s.moveTo(l, front);
  s.lineTo(r, front);
  s.lineTo(r, cheekEnd);
  // Sweeping treble S-curve waist tapering cleanly toward the rounded tail
  s.bezierCurveTo(r, 0.18, 0.34 - inset * 0.6, 0.28, 0.32 - inset * 0.6, 0.62);
  s.bezierCurveTo(0.3 - inset * 0.6, 0.88 - inset, -0.02, tailY, -0.26 + inset * 0.5, tailY);
  s.bezierCurveTo(-0.56 + inset, tailY, l, 0.82 - inset, l, 0.52);
  s.lineTo(l, front);
  return s;
}

function makeSheetMusicTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 384;
  const g = c.getContext("2d")!;

  g.fillStyle = "#fffaf2";
  g.fillRect(0, 0, 512, 384);

  // Subtle center spine fold shadow
  const spine = g.createLinearGradient(244, 0, 268, 0);
  spine.addColorStop(0, "rgba(180,145,115,0)");
  spine.addColorStop(0.5, "rgba(160,120,95,0.2)");
  spine.addColorStop(1, "rgba(180,145,115,0)");
  g.fillStyle = spine;
  g.fillRect(244, 0, 24, 384);

  // Gold filigree borders & delicate musical staves on left & right pages
  g.strokeStyle = "rgba(217,179,106,0.65)";
  g.lineWidth = 2;
  g.strokeRect(18, 18, 224, 348);
  g.strokeRect(270, 18, 224, 348);

  const rnd = seededRandom(903);
  for (const pageX of [36, 288]) {
    g.fillStyle = "#8a4a6e";
    g.font = "italic 600 18px 'Cormorant Garamond', Georgia, serif";
    g.textAlign = "center";
    g.fillText("Birthday Nocturne", pageX + 94, 44);

    for (let staff = 0; staff < 4; staff++) {
      const sy = 74 + staff * 74;
      g.strokeStyle = "rgba(130, 96, 118, 0.55)";
      g.lineWidth = 1.1;
      for (let line = 0; line < 5; line++) {
        g.beginPath();
        g.moveTo(pageX, sy + line * 8);
        g.lineTo(pageX + 188, sy + line * 8);
        g.stroke();
      }
      // Treble clef cue & delicate notes
      g.fillStyle = "#7a4061";
      for (let n = 0; n < 7; n++) {
        const nx = pageX + 20 + n * 24;
        const ny = sy + Math.floor(rnd() * 5) * 8;
        g.beginPath();
        g.ellipse(nx, ny, 4.5, 3.2, -0.35, 0, Math.PI * 2);
        g.fill();
        g.beginPath();
        g.moveTo(nx + 4, ny);
        g.lineTo(nx + 4, ny - 22);
        g.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeVinylCoverTexture(palette: [string, string], title: string, variant: number): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;

  const grad = g.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, palette[0]);
  grad.addColorStop(1, palette[1]);
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);

  g.strokeStyle = "#d9b36a";
  g.lineWidth = 6;
  g.strokeRect(12, 12, 232, 232);

  g.save();
  g.translate(128, 124);
  g.strokeStyle = "rgba(255, 250, 244, 0.72)";
  g.lineWidth = 2.5;
  if (variant % 2 === 0) {
    g.beginPath();
    g.arc(0, 0, 56, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(0, 0, 34, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "#d9b36a";
    g.beginPath();
    g.arc(0, 0, 8, 0, Math.PI * 2);
    g.fill();
  } else {
    g.beginPath();
    g.moveTo(0, -56);
    g.lineTo(54, 0);
    g.lineTo(0, 56);
    g.lineTo(-54, 0);
    g.closePath();
    g.stroke();
    g.fillStyle = "rgba(255, 246, 250, 0.85)";
    g.beginPath();
    g.arc(0, 0, 22, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();

  g.fillStyle = "#6f2e52";
  g.font = "600 17px 'Cormorant Garamond', Georgia, serif";
  g.textAlign = "center";
  g.fillText(title, 128, 214);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Glossy ivory-white & champagne-gold baby grand piano with open lid, brass strings,
 * realistic 52-key keyboard, turned legs, three brass pedals, sheet music & tufted pink stool.
 */
function GrandPianoCorner() {
  const low = useGame((s) => s.settings.quality === "low");
  const { bodyBaseGeo, rimGeo, harpGeo, lidGeo, lacquerMat, keyIvoryMat, keyEbonyMat, velvetPinkMat, sheetTex, sheetMat } = useMemo(() => {
    const outer = makeGrandPianoShape(0);
    // Solid lower soundbox (y = 0.72..0.88)
    const baseGeo = new THREE.ExtrudeGeometry(outer, {
      depth: 0.15,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
      curveSegments: 28,
    });
    baseGeo.rotateX(Math.PI / 2);

    // True hollow upper rim wall (y = 0.88..0.99) exposing gold harp & strings inside
    const innerHole = makeGrandPianoShape(0.068);
    const rimShape = makeGrandPianoShape(0);
    rimShape.holes.push(innerHole);
    const rGeo = new THREE.ExtrudeGeometry(rimShape, {
      depth: 0.11,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
      curveSegments: 28,
    });
    rGeo.rotateX(Math.PI / 2);

    const inner = makeGrandPianoShape(0.072);
    const hGeo = new THREE.ExtrudeGeometry(inner, {
      depth: 0.016,
      bevelEnabled: false,
      curveSegments: 24,
    });
    hGeo.rotateX(Math.PI / 2);

    const lGeo = new THREE.ExtrudeGeometry(outer, {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
      curveSegments: 28,
    });
    lGeo.rotateX(Math.PI / 2);

    const lMat = new THREE.MeshPhysicalMaterial({
      color: "#fffcf8",
      roughness: 0.14,
      metalness: 0.04,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
    });
    const kWhite = new THREE.MeshPhysicalMaterial({
      color: "#fffef9",
      roughness: 0.18,
      clearcoat: 0.65,
    });
    const kBlack = new THREE.MeshStandardMaterial({
      color: "#1b171c",
      roughness: 0.28,
      metalness: 0.08,
    });
    const vPink = new THREE.MeshStandardMaterial({
      color: "#f7c2d6",
      roughness: 0.82,
      metalness: 0.02,
      emissive: "#d892b0",
      emissiveIntensity: 0.05,
    });
    const sTex = makeSheetMusicTexture();
    const sMat = new THREE.MeshStandardMaterial({ map: sTex, roughness: 0.72, metalness: 0.02 });

    return {
      bodyBaseGeo: baseGeo,
      rimGeo: rGeo,
      harpGeo: hGeo,
      lidGeo: lGeo,
      lacquerMat: lMat,
      keyIvoryMat: kWhite,
      keyEbonyMat: kBlack,
      velvetPinkMat: vPink,
      sheetTex: sTex,
      sheetMat: sMat,
    };
  }, []);

  useEffect(
    () => () => {
      bodyBaseGeo.dispose();
      rimGeo.dispose();
      harpGeo.dispose();
      lidGeo.dispose();
      lacquerMat.dispose();
      keyIvoryMat.dispose();
      keyEbonyMat.dispose();
      velvetPinkMat.dispose();
      sheetTex.dispose();
      sheetMat.dispose();
    },
    [bodyBaseGeo, rimGeo, harpGeo, lidGeo, lacquerMat, keyIvoryMat, keyEbonyMat, velvetPinkMat, sheetTex, sheetMat]
  );

  // Build authentic white & black piano key positions spanning width 1.18 m
  const whiteKeys = useMemo(() => Array.from({ length: 30 }, (_, i) => -0.58 + (i + 0.5) * (1.16 / 30)), []);
  const blackKeys = useMemo(() => {
    const step = 1.16 / 30;
    const out: number[] = [];
    for (let i = 0; i < 29; i++) {
      const semi = i % 7;
      if (semi === 2 || semi === 6) continue;
      out.push(-0.58 + (i + 1) * step);
    }
    return out;
  }, []);

  const legPositions: [number, number][] = [
    [-0.58, -0.56],
    [0.58, -0.56],
    [-0.12, 0.72],
  ];

  // Rotate +PI from local keybed orientation (-Z -> +Z) cleanly via rotY
  // Local shape: front keybed sits at localZ = +0.58 after rotateX(+PI/2) wait:
  // rotateX(+PI/2) sends +Y -> +Z, so tail (y = +0.94) maps to z = +0.94 and keybed (y = -0.58) maps to z = -0.58!
  // Flip local coordinates by 180 deg around Y (scale/rotation) or build group so keys face +Z!
  return (
    <group position={[MUSICAL_CORNER.piano.x, 0, MUSICAL_CORNER.piano.z]} rotation={[0, MUSICAL_CORNER.piano.rotY, 0]}>
      {/* Soft pastel rug & grounded shadow */}
      <RoundRug x={0} z={0.18} r={1.48} kind="pink" y={0.008} />
      <BlobShadow position={[0, 0]} radius={1.25} />

      {/* Rotate body around Y by PI so keyboard faces +Z toward the matching pink stool */}
      <group rotation={[0, Math.PI, 0]}>
        {/* Glossy ivory soundbox + hollow curved top rim revealing gold harp plate & brass strings */}
        <mesh geometry={bodyBaseGeo} material={lacquerMat} position={[0, 0.87, 0]} />
        <mesh geometry={rimGeo} material={lacquerMat} position={[0, 0.985, 0]} />

        {/* Satin rose-gold harp plate & diagonal brass strings inside open cavity (y = 0.89..0.925) */}
        <mesh geometry={harpGeo} material={mats.gold} position={[0, 0.892, 0]} />
        {Array.from({ length: 13 }, (_, idx) => {
          const sx = -0.48 + idx * 0.08;
          const len = 0.96 - idx * 0.04;
          return (
            <mesh
              key={idx}
              geometry={shared.geo.cylLow}
              material={mats.gold}
              position={[sx, 0.916, 0.04 - idx * 0.01]}
              rotation={[Math.PI / 2, 0, 0.08]}
              scale={[0.0035, len, 0.0035]}
            />
          );
        })}

        {/* Gold decorative cheek accents */}
        <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 0.965, -0.59]} scale={[1.42, 0.02, 0.016]} />
        <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 0.74, -0.59]} scale={[1.42, 0.02, 0.016]} />

        {/* Hinged open piano lid tilted cleanly UPWARD (+0.44 rad around +Z from bass hinge -0.72) */}
        <group position={[-0.72, 0.995, 0]} rotation={[0, 0, 0.44]}>
          <mesh geometry={lidGeo} material={lacquerMat} position={[0.72, 0.026, 0]} />
          <mesh geometry={shared.geo.box} material={mats.gold} position={[0.72, 0.005, -0.58]} scale={[1.42, 0.012, 0.012]} />
        </group>
        {/* Brass lid prop rod spanning cleanly between inner rim cup and lifted lid underside */}
        <mesh
          geometry={shared.geo.cylLow}
          material={mats.gold}
          position={[0.56, 1.24, -0.18]}
          rotation={[0, 0, -0.18]}
          scale={[0.009, 0.54, 0.009]}
        />

        {/* Keyboard keybed housing, cheek blocks, and music desk (facing -Z before PI flip -> +Z after PI flip) */}
        <mesh geometry={shared.geo.box} material={lacquerMat} position={[0, 0.72, -0.7]} scale={[1.38, 0.075, 0.26]} />
        {([-0.635, 0.635] as const).map((cx) => (
          <mesh key={cx} geometry={shared.geo.box} material={lacquerMat} position={[cx, 0.785, -0.7]} scale={[0.11, 0.085, 0.26]} />
        ))}
        {/* Satin blush felt key rail & opened fallboard */}
        <mesh geometry={shared.geo.box} material={velvetPinkMat} position={[0, 0.772, -0.61]} scale={[1.18, 0.014, 0.02]} />
        <mesh geometry={shared.geo.box} material={lacquerMat} position={[0, 0.87, -0.58]} rotation={[-0.18, 0, 0]} scale={[1.22, 0.16, 0.022]} />

        {/* Open sculpted music desk + illuminated birthday sheet music */}
        <group position={[0, 1.07, -0.5]} rotation={[0.26, 0, 0]}>
          <mesh geometry={shared.geo.box} material={mats.gold} position={[0, -0.07, 0.012]} scale={[0.62, 0.018, 0.04]} />
          <mesh geometry={shared.geo.box} material={mats.ivory} position={[0, 0.03, 0]} scale={[0.6, 0.2, 0.012]} />
          <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 0.03, -0.007]} scale={[0.56, 0.18, 0.006]} />
          <mesh position={[0, 0.035, -0.011]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.42, 0.28]} />
            <primitive object={sheetMat} attach="material" />
          </mesh>
        </group>

        {/* Realistic ivory white & ebony black keys */}
        {whiteKeys.map((kx, i) => (
          <mesh key={`wk-${i}`} geometry={shared.geo.box} material={keyIvoryMat} position={[kx, 0.768, -0.72]} scale={[0.035, 0.024, 0.18]} />
        ))}
        {blackKeys.map((kx, i) => (
          <mesh key={`bk-${i}`} geometry={shared.geo.box} material={keyEbonyMat} position={[kx, 0.785, -0.675]} scale={[0.02, 0.022, 0.105]} />
        ))}

        {/* Three turned ivory-and-gold piano legs grounded flush at y = 0 */}
        {legPositions.map(([lx, lz], i) => (
          <group key={i} position={[lx, 0, lz]}>
            <mesh geometry={shared.geo.cyl} material={mats.gold} position={[0, 0.025, 0]} scale={[0.03, 0.05, 0.03]} />
            <mesh geometry={shared.geo.cyl} material={lacquerMat} position={[0, 0.36, 0]} scale={[0.048, 0.64, 0.048]} />
            <mesh geometry={shared.geo.box} material={lacquerMat} position={[0, 0.66, 0]} scale={[0.11, 0.1, 0.11]} />
            <mesh geometry={shared.geo.cylLow} material={mats.gold} position={[0, 0.6, 0]} scale={[0.055, 0.022, 0.055]} />
          </group>
        ))}

        {/* Pedal lyre brace + three shiny champagne-gold pedals */}
        <group position={[0, 0, -0.52]}>
          {([-0.065, 0.065] as const).map((rx) => (
            <mesh key={rx} geometry={shared.geo.cylLow} material={lacquerMat} position={[rx, 0.39, 0]} scale={[0.018, 0.62, 0.018]} />
          ))}
          <mesh geometry={shared.geo.box} material={lacquerMat} position={[0, 0.09, 0]} scale={[0.24, 0.08, 0.08]} />
          {([-0.06, 0, 0.06] as const).map((px) => (
            <mesh key={px} geometry={shared.geo.box} material={mats.gold} position={[px, 0.065, -0.055]} scale={[0.024, 0.014, 0.085]} />
          ))}
        </group>
      </group>

      {/* Matching Ivory & Soft Pink Cushioned Piano Bench/Stool seated neatly in front of the keyboard (+Z) */}
      <group position={[0, 0, 1.04]}>
        <BlobShadow position={[0, 0]} radius={0.48} />
        <mesh geometry={shared.geo.box} material={lacquerMat} position={[0, 0.42, 0]} scale={[0.82, 0.055, 0.36]} />
        <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 0.452, 0]} scale={[0.84, 0.016, 0.38]} />
        <mesh geometry={shared.geo.box} material={velvetPinkMat} position={[0, 0.49, 0]} scale={[0.8, 0.068, 0.34]} />
        {([-0.34, 0.34] as const).map((sx) =>
          ([-0.13, 0.13] as const).map((sz) => (
            <group key={`${sx}${sz}`} position={[sx, 0, sz]}>
              <mesh geometry={shared.geo.cylLow} material={lacquerMat} position={[0, 0.21, 0]} scale={[0.024, 0.42, 0.024]} />
              <mesh geometry={shared.geo.cylLow} material={mats.gold} position={[0, 0.02, 0]} scale={[0.028, 0.04, 0.028]} />
            </group>
          ))
        )}
      </group>

      {/* Subtle warm decorative overhead lighting highlighting piano keys & brass strings */}
      {!low && <pointLight position={[0.15, 2.05, 0.25]} color="#ffe9d4" intensity={0.95} distance={4.2} decay={2} />}
    </group>
  );
}

/** Retro 1950s golden capsule microphone on a sleek stand and tiered circular stage base. */
function VintageMicrophoneStand() {
  const { blushMeshMat, platformPinkMat, goldStandMat } = useMemo(() => {
    const gMat = new THREE.MeshPhysicalMaterial({
      color: "#f0cb75",
      metalness: 0.72,
      roughness: 0.22,
      clearcoat: 0.55,
      emissive: "#6b4d18",
      emissiveIntensity: 0.14,
    });
    const bMesh = new THREE.MeshStandardMaterial({
      color: "#f5c2d7",
      roughness: 0.62,
      metalness: 0.12,
      emissive: "#b87492",
      emissiveIntensity: 0.08,
    });
    const pMat = new THREE.MeshStandardMaterial({
      color: "#fbe0ec",
      roughness: 0.65,
      metalness: 0.05,
    });
    return { goldStandMat: gMat, blushMeshMat: bMesh, platformPinkMat: pMat };
  }, []);

  useEffect(
    () => () => {
      goldStandMat.dispose();
      blushMeshMat.dispose();
      platformPinkMat.dispose();
    },
    [goldStandMat, blushMeshMat, platformPinkMat]
  );

  return (
    <group position={[MUSICAL_CORNER.mic.x, 0, MUSICAL_CORNER.mic.z]} rotation={[0, MUSICAL_CORNER.mic.rotY, 0]}>
      <BlobShadow position={[0, 0]} radius={0.52} />

      {/* Small decorative circular platform grounded cleanly at y = 0 */}
      <mesh geometry={shared.geo.cyl} material={mats.ivory} position={[0, 0.02, 0]} scale={[0.42, 0.04, 0.42]} />
      <mesh geometry={shared.geo.cyl} material={platformPinkMat} position={[0, 0.044, 0]} scale={[0.37, 0.012, 0.37]} />
      <mesh geometry={shared.geo.torus} material={goldStandMat} position={[0, 0.046, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.39, 0.39, 0.18]} />

      {/* Weighted sculpted mic stand foot & adjustable clutch stem */}
      <mesh geometry={shared.geo.cyl} material={goldStandMat} position={[0, 0.072, 0]} scale={[0.17, 0.045, 0.17]} />
      <mesh geometry={shared.geo.cyl} material={goldStandMat} position={[0, 0.115, 0]} scale={[0.065, 0.045, 0.065]} />
      <mesh geometry={shared.geo.cyl} material={goldStandMat} position={[0, 0.56, 0]} scale={[0.018, 0.88, 0.018]} />
      {/* Mid-stem knurled height adjustment clutch collar */}
      <mesh geometry={shared.geo.cylLow} material={goldStandMat} position={[0, 1.0, 0]} scale={[0.028, 0.05, 0.028]} />
      <mesh geometry={shared.geo.cylLow} material={goldStandMat} position={[0.03, 1.0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.012, 0.026, 0.012]} />
      {/* Upper inner rod rising to vocalist height (~1.46 m) */}
      <mesh geometry={shared.geo.cyl} material={goldStandMat} position={[0, 1.24, 0]} scale={[0.012, 0.46, 0.012]} />

      {/* Vintage 1950s golden capsule head & Y-yoke cradle */}
      <group position={[0, 1.48, 0]} rotation={[-0.18, 0, 0]}>
        <mesh geometry={shared.geo.box} material={goldStandMat} position={[0, -0.02, 0]} scale={[0.135, 0.016, 0.024]} />
        {([-0.066, 0.066] as const).map((yx) => (
          <group key={yx} position={[yx, 0.032, 0]}>
            <mesh geometry={shared.geo.box} material={goldStandMat} scale={[0.014, 0.1, 0.022]} />
            <mesh geometry={shared.geo.cylLow} material={goldStandMat} position={[Math.sign(yx) * 0.012, 0.04, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.014, 0.016, 0.014]} />
          </group>
        ))}

        {/* Inner rose-tinted pop filter capsule & outer golden slatted grille cage */}
        <mesh geometry={shared.geo.sphere} material={blushMeshMat} position={[0, 0.065, 0]} scale={[0.042, 0.068, 0.042]} />
        {([-0.032, -0.01, 0.012, 0.034] as const).map((gy) => {
          const r = 0.049 - Math.abs(gy) * 0.16;
          return (
            <mesh
              key={gy}
              geometry={shared.geo.torus}
              material={goldStandMat}
              position={[0, 0.065 + gy, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              scale={[r, r, 0.08]}
            />
          );
        })}
        <mesh geometry={shared.geo.sphereLow} material={goldStandMat} position={[0, 0.132, 0]} scale={[0.034, 0.02, 0.034]} />
        <mesh geometry={shared.geo.box} material={goldStandMat} position={[0, 0.065, 0.048]} scale={[0.008, 0.12, 0.006]} />
      </group>
    </group>
  );
}

/** Ivory-and-gold vinyl record display cabinet with neat pastel LP sleeves and standing featured discs. */
function VinylDisplayCabinet() {
  const { woodTex, woodMat, covers, discMat, coverMats } = useMemo(() => {
    // Soft warm honey-oak wood interior shelves
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const g = c.getContext("2d")!;
    g.fillStyle = "#e3c8ab";
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "rgba(176, 134, 96, 0.2)";
    for (let i = 0; i < 42; i++) {
      g.beginPath();
      g.moveTo(0, i * 6);
      g.bezierCurveTo(90, i * 6 + 3, 170, i * 6 - 3, 256, i * 6);
      g.stroke();
    }
    const wTex = new THREE.CanvasTexture(c);
    wTex.colorSpace = THREE.SRGBColorSpace;
    const wMat = new THREE.MeshStandardMaterial({ map: wTex, roughness: 0.64, metalness: 0.04 });

    const dMat = new THREE.MeshStandardMaterial({ color: "#18141a", roughness: 0.26, metalness: 0.22 });

    const coverDefs: { palette: [string, string]; title: string }[] = [
      { palette: ["#fbd3e4", "#f4b2ce"], title: "Rose Waltz" },
      { palette: ["#e4d6fb", "#cab5f2"], title: "Lavender Skies" },
      { palette: ["#fff0db", "#f8d8b8"], title: "Golden Hour" },
    ];
    const covs = coverDefs.map((cd, idx) => makeVinylCoverTexture(cd.palette, cd.title, idx));
    const cMats = covs.map((t) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.56, metalness: 0.04 }));

    return { woodTex: wTex, woodMat: wMat, covers: covs, discMat: dMat, coverMats: cMats };
  }, []);

  useEffect(
    () => () => {
      woodTex.dispose();
      woodMat.dispose();
      discMat.dispose();
      covers.forEach((t) => t.dispose());
      coverMats.forEach((m) => m.dispose());
    },
    [woodTex, woodMat, discMat, covers, coverMats]
  );

  const spineColors = ["#f6bfd5", "#ddd0f8", "#fbe8d2", "#f9d6c4", "#f4a8c8", "#cab6f0"];
  const xStart = MUSICAL_CORNER.vinylCabinet.x;
  const zPos = MUSICAL_CORNER.vinylCabinet.z;

  return (
    <group position={[xStart, 0, zPos]}>
      <BlobShadow position={[0, 0]} radius={0.95} />

      {/* Champagne-gold tapered feet grounded flush at y = 0 */}
      {([-0.64, 0.64] as const).map((fx) =>
        ([-0.15, 0.15] as const).map((fz) => (
          <mesh key={`${fx}${fz}`} geometry={shared.geo.cylLow} material={mats.gold} position={[fx, 0.045, fz]} scale={[0.028, 0.09, 0.028]} />
        ))
      )}

      {/* Ivory outer cabinet body & golden top/front molding */}
      <mesh geometry={shared.geo.box} material={mats.ivory} position={[0, 0.58, -0.02]} scale={[1.48, 0.96, 0.4]} />
      <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 0.11, 0]} scale={[1.5, 0.024, 0.44]} />
      <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 1.07, 0]} scale={[1.52, 0.028, 0.45]} />
      <mesh geometry={shared.geo.box} material={mats.ivory} position={[0, 1.095, 0]} scale={[1.48, 0.025, 0.43]} />

      {/* Warm honey-oak open vinyl cubbies (4 vertical compartments) */}
      <mesh geometry={shared.geo.box} material={woodMat} position={[0, 0.42, 0.01]} scale={[1.38, 0.58, 0.36]} />
      <mesh geometry={shared.geo.box} material={mats.ivory} position={[0, 0.72, 0.015]} scale={[1.42, 0.032, 0.38]} />
      {([-0.69, -0.345, 0, 0.345, 0.69] as const).map((dx) => (
        <mesh key={dx} geometry={shared.geo.box} material={mats.ivory} position={[dx, 0.42, 0.02]} scale={[0.024, 0.58, 0.38]} />
      ))}

      {/* Upper drawer strip under top deck with subtle gold handles */}
      <mesh geometry={shared.geo.box} material={mats.ivory} position={[0, 0.89, 0.03]} scale={[1.4, 0.28, 0.38]} />
      {([-0.34, 0.34] as const).map((hx) => (
        <group key={hx} position={[hx, 0.89, 0.22]}>
          <mesh geometry={shared.geo.box} material={mats.gold} scale={[0.64, 0.22, 0.01]} />
          <mesh geometry={shared.geo.box} material={mats.blush} position={[0, 0, 0.006]} scale={[0.59, 0.18, 0.008]} />
          <mesh geometry={shared.geo.cylLow} material={mats.gold} position={[0, 0, 0.018]} rotation={[0, 0, Math.PI / 2]} scale={[0.012, 0.09, 0.012]} />
        </group>
      ))}

      {/* Lower vinyl sleeve collections neatly packed vertically inside all 4 cubbies */}
      {([-0.52, -0.17, 0.17, 0.52] as const).map((bayX, bayIdx) => (
        <group key={bayIdx} position={[bayX, 0.14, 0.04]}>
          {Array.from({ length: 6 }, (_, r) => {
            const cHex = spineColors[(bayIdx * 2 + r) % spineColors.length];
            const tilt = r === 5 ? 0.12 : (r - 2.5) * 0.015;
            return (
              <group key={r} position={[-0.1 + r * 0.038, 0.2, 0]} rotation={[0, 0, tilt]}>
                <mesh geometry={shared.geo.box} scale={[0.016, 0.36, 0.31]}>
                  <meshStandardMaterial color={cHex} roughness={0.62} />
                </mesh>
                {r % 2 === 0 && (
                  <mesh geometry={shared.geo.cyl} material={discMat} position={[0.004, 0.03, 0.03]} rotation={[0, 0, Math.PI / 2]} scale={[0.155, 0.006, 0.155]} />
                )}
              </group>
            );
          })}
        </group>
      ))}

      {/* Featured top-deck display: 3 standing pastel LP covers + 2 partially pulled vinyl records */}
      {([-0.42, 0, 0.42] as const).map((cx, i) => (
        <group key={cx} position={[cx, 1.11, -0.02]} rotation={[-0.14, (i - 1) * -0.08, 0]}>
          {/* Tiny brass cradle stand */}
          <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 0.01, 0.025]} scale={[0.22, 0.014, 0.09]} />
          {/* Pastel LP jacket standing vertically */}
          <mesh geometry={shared.geo.box} material={mats.ivory} position={[0, 0.18, 0]} scale={[0.31, 0.31, 0.014]} />
          <mesh position={[0, 0.18, 0.008]}>
            <planeGeometry args={[0.295, 0.295]} />
            <primitive object={coverMats[i]} attach="material" />
          </mesh>
          {/* Vinyl LP partially slipped cleanly out the right side on the flanking two displays */}
          {i !== 1 && (
            <group position={[0.095, 0.185, -0.004]}>
              <mesh geometry={shared.geo.cyl} material={discMat} rotation={[Math.PI / 2, 0, 0]} scale={[0.145, 0.006, 0.145]} />
              <mesh geometry={shared.geo.cylLow} material={mats.gold} rotation={[Math.PI / 2, 0, 0]} scale={[0.044, 0.008, 0.044]} />
            </group>
          )}
        </group>
      ))}
    </group>
  );
}

/** Tasteful ceramic-and-gold indoor leafy plant without oversized bulk. */
function PastelCornerPlant({ x, z, heightScale = 1, seed = 1 }: { x: number; z: number; heightScale?: number; seed?: number }) {
  const leafPalette = ["#8dbb9e", "#76a88b", "#9fc8ae"];
  const leaves = useMemo(() => {
    const rnd = seededRandom(seed * 73 + 11);
    return Array.from({ length: 7 }, (_, i) => {
      const ang = (i * Math.PI * 2) / 7 + rnd() * 0.25;
      const tilt = 0.36 + rnd() * 0.38;
      return { ang, tilt, len: 0.26 + rnd() * 0.12, c: leafPalette[i % leafPalette.length] };
    });
  }, [seed]);

  return (
    <group position={[x, 0, z]} scale={heightScale}>
      <BlobShadow position={[0, 0]} radius={0.3} />
      <mesh geometry={shared.geo.cyl} material={mats.gold} position={[0, 0.025, 0]} scale={[0.17, 0.05, 0.17]} />
      <mesh geometry={shared.geo.cyl} material={mats.ivory} position={[0, 0.21, 0]} scale={[0.18, 0.32, 0.18]} />
      <mesh geometry={shared.geo.torus} material={mats.gold} position={[0, 0.365, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.185, 0.185, 0.14]} />
      <mesh geometry={shared.geo.cyl} position={[0, 0.35, 0]} scale={[0.16, 0.02, 0.16]}>
        <meshStandardMaterial color="#705848" roughness={0.9} />
      </mesh>
      {leaves.map((lf, idx) => (
        <group key={idx} position={[0, 0.36, 0]} rotation={[0, lf.ang, 0]}>
          <mesh position={[0, lf.len * 0.48, 0.05]} rotation={[lf.tilt, 0, 0]} scale={[0.07, lf.len, 0.018]}>
            <sphereGeometry args={[1, 10, 8]} />
            <meshStandardMaterial color={lf.c} roughness={0.62} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Subtle small mid-wall golden musical notes beside the vinyl display cabinet on the left/north wall. */
function LeftWallMusicNotes() {
  const northZ = -46 + HT;
  return (
    <group>
      {/* Subtle small golden musical notes balancing the mid-wall height beside the vinyl display */}
      {[17.6, 19.7].map((nx, idx) => (
        <group key={nx} position={[nx, 1.56, northZ + 0.018]}>
          <mesh geometry={shared.geo.sphereLow} material={mats.gold} position={[-0.02, -0.06, 0]} rotation={[0, 0, 0.35]} scale={[0.036, 0.026, 0.012]} />
          <mesh geometry={shared.geo.cylLow} material={mats.gold} position={[0.01, 0.02, 0]} scale={[0.008, 0.16, 0.008]} />
          <mesh
            geometry={shared.geo.box}
            material={mats.gold}
            position={[0.04, 0.08, 0]}
            rotation={[0, 0, idx === 0 ? -0.45 : -0.32]}
            scale={[0.065, 0.02, 0.01]}
          />
        </group>
      ))}
    </group>
  );
}

/** Full left-side decorative ensemble for the Musical Room (piano, vintage mic, vinyl display, notes & plants). */
export function MusicalCornerShowcase() {
  return (
    <group>
      <GrandPianoCorner />
      <VintageMicrophoneStand />
      <VinylDisplayCabinet />
      <PastelCornerPlant x={MUSICAL_CORNER.plantWest.x} z={MUSICAL_CORNER.plantWest.z} heightScale={1.08} seed={1} />
      <PastelCornerPlant x={MUSICAL_CORNER.plantEast.x} z={MUSICAL_CORNER.plantEast.z} heightScale={0.88} seed={2} />
      <LeftWallMusicNotes />
    </group>
  );
}
