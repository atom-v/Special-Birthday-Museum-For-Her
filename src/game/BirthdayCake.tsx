/**
 * The birthday cake + decorated table, and the celebration timeline.
 *
 * The celebration is a single time-driven state machine (advanced in useFrame).
 */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { audio } from "../audio/AudioManager.ts";
import { messageConfig } from "../config/messageConfig.ts";
import { LAYOUT, WALL_HEIGHT } from "../config/museumConfig.ts";
import { prefersReducedMotion } from "../utils/transitions.ts";
import { registerInteractable } from "./InteractionManager.tsx";
import { burst, fireAllCannons, fx } from "./fx.ts";
import { clearInput } from "./input.ts";
import { lockPlayerPosition, unlockPlayerPosition } from "./player.ts";
import { BlobShadow, FLOWER_PALETTE, Flowers, GlowSprite, mats, shared } from "./props.tsx";
import { getState, setState, useGame } from "./store.ts";
import { TextPlane } from "./props.tsx";

const T_TOTAL = 5.0; // seconds for initial confetti/heart burst waves
const STAGE_H = 0.18;
const TABLE_TOP = 0.93;
export const CAKE_SPIN_SPEED = 0.65; // rad/s gentle continuous spin throughout "A_Gentle_Smile"

export function stepCakeRotation(
  angle: number,
  speed: number,
  songPlaying: boolean,
  dt: number,
  reducedMotion = false
): { angle: number; speed: number } {
  const safeDt = Math.max(0, Math.min(dt, 0.05));
  const targetSpeed = songPlaying ? (reducedMotion ? 0.35 : CAKE_SPIN_SPEED) : 0;
  const rate = songPlaying ? 5.5 : 4.6;
  const k = 1 - Math.exp(-rate * safeDt);
  let nextSpeed = speed + (targetSpeed - speed) * k;
  if (!songPlaying && Math.abs(nextSpeed) < 0.0015) {
    nextSpeed = 0;
  }
  const nextAngle = nextSpeed > 0 ? (angle + nextSpeed * safeDt) % (Math.PI * 2) : angle;
  return { angle: nextAngle, speed: nextSpeed };
}

/** A ring of instanced meshes around the y axis. */
function Ring({
  count,
  radius,
  y,
  scale,
  color,
  geometry = shared.geo.sphereLow,
  jitter = 0,
  emissive,
  metal,
}: {
  count: number;
  radius: number;
  y: number;
  scale: [number, number, number];
  color: string;
  geometry?: THREE.BufferGeometry;
  jitter?: number;
  emissive?: string;
  metal?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const m = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const j = jitter ? 1 + Math.sin(i * 12.9898) * jitter : 1;
      m.compose(
        new THREE.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius),
        new THREE.Quaternion(),
        new THREE.Vector3(scale[0], scale[1] * j, scale[2])
      );
      ref.current.setMatrixAt(i, m);
    }
    ref.current.instanceMatrix.needsUpdate = true;
  }, [count, radius, y, scale, jitter]);
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, count]} frustumCulled={false}>
      <meshStandardMaterial color={color} roughness={metal ? 0.3 : 0.45} metalness={metal ? 0.4 : 0} emissive={emissive ?? "#000000"} emissiveIntensity={emissive ? 0.4 : 0} />
    </instancedMesh>
  );
}

const heartShape = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, -0.5);
  s.bezierCurveTo(-0.9, 0.05, -0.5, 0.75, 0, 0.3);
  s.bezierCurveTo(0.5, 0.75, 0.9, 0.05, 0, -0.5);
  return s;
})();
export const heartGeometry = new THREE.ExtrudeGeometry(heartShape, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3, curveSegments: 16 });
heartGeometry.center();

const CANDLES = 7;

