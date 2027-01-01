/**
 * One reusable first-person interaction system.
 *
 * Objects register an invisible "hit" mesh. Every frame a ray is cast from the
 * centre of the camera; the nearest registered hit within its own maximum
 * distance (and not hidden behind a wall) becomes the single focused target.
 * Pressing E (or the mobile button) activates ONLY that target.
 */
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { isRoomTransitionBlocking } from "./roomTransition.ts";
import { getState, isActive, setState } from "./store.ts";

export interface Interactable {
  id: string;
  object: THREE.Object3D;
  prompt: string;
  maxDistance: number;
  /** Require the visitor to look at the front face (+z of `object`). */
  facing?: boolean;
  /** Return false to temporarily disable. */
  enabled?: () => boolean;
  onActivate: () => void;
}

const registry = new Map<string, Interactable>();
let targetCache: THREE.Object3D[] | null = null;
let occluders: THREE.Object3D | null = null;
let cooldownUntil = 0;

export function registerInteractable(item: Interactable): () => void {
  item.object.userData.interactId = item.id;
  registry.set(item.id, item);
  targetCache = null;
  return () => {
    if (registry.get(item.id) === item) registry.delete(item.id);
    targetCache = null;
  };
}

export function setOccluders(obj: THREE.Object3D | null): void {
  occluders = obj;
}

/** Briefly block interaction (prevents the same key press re-triggering after an overlay closes). */
export function blockInteractions(ms = 350): void {
  cooldownUntil = performance.now() + ms;
}

export function tryInteract(): void {
  const s = getState();
  if (!isActive(s) || s.celebration === "playing" || isRoomTransitionBlocking()) return;
  if (performance.now() < cooldownUntil) return;
  const f = s.focus;
  if (!f) return;
  const item = registry.get(f.id);
  if (!item) return;
  if (item.enabled && !item.enabled()) return;
  blockInteractions(300);
  item.onActivate();
}

const center = new THREE.Vector2(0, 0);
const worldDir = new THREE.Vector3();

export function InteractionManager() {
  const raycaster = useMemo(() => {
    const r = new THREE.Raycaster();
    r.far = 8;
    return r;
  }, []);

  useEffect(() => () => setState({ focus: null }), []);

  useFrame(({ camera }) => {
    const s = getState();
    let next: { id: string; prompt: string } | null = null;

    if (isActive(s) && s.celebration !== "playing" && !isRoomTransitionBlocking()) {
      if (!targetCache) targetCache = Array.from(registry.values()).map((i) => i.object);
      raycaster.setFromCamera(center, camera);
      const hits = raycaster.intersectObjects(targetCache, false);
      const hit = hits[0];
      if (hit) {
        const item = registry.get(hit.object.userData.interactId as string);
        if (item && hit.distance <= item.maxDistance && (!item.enabled || item.enabled())) {
          let ok = true;
          if (item.facing) {
            item.object.getWorldDirection(worldDir);
            ok = worldDir.dot(raycaster.ray.direction) < -0.05;
          }
          if (ok && occluders) {
            const blocked = raycaster.intersectObject(occluders, true)[0];
            if (blocked && blocked.distance < hit.distance - 0.02) ok = false;
          }
          if (ok) next = { id: item.id, prompt: item.prompt };
        }
      }
    }

    const cur = s.focus;
    if ((cur?.id ?? null) !== (next?.id ?? null)) setState({ focus: next });
  });

  return null;
}
