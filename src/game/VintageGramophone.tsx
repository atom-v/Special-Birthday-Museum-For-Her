/**
 * Interactive 3D Antique Brass & Mahogany Gramophone centerpiece for the Favorite Gallery Room.
 * Grounded on an ivory, champagne-gold, and dark mahogany museum console stand so both
 * the 9-panel scalloped brass horn and the spinning vinyl record & needle remain clearly visible
 * at first-person eye level.
 */
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { messageConfig } from "../config/messageConfig.ts";
import { LAYOUT } from "../config/museumConfig.ts";
import { prefersReducedMotion } from "../utils/transitions.ts";
import { openMusicPlayer } from "./actions.ts";
import { registerInteractable } from "./InteractionManager.tsx";
import { BlobShadow, shared } from "./props.tsx";
import { GramophoneVisualizer } from "./GramophoneVisualizer.tsx";
import { getState, useGame } from "./store.ts";

function makeEmbossedBrassTexture(isHorn: boolean): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d")!;

  const grad = g.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, "#cfa246");
  grad.addColorStop(0.5, "#b38328");
  grad.addColorStop(1, "#8d6118");
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);

  // Delicate etched background granulation
  for (let i = 0; i < 420; i++) {
    g.fillStyle = i % 2 === 0 ? "rgba(255, 232, 166, 0.16)" : "rgba(74, 45, 8, 0.18)";
    g.fillRect((i * 73) % c.width, (i * 41) % c.height, 3, 2);
  }

  // Filigree frame border
  g.strokeStyle = "#f7dc8d";
  g.lineWidth = 4;
  g.strokeRect(10, 10, c.width - 20, c.height - 20);
  g.strokeStyle = "rgba(86, 52, 12, 0.55)";
  g.lineWidth = 2;
  g.strokeRect(18, 18, c.width - 36, c.height - 36);

  const panels = isHorn ? 9 : 4;
  const pw = c.width / panels;
  for (let p = 0; p < panels; p++) {
    const cx = p * pw + pw / 2;
    const cy = isHorn ? c.height * 0.56 : c.height * 0.5;
    if (isHorn) {
      // Rib shadow along panel seams
      g.fillStyle = "rgba(72, 44, 10, 0.42)";
      g.fillRect(p * pw - 2, 0, 4, c.height);
      g.fillStyle = "rgba(255, 236, 178, 0.35)";
      g.fillRect(p * pw + 2, 0, 2, c.height);
    }

    // Rosette medallion
    const rx = isHorn ? pw * 0.28 : 42;
    g.strokeStyle = "#fae095";
    g.lineWidth = 2.4;
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      g.beginPath();
      g.ellipse(cx + Math.cos(a) * rx * 0.45, cy + Math.sin(a) * rx * 0.45, rx * 0.36, rx * 0.18, a, 0, Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = "#fce7a7";
    g.beginPath();
    g.arc(cx, cy, isHorn ? 6 : 10, 0, Math.PI * 2);
    g.fill();

    // Flowing vine scrolls flanking medallion
    g.strokeStyle = "#f1cf77";
    g.lineWidth = 1.8;
    for (const dir of [-1, 1]) {
      g.beginPath();
      g.arc(cx + dir * pw * 0.24, cy - 28, isHorn ? 12 : 22, 0.2, Math.PI * 1.45);
      g.stroke();
      g.beginPath();
      g.arc(cx + dir * pw * 0.22, cy + 32, isHorn ? 10 : 18, Math.PI * 0.6, Math.PI * 1.9);
      g.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function makeVinylRecordTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d")!;
  const cx = 256;
  const cy = 256;

  g.fillStyle = "#121014";
  g.fillRect(0, 0, 512, 512);

  // Specular groove light wedges so spinning motion is immediately perceptible
  for (const angle of [0.35, 0.35 + Math.PI]) {
    const wedge = g.createRadialGradient(cx, cy, 85, cx, cy, 250);
    wedge.addColorStop(0, "rgba(255,255,255,0.02)");
    wedge.addColorStop(0.5, "rgba(240,210,235,0.16)");
    wedge.addColorStop(1, "rgba(255,255,255,0.02)");
    g.save();
    g.translate(cx, cy);
    g.rotate(angle);
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, 250, -0.28, 0.28);
    g.closePath();
    g.fillStyle = wedge;
    g.fill();
    g.restore();
  }

  // Concentric vinyl micro-grooves
  for (let r = 92; r < 248; r += 3) {
    g.strokeStyle = r % 18 === 0 ? "rgba(218, 195, 220, 0.19)" : "rgba(255, 255, 255, 0.07)";
    g.lineWidth = r % 18 === 0 ? 1.2 : 0.7;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();
  }

  // Vintage crimson-burgundy & champagne-gold center label
  const lbl = g.createRadialGradient(cx, cy, 10, cx, cy, 84);
  lbl.addColorStop(0, "#9b2b43");
  lbl.addColorStop(0.78, "#721c2e");
  lbl.addColorStop(1, "#4e111f");
  g.fillStyle = lbl;
  g.beginPath();
  g.arc(cx, cy, 84, 0, Math.PI * 2);
  g.fill();

  g.strokeStyle = "#e6c373";
  g.lineWidth = 3;
  g.beginPath();
  g.arc(cx, cy, 78, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(cx, cy, 68, 0, Math.PI * 2);
  g.stroke();

  g.fillStyle = "#fff1db";
  g.textAlign = "center";
  g.font = "bold 14px Georgia, serif";
  g.fillText("VINTAGE", cx, cy - 26);
  g.font = "italic 12px Georgia, serif";
  g.fillText("Collection", cx, cy + 38);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSoundboxTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ddd7cf";
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = "#91897e";
  g.lineWidth = 4;
  g.beginPath();
  g.arc(64, 64, 56, 0, Math.PI * 2);
  g.stroke();
  // Star sound grille cutouts
  g.fillStyle = "#2b211f";
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.save();
    g.translate(64 + Math.cos(a) * 26, 64 + Math.sin(a) * 26);
    g.rotate(a);
    g.beginPath();
    g.moveTo(-12, 0);
    g.quadraticCurveTo(0, -6, 12, 0);
    g.quadraticCurveTo(0, 6, -12, 0);
    g.fill();
    g.restore();
  }
  g.beginPath();
  g.arc(64, 64, 8, 0, Math.PI * 2);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Custom 9-petal fluted morning-glory brass gramophone horn curving upward and forward. */
function buildScallopedHornGeometry(): THREE.BufferGeometry {
  const uSteps = 44;
  const vSteps = 72; // multiple of 9 so ribs align with vertex rings
  const petals = 9;
  const spine = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.0, 0.0),
    new THREE.Vector3(-0.02, 0.14, 0.05),
    new THREE.Vector3(-0.05, 0.30, 0.17),
    new THREE.Vector3(-0.09, 0.45, 0.31),
    new THREE.Vector3(-0.12, 0.56, 0.43),
  ]);
  const frames = spine.computeFrenetFrames(uSteps, false);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= uSteps; i++) {
    const u = i / uSteps;
    const c = spine.getPointAt(u);
    const n = frames.normals[i];
    const b = frames.binormals[i];
    const flare = 0.026 + Math.pow(u, 2.35) * 0.345;
    const scallopAmt = Math.pow(u, 1.8) * 0.042;
    const axialLip = u > 0.85 ? ((u - 0.85) / 0.15) * 0.024 : 0;

    for (let j = 0; j <= vSteps; j++) {
      const v = j / vSteps;
      const th = v * Math.PI * 2;
      const lobe = Math.abs(Math.sin(petals * 0.5 * th));
      const ribPinch = Math.pow(Math.cos(petals * 0.5 * th), 14);
      const r = flare * (1 + (lobe - 0.5) * 0.14 * Math.pow(u, 1.4)) - ribPinch * scallopAmt * 0.45;
      const outPush = frames.tangents[i].clone().multiplyScalar(axialLip * lobe);

      const pt = c
        .clone()
        .addScaledVector(n, Math.cos(th) * r)
        .addScaledVector(b, Math.sin(th) * r)
        .add(outPush);

      positions.push(pt.x, pt.y, pt.z);
      uvs.push(v, u);
    }
  }

  for (let i = 0; i < uSteps; i++) {
    for (let j = 0; j < vSteps; j++) {
      const a = i * (vSteps + 1) + j;
      const b = (i + 1) * (vSteps + 1) + j;
      const c = (i + 1) * (vSteps + 1) + j + 1;
      const d = i * (vSteps + 1) + j + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Turned mahogany corner pillar geometry matching antique cabinet balusters. */
function buildTurnedPillarGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.021, 0.0),
    new THREE.Vector2(0.023, 0.015),
    new THREE.Vector2(0.014, 0.032),
    new THREE.Vector2(0.022, 0.06),
    new THREE.Vector2(0.017, 0.1),
    new THREE.Vector2(0.022, 0.14),
    new THREE.Vector2(0.014, 0.172),
    new THREE.Vector2(0.023, 0.19),
    new THREE.Vector2(0.021, 0.205),
    new THREE.Vector2(0.0, 0.205),
  ];
  return new THREE.LatheGeometry(pts, 18);
}

