/** Confetti bursts + floating hearts (ambient drifting hearts and celebration bursts). */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { ROOMS, WALL_HEIGHT } from "../config/museumConfig.ts";
import { onBurst } from "./fx.ts";
import { getState } from "./store.ts";
import { glowTexture, heartTexture, seededRandom } from "./textures.ts";

// ------------------------------------------------------------------ confetti
const CONFETTI = 960;
const CONFETTI_COLORS = ["#ff7eb3", "#ffb6d5", "#cfa8ff", "#a784f5", "#f3ca5a", "#ffe7a3", "#ffffff", "#ffe2ef"];

interface Piece {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  sx: number;
  sy: number;
  sz: number;
  phase: number;
  life: number;
  max: number;
}

export function Confetti() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const pieces = useMemo<Piece[]>(
    () =>
      Array.from({ length: CONFETTI }, (_, i) => ({
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        sx: 0,
        sy: 0,
        sz: 0,
        phase: i * 0.73,
        life: 0,
        max: 1,
      })),
    []
  );
  const cursor = useRef(0);
  const hasActive = useRef(false);
  const rnd = useMemo(() => seededRandom(99), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useLayoutEffect(() => {
    if (!mesh.current) return;
    for (let i = 0; i < CONFETTI; i++) {
      mesh.current.setColorAt(i, new THREE.Color(CONFETTI_COLORS[i % CONFETTI_COLORS.length]));
      dummy.scale.setScalar(0);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  }, [dummy]);

  useEffect(() => {
    const axis = new THREE.Vector3();
    const basisU = new THREE.Vector3();
    const basisV = new THREE.Vector3();
    const refUp = new THREE.Vector3(0, 1, 0);
    const refAlt = new THREE.Vector3(1, 0, 0);

    return onBurst((kind, x, y, z, count, opts) => {
      if (kind !== "confetti") return;
      hasActive.current = true;
      const baseSp = opts?.speed ?? 1.2;
      const spread = opts?.spread ?? 3.2;
      const upBias = opts?.upBias ?? 2.8;
      const dir = opts?.dir;

      if (dir) {
        axis.set(dir[0], dir[1], dir[2]).normalize();
        basisU.crossVectors(axis, Math.abs(axis.y) > 0.92 ? refAlt : refUp).normalize();
        basisV.crossVectors(axis, basisU).normalize();
      }
      const cone = opts?.cone ?? 0.38;

      for (let n = 0; n < count; n++) {
        const p = pieces[cursor.current++ % CONFETTI];
        if (dir) {
          // Cone velocity along barrel direction for realistic upward + outward arcs
          const a = rnd() * Math.PI * 2;
          const rCone = Math.tan(Math.sqrt(rnd()) * cone);
          const dx = axis.x + (Math.cos(a) * basisU.x + Math.sin(a) * basisV.x) * rCone;
          const dy = axis.y + (Math.cos(a) * basisU.y + Math.sin(a) * basisV.y) * rCone;
          const dz = axis.z + (Math.cos(a) * basisU.z + Math.sin(a) * basisV.z) * rCone;
          const norm = Math.hypot(dx, dy, dz) || 1;
          const sp = baseSp + rnd() * spread;
          p.x = x + (rnd() - 0.5) * 0.14;
          p.y = y + (rnd() - 0.5) * 0.14;
          p.z = z + (rnd() - 0.5) * 0.14;
          p.vx = (dx / norm) * sp;
          p.vy = (dy / norm) * sp + upBias * 0.12;
          p.vz = (dz / norm) * sp;
        } else {
          const a = rnd() * Math.PI * 2;
          const sp = baseSp + rnd() * spread;
          p.x = x + (rnd() - 0.5) * 0.4;
          p.y = y + rnd() * 0.3;
          p.z = z + (rnd() - 0.5) * 0.4;
          p.vx = Math.cos(a) * sp;
          p.vz = Math.sin(a) * sp;
          p.vy = upBias + rnd() * 3.2;
        }
        p.rx = rnd() * 6;
        p.ry = rnd() * 6;
        p.rz = rnd() * 6;
        p.sx = (rnd() - 0.5) * 14;
        p.sy = (rnd() - 0.5) * 14;
        p.sz = (rnd() - 0.5) * 14;
        p.max = 5.4 + rnd() * 2.6; // 5.4 - 8.0 seconds before smooth fade-out
        p.life = p.max;
      }
    });
  }, [pieces, rnd]);

  useFrame(({ clock }, delta) => {
    if (!hasActive.current) return;
    const m = mesh.current;
    if (!m) return;
    const dt = Math.min(delta, 0.05);
    const tNow = clock.elapsedTime;
    let any = false;
    for (let i = 0; i < CONFETTI; i++) {
      const p = pieces[i];
      if (p.life <= 0) {
        if (p.y > -40) {
          p.y = -50;
          dummy.scale.setScalar(0);
          dummy.updateMatrix();
          m.setMatrixAt(i, dummy.matrix);
          any = true;
        }
        continue;
      }
      any = true;
      p.life -= dt;
      const onFloor = p.y <= 0.02;
      if (!onFloor) {
        p.vy -= 4.8 * dt;
        const drag = Math.exp(-dt * 1.15);
        p.vx *= drag;
        p.vz *= drag;
        if (p.vy < -1.15) p.vy = -1.15; // gentle flutter fall terminal velocity
        const flutter = 0.28 * dt;
        p.x += p.vx * dt + Math.sin(tNow * 3.1 + p.phase) * flutter;
        p.y += p.vy * dt;
        p.z += p.vz * dt + Math.cos(tNow * 2.7 + p.phase) * flutter;
        p.rx += p.sx * dt;
        p.ry += p.sy * dt;
        p.rz += p.sz * dt;
        if (p.y < 0.02) p.y = 0.02;
      }
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(onFloor ? -Math.PI / 2 : p.rx, p.ry, p.rz);
      dummy.scale.setScalar(Math.min(1, p.life / 1.5));
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    if (any) m.instanceMatrix.needsUpdate = true;
    else hasActive.current = false;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, CONFETTI]} frustumCulled={false}>
      <planeGeometry args={[0.095, 0.145]} />
      <meshBasicMaterial side={THREE.DoubleSide} toneMapped={false} />
    </instancedMesh>
  );
}

// ------------------------------------------------------------------ hearts
const HEART_COLORS = ["#ff7fb0", "#ffa6c9", "#ff94bf", "#c9aeff", "#ffc2d9", "#ff6f9f"];
const BURST_SLOTS = 140;

interface Heart {
  ambient: boolean;
  room: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  phase: number;
  life: number;
  max: number;
  color: THREE.Color;
}

const AMBIENT_PER_ROOM: Record<string, number> = { entrance: 8, gallery: 16, memories: 22, celebration: 16, surprise: 0, "surprise-room": 0 };

export function FloatingHearts({ low = false }: { low?: boolean }) {
  const points = useRef<THREE.Points>(null);
  const mat = useRef<THREE.ShaderMaterial>(null);
  const cursor = useRef(0);
  const staticDirty = useRef(true);

  const hearts = useMemo<Heart[]>(() => {
    const r = seededRandom(1234);
    const list: Heart[] = [];
    ROOMS.forEach((room, ri) => {
      const n = Math.round((AMBIENT_PER_ROOM[room.id] ?? 0) * (low ? 0.5 : 1));
      for (let i = 0; i < n; i++) {
        list.push({
          ambient: true,
          room: ri,
          x: room.minX + 0.8 + r() * (room.maxX - room.minX - 1.6),
          y: 0.3 + r() * (WALL_HEIGHT - 0.8),
          z: room.minZ + 0.8 + r() * (room.maxZ - room.minZ - 1.6),
          vx: 0,
          vy: 0.1 + r() * 0.22,
          vz: 0,
          size: 0.16 + r() * 0.16,
          phase: r() * 6.28,
          life: 1,
          max: 1,
          color: new THREE.Color(HEART_COLORS[Math.floor(r() * HEART_COLORS.length)]),
        });
      }
    });
    for (let i = 0; i < BURST_SLOTS; i++) {
      list.push({ ambient: false, room: 0, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, size: 0.3, phase: i, life: 0, max: 1, color: new THREE.Color("#ff7fb0") });
    }
    return list;
  }, [low]);

  const attrs = useMemo(() => {
    const n = hearts.length;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(n), 1));
    g.setAttribute("aAlpha", new THREE.BufferAttribute(new Float32Array(n), 1));
    g.setAttribute("aColor", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    return g;
  }, [hearts]);

  const uniforms = useMemo(() => ({ uMap: { value: heartTexture() }, uScale: { value: 600 } }), []);
  const rnd = useMemo(() => seededRandom(4321), []);

  useEffect(
    () =>
      onBurst((kind, x, y, z, count) => {
        if (kind !== "hearts") return;
        staticDirty.current = true;
        const base = hearts.length - BURST_SLOTS;
        for (let n = 0; n < count; n++) {
          const h = hearts[base + (cursor.current++ % BURST_SLOTS)];
          const a = rnd() * Math.PI * 2;
          const sp = 0.6 + rnd() * 1.6;
          h.x = x;
          h.y = y;
          h.z = z;
          h.vx = Math.cos(a) * sp;
          h.vz = Math.sin(a) * sp;
          h.vy = 1.2 + rnd() * 1.8;
          h.size = 0.25 + rnd() * 0.3;
          h.max = 3.5 + rnd() * 2.5;
          h.life = h.max;
          h.color.set(HEART_COLORS[Math.floor(rnd() * HEART_COLORS.length)]);
        }
      }),
    [hearts, rnd]
  );

  useEffect(() => {
    staticDirty.current = true;
    return () => attrs.dispose();
  }, [attrs]);

  useFrame(({ clock, camera, gl }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.elapsedTime;
    const pos = attrs.attributes.position as THREE.BufferAttribute;
    const size = attrs.attributes.aSize as THREE.BufferAttribute;
    const alpha = attrs.attributes.aAlpha as THREE.BufferAttribute;
    const col = attrs.attributes.aColor as THREE.BufferAttribute;
    const uploadStatic = staticDirty.current;
    const roomId = getState().roomId;
    for (let i = 0; i < hearts.length; i++) {
      const h = hearts[i];
      if (uploadStatic) {
        size.setX(i, h.size);
        col.setXYZ(i, h.color.r, h.color.g, h.color.b);
      }
      if (h.ambient) {
        h.y += h.vy * dt;
        const room = ROOMS[h.room];
        if (h.y > WALL_HEIGHT - 0.35) {
          h.y = 0.25;
          h.x = room.minX + 0.8 + rnd() * (room.maxX - room.minX - 1.6);
          h.z = room.minZ + 0.8 + rnd() * (room.maxZ - room.minZ - 1.6);
        }
        const a = Math.min(1, h.y / 0.8) * Math.min(1, (WALL_HEIGHT - 0.35 - h.y) / 0.8) * (room.id === roomId ? 0.95 : 0.55);
        pos.setXYZ(i, h.x + Math.sin(t * 0.8 + h.phase) * 0.18, h.y, h.z + Math.cos(t * 0.7 + h.phase) * 0.18);
        alpha.setX(i, a);
      } else if (h.life > 0) {
        h.life -= dt;
        h.vy -= 0.35 * dt;
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.z += h.vz * dt;
        h.vx *= Math.exp(-dt * 0.8);
        h.vz *= Math.exp(-dt * 0.8);
        if (h.y > WALL_HEIGHT - 0.3) {
          h.y = WALL_HEIGHT - 0.3;
          h.vy = -Math.abs(h.vy) * 0.3;
        }
        alpha.setX(i, Math.max(0, Math.min(1, h.life / 1.2)));
        if (h.life <= 0) pos.setXYZ(i, 0, -50, 0);
        else pos.setXYZ(i, h.x, h.y, h.z);
      } else if (alpha.getX(i) !== 0) {
        alpha.setX(i, 0);
      }
    }
    pos.needsUpdate = true;
    alpha.needsUpdate = true;
    if (uploadStatic) {
      size.needsUpdate = true;
      col.needsUpdate = true;
      staticDirty.current = false;
    }
    const cam = camera as THREE.PerspectiveCamera;
    uniforms.uScale.value = gl.domElement.height / (2 * Math.tan((cam.fov * Math.PI) / 360));
  });

  return (
    <points ref={points} geometry={attrs} frustumCulled={false}>
      <shaderMaterial
        ref={mat}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        vertexShader={`
          attribute float aSize; attribute float aAlpha; attribute vec3 aColor;
          uniform float uScale; varying float vA; varying vec3 vC;
          void main(){
            vA = aAlpha; vC = aColor;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = aSize * uScale / max(0.1, -mv.z);
            gl_Position = projectionMatrix * mv;
          }`}
        fragmentShader={`
          uniform sampler2D uMap; varying float vA; varying vec3 vC;
          void main(){
            vec4 t = texture2D(uMap, vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y));
            float a = t.a * vA;
            if (a < 0.03) discard;
            gl_FragColor = vec4(vC, a);
          }`}
      />
    </points>
  );
}

