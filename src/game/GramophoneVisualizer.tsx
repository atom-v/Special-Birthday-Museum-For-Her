/**
 * Dynamic, audio-synchronized 3D musical visualization emerging from the Vintage Gramophone's horn.
 *
 * Layers (all anchored precisely at the horn bell opening and concentrated compactly above it):
 *  1. Subtle warm ember glow nestled inside the brass horn throat
 *  2. Translucent pastel gold/lavender/pink circular sound waves expanding outward & upward
 *  3. Two slim curved helical light-flow ribbons with traveling music-energy waves
 *  4. Pooled floating musical notes (♪, ♫, ♬) with varied scale, gentle sway & rotation
 *  5. Lightweight single-draw-call sparkling dust particles drifting along the music stream
 *
 * Directly driven by `GramophonePlayer` playback state & Web Audio AnalyserNode frequency metrics.
 * Zero particles or animations render when idle; stops spawning immediately on Pause and fades out
 * gracefully to clean idle state on Pause or Stop.
 */
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { gramophone } from "../audio/GramophonePlayer.ts";
import { prefersReducedMotion } from "../utils/transitions.ts";
import { useGame } from "./store.ts";
import { glowTexture, seededRandom } from "./textures.ts";

/** Mouth center & outward tangent of `buildScallopedHornGeometry()` (spine u = 1.0) in horn-local space. */
export const HORN_MOUTH_CENTER = new THREE.Vector3(-0.12, 0.56, 0.43);
export const HORN_MOUTH_AXIS = new THREE.Vector3(-0.03, 0.11, 0.12).normalize();
const UP_VEC = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);

const NOTE_SYMBOLS = ["♪", "♫", "♬"] as const;
const PALETTE_HEX = ["#f5c458", "#b896f7", "#f28fbe", "#ffeac4"] as const;
const PALETTE_COLORS = PALETTE_HEX.map((h) => new THREE.Color(h));

const MAX_NOTES = 12;
const MAX_WAVES = 4;
const MAX_SPARKLES = 48;

const _dir = new THREE.Vector3();
const _side = new THREE.Vector3();
const _ortho = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _pos = new THREE.Vector3();

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Crisp, luminescent musical symbol sprite texture with soft pastel aura legible over light walls & dark brass. */
function makeNoteSpriteTexture(symbol: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d")!;

  const halo = g.createRadialGradient(64, 64, 8, 64, 64, 58);
  halo.addColorStop(0, "rgba(255, 248, 232, 0.58)");
  halo.addColorStop(0.45, "rgba(248, 226, 255, 0.24)");
  halo.addColorStop(1, "rgba(248, 226, 255, 0)");
  g.fillStyle = halo;
  g.fillRect(0, 0, 128, 128);

  g.save();
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "700 74px 'Cormorant Garamond', Georgia, serif";
  g.shadowColor = "rgba(255, 244, 214, 0.85)";
  g.shadowBlur = 10;
  g.lineWidth = 3;
  g.strokeStyle = "rgba(128, 86, 124, 0.36)";
  g.strokeText(symbol, 64, 66);
  g.fillStyle = "#ffffff";
  g.fillText(symbol, 64, 66);
  g.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Smooth circular sparkle particle sprite texture for `THREE.Points`. */
function makeSparkleTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const g = c.getContext("2d")!;
  const rad = g.createRadialGradient(32, 32, 0, 32, 32, 30);
  rad.addColorStop(0, "rgba(255, 255, 255, 1)");
  rad.addColorStop(0.28, "rgba(255, 246, 226, 0.85)");
  rad.addColorStop(0.62, "rgba(244, 218, 255, 0.25)");
  rad.addColorStop(1, "rgba(255, 240, 255, 0)");
  g.fillStyle = rad;
  g.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Graceful helical light-flow curve rising directly out of the gramophone bell mouth. */
function buildFlowRibbonGeometry(phaseOffset: number, radiusScale: number): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  const sideA = new THREE.Vector3().crossVectors(HORN_MOUTH_AXIS, UP_VEC).normalize();
  const sideB = new THREE.Vector3().crossVectors(HORN_MOUTH_AXIS, sideA).normalize();
  const steps = 16;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const travel = t * 0.96;
    const swayR = (0.04 + t * 0.2) * radiusScale;
    const angle = phaseOffset + t * Math.PI * 2.25;
    const axisBlend = new THREE.Vector3().lerpVectors(HORN_MOUTH_AXIS, UP_VEC, Math.min(1, t * 1.15)).normalize();

    const p = HORN_MOUTH_CENTER.clone()
      .addScaledVector(HORN_MOUTH_AXIS, -0.04)
      .addScaledVector(axisBlend, travel)
      .addScaledVector(sideA, Math.cos(angle) * swayR)
      .addScaledVector(sideB, Math.sin(angle) * swayR * 0.72);
    pts.push(p);
  }

  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 36, 0.0085, 7, false);
}