/** S-curved hollow gooseneck tonearm and crank bend geometries. */
function buildTonearmTubeGeometry(): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.0, 0.0),
    new THREE.Vector3(-0.01, 0.036, 0.055),
    new THREE.Vector3(-0.045, 0.042, 0.115),
    new THREE.Vector3(-0.11, 0.032, 0.158),
    new THREE.Vector3(-0.165, 0.022, 0.18),
  ]);
  return new THREE.TubeGeometry(curve, 24, 0.0085, 12, false);
}

function buildCrankHandleGeometry(): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.0, 0.0),
    new THREE.Vector3(0.085, 0.0, 0.0),
    new THREE.Vector3(0.115, -0.025, 0.0),
    new THREE.Vector3(0.145, -0.105, 0.0),
    new THREE.Vector3(0.185, -0.115, 0.0),
  ]);
  return new THREE.TubeGeometry(curve, 20, 0.0065, 10, false);
}

const HEX_ANGLES = [0, 1, 2, 3, 4, 5].map((i) => (i / 6) * Math.PI * 2);

export function VintageGramophone() {
  const hitRef = useRef<THREE.Mesh>(null);
  const ringMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const turntableRef = useRef<THREE.Group>(null);
  const tonearmRef = useRef<THREE.Group>(null);
  const focusK = useRef(0);
  const playSpeed = useRef(0);
  const armEngage = useRef(0);
  const reduced = useRef(prefersReducedMotion());

  const playing = useGame((s) => s.gramophonePlaying);

  const assets = useMemo(() => {
    const brassFiligreeTex = makeEmbossedBrassTexture(false);
    const hornPetalTex = makeEmbossedBrassTexture(true);
    const vinylTex = makeVinylRecordTexture();
    const soundboxTex = makeSoundboxTexture();

    const hornGeo = buildScallopedHornGeometry();
    const pillarGeo = buildTurnedPillarGeometry();
    const tonearmGeo = buildTonearmTubeGeometry();
    const crankGeo = buildCrankHandleGeometry();

    const mahogany = new THREE.MeshStandardMaterial({ color: "#431815", roughness: 0.34, metalness: 0.08, emissive: "#160605", emissiveIntensity: 0.2 });
    const darkMahogany = new THREE.MeshStandardMaterial({ color: "#2d0f0d", roughness: 0.4, metalness: 0.06 });
    const ivoryStand = new THREE.MeshStandardMaterial({ color: "#fff8f0", roughness: 0.5, emissive: "#f5e3ec", emissiveIntensity: 0.05 });
    const champagneTrim = new THREE.MeshStandardMaterial({ color: "#d4ad5a", metalness: 0.68, roughness: 0.28, emissive: "#5c4212", emissiveIntensity: 0.2 });
    const blushInlay = new THREE.MeshStandardMaterial({ color: "#f6cedd", roughness: 0.6, emissive: "#d89db5", emissiveIntensity: 0.04 });
    const brass = new THREE.MeshStandardMaterial({ color: "#dfb256", metalness: 0.78, roughness: 0.25, emissive: "#543b0e", emissiveIntensity: 0.16 });
    const embossedBrass = new THREE.MeshStandardMaterial({
      map: brassFiligreeTex,
      bumpMap: brassFiligreeTex,
      bumpScale: 0.012,
      metalness: 0.72,
      roughness: 0.28,
      emissive: "#4b350d",
      emissiveIntensity: 0.14,
    });
    const hornBrass = new THREE.MeshStandardMaterial({
      map: hornPetalTex,
      bumpMap: hornPetalTex,
      bumpScale: 0.01,
      metalness: 0.8,
      roughness: 0.22,
      side: THREE.DoubleSide,
      emissive: "#4b3610",
      emissiveIntensity: 0.14,
    });
    const chrome = new THREE.MeshStandardMaterial({ color: "#e6e2dc", metalness: 0.85, roughness: 0.2 });
    const soundboxFace = new THREE.MeshStandardMaterial({ map: soundboxTex, metalness: 0.65, roughness: 0.28 });
    const vinylMat = new THREE.MeshStandardMaterial({ map: vinylTex, roughness: 0.28, metalness: 0.18 });
    const feltMat = new THREE.MeshStandardMaterial({ color: "#681d2d", roughness: 0.9 });

    return {
      brassFiligreeTex,
      hornPetalTex,
      vinylTex,
      soundboxTex,
      hornGeo,
      pillarGeo,
      tonearmGeo,
      crankGeo,
      mahogany,
      darkMahogany,
      ivoryStand,
      champagneTrim,
      blushInlay,
      brass,
      embossedBrass,
      hornBrass,
      chrome,
      soundboxFace,
      vinylMat,
      feltMat,
    };
  }, []);

  useEffect(
    () => () => {
      assets.brassFiligreeTex.dispose();
      assets.hornPetalTex.dispose();
      assets.vinylTex.dispose();
      assets.soundboxTex.dispose();
      assets.hornGeo.dispose();
      assets.pillarGeo.dispose();
      assets.tonearmGeo.dispose();
      assets.crankGeo.dispose();
      assets.mahogany.dispose();
      assets.darkMahogany.dispose();
      assets.ivoryStand.dispose();
      assets.champagneTrim.dispose();
      assets.blushInlay.dispose();
      assets.brass.dispose();
      assets.embossedBrass.dispose();
      assets.hornBrass.dispose();
      assets.chrome.dispose();
      assets.soundboxFace.dispose();
      assets.vinylMat.dispose();
      assets.feltMat.dispose();
    },
    [assets]
  );

  useEffect(() => {
    const obj = hitRef.current;
    if (!obj) return;
    return registerInteractable({
      id: "vintage-gramophone",
      object: obj,
      prompt: messageConfig.prompts.gramophone,
      maxDistance: 4.5,
      onActivate: openMusicPlayer,
    });
  }, []);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);

    // Focus glow halo animation
    const focused = getState().focus?.id === "vintage-gramophone";
    if (focused || focusK.current > 0) {
      focusK.current += ((focused ? 1 : 0) - focusK.current) * 0.14;
      if (!focused && focusK.current < 0.001) focusK.current = 0;
      if (ringMatRef.current) {
        ringMatRef.current.opacity = 0.16 + focusK.current * 0.44 + Math.sin(clock.elapsedTime * 2.8) * 0.04 * focusK.current;
      }
    }

    // Turntable platter & vinyl spin stops completely when paused or stopped
    const targetSpeed = playing && !reduced.current ? 1.45 : 0;
    playSpeed.current += (targetSpeed - playSpeed.current) * Math.min(1, dt * 5.5);
    if (!playing && playSpeed.current < 0.002) playSpeed.current = 0;
    if (turntableRef.current && playSpeed.current > 0) {
      turntableRef.current.rotation.y -= playSpeed.current * dt;
    }

    // Tonearm gently lowers needle onto vinyl when playing and parks out at rest when stopped
    const armTarget = playing ? 1 : 0;
    armEngage.current = reduced.current ? armTarget : armEngage.current + (armTarget - armEngage.current) * Math.min(1, dt * 5.0);
    if (tonearmRef.current) {
      const k = armEngage.current;
      tonearmRef.current.rotation.y = -0.44 * (1 - k) + (playing && !reduced.current ? Math.sin(clock.elapsedTime * 0.35) * 0.012 * k : 0);
      tonearmRef.current.rotation.x = -0.11 * (1 - k) + 0.018 * k;
    }
  });

  return (
    <group position={[LAYOUT.gramophone.x, 0, LAYOUT.gramophone.z]} rotation={[0, LAYOUT.gramophone.rotY, 0]}>
      <BlobShadow position={[0, 0]} radius={0.82} />

      {/* Floor Champagne-Gold Halo Ring */}
      <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.56, 0.65, 42]} />
        <meshBasicMaterial
          ref={ringMatRef}
          color="#f7cb77"
          transparent
          opacity={0.16}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Stepped Cream-Ivory, Pastel Blush & Dark Mahogany Display Console (y = 0 .. 0.86 m) */}
      <mesh geometry={shared.geo.box} material={assets.darkMahogany} position={[0, 0.036, 0]} scale={[0.84, 0.072, 0.84]} />
      <mesh geometry={shared.geo.box} material={assets.champagneTrim} position={[0, 0.086, 0]} scale={[0.76, 0.028, 0.76]} />
      <mesh geometry={shared.geo.box} material={assets.ivoryStand} position={[0, 0.445, 0]} scale={[0.56, 0.69, 0.56]} />
      <mesh geometry={shared.geo.box} material={assets.blushInlay} position={[0, 0.445, 0]} scale={[0.576, 0.52, 0.4]} />
      <mesh geometry={shared.geo.box} material={assets.blushInlay} position={[0, 0.445, 0]} scale={[0.4, 0.52, 0.576]} />
      {([-0.275, 0.275] as const).map((cx) =>
        ([-0.275, 0.275] as const).map((cz) => (
          <mesh key={`cons-${cx}-${cz}`} geometry={shared.geo.box} material={assets.champagneTrim} position={[cx, 0.445, cz]} scale={[0.032, 0.69, 0.032]} />
        ))
      )}
      <mesh geometry={shared.geo.box} material={assets.champagneTrim} position={[0, 0.805, 0]} scale={[0.74, 0.032, 0.74]} />
      <mesh geometry={shared.geo.box} material={assets.darkMahogany} position={[0, 0.84, 0]} scale={[0.78, 0.04, 0.78]} />

      {/* ================= ANTIQUE HEXAGONAL GRAMOPHONE CABINET (y = 0.86 .. 1.185 m) ================= */}
      {/* Bottom stepped hexagonal mahogany foot & embossed brass filigree bevel apron */}
      <mesh position={[0, 0.882, 0]} material={assets.darkMahogany}>
        <cylinderGeometry args={[0.325, 0.365, 0.044, 6]} />
      </mesh>
      <mesh position={[0, 0.918, 0]} material={assets.embossedBrass}>
        <cylinderGeometry args={[0.278, 0.328, 0.032, 6]} />
      </mesh>

      {/* Main hexagonal dark mahogany body core */}
      <mesh position={[0, 1.028, 0]} material={assets.mahogany}>
        <cylinderGeometry args={[0.256, 0.256, 0.195, 6]} />
      </mesh>

      {/* Six embossed floral brass side panels (one inlaid nicely inside every hex flat) */}
      {HEX_ANGLES.map((a, idx) => (
        <mesh
          key={`panel-${idx}`}
          material={assets.embossedBrass}
          position={[Math.sin(a + Math.PI / 6) * 0.223, 1.028, Math.cos(a + Math.PI / 6) * 0.223]}
          rotation={[0, a + Math.PI / 6, 0]}
        >
          <boxGeometry args={[0.202, 0.162, 0.008]} />
        </mesh>
      ))}

      {/* Six turned dark-mahogany corner balusters */}
      {HEX_ANGLES.map((a, idx) => (
        <mesh
          key={`bal-${idx}`}
          geometry={assets.pillarGeo}
          material={assets.darkMahogany}
          position={[Math.sin(a) * 0.258, 0.926, Math.cos(a) * 0.258]}
        />
      ))}

      {/* Upper hexagonal flared mahogany cap & inlaid brass trim */}
      <mesh position={[0, 1.148, 0]} material={assets.embossedBrass}>
        <cylinderGeometry args={[0.305, 0.268, 0.022, 6]} />
      </mesh>
      <mesh position={[0, 1.172, 0]} material={assets.darkMahogany}>
        <cylinderGeometry args={[0.312, 0.304, 0.026, 6]} />
      </mesh>

      {/* Side Winding Crank with Turned Black Grip */}
      <group position={[0.22, 1.03, 0]}>
        <mesh geometry={shared.geo.cyl} material={assets.brass} position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.02, 0.02, 0.02]} />
        <mesh geometry={assets.crankGeo} material={assets.chrome} />
        <mesh geometry={shared.geo.cylLow} material={assets.darkMahogany} position={[0.22, -0.115, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.015, 0.085, 0.015]} />
      </group>

      {/* Tonearm Parking Rest Cradle */}
      <group position={[0.225, 1.186, 0.045]}>
        <mesh geometry={shared.geo.cylLow} material={assets.brass} position={[0, 0.022, 0]} scale={[0.008, 0.044, 0.008]} />
        <mesh geometry={shared.geo.torus} material={assets.brass} position={[0, 0.048, 0]} scale={[0.015, 0.015, 0.5]} />
      </group>

      {/* ================= ROTATING TURNTABLE PLATTER & GROOVED VINYL ================= */}
      <group ref={turntableRef} position={[0, 1.186, 0]}>
        <mesh geometry={shared.geo.cyl} material={assets.brass} position={[0, 0.008, 0]} scale={[0.228, 0.016, 0.228]} />
        <mesh geometry={shared.geo.cyl} material={assets.feltMat} position={[0, 0.018, 0]} scale={[0.218, 0.004, 0.218]} />
        <mesh geometry={shared.geo.cyl} material={assets.vinylMat} position={[0, 0.022, 0]} scale={[0.214, 0.006, 0.214]} />
        <mesh geometry={shared.geo.cylLow} material={assets.brass} position={[0, 0.036, 0]} scale={[0.009, 0.028, 0.009]} />
      </group>

      {/* ================= REAR BRACKET, LARGE 9-PETAL BRASS HORN & TONEARM ================= */}
      {/* Ornate silver-champagne rear elbow mount supporting horn + tonearm */}
      <group position={[0.17, 1.185, -0.20]}>
        <mesh geometry={shared.geo.box} material={assets.chrome} position={[0, 0.015, 0]} scale={[0.08, 0.03, 0.09]} />
        <mesh geometry={shared.geo.cyl} material={assets.chrome} position={[0, 0.08, -0.02]} scale={[0.022, 0.14, 0.022]} />
        <mesh geometry={shared.geo.cyl} material={assets.brass} position={[0, 0.165, -0.01]} rotation={[0.25, 0, 0]} scale={[0.028, 0.06, 0.028]} />

        {/* Large 9-Petal Scalloped Morning-Glory Brass Horn + Synchronized Musical Visualization */}
        <group position={[0, 0.185, 0]} rotation={[0.08, -0.28, 0.05]}>
          <mesh geometry={assets.hornGeo} material={assets.hornBrass} />
          <GramophoneVisualizer playing={playing} />
        </group>

        {/* Animated S-Curved Brass Tonearm + Silver Soundbox + Steel Needle */}
        <group ref={tonearmRef} position={[0.008, 0.036, 0.035]}>
          <mesh geometry={shared.geo.sphereLow} material={assets.brass} scale={0.016} />
          <mesh geometry={assets.tonearmGeo} material={assets.brass} />
          {/* Acoustic Reproducer Soundbox */}
          <group position={[-0.168, 0.018, 0.182]} rotation={[0.22, -0.42, 0.15]}>
            <mesh geometry={shared.geo.cyl} material={assets.chrome} rotation={[Math.PI / 2, 0, 0]} scale={[0.038, 0.018, 0.038]} />
            <mesh position={[0, 0, 0.01]} rotation={[Math.PI / 2, 0, 0]} material={assets.soundboxFace}>
              <cylinderGeometry args={[0.035, 0.035, 0.002, 24]} />
            </mesh>
            {/* Delicate steel stylus needle contacting record */}
            <mesh geometry={shared.geo.cylLow} material={assets.chrome} position={[0, -0.03, 0.004]} rotation={[0.2, 0, 0]} scale={[0.0022, 0.032, 0.0022]} />
          </group>
        </group>
      </group>

      {/* Soft warm champagne accent & ambient lounge fill around the gramophone without harsh glare */}
      <spotLight
        position={[0.45, 3.65, 1.85]}
        intensity={1.9}
        distance={6.0}
        angle={0.58}
        penumbra={0.9}
        decay={2}
        color="#ffefc6"
      />
      <pointLight position={[0, 1.35, 1.0]} intensity={0.95} distance={4.5} decay={2} color="#ffe9c8" />

      {/* Generous invisible interaction collider covering full gramophone height */}
      <mesh ref={hitRef} visible={false} position={[0, 1.05, 0]}>
        <cylinderGeometry args={[0.85, 0.85, 2.1, 12]} />
        <meshBasicMaterial />
      </mesh>
    </group>
  );
}