// ------------------------------------------------------------------ golden sparkles & candle wisps
const SPARKLE_SLOTS = 200;
const SPARKLE_COLORS = ["#ffe196", "#ffd0e4", "#fff4da", "#e0c8ff"];

export function SparkleAndSmokeBursts() {
  const ptsRef = useRef<THREE.Points>(null);
  const hasActive = useRef(false);
  const cursor = useRef(0);
  const rnd = useMemo(() => seededRandom(7741), []);
  const slots = useMemo(
    () =>
      Array.from({ length: SPARKLE_SLOTS }, () => ({
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        max: 1,
        smoke: false,
        c: new THREE.Color("#ffe196"),
      })),
    []
  );

  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SPARKLE_SLOTS * 3), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(SPARKLE_SLOTS * 3), 3));
    return g;
  }, []);

  useEffect(() => () => geo.dispose(), [geo]);

  useEffect(
    () =>
      onBurst((kind, x, y, z, count, opts) => {
        if (kind !== "sparkles" && kind !== "smoke") return;
        hasActive.current = true;
        const isSmoke = kind === "smoke";
        const spBase = opts?.speed ?? (isSmoke ? 0.16 : 0.6);
        const up = opts?.upBias ?? (isSmoke ? 0.55 : 1.5);
        for (let n = 0; n < count; n++) {
          const p = slots[cursor.current++ % SPARKLE_SLOTS];
          const a = rnd() * Math.PI * 2;
          const sp = spBase * (0.4 + rnd() * 0.9);
          p.x = x + (rnd() - 0.5) * (isSmoke ? 0.12 : 0.35);
          p.y = y + rnd() * 0.14;
          p.z = z + (rnd() - 0.5) * (isSmoke ? 0.12 : 0.35);
          p.vx = Math.cos(a) * sp;
          p.vz = Math.sin(a) * sp;
          p.vy = up + rnd() * (isSmoke ? 0.35 : 1.4);
          p.max = isSmoke ? 1.5 + rnd() * 0.7 : 1.1 + rnd() * 0.9;
          p.life = p.max;
          p.smoke = isSmoke;
          p.c.set(isSmoke ? (n % 2 ? "#f6ecf4" : "#e8ddec") : SPARKLE_COLORS[Math.floor(rnd() * SPARKLE_COLORS.length)]);
        }
      }),
    [slots, rnd]
  );

  useFrame((_, delta) => {
    if (!hasActive.current) return;
    const dt = Math.min(delta, 0.05);
    const posAttr = geo.getAttribute("position") as THREE.BufferAttribute;
    const colAttr = geo.getAttribute("color") as THREE.BufferAttribute;
    const pArr = posAttr.array as Float32Array;
    const cArr = colAttr.array as Float32Array;
    let any = false;
    for (let i = 0; i < SPARKLE_SLOTS; i++) {
      const p = slots[i];
      if (p.life <= 0) {
        if (p.y > -40) {
          p.y = -50;
          pArr[i * 3] = 0;
          pArr[i * 3 + 1] = -50;
          pArr[i * 3 + 2] = 0;
        }
        continue;
      }
      any = true;
      p.life -= dt;
      if (p.smoke) {
        p.vy *= Math.exp(-dt * 0.65);
        p.vx *= Math.exp(-dt * 1.4);
        p.vz *= Math.exp(-dt * 1.4);
      } else {
        p.vy -= 1.8 * dt;
        p.vx *= Math.exp(-dt * 0.9);
        p.vz *= Math.exp(-dt * 0.9);
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const fade = Math.max(0, Math.min(1, p.life / (p.max * 0.45)));
      pArr[i * 3] = p.x;
      pArr[i * 3 + 1] = p.y;
      pArr[i * 3 + 2] = p.z;
      cArr[i * 3] = p.c.r * fade;
      cArr[i * 3 + 1] = p.c.g * fade;
      cArr[i * 3 + 2] = p.c.b * fade;
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    if (!any) hasActive.current = false;
  });

  return (
    <points ref={ptsRef} geometry={geo} frustumCulled={false}>
      <pointsMaterial
        size={0.2}
        map={glowTexture()}
        vertexColors
        transparent
        opacity={0.9}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </points>
  );
}
