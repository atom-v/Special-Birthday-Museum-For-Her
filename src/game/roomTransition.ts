import { useSyncExternalStore } from "react";
import { getRoomAt } from "../config/museumConfig.ts";
import { prefersReducedMotion } from "../utils/transitions.ts";
import { triggerArrivalSettle, triggerDoorGlide } from "./cameraTransitions.ts";
import { clearInput } from "./input.ts";
import { teleportPlayer } from "./player.ts";
import { setState } from "./store.ts";

export interface RoomTransitionSnapshot {
  opacity: number;
  durationMs: number;
  mode: "none" | "pulse" | "veil";
  blocking: boolean;
}

let snapshot: RoomTransitionSnapshot = {
  opacity: 0,
  durationMs: 300,
  mode: "none",
  blocking: false,
};

let activeKind: "none" | "pulse" | "veil" = "none";
let lastDoorwayPulseAt = -1000;
let suppressDoorwayUntil = 0;
const timers = new Set<number>();
const listeners = new Set<() => void>();

function emit(patch: Partial<RoomTransitionSnapshot>): void {
  snapshot = { ...snapshot, ...patch };
  listeners.forEach((l) => l());
}

function clearTimers(): void {
  timers.forEach((id) => window.clearTimeout(id));
  timers.clear();
}

function schedule(fn: () => void, ms: number): void {
  const id = window.setTimeout(() => {
    timers.delete(id);
    fn();
  }, ms);
  timers.add(id);
}

export function subscribeRoomTransition(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getRoomTransitionSnapshot(): RoomTransitionSnapshot {
  return snapshot;
}

export function useRoomTransition(): RoomTransitionSnapshot {
  return useSyncExternalStore(subscribeRoomTransition, getRoomTransitionSnapshot, getRoomTransitionSnapshot);
}

export function isRoomTransitionBlocking(): boolean {
  return snapshot.blocking;
}

/** Marks spawn arrival so entrance doesn't double-pulse doorway mist while camera settles cleanly. */
export function triggerSpawnReveal(): void {
  clearTimers();
  suppressDoorwayUntil = performance.now() + 900;
  triggerArrivalSettle();
  activeKind = "none";
  emit({ opacity: 0, durationMs: 0, mode: "none", blocking: false });
}

/** Subtle pastel vignette mist pulse when crossing through a doorway between rooms. */
export function triggerDoorwayPulse(): void {
  const now = performance.now();
  if (snapshot.blocking || activeKind === "veil") return;
  if (now < suppressDoorwayUntil || now - lastDoorwayPulseAt < 550) return;
  lastDoorwayPulseAt = now;
  triggerDoorGlide();

  if (prefersReducedMotion()) return;
  clearTimers();
  activeKind = "pulse";
  emit({ opacity: 0.24, durationMs: 220, mode: "pulse", blocking: false });
  schedule(() => {
    emit({ opacity: 0, durationMs: 360, mode: "pulse", blocking: false });
    schedule(() => {
      if (activeKind === "pulse") {
        activeKind = "none";
        emit({ opacity: 0, mode: "none", blocking: false });
      }
    }, 380);
  }, 220);
}

export interface RoomTarget {
  x: number;
  z: number;
  yaw: number;
}

/**
 * Reusable room-to-room transition: smoothly fades in a pastel mist veil,
 * places the player at `target`, and gently fades back into gameplay.
 */
export function transitionToRoom(target: RoomTarget, options?: { beforeTeleport?: () => void }): void {
  if (activeKind === "veil" && snapshot.blocking) return;
  clearTimers();
  clearInput();

  const applyDestination = () => {
    options?.beforeTeleport?.();
    suppressDoorwayUntil = performance.now() + 900;
    teleportPlayer(target.x, target.z, target.yaw);
    const destRoom = getRoomAt(target.x, target.z);
    if (destRoom) setState({ roomId: destRoom.id });
    triggerArrivalSettle();
  };

  if (prefersReducedMotion()) {
    applyDestination();
    activeKind = "none";
    emit({ opacity: 0, durationMs: 0, mode: "none", blocking: false });
    return;
  }

  activeKind = "veil";
  emit({ opacity: 1, durationMs: 260, mode: "veil", blocking: true });

  schedule(() => {
    applyDestination();
    emit({ opacity: 0, durationMs: 380, mode: "veil", blocking: true });

    schedule(() => {
      emit({ blocking: false });
    }, 220);

    schedule(() => {
      if (activeKind === "veil") {
        activeKind = "none";
        emit({ opacity: 0, mode: "none", blocking: false });
      }
    }, 400);
  }, 270);
}