export function BirthdayCake() {
  const hitRef = useRef<THREE.Mesh>(null);
  const cakeRef = useRef<THREE.Group>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const spotTargetRef = useRef<THREE.Object3D>(null);
  const archSpotTargetRef = useRef<THREE.Object3D>(null);
  const spotLeftRef = useRef<THREE.SpotLight>(null);
  const spotRightRef = useRef<THREE.SpotLight>(null);
  const spotArchRef = useRef<THREE.SpotLight>(null);
  const flameRefs = useRef<(THREE.Group | null)[]>([]);
  const ringMat = useRef<THREE.MeshBasicMaterial>(null);
  const focusK = useRef(0);
  const candleAmt = useRef(1);
  const spinSpeedRef = useRef(0);
  const cakeAngleRef = useRef(0);
  const timeline = useRef({ t: 0, b1: false, b2: false, b3: false });
  const candlesLit = useGame((s) => s.cakeCandlesLit);

  const { outerArchGeo, innerArchGeo, archBeads } = useMemo(() => {
    const outerPts: THREE.Vector3[] = [];
    const innerPts: THREE.Vector3[] = [];
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const a = Math.PI - (i / steps) * Math.PI;
      outerPts.push(new THREE.Vector3(Math.cos(a) * 1.44, 2.1 + Math.sin(a) * 0.86, 0));
      innerPts.push(new THREE.Vector3(Math.cos(a) * 1.44, 2.1 + Math.sin(a) * 0.66, 0));
    }
    const oGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outerPts), 48, 0.034, 12, false);
    const iGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(innerPts), 48, 0.018, 10, false);
    const beads = Array.from({ length: 11 }, (_, idx) => {
      const a = Math.PI - ((idx + 0.5) / 11) * Math.PI;
      return {
        x: Math.cos(a) * 1.44,
        y: 2.1 + Math.sin(a) * 0.76,
      };
    });
    return { outerArchGeo: oGeo, innerArchGeo: iGeo, archBeads: beads };
  }, []);

  useEffect(
    () => () => {
      outerArchGeo.dispose();
      innerArchGeo.dispose();
    },
    [outerArchGeo, innerArchGeo]
  );

  useEffect(() => {
    const target = spotTargetRef.current;
    if (target) {
      if (spotLeftRef.current) {
        spotLeftRef.current.target = target;
        spotLeftRef.current.target.updateMatrixWorld();
      }
      if (spotRightRef.current) {
        spotRightRef.current.target = target;
        spotRightRef.current.target.updateMatrixWorld();
      }
    }
    const archTarget = archSpotTargetRef.current;
    if (archTarget && spotArchRef.current) {
      spotArchRef.current.target = archTarget;
      spotArchRef.current.target.updateMatrixWorld();
    }
  }, []);

  const candles = useMemo(
    () =>
      Array.from({ length: CANDLES }, (_, i) => {
        const a = (i / CANDLES) * Math.PI * 2;
        return { x: Math.cos(a) * 0.17, z: Math.sin(a) * 0.17, c: i % 2 ? "#ffd9e8" : "#e6d9ff" };
      }),
    []
  );

  const cx = LAYOUT.cake.x;
  const cz = LAYOUT.cake.z;

  useEffect(() => {
    audio.preloadBirthdaySong();
    const unsubSong = audio.onBirthdaySongChange((playing) => {
      setState({ birthdaySongPlaying: playing });
      if (!playing) unlockPlayerPosition();
    });
    return () => {
      unsubSong();
      audio.cleanupBirthdaySong();
      unlockPlayerPosition();
      setState({ birthdaySongPlaying: false });
    };
  }, []);

  const handleCakeInteract = () => {
    const cur = getState();
    if (cur.celebration === "playing") return; // no duplicates while spinning
    if (audio.isBirthdaySongActive()) return; // guard against re-triggering while "A_Gentle_Smile" plays
    const topY = STAGE_H + TABLE_TOP + 1.03;

    if (cur.cakeCandlesLit) {
      // Lock standing spot, zero velocity, blow out candles, launch confetti salvo & start synchronized "A_Gentle_Smile" playback
      lockPlayerPosition();
      clearInput();
      timeline.current = { t: 0, b1: false, b2: false, b3: false };
      setState((s) => ({
        cakeCandlesLit: false,
        celebration: "playing",
        celebrationMsg: false,
        celebrationCount: s.celebrationCount + 1,
        focus: null,
      }));
      candles.forEach((c) => {
        burst("smoke", cx + c.x, topY, cz + c.z, 6, { speed: 0.14, upBias: 0.65 });
      });
      burst("sparkles", cx, topY + 0.08, cz, 64, { speed: 1.05, upBias: 2.1 });
      fireAllCannons();
      audio.playCelebrationSfx("cannon");
      audio.playSfx("candleBlow");
      if (!audio.startBirthdaySong()) {
        unlockPlayerPosition();
      }
    } else {
      // Relight all 7 candles with a warm golden sparkle burst and celebration chime
      setState({ cakeCandlesLit: true, celebrationMsg: false, focus: null });
      burst("sparkles", cx, topY + 0.08, cz, 56, { speed: 0.85, upBias: 1.85 });
      audio.playSfx("cakeRelight");
    }
  };

  useEffect(() => {
    if (!hitRef.current) return;
    return registerInteractable({
      id: "cake",
      object: hitRef.current,
      prompt: candlesLit ? messageConfig.prompts.cake : messageConfig.prompts.cakeRelight,
      maxDistance: 4.8,
      enabled: () => getState().celebration === "idle" && !audio.isBirthdaySongActive(),
      onActivate: handleCakeInteract,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candlesLit]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const s = getState();
    const tl = timeline.current;
    const cake = cakeRef.current;
    const timeNow = clock.elapsedTime;

    if (s.celebration === "playing") {
      tl.t += dt;
      const t = tl.t;
      fx.celebrate = Math.min(1, t / 0.8) * Math.min(1, (T_TOTAL - t) / 1.0);

      const cx3 = cx;
      const cz3 = cz;
      if (!tl.b1 && t > 0.35) {
        tl.b1 = true;
        burst("confetti", cx3, 2.58, cz3, 110);
        burst("hearts", cx3, 2.38, cz3, 24);
      }
      if (!tl.b2 && t > 2.0) {
        tl.b2 = true;
        burst("confetti", cx3, 2.98, cz3, 90);
        burst("hearts", cx3, 2.38, cz3, 14);
      }
      if (!tl.b3 && t > 3.6) {
        tl.b3 = true;
        burst("confetti", cx3, 2.78, cz3, 120);
        burst("hearts", cx3, 2.38, cz3, 26);
      }
      if (t >= T_TOTAL) {
        // Particle bursts complete while "A_Gentle_Smile" & cake rotation continue cleanly until audio ended
        fx.celebrate = 0;
        setState({ celebration: "idle" });
      }
    } else {
      fx.celebrate += (0 - fx.celebrate) * 0.1;
    }

    // Drive continuous cake rotation strictly from "A_Gentle_Smile" lifecycle (!paused && !ended),
    // smoothly decelerating to a halt once the audio ends.
    const nextSpin = stepCakeRotation(cakeAngleRef.current, spinSpeedRef.current, audio.isBirthdaySongActive(), dt, prefersReducedMotion());
    cakeAngleRef.current = nextSpin.angle;
    spinSpeedRef.current = nextSpin.speed;

    if (cake) {
      cake.position.set(0, TABLE_TOP, 0);
      cake.rotation.y = cakeAngleRef.current;
    }

    // gentle steady candle breathe + smooth extinguish/relight scaling
    const targetLit = s.cakeCandlesLit ? 1 : 0;
    candleAmt.current += (targetLit - candleAmt.current) * Math.min(1, dt * 9);
    const flare = 1 + fx.celebrate * 0.65;
    flameRefs.current.forEach((f, i) => {
      if (!f) return;
      const k = 1 + Math.sin(timeNow * 3.8 + i * 1.9) * 0.06;
      const sc = candleAmt.current * flare;
      f.visible = candleAmt.current > 0.015;
      f.scale.set(sc, sc * k, sc);
    });
    if (lightRef.current) {
      lightRef.current.intensity = (0.15 + candleAmt.current * 1.15 + Math.sin(timeNow * 2.2) * 0.06 * candleAmt.current) * (1 + fx.celebrate * 0.75);
    }

    // floor ring highlight when focused
    const focused = s.focus?.id === "cake";
    focusK.current += ((focused ? 1 : 0) - focusK.current) * 0.14;
    if (ringMat.current) ringMat.current.opacity = 0.18 + focusK.current * 0.6 + Math.sin(timeNow * 3.5) * 0.05;
  });

  return (
    <group position={[cx, 0, cz]}>
      {/* ---------- overhead warm golden spotlights aimed gently at cake stage & balloon arch ---------- */}
      <object3D ref={spotTargetRef} position={[0, STAGE_H + 1.18, 0]} />
      <object3D ref={archSpotTargetRef} position={[0, 2.75, -5.4]} />
      {([-1.55, 1.55] as const).map((sx, idx) => (
        <group key={sx}>
          <mesh position={[sx, WALL_HEIGHT - 0.05, 1.45]} rotation={[0.45, sx < 0 ? 0.35 : -0.35, 0]} geometry={shared.geo.cylLow} material={mats.gold} scale={[0.07, 0.14, 0.07]} />
          <mesh position={[sx, WALL_HEIGHT - 0.015, 1.45]} geometry={shared.geo.cylLow} material={mats.ivory} scale={[0.12, 0.03, 0.12]} />
          <spotLight
            ref={idx === 0 ? spotLeftRef : spotRightRef}
            position={[sx, WALL_HEIGHT - 0.14, 1.45]}
            color="#ffe1a8"
            intensity={3.2}
            distance={9.5}
            angle={0.42}
            penumbra={1}
            decay={2}
          />
        </group>
      ))}
      <group>
        <mesh position={[0, WALL_HEIGHT - 0.05, -2.0]} rotation={[-0.4, 0, 0]} geometry={shared.geo.cylLow} material={mats.gold} scale={[0.07, 0.14, 0.07]} />
        <mesh position={[0, WALL_HEIGHT - 0.015, -2.0]} geometry={shared.geo.cylLow} material={mats.ivory} scale={[0.12, 0.03, 0.12]} />
        <spotLight
          ref={spotArchRef}
          position={[0, WALL_HEIGHT - 0.14, -2.0]}
          color="#ffe0ba"
          intensity={2.2}
          distance={10.5}
          angle={0.52}
          penumbra={1}
          decay={2}
        />
      </group>

      {/* ---------- raised two-tier circular birthday stage ---------- */}
      <mesh position={[0, 0.05, 0]}>
        <cylinderGeometry args={[1.92, 1.96, 0.1, 64]} />
        <meshStandardMaterial color="#fff7f1" roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.104, 0]}>
        <cylinderGeometry args={[1.88, 1.88, 0.014, 64]} />
        <meshStandardMaterial color="#fbd6e4" roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.102, 0]} rotation={[Math.PI / 2, 0, 0]} scale={1.93} geometry={shared.geo.torus} material={mats.gold} />
      <mesh position={[0, 0.14, 0]}>
        <cylinderGeometry args={[1.56, 1.59, 0.08, 64]} />
        <meshStandardMaterial color="#f9c8da" roughness={0.62} />
      </mesh>
      <mesh position={[0, 0.184, 0]}>
        <cylinderGeometry args={[1.51, 1.51, 0.012, 64]} />
        <meshStandardMaterial color="#fff7f3" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.182, 0]} rotation={[Math.PI / 2, 0, 0]} scale={1.56} geometry={shared.geo.torus} material={mats.gold} />
      <Ring count={32} radius={1.58} y={0.145} scale={[0.036, 0.036, 0.036]} color="#f1cf86" metal />
      <Ring count={48} radius={1.94} y={0.052} scale={[0.042, 0.042, 0.042]} color="#f1cf86" metal />

      {/* floral clusters framing the raised stage perimeter */}
      <Flowers
        vases={[
          { p: [-1.54, 0.11, 0.88], s: 0.46, seed: 21, palette: FLOWER_PALETTE },
          { p: [1.54, 0.11, 0.88], s: 0.46, seed: 22, palette: FLOWER_PALETTE },
          { p: [-1.54, 0.11, -0.88], s: 0.48, seed: 23, palette: FLOWER_PALETTE },
          { p: [1.54, 0.11, -0.88], s: 0.48, seed: 24, palette: FLOWER_PALETTE },
        ]}
      />

      {/* ---------- decorative open golden arches anchored on the rear stage rim ---------- */}
      <group position={[0, 0, -1.16]}>
        {([-1.44, 1.44] as const).map((px, i) => (
          <group key={px} position={[px, 0.1, 0]}>
            <mesh geometry={shared.geo.box} material={mats.ivory} position={[0, 0.08, 0]} scale={[0.32, 0.16, 0.32]} />
            <mesh geometry={shared.geo.box} material={mats.gold} position={[0, 0.175, 0]} scale={[0.28, 0.035, 0.28]} />
            <mesh geometry={shared.geo.cyl} material={mats.ivory} position={[0, 1.1, 0]} scale={[0.085, 1.82, 0.085]} />
            <mesh geometry={shared.geo.cyl} material={mats.gold} position={[0, 1.1, 0]} scale={[0.052, 1.86, 0.052]} />
            <mesh geometry={shared.geo.torus} material={mats.gold} position={[0, 1.12, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.105} />
            <mesh geometry={shared.geo.cyl} material={mats.gold} position={[0, 2.0, 0]} scale={[0.125, 0.07, 0.125]} />
            <Flowers vases={[{ p: [0, 0.18, 0.18], s: 0.52, seed: 30 + i, palette: FLOWER_PALETTE }]} />
          </group>
        ))}
        <mesh geometry={outerArchGeo} material={mats.gold} />
        <mesh geometry={innerArchGeo} material={mats.gold} />
        {archBeads.map((b, i) => (
          <mesh key={i} geometry={shared.geo.sphereLow} material={mats.gold} position={[b.x, b.y, 0]} scale={0.038} />
        ))}
        <mesh geometry={heartGeometry} position={[0, 2.98, 0]} scale={0.17}>
          <meshStandardMaterial color="#f59fc1" emissive="#c47093" emissiveIntensity={0.08} roughness={0.38} metalness={0.28} />
        </mesh>
      </group>

      {/* ---------- table + cake assembly resting atop the raised stage ---------- */}
      <group position={[0, STAGE_H, 0]}>
        {/* ---------- table ---------- */}
        <mesh position={[0, 0.45, 0]}>
          <cylinderGeometry args={[1.22, 1.38, 0.9, 48]} />
          <meshStandardMaterial color="#fff0f4" roughness={0.85} />
        </mesh>
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[1.3, 1.4, 0.45, 48]} />
        <meshStandardMaterial color="#f7c4d6" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.9, 0]}>
        <cylinderGeometry args={[1.32, 1.32, 0.06, 48]} />
        <meshStandardMaterial color="#fffaf6" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.93, 0]} rotation={[Math.PI / 2, 0, 0]} scale={1.32} geometry={shared.geo.torus} material={mats.gold} />
      <Ring count={44} radius={1.4} y={0.07} scale={[0.1, 0.06, 0.1]} color="#fbd5e3" />
      <Ring count={22} radius={1.34} y={0.78} scale={[0.04, 0.04, 0.04]} color="#f1cf86" metal />
      <Ring count={22} radius={1.28} y={0.62} scale={[0.17, 0.2, 0.025]} color="#fff4f6" />

      {/* name card */}
      <TextPlane
        width={0.95}
        height={0.3}
        position={[0, TABLE_TOP + 0.17, 1.11]}
        rotation={[-0.32, 0, 0]}
        resolution={1024}
        bg={{ fill: "#fff6ef", border: "#d9b36a", radius: 0.25 }}
        lines={[
          { text: "Celebrate", y: 0.34, size: 0.3, family: "script", color: "#a34d7c" },
          { text: "Memory Museum", y: 0.7, size: 0.23, family: "serif", color: "#8a4a6e", weight: "700" },
        ]}
      />

      {/* cupcakes arranged symmetrically on left & right of the name card */}
      {[-1.24, -0.92, -0.6, 0.6, 0.92, 1.24].map((a, i) => (
        <group key={i} position={[Math.sin(a) * 1.0, TABLE_TOP, Math.cos(a) * 1.0]}>
          <mesh geometry={shared.geo.cylLow} position={[0, 0.04, 0]} scale={[0.06, 0.08, 0.06]}>
            <meshStandardMaterial color={i % 2 ? "#f6a9c6" : "#cdb8f2"} roughness={0.7} />
          </mesh>
          <mesh geometry={shared.geo.sphere} position={[0, 0.1, 0]} scale={[0.07, 0.055, 0.07]}>
            <meshStandardMaterial color="#fffafa" roughness={0.4} />
          </mesh>
          <mesh geometry={shared.geo.sphereLow} position={[0, 0.16, 0]} scale={0.022}>
            <meshStandardMaterial color="#e5395f" roughness={0.3} />
          </mesh>
        </group>
      ))}

      {/* vases on the table */}
      <Flowers
        vases={[
          { p: [-1.0, TABLE_TOP, -0.4], s: 0.6, seed: 3, palette: FLOWER_PALETTE },
          { p: [1.0, TABLE_TOP, -0.4], s: 0.6, seed: 8, palette: FLOWER_PALETTE },
        ]}
      />

      {/* ---------- cake (rotates in place during celebration) ---------- */}
      <group ref={cakeRef} position={[0, TABLE_TOP, 0]}>
        {/* stand */}
        <mesh geometry={shared.geo.cyl} material={mats.porcelain} position={[0, 0.02, 0]} scale={[0.8, 0.04, 0.8]} />
        <mesh position={[0, 0.04, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.8} geometry={shared.geo.torus} material={mats.gold} />
        <mesh geometry={shared.geo.cyl} material={mats.gold} position={[0, -0.08, 0]} scale={[0.07, 0.18, 0.07]} />
        <mesh geometry={shared.geo.cyl} material={mats.porcelain} position={[0, -0.16, 0]} scale={[0.34, 0.03, 0.34]} />

        {/* layer 1 */}
        <mesh position={[0, 0.17, 0]}>
          <cylinderGeometry args={[0.62, 0.62, 0.26, 56]} />
          <meshStandardMaterial color="#ffd0df" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.17, 0]}>
          <cylinderGeometry args={[0.627, 0.627, 0.05, 56]} />
          <meshStandardMaterial color="#f493b5" roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.62} geometry={shared.geo.torus}>
          <meshStandardMaterial color="#fffafa" roughness={0.4} />
        </mesh>
        <Ring count={30} radius={0.615} y={0.27} scale={[0.04, 0.085, 0.04]} color="#fff7f8" jitter={0.35} />
        <Ring count={30} radius={0.64} y={0.06} scale={[0.05, 0.045, 0.05]} color="#fffafa" />
        <Ring count={15} radius={0.58} y={0.075} scale={[0.026, 0.026, 0.026]} color="#f1cf86" metal />

        {/* layer 2 */}
        <mesh position={[0, 0.42, 0]}>
          <cylinderGeometry args={[0.46, 0.46, 0.24, 48]} />
          <meshStandardMaterial color="#fff2e6" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.54, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.46} geometry={shared.geo.torus}>
          <meshStandardMaterial color="#ffffff" roughness={0.4} />
        </mesh>
        <Ring count={24} radius={0.455} y={0.51} scale={[0.035, 0.08, 0.035]} color="#ffd0df" jitter={0.4} />
        <Ring count={24} radius={0.48} y={0.31} scale={[0.04, 0.04, 0.04]} color="#f4a3c0" />
        <Ring count={8} radius={0.36} y={0.575} scale={[0.045, 0.05, 0.045]} color="#e5395f" />

        {/* layer 3 */}
        <mesh position={[0, 0.65, 0]}>
          <cylinderGeometry args={[0.32, 0.32, 0.22, 40]} />
          <meshStandardMaterial color="#e6d8fb" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.76, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.32} geometry={shared.geo.torus}>
          <meshStandardMaterial color="#ffffff" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.76, 0]}>
          <cylinderGeometry args={[0.315, 0.315, 0.01, 40]} />
          <meshStandardMaterial color="#fffafa" roughness={0.4} />
        </mesh>
        <Ring count={20} radius={0.318} y={0.73} scale={[0.03, 0.07, 0.03]} color="#d5c3f5" jitter={0.4} />
        <Ring count={20} radius={0.33} y={0.55} scale={[0.032, 0.032, 0.032]} color="#f1cf86" metal />

        {/* heart topper */}
        <mesh geometry={shared.geo.cylLow} material={mats.gold} position={[0, 0.92, 0]} scale={[0.006, 0.3, 0.006]} />
        <mesh geometry={heartGeometry} position={[0, 1.1, 0]} scale={0.14}>
          <meshStandardMaterial color="#ff7fae" emissive="#ff4f8a" emissiveIntensity={0.55} roughness={0.3} />
        </mesh>

        {/* candles */}
        {candles.map((c, i) => (
          <group key={i} position={[c.x, 0.76, c.z]}>
            <mesh geometry={shared.geo.cylLow} position={[0, 0.11, 0]} scale={[0.02, 0.22, 0.02]}>
              <meshStandardMaterial color={c.c} roughness={0.5} />
            </mesh>
            <mesh geometry={shared.geo.cylLow} position={[0, 0.226, 0]} scale={[0.004, 0.024, 0.004]}>
              <meshStandardMaterial color="#4a313a" roughness={0.9} />
            </mesh>
            <group ref={(el) => void (flameRefs.current[i] = el)} position={[0, 0.26, 0]}>
              <mesh geometry={shared.geo.sphereLow} material={mats.glowWarm} scale={[0.024, 0.05, 0.024]} />
              <GlowSprite position={[0, 0.01, 0]} size={0.18} opacity={0.22} />
            </group>
          </group>
        ))}
        <pointLight ref={lightRef} position={[0, 1.2, 0]} color="#ffcf99" intensity={1.3} distance={5.5} decay={2} />
      </group>
      </group>

      {/* floor highlight ring */}
      <mesh position={[0, 0.022, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.98, 2.14, 64]} />
        <meshBasicMaterial ref={ringMat} color="#ff9ec7" transparent opacity={0.2} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <BlobShadow position={[0, 0]} radius={2.35} />

      {/* invisible interaction target (stage + table + cake) */}
      <mesh ref={hitRef} visible={false} position={[0, STAGE_H + 1.2, 0]}>
        <cylinderGeometry args={[1.55, 1.55, 2.5, 16]} />
        <meshBasicMaterial />
      </mesh>
    </group>
  );
}