interface FloatingNoteSlot {
  active: boolean;
  age: number;
  duration: number;
  radialX: number;
  radialY: number;
  driftX: number;
  driftZ: number;
  height: number;
  baseScale: number;
  rotAmp: number;
  rotSpeed: number;
  phase: number;
  colorIdx: number;
}

interface SoundWaveSlot {
  active: boolean;
  age: number;
  duration: number;
  colorIdx: number;
  endRadius: number;
  tiltPitch: number;
  tiltYaw: number;
}

interface SparkleSlot {
  active: boolean;
  age: number;
  duration: number;
  seedAngle: number;
  startRadius: number;
  spinRate: number;
  riseSpeed: number;
  spread: number;
  colorIdx: number;
}

/** Envelope helper exported for deterministic unit testing of activation/pause/stop fades. */
export function stepVisualizerActivity(current: number, playing: boolean, dt: number): number {
  const rate = playing ? 2.2 : 2.8;
  const next = playing ? current + (1 - current) * Math.min(1, dt * rate) : current * Math.max(0, 1 - dt * rate);
  return next < 0.001 && !playing ? 0 : Math.min(1, Math.max(0, next));
}

export function GramophoneVisualizer({ playing }: { playing: boolean }) {
  const quality = useGame((s) => s.settings.quality);
  const low = quality === "low";

  const rootRef = useRef<THREE.Group>(null);
  const throatMatRef = useRef<THREE.SpriteMaterial>(null);
  const noteRefs = useRef<(THREE.Sprite | null)[]>([]);
  const waveRefs = useRef<(THREE.Mesh | null)[]>([]);
  const pointsRef = useRef<THREE.Points>(null);

  const activityRef = useRef(0);
  const fadeOutMulRef = useRef(0);
  const noteSpawnTimerRef = useRef(0);
  const waveSpawnTimerRef = useRef(0);
  const sparkleSpawnTimerRef = useRef(0);
  const cursorNoteRef = useRef(0);
  const cursorWaveRef = useRef(0);
  const cursorSparkleRef = useRef(0);
  const reduced = useRef(prefersReducedMotion());
  const rng = useMemo(() => seededRandom(200242), []);

  const assets = useMemo(() => {
    const noteTextures = NOTE_SYMBOLS.map((sym) => makeNoteSpriteTexture(sym));
    const sparkleTex = makeSparkleTexture();

    // Dedicated note materials (only 12 lightweight sprites total) so each slot controls opacity & color independently.
    const noteMats = Array.from({ length: MAX_NOTES }, (_, i) => {
      const m = new THREE.SpriteMaterial({
        map: noteTextures[i % noteTextures.length],
        color: PALETTE_COLORS[i % PALETTE_COLORS.length],
        transparent: true,
        opacity: 0,
        blending: THREE.NormalBlending,
        depthWrite: false,
        toneMapped: true,
      });
      return m;
    });

    const waveGeo = new THREE.TorusGeometry(1, 0.024, 10, 44);
    const waveMats = Array.from(
      { length: MAX_WAVES },
      (_, i) =>
        new THREE.MeshBasicMaterial({
          color: PALETTE_COLORS[i % PALETTE_COLORS.length],
          transparent: true,
          opacity: 0,
          blending: THREE.NormalBlending,
          depthWrite: false,
          toneMapped: true,
        })
    );

    const ribbonGeos = [buildFlowRibbonGeometry(0.2, 0.9), buildFlowRibbonGeometry(Math.PI + 0.5, 1.15)];
    const ribbonUniforms = [
      {
        uTime: { value: 0 },
        uActivity: { value: 0 },
        uEnergy: { value: 0 },
        uColorA: { value: new THREE.Color("#f5c65c") },
        uColorB: { value: new THREE.Color("#bfa0f8") },
      },
      {
        uTime: { value: 0 },
        uActivity: { value: 0 },
        uEnergy: { value: 0 },
        uColorA: { value: new THREE.Color("#f495c2") },
        uColorB: { value: new THREE.Color("#ffe8bc") },
      },
    ];
    const ribbonMats = ribbonUniforms.map(
      (uniforms) =>
        new THREE.ShaderMaterial({
          uniforms,
          transparent: true,
          blending: THREE.NormalBlending,
          depthWrite: false,
          toneMapped: true,
          side: THREE.DoubleSide,
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform float uTime;
            uniform float uActivity;
            uniform float uEnergy;
            uniform vec3 uColorA;
            uniform vec3 uColorB;
            varying vec2 vUv;
            void main() {
              float env = smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.42, 1.0, vUv.x));
              float wave1 = 0.5 + 0.5 * sin(vUv.x * 16.0 - uTime * 3.8);
              float wave2 = 0.5 + 0.5 * sin(vUv.x * 8.5 - uTime * 2.1 + 1.4);
              float flow = mix(0.28, 1.0, wave1 * 0.65 + wave2 * 0.35);
              vec3 col = mix(uColorA, uColorB, clamp(vUv.x * 0.85 + wave2 * 0.2, 0.0, 1.0));
              float alpha = env * flow * uActivity * (0.26 + uEnergy * 0.24);
              gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.48));
            }
          `,
        })
    );

    const sparklePositions = new Float32Array(MAX_SPARKLES * 3);
    const sparkleColors = new Float32Array(MAX_SPARKLES * 3);
    const sparkleGeo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(sparklePositions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    const colAttr = new THREE.BufferAttribute(sparkleColors, 3);
    colAttr.setUsage(THREE.DynamicDrawUsage);
    sparkleGeo.setAttribute("position", posAttr);
    sparkleGeo.setAttribute("color", colAttr);

    const sparkleMat = new THREE.PointsMaterial({
      map: sparkleTex,
      size: 0.062,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: true,
    });

    const notesPool: FloatingNoteSlot[] = Array.from({ length: MAX_NOTES }, () => ({
      active: false,
      age: 0,
      duration: 2.2,
      radialX: 0,
      radialY: 0,
      driftX: 0,
      driftZ: 0,
      height: 0.9,
      baseScale: 0.15,
      rotAmp: 0.18,
      rotSpeed: 2.2,
      phase: 0,
      colorIdx: 0,
    }));
    const wavesPool: SoundWaveSlot[] = Array.from({ length: MAX_WAVES }, () => ({
      active: false,
      age: 0,
      duration: 1.5,
      colorIdx: 0,
      endRadius: 0.48,
      tiltPitch: 0,
      tiltYaw: 0,
    }));
    const sparklesPool: SparkleSlot[] = Array.from({ length: MAX_SPARKLES }, () => ({
      active: false,
      age: 0,
      duration: 1.8,
      seedAngle: 0,
      startRadius: 0.08,
      spinRate: 1.8,
      riseSpeed: 0.55,
      spread: 0.18,
      colorIdx: 0,
    }));

    // Orthonormal basis perpendicular to the horn opening axis
    const basisA = new THREE.Vector3().crossVectors(HORN_MOUTH_AXIS, UP_VEC).normalize();
    const basisB = new THREE.Vector3().crossVectors(HORN_MOUTH_AXIS, basisA).normalize();

    return {
      noteTextures,
      noteMats,
      sparkleTex,
      waveGeo,
      waveMats,
      ribbonGeos,
      ribbonUniforms,
      ribbonMats,
      sparkleGeo,
      sparkleMat,
      sparklePositions,
      sparkleColors,
      posAttr,
      colAttr,
      notesPool,
      wavesPool,
      sparklesPool,
      basisA,
      basisB,
    };
  }, []);

  useEffect(
    () => () => {
      assets.noteTextures.forEach((t) => t.dispose());
      assets.noteMats.forEach((m) => m.dispose());
      assets.sparkleTex.dispose();
      assets.waveGeo.dispose();
      assets.waveMats.forEach((m) => m.dispose());
      assets.ribbonGeos.forEach((g) => g.dispose());
      assets.ribbonMats.forEach((m) => m.dispose());
      assets.sparkleGeo.dispose();
      assets.sparkleMat.dispose();
    },
    [assets]
  );

  // Immediately sync visibility reset if reduced motion is toggled
  useEffect(() => {
    reduced.current = prefersReducedMotion();
  }, [playing]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const activePlay = playing && !reduced.current;

    const prevAct = activityRef.current;
    const act = stepVisualizerActivity(prevAct, activePlay, dt);
    activityRef.current = act;

    if (activePlay) {
      fadeOutMulRef.current = Math.min(1, fadeOutMulRef.current + dt * 3.0);
    } else {
      fadeOutMulRef.current = Math.max(0, fadeOutMulRef.current - dt * 1.9);
    }

    const noteLimit = low ? 6 : MAX_NOTES;
    const waveLimit = low ? 2 : MAX_WAVES;
    const sparkleLimit = low ? 24 : MAX_SPARKLES;

    // Fast early out when completely faded to idle: zero wasted updates or draws
    let anyAlive = false;
    for (let i = 0; i < MAX_NOTES; i++) {
      if (assets.notesPool[i].active) {
        anyAlive = true;
        break;
      }
    }
    if (!anyAlive) {
      for (let i = 0; i < MAX_WAVES; i++) {
        if (assets.wavesPool[i].active) {
          anyAlive = true;
          break;
        }
      }
    }
    if (!anyAlive) {
      for (let i = 0; i < MAX_SPARKLES; i++) {
        if (assets.sparklesPool[i].active) {
          anyAlive = true;
          break;
        }
      }
    }

    if (!activePlay && act <= 0.001 && !anyAlive) {
      if (rootRef.current) rootRef.current.visible = false;
      noteSpawnTimerRef.current = 0;
      waveSpawnTimerRef.current = 0;
      sparkleSpawnTimerRef.current = 0;
      return;
    }

    if (rootRef.current) rootRef.current.visible = true;

    const metrics = gramophone.sampleAudioMetrics(clock.elapsedTime);
    const energy = activePlay ? metrics.overall : 0;
    const fadeMul = activePlay ? 1 : fadeOutMulRef.current;

    // 1. Soft internal brass throat warmth (never blows out or clips bright white)
    if (throatMatRef.current) {
      throatMatRef.current.opacity = act * (0.14 + metrics.bass * 0.14);
    }

    // 2. Flowing helical energy ribbons synced to audio & overall activity
    for (let r = 0; r < assets.ribbonUniforms.length; r++) {
      assets.ribbonUniforms[r].uTime.value = clock.elapsedTime;
      assets.ribbonUniforms[r].uActivity.value = act;
      assets.ribbonUniforms[r].uEnergy.value = energy;
    }

    // 3. Spawn new elements strictly while playing & motion allowed
    if (activePlay && act > 0.08) {
      noteSpawnTimerRef.current -= dt * (0.95 + metrics.mid * 0.65);
      if (noteSpawnTimerRef.current <= 0) {
        noteSpawnTimerRef.current = 0.28 + rng() * 0.16;
        const slot = assets.notesPool[cursorNoteRef.current % noteLimit];
        cursorNoteRef.current++;
        slot.active = true;
        slot.age = 0;
        slot.duration = 1.9 + rng() * 0.75;
        const ang = rng() * Math.PI * 2;
        const rOff = 0.03 + rng() * 0.1;
        slot.radialX = Math.cos(ang) * rOff;
        slot.radialY = Math.sin(ang) * rOff;
        slot.driftX = (rng() - 0.5) * 0.24;
        slot.driftZ = (rng() - 0.5) * 0.22;
        slot.height = 0.78 + rng() * 0.42;
        slot.baseScale = 0.125 + rng() * 0.075;
        slot.rotAmp = (rng() > 0.5 ? 1 : -1) * (0.14 + rng() * 0.16);
        slot.rotSpeed = 1.8 + rng() * 1.4;
        slot.phase = rng() * Math.PI * 2;
        slot.colorIdx = Math.floor(rng() * PALETTE_COLORS.length);
      }

      waveSpawnTimerRef.current -= dt * (0.9 + metrics.bass * 0.75);
      if (waveSpawnTimerRef.current <= 0) {
        waveSpawnTimerRef.current = 0.48 + rng() * 0.16;
        const wSlot = assets.wavesPool[cursorWaveRef.current % waveLimit];
        cursorWaveRef.current++;
        wSlot.active = true;
        wSlot.age = 0;
        wSlot.duration = 1.35 + rng() * 0.28;
        wSlot.colorIdx = (cursorWaveRef.current + 1) % PALETTE_COLORS.length;
        wSlot.endRadius = 0.44 + metrics.bass * 0.1 + rng() * 0.06;
        wSlot.tiltPitch = (rng() - 0.5) * 0.12;
        wSlot.tiltYaw = (rng() - 0.5) * 0.12;
      }

      sparkleSpawnTimerRef.current -= dt * (1.0 + metrics.treble * 0.9);
      const spawnBatch = low ? 1 : metrics.treble > 0.45 ? 2 : 1;
      if (sparkleSpawnTimerRef.current <= 0) {
        sparkleSpawnTimerRef.current = low ? 0.11 : 0.065;
        for (let b = 0; b < spawnBatch; b++) {
          const sSlot = assets.sparklesPool[cursorSparkleRef.current % sparkleLimit];
          cursorSparkleRef.current++;
          sSlot.active = true;
          sSlot.age = 0;
          sSlot.duration = 1.35 + rng() * 0.8;
          sSlot.seedAngle = rng() * Math.PI * 2;
          sSlot.startRadius = 0.03 + rng() * 0.11;
          sSlot.spinRate = (rng() > 0.5 ? 1 : -1) * (1.2 + rng() * 1.4);
          sSlot.riseSpeed = 0.44 + rng() * 0.26;
          sSlot.spread = 0.1 + rng() * 0.16;
          sSlot.colorIdx = Math.floor(rng() * PALETTE_COLORS.length);
        }
      }
    }

    // 4. Animate pooled floating musical notes
    for (let i = 0; i < MAX_NOTES; i++) {
      const slot = assets.notesPool[i];
      const sprite = noteRefs.current[i];
      const mat = assets.noteMats[i];
      if (!slot.active || i >= noteLimit || (!activePlay && fadeMul <= 0.01)) {
        slot.active = false;
        if (sprite) sprite.visible = false;
        mat.opacity = 0;
        continue;
      }

      slot.age += dt;
      const p = slot.age / slot.duration;
      if (p >= 1) {
        slot.active = false;
        if (sprite) sprite.visible = false;
        mat.opacity = 0;
        continue;
      }

      const curveBlend = Math.min(1, p * 1.35);
      _dir.lerpVectors(HORN_MOUTH_AXIS, UP_VEC, curveBlend).normalize();
      const sway = Math.sin(slot.age * slot.rotSpeed + slot.phase) * (0.04 + p * 0.08);
      _pos
        .copy(HORN_MOUTH_CENTER)
        .addScaledVector(HORN_MOUTH_AXIS, -0.02)
        .addScaledVector(assets.basisA, slot.radialX + slot.driftX * p + sway)
        .addScaledVector(assets.basisB, slot.radialY + slot.driftZ * p)
        .addScaledVector(_dir, p * slot.height);

      const alphaIn = smoothstep(0, 0.16, p);
      const alphaOut = 1 - smoothstep(0.62, 1, p);
      const pulse = 1 + metrics.mid * 0.16 * Math.sin(clock.elapsedTime * 7 + slot.phase);
      const sc = slot.baseScale * (0.52 + 0.54 * smoothstep(0, 0.24, p)) * pulse;

      if (sprite) {
        sprite.visible = true;
        sprite.position.copy(_pos);
        sprite.scale.set(sc, sc, 1);
      }
      mat.color.copy(PALETTE_COLORS[slot.colorIdx]);
      mat.rotation = Math.sin(slot.age * slot.rotSpeed + slot.phase) * slot.rotAmp;
      mat.opacity = alphaIn * alphaOut * 0.9 * Math.min(1, act * 1.15) * fadeMul;
    }

    // 5. Animate expanding translucent sound wave rings
    for (let i = 0; i < MAX_WAVES; i++) {
      const slot = assets.wavesPool[i];
      const mesh = waveRefs.current[i];
      const mat = assets.waveMats[i];
      if (!slot.active || i >= waveLimit || (!activePlay && fadeMul <= 0.01)) {
        slot.active = false;
        if (mesh) mesh.visible = false;
        mat.opacity = 0;
        continue;
      }

      slot.age += dt;
      const p = slot.age / slot.duration;
      if (p >= 1) {
        slot.active = false;
        if (mesh) mesh.visible = false;
        mat.opacity = 0;
        continue;
      }

      const travel = p * 0.72;
      _dir.lerpVectors(HORN_MOUTH_AXIS, UP_VEC, Math.min(1, p * 0.95)).normalize();
      _side.copy(_dir).addScaledVector(assets.basisA, slot.tiltYaw).addScaledVector(assets.basisB, slot.tiltPitch).normalize();
      _quat.setFromUnitVectors(Z_AXIS, _side);

      _pos.copy(HORN_MOUTH_CENTER).addScaledVector(_dir, travel);
      const radius = 0.22 + (slot.endRadius - 0.22) * smoothstep(0, 1, p) + metrics.bass * 0.032;

      if (mesh) {
        mesh.visible = true;
        mesh.position.copy(_pos);
        mesh.quaternion.copy(_quat);
        mesh.scale.set(radius, radius, Math.max(0.45, 0.9 - p * 0.45));
      }
      const alpha = smoothstep(0, 0.14, p) * (1 - smoothstep(0.38, 1, p));
      mat.color.copy(PALETTE_COLORS[slot.colorIdx]);
      mat.opacity = alpha * (0.34 + metrics.bass * 0.12) * act * fadeMul;
    }

    // 6. Animate sparkling floating dust particles inside single buffer geometry
    for (let i = 0; i < MAX_SPARKLES; i++) {
      const slot = assets.sparklesPool[i];
      const i3 = i * 3;
      if (!slot.active || i >= sparkleLimit || (!activePlay && fadeMul <= 0.01)) {
        slot.active = false;
        assets.sparkleColors[i3] = 0;
        assets.sparkleColors[i3 + 1] = 0;
        assets.sparkleColors[i3 + 2] = 0;
        continue;
      }

      slot.age += dt;
      const p = slot.age / slot.duration;
      if (p >= 1) {
        slot.active = false;
        assets.sparkleColors[i3] = 0;
        assets.sparkleColors[i3 + 1] = 0;
        assets.sparkleColors[i3 + 2] = 0;
        continue;
      }

      const theta = slot.seedAngle + slot.age * slot.spinRate;
      const radial = slot.startRadius + p * slot.spread;
      _ortho.lerpVectors(HORN_MOUTH_AXIS, UP_VEC, Math.min(1, p * 1.2)).normalize();
      _pos
        .copy(HORN_MOUTH_CENTER)
        .addScaledVector(assets.basisA, Math.cos(theta) * radial)
        .addScaledVector(assets.basisB, Math.sin(theta) * radial)
        .addScaledVector(_ortho, slot.age * slot.riseSpeed);

      assets.sparklePositions[i3] = _pos.x;
      assets.sparklePositions[i3 + 1] = _pos.y;
      assets.sparklePositions[i3 + 2] = _pos.z;

      const twinkle = 0.65 + 0.35 * Math.sin(clock.elapsedTime * 8.5 + slot.seedAngle * 3);
      const bright = smoothstep(0, 0.18, p) * (1 - smoothstep(0.55, 1, p)) * twinkle * (0.72 + metrics.treble * 0.38) * act * fadeMul;
      const col = PALETTE_COLORS[slot.colorIdx];
      assets.sparkleColors[i3] = col.r * bright;
      assets.sparkleColors[i3 + 1] = col.g * bright;
      assets.sparkleColors[i3 + 2] = col.b * bright;
    }
    assets.posAttr.needsUpdate = true;
    assets.colAttr.needsUpdate = true;
  });

  return (
    <group ref={rootRef} visible={false}>
      {/* Soft warm ember glow deep inside the horn throat */}
      <sprite position={[-0.115, 0.535, 0.405]} scale={[0.42, 0.42, 0.42]}>
        <spriteMaterial
          ref={throatMatRef}
          map={glowTexture()}
          color="#ffe3a8"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={true}
        />
      </sprite>

      {/* Slim helical glowing music-flow ribbons curling from horn mouth upward */}
      {assets.ribbonGeos.map((geo, idx) => (
        <mesh key={`ribbon-${idx}`} geometry={geo} material={assets.ribbonMats[idx]} renderOrder={3} />
      ))}

      {/* Expanding pastel-gold & lavender circular sound waves */}
      {assets.waveMats.map((mat, idx) => (
        <mesh
          key={`wave-${idx}`}
          ref={(el) => {
            waveRefs.current[idx] = el;
          }}
          geometry={assets.waveGeo}
          material={mat}
          visible={false}
          renderOrder={3}
        />
      ))}

      {/* Floating pastel glowing musical symbols (♪, ♫, ♬) */}
      {assets.noteMats.map((mat, idx) => (
        <sprite
          key={`note-${idx}`}
          ref={(el) => {
            noteRefs.current[idx] = el;
          }}
          material={mat}
          visible={false}
          renderOrder={4}
        />
      ))}

      {/* Single-draw-call sparkling dust vortex emerging with the melody */}
      <points ref={pointsRef} geometry={assets.sparkleGeo} material={assets.sparkleMat} frustumCulled={false} renderOrder={4} />
    </group>
  );
}
