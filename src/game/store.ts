/**
 * Tiny dependency-free global store (React-friendly via useSyncExternalStore).
 * High-frequency data (camera position, key state) lives in plain mutable
 * objects instead (see player.ts / input.ts) so React never re-renders per frame.
 */
import { useSyncExternalStore } from "react";
import { computeOrientationState } from "./orientation.ts";
import type { RoomId } from "../config/museumConfig.ts";

export type Overlay = "none" | "photo" | "video" | "final" | "gift" | "favorite" | "music" | "letter";
export type Quality = "low" | "medium" | "high";

export const QUALITY_STORAGE_KEY = "birthday-museum:quality-override";
export const ACCESS_STORAGE_KEY = "birthday-museum:unlocked";
export const MUSEUM_PASSCODE = "1234";

export function readInitialUnlocked(
  storage: Pick<Storage, "getItem"> | undefined = typeof window !== "undefined" ? window.localStorage : undefined
): boolean {
  if (!storage) return false;
  try {
    const raw = storage.getItem(ACCESS_STORAGE_KEY);
    if (!raw) return false;
    if (raw === "true" || raw === "1") return true;
    const parsed = JSON.parse(raw) as { unlocked?: unknown } | null;
    return Boolean(parsed && parsed.unlocked === true);
  } catch {
    return false;
  }
}

function saveUnlockedAccess(
  storage: Pick<Storage, "setItem"> | undefined = typeof window !== "undefined" ? window.localStorage : undefined
): void {
  if (!storage) return;
  try {
    storage.setItem(ACCESS_STORAGE_KEY, JSON.stringify({ unlocked: true }));
  } catch {
    /* ignore storage write restrictions */
  }
}

export function isValidQuality(v: unknown): v is Quality {
  return v === "low" || v === "medium" || v === "high";
}

export function readInitialQuality(
  storage: Pick<Storage, "getItem"> | undefined = typeof window !== "undefined" ? window.localStorage : undefined
): Quality {
  if (!storage) return "high";
  try {
    const raw = storage.getItem(QUALITY_STORAGE_KEY);
    if (!raw) return "high";
    const parsed = JSON.parse(raw) as { quality?: unknown; manual?: unknown } | null;
    if (parsed && parsed.manual === true && isValidQuality(parsed.quality)) {
      return parsed.quality;
    }
  } catch {
    /* ignore inaccessible or malformed storage */
  }
  return "high";
}

function saveManualQuality(
  quality: Quality,
  storage: Pick<Storage, "setItem"> | undefined = typeof window !== "undefined" ? window.localStorage : undefined
): void {
  if (!storage) return;
  try {
    storage.setItem(QUALITY_STORAGE_KEY, JSON.stringify({ quality, manual: true }));
  } catch {
    /* ignore storage write restrictions */
  }
}

export interface Settings {
  headBob: boolean;
  quality: Quality;
  sensitivity: number; // 0.5 – 2
  volume: number; // 0 – 1
  muted: boolean;
}

export interface Focus {
  id: string;
  prompt: string;
}

export interface GameState {
  phase: "welcome" | "loading" | "playing";
  unlocked: boolean;
  loadProgress: number;
  loadLabel: string;
  assetsReady: boolean;
  sceneReady: boolean;
  fatalError: string | null;

  isTouch: boolean;
  orientationBlocked: boolean;
  locked: boolean;
  dragMode: boolean; // fallback when pointer lock is unavailable
  lockNotice: string | null;
  started: boolean; // has the visitor clicked in at least once
  paused: boolean;
  showSettings: boolean;

  overlay: Overlay;
  photoIndex: number;
  activeGiftId: string | null;
  openedGifts: string[];
  activeFavoriteId: string | null;
  discoveredFavorites: string[];
  focus: Focus | null;
  roomId: RoomId;

  celebration: "idle" | "playing";
  celebrationMsg: boolean;
  celebrationCount: number;
  cakeCandlesLit: boolean;
  birthdaySongPlaying: boolean;
  finalRevealed: boolean;
  gramophonePlaying: boolean;

  settings: Settings;
}

const initialOrientation = computeOrientationState();

const reducedMotion =
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let state: GameState = {
  phase: "welcome",
  unlocked: readInitialUnlocked(),
  loadProgress: 0,
  loadLabel: "",
  assetsReady: false,
  sceneReady: false,
  fatalError: null,

  isTouch: initialOrientation.isTouch,
  orientationBlocked: initialOrientation.orientationBlocked,
  locked: false,
  dragMode: false,
  lockNotice: null,
  started: false,
  paused: false,
  showSettings: false,

  overlay: "none",
  photoIndex: 0,
  activeGiftId: null,
  openedGifts: [],
  activeFavoriteId: null,
  discoveredFavorites: [],
  focus: null,
  roomId: "entrance",

  celebration: "idle",
  celebrationMsg: false,
  celebrationCount: 0,
  cakeCandlesLit: true,
  birthdaySongPlaying: false,
  finalRevealed: false,
  gramophonePlaying: false,

  settings: {
    headBob: !reducedMotion,
    quality: readInitialQuality(),
    sensitivity: 1,
    volume: 0.7,
    muted: false,
  },
};

const listeners = new Set<() => void>();

export const getState = (): GameState => state;

export function setState(patch: Partial<GameState> | ((s: GameState) => Partial<GameState>)): void {
  const p = typeof patch === "function" ? patch(state) : patch;
  state = { ...state, ...p };
  listeners.forEach((l) => l());
}

export function unlockMuseum(): void {
  saveUnlockedAccess();
  setState({ unlocked: true });
}

export function updateSettings(patch: Partial<Settings>): void {
  if (patch.quality !== undefined && isValidQuality(patch.quality)) {
    saveManualQuality(patch.quality);
  }
  setState((s) => ({ settings: { ...s.settings, ...patch } }));
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function useGame<T>(selector: (s: GameState) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state), () => selector(state));
}

export function waitFor(predicate: (s: GameState) => boolean): Promise<void> {
  return new Promise((resolve) => {
    if (predicate(state)) return resolve();
    const unsub = subscribe(() => {
      if (predicate(state)) {
        unsub();
        resolve();
      }
    });
  });
}

/** Is first-person gameplay currently live (no menu / overlay / pause)? */
export function isActive(s: GameState = state): boolean {
  return (
    s.phase === "playing" &&
    s.overlay === "none" &&
    !s.paused &&
    !s.showSettings &&
    !s.orientationBlocked &&
    (s.isTouch || s.locked || s.dragMode)
  );
}
