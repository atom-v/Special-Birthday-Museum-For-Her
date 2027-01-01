/** Imperative game actions shared by the 3D scene and the React UI. */
import { audio } from "../audio/AudioManager.ts";
import { gramophone } from "../audio/GramophonePlayer.ts";
import { LAYOUT } from "../config/museumConfig.ts";
import { photos } from "../config/photoConfig.ts";
import { clearInput } from "./input.ts";
import { tryLockLandscapeOrientation } from "./orientation.ts";
import { blockInteractions } from "./InteractionManager.tsx";
import { preloadFavorites } from "./favoritesAssets.ts";
import { preloadPhotos } from "./photoAssets.ts";
import { resetPlayer } from "./player.ts";
import { transitionToRoom, triggerSpawnReveal } from "./roomTransition.ts";
import { getState, setState, waitFor } from "./store.ts";

// ---------------------------------------------------------------------------
// Pointer lock
// ---------------------------------------------------------------------------
let canvasEl: HTMLElement | null = null;
let lockErrors = 0;

export function setCanvasElement(el: HTMLElement | null): void {
  canvasEl = el;
}

export function noteLockSuccess(): void {
  lockErrors = 0;
  setState({ lockNotice: null });
}

/** While > performance.now(), failed pointer-lock attempts are ignored (don't count toward dragMode fallback). */
let silentUntil = 0;

/** While > performance.now(), the pointerlockchange "lock lost" handler won't re-pause the game. */
let skipLockLossPauseUntil = 0;
export function isSkipLockLossPause(): boolean {
  return performance.now() < skipLockLossPauseUntil;
}

export function noteLockError(): void {
  // Errors from keyboard-initiated re-locks must not count toward the drag-mode fallback.
  if (performance.now() < silentUntil) return;
  lockErrors++;
  if (lockErrors >= 3) {
    // Pointer lock is not available here (e.g. sandboxed iframe): fall back to drag-to-look.
    setState({
      dragMode: true,
      paused: false,
      started: true,
      lockNotice: "Mouse capture is unavailable here — click and drag to look around.",
    });
  } else {
    setState({ lockNotice: "The browser blocked mouse capture — click once more to look around." });
  }
}

/**
 * Request pointer lock.
 * @param silent  When true, any browser rejection is swallowed silently (no
 *                error counter, no dragMode fallback).  Use for keyboard-
 *                initiated re-locks where the browser may refuse but we don't
 *                want to degrade the experience.
 */
let userExitedFullscreen = false;

type FullscreenDoc = Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => Promise<void> | void };
type FullscreenEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

export function canUseFullscreen(): boolean {
  if (typeof document === "undefined") return false;
  const el = document.documentElement as FullscreenEl;
  return Boolean(document.fullscreenEnabled && el.requestFullscreen) || Boolean(el.webkitRequestFullscreen);
}

export function isAppFullscreen(): boolean {
  if (typeof document === "undefined") return false;
  const doc = document as FullscreenDoc;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

export function enterAppFullscreen(): void {
  if (typeof document === "undefined") return;
  if (isAppFullscreen()) {
    void tryLockLandscapeOrientation();
    return;
  }
  const el = document.documentElement as FullscreenEl;
  try {
    if (el.requestFullscreen) {
      void el
        .requestFullscreen({ navigationUI: "hide" })
        .catch(() => el.requestFullscreen?.())
        .then(
          () => {
            void tryLockLandscapeOrientation();
          },
          () => {
            void tryLockLandscapeOrientation();
          }
        );
    } else {
      void el.webkitRequestFullscreen?.();
      void tryLockLandscapeOrientation();
    }
  } catch {
    /* ignore */
  }
}

export function toggleAppFullscreen(): void {
  if (typeof document === "undefined") return;
  audio.playSfx("uiClick");
  const doc = document as FullscreenDoc;
  if (isAppFullscreen()) {
    userExitedFullscreen = true;
    try {
      if (doc.exitFullscreen) void doc.exitFullscreen().catch(() => undefined);
      else void doc.webkitExitFullscreen?.();
    } catch {
      /* ignore */
    }
  } else {
    userExitedFullscreen = false;
    enterAppFullscreen();
  }
}

export function requestLock(silent = false): void {
  const s = getState();
  if (s.orientationBlocked) return;
  if (s.paused || !s.started) audio.playSfx("modalClose");
  audio.ensureBackground();
  if (s.isTouch) {
    if (!userExitedFullscreen) enterAppFullscreen();
    setState({ paused: false, started: true });
    return;
  }
  if (s.dragMode) {
    setState({ paused: false, started: true });
    return;
  }
  setState({ paused: false, started: true, lockNotice: null });
  if (silent) silentUntil = performance.now() + 1500;
  try {
    const result = (canvasEl as HTMLElement | null)?.requestPointerLock?.() as unknown;
    if (result && typeof (result as Promise<void>).catch === "function") {
      (result as Promise<void>).catch(() => noteLockError());
    }
  } catch {
    noteLockError();
  }
}

export function exitLock(): void {
  if (document.pointerLockElement) document.exitPointerLock();
}

// ---------------------------------------------------------------------------
// Overlays
// ---------------------------------------------------------------------------
export function openPhoto(index: number): void {
  clearInput();
  audio.playSfx("photoOpen");
  setState({ overlay: "photo", photoIndex: index, focus: null });
  exitLock();
}

export function openVideo(): void {
  clearInput();
  audio.playSfx("tvOn");
  audio.pauseForVideo();
  setState({ overlay: "video", focus: null });
  exitLock();
}

export function openFinal(): void {
  clearInput();
  audio.playSfx("exhibitOpen");
  setState({ overlay: "final", focus: null, finalRevealed: true });
  exitLock();
}

export function openGift(giftId: string): void {
  clearInput();
  const s = getState();
  const openedGifts = s.openedGifts.includes(giftId) ? s.openedGifts : [...s.openedGifts, giftId];
  setState({ overlay: "gift", activeGiftId: giftId, openedGifts, focus: null });
  audio.playSfx("giftOpen");
  exitLock();
}

export function openFavorite(favoriteId: string): void {
  clearInput();
  const s = getState();
  const discoveredFavorites = s.discoveredFavorites.includes(favoriteId)
    ? s.discoveredFavorites
    : [...s.discoveredFavorites, favoriteId];
  setState({ overlay: "favorite", activeFavoriteId: favoriteId, discoveredFavorites, focus: null });
  audio.playSfx("exhibitOpen");
  exitLock();
}

export function openMusicPlayer(): void {
  if (getState().overlay === "music") return;
  clearInput();
  audio.playSfx("gramophone");
  if (gramophone.shouldAutoStartOnOpen()) {
    void audio.pauseForMusicPlayer();
  }
  setState({ overlay: "music", focus: null });
  exitLock();
}

export function openBirthdayLetter(): void {
  if (getState().overlay === "letter") return;
  clearInput();
  audio.playSfx("modalOpen");
  setState({ overlay: "letter", focus: null });
  exitLock();
}

/**
 * Close the active overlay and restore gameplay.
 * Always attempts to re-acquire pointer lock.  Keyboard-initiated closes
 * (relock=false) use a silent re-lock so errors don't accumulate.
 */
export function closeOverlay(relock = true): void {
  const prev = getState().overlay;
  if (prev === "none") return;
  // Prevent the pointerlockchange "lock lost" handler from re-pausing while we resume.
  skipLockLossPauseUntil = performance.now() + 1500;
  setState({ overlay: "none" });
  audio.playSfx(prev === "video" ? "tvOff" : "modalClose");
  if (prev === "video") audio.resumeAfterVideo();
  // Keep active Gramophone playback running seamlessly in the background on modal close;
  // only release background music lock if nothing actually started playing (e.g. blocked/errored).
  if (prev === "music" && !gramophone.hasActivePlayback()) {
    audio.resumeAfterMusicPlayer();
  }
  blockInteractions(400);
  const s = getState();
  if (s.isTouch || s.dragMode) return;
  // For keyboard-initiated closes, use silent mode so a browser rejection
  // doesn't trigger the "click to look around" notice or switch to dragMode.
  requestLock(!relock /* silent */);
}

export function openSettings(): void {
  clearInput();
  audio.playSfx("modalOpen");
  setState({ showSettings: true });
  exitLock();
}

export function closeSettings(): void {
  audio.playSfx("modalClose");
  setState({ showSettings: false });
}

export function pauseGame(): void {
  clearInput();
  audio.playSfx("modalOpen");
  setState({ paused: true });
  exitLock();
}

/**
 * Resume from pause and re-acquire pointer lock.
 * Uses silent mode so a browser rejection won't flip us into dragMode.
 */
export function resumeGame(): void {
  skipLockLossPauseUntil = performance.now() + 1500;
  requestLock(true /* silent */);
}

export function returnToGallery(): void {
  closeOverlay();
  transitionToRoom(LAYOUT.galleryReturn);
}

// ---------------------------------------------------------------------------
// Loading flow (real progress: photos + audio + scene build)
// ---------------------------------------------------------------------------
export async function startExperience(): Promise<void> {
  const s = getState();
  if (s.phase !== "welcome" || s.orientationBlocked || !s.unlocked) return;
  audio.unlock();
  audio.playSfx("uiStart");
  if (s.isTouch) {
    userExitedFullscreen = false;
    enterAppFullscreen();
  }
  // Grab pointer lock now, while we still have the user's click gesture.
  // The lock may be granted immediately (Chrome) or after a brief delay.
  // If it fails, the PauseOverlay "click to continue" will handle it.
  try {
    (canvasEl as HTMLElement | null)?.requestPointerLock?.();
  } catch {
    // ignore – will be re-attempted after loading
  }
  setState({ phase: "loading", loadProgress: 0.02, loadLabel: "Opening the doors…", assetsReady: false, sceneReady: false });

  const total = photos.length + 1;
  let done = 0;
  const bump = (label: string) => {
    done++;
    setState({ loadProgress: 0.02 + 0.8 * Math.min(1, done / total), loadLabel: label });
  };

  await Promise.all([
    preloadPhotos(() => bump("Hanging the photographs…")),
    preloadFavorites(),
    audio.load(() => bump("Tuning the music…")),
  ]);

  // Mount the museum content now; wait for the first frames to render.
  setState({ assetsReady: true, loadProgress: 0.86, loadLabel: "Building the museum…" });
  await waitFor((s) => s.sceneReady || s.fatalError !== null);
  if (getState().fatalError) return;

  setState({ loadProgress: 1, loadLabel: "Welcome!" });
  await new Promise((r) => setTimeout(r, 450));

  resetPlayer();
  triggerSpawnReveal();
  setState({ phase: "playing", paused: false, started: true });
  audio.startBackground();
}
