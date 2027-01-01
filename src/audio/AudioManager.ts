/**
 * Centralised Web Audio API manager with sample-accurate gapless background looping.
 *
 *  - Tracks are decoded into AudioBuffers (trying extensions in `audioConfig.extensions`).
 *  - Background music loops seamlessly via `GaplessAudioPlayer` (silence trimming + equal-power crossfade).
 *  - Missing / undecodable files resolve cleanly and NEVER throw or block the museum.
 *  - Handles browser autoplay restrictions gracefully via `unlock()` + user-interaction retries.
 *  - Preserves exact playback position when the video viewer opens and smoothly fades back in on close.
 */
import { audioConfig } from "../config/audioConfig.ts";
import { clamp01, easeInOutCubic } from "../utils/transitions.ts";
import { GaplessAudioPlayer } from "./GaplessAudioPlayer.ts";
import { getSfxCooldown, isDiscreteSfx, synthesizeSfx, type SfxKind, type SfxOptions } from "./soundEffects.ts";

const VIDEO_RESUME_FADE_MS = 1750;
const CELEBRATION_RESUME_FADE_MS = 2250;
const INITIAL_START_FADE_MS = 1800;
export const GRAMOPHONE_TRANSITION_MS = 280;

export type GramophoneSyncMode =
  | "idle"
  | "playing"
  | "paused_for_video"
  | "paused_manual"
  | "stopped_manual"
  | "paused_for_celebration";

export interface AudioSyncState {
  backgroundPlaying: boolean;
  backgroundPausedForGramophone: boolean;
  gramophonePlaying: boolean;
  gramophonePaused: boolean;
  transitioning: boolean;
  videoOpen: boolean;
  gramophonePausedForVideo: boolean;
  gramophoneMode: GramophoneSyncMode;
}

class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgTrackGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private bgPlayer: GaplessAudioPlayer | null = null;
  private sfxBuffer: AudioBuffer | null = null;

  private loadPromise: Promise<void> | null = null;
  private backgroundWanted = false;
  private manuallyPaused = false;
  private masterVolume = 0.7;
  private muted = false;
  private ducked = false;
  private rampId = 0;

  // Background playback preservation for the video viewer, gramophone music player, cake celebration & resume lifecycle.
  private bgEverPlayed = false;
  private activePauseSources = new Set<"video" | "music" | "celebration">();
  private wasPlayingBeforeVideo = false;
  private savedBgPosition: number | null = null;
  private isFadingIn = false;
  private fadeRafId = 0;
  private unlockListenerBound = false;

  // Synchronized Gramophone <-> Background music transition & state tracking.
  private gramophonePlayingState = false;
  private gramophonePausedState = false;
  private gramophoneModeState: GramophoneSyncMode = "idle";
  private transitioningState = false;
  private bgTransitionToken = 0;
  private bgFadeOutTimeoutId = 0;
  private bgFadeWaiters = new Set<(ready: boolean) => void>();
  private gramophoneStopHandler: (() => void) | null = null;
  private videoGramophoneHooks: { onPauseForVideo: () => boolean; onResumeAfterVideo: () => void } | null = null;
  private gramophonePausedByVideo = false;
  private gramophonePausedByCelebration = false;
  private globalMuteListeners = new Set<(muted: boolean) => void>();

  // Synchronized "A_Gentle_Smile" cake celebration playback lifecycle.
  private birthdayAudioEl: HTMLAudioElement | null = null;
  private birthdayAudioCleanup: (() => void) | null = null;
  private birthdaySongActive = false;
  private birthdayPlayToken = 0;
  private birthdaySongListeners = new Set<(playing: boolean) => void>();

  // Centralized procedural SFX cooldown & deduplication tracking.
  private sfxLastPlayed = new Map<SfxKind, number>();
  private lastDiscreteSfxAt = 0;

  private get overlayPaused(): boolean {
    return this.activePauseSources.size > 0;
  }

  /** Register a synchronous stop callback so manual Stop/error cleanup halts Gramophone <audio> before background fade-in. */
  registerGramophoneStopHandler(handler: () => void): () => void {
    this.gramophoneStopHandler = handler;
    return () => {
      if (this.gramophoneStopHandler === handler) {
        this.gramophoneStopHandler = null;
      }
    };
  }

  /** Register temporary pause/resume hooks so Birthday Video pauses active background Gramophone cleanly. */
  registerVideoGramophoneHooks(hooks: { onPauseForVideo: () => boolean; onResumeAfterVideo: () => void }): () => void {
    this.videoGramophoneHooks = hooks;
    return () => {
      if (this.videoGramophoneHooks === hooks) {
        this.videoGramophoneHooks = null;
      }
    };
  }

  /** Returns true whenever the TV video viewer holds audio priority. */
  isVideoPlayerOpen(): boolean {
    return this.activePauseSources.has("video");
  }

  /** Clear pending automatic video/celebration resume flags (e.g. after manual Gramophone Pause/Stop). */
  clearGramophoneVideoPause(): void {
    this.gramophonePausedByVideo = false;
    this.gramophonePausedByCelebration = false;
  }

  /** Subscribe to global HUD/Settings mute state changes so persistent Gramophone respects global mute. */
  onGlobalMuteChange(listener: (muted: boolean) => void): () => void {
    this.globalMuteListeners.add(listener);
    listener(this.muted);
    return () => {
      this.globalMuteListeners.delete(listener);
    };
  }

  /** Keep AudioManager aware of Gramophone play/pause state so background music never restarts underneath it. */
  setGramophonePlaybackState(playing: boolean, paused = false, mode?: GramophoneSyncMode): void {
    this.gramophonePlayingState = playing;
    this.gramophonePausedState = playing ? false : paused;
    this.gramophoneModeState =
      mode ??
      (playing
        ? "playing"
        : paused
          ? this.gramophonePausedByVideo
            ? "paused_for_video"
            : this.gramophonePausedByCelebration
              ? "paused_for_celebration"
              : "paused_manual"
          : "idle");
    if (playing && this.bgPlayer?.isPlaying()) {
      // Defensive guarantee: background music must never remain active while Gramophone plays.
      const pos = this.bgPlayer.pause();
      if (isFinite(pos)) this.savedBgPosition = pos;
      if (this.bgTrackGain) this.bgTrackGain.gain.value = 0;
    }
  }

  getAudioState(): AudioSyncState {
    const bgActive = Boolean(this.bgPlayer?.isPlaying()) && !this.manuallyPaused;
    return {
      backgroundPlaying: bgActive && !this.transitioningState,
      backgroundPausedForGramophone: this.activePauseSources.has("music") && !bgActive && !this.transitioningState,
      gramophonePlaying: this.gramophonePlayingState,
      gramophonePaused: this.gramophonePausedState,
      transitioning: this.transitioningState || this.isFadingIn,
      videoOpen: this.activePauseSources.has("video"),
      gramophonePausedForVideo: this.gramophonePausedByVideo,
      gramophoneMode: this.gramophoneModeState,
    };
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === "undefined") return null;
    const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const Ctor = w.AudioContext ?? w.webkitAudioContext;
    if (!Ctor) return null;

    const ctx = new Ctor();
    const masterGain = ctx.createGain();
    masterGain.gain.value = this.muted ? 0 : this.masterVolume;
    masterGain.connect(ctx.destination);

    const bgTrackGain = ctx.createGain();
    bgTrackGain.gain.value = 0;
    bgTrackGain.connect(masterGain);

    const sfxGain = ctx.createGain();
    sfxGain.gain.value = audioConfig.sfx.celebrate.volume;
    sfxGain.connect(masterGain);

    this.ctx = ctx;
    this.masterGain = masterGain;
    this.bgTrackGain = bgTrackGain;
    this.sfxGain = sfxGain;
    this.bgPlayer = new GaplessAudioPlayer(ctx, bgTrackGain);
    return ctx;
  }

  private async fetchAndDecode(name: string): Promise<AudioBuffer | null> {
    const ctx = this.ensureContext();
    if (!ctx) return null;

    for (const ext of audioConfig.extensions) {
      const url = encodeURI(`${audioConfig.basePath}${name}.${ext}`);
      const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timer = window.setTimeout(() => controller?.abort(), audioConfig.loadTimeoutMs);
      try {
        const res = await fetch(url, controller ? { signal: controller.signal } : undefined);
        if (!res.ok) continue;
        const arr = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arr);
        if (decoded && decoded.length > 0) return decoded;
      } catch {
        /* try next extension */
      } finally {
        window.clearTimeout(timer);
      }
    }
    return null;
  }

  /** Load configured background & SFX audio buffers. Safe to call repeatedly. */
  load(onTick?: () => void): Promise<void> {
    this.preloadBirthdaySong();
    if (!this.loadPromise) {
      this.ensureContext();
      this.loadPromise = Promise.all([
        this.fetchAndDecode(audioConfig.tracks.background.name).then((buf) => {
          if (buf) {
            this.bgPlayer?.setBuffer(buf);
            if (this.backgroundWanted && !this.overlayPaused && !this.manuallyPaused) {
              this.ensureBackground();
            }
          } else {
            console.info(`[audio] "${audioConfig.tracks.background.name}" not found in public/${audioConfig.basePath} — continuing silently.`);
          }
          onTick?.();
        }),
        this.fetchAndDecode(audioConfig.sfx.celebrate.name).then((buf) => {
          this.sfxBuffer = buf;
        }),
      ]).then(() => undefined);
    } else {
      onTick?.();
    }
    return this.loadPromise;
  }

  private applyMasterOutput(value: number): void {
    if (!this.ctx || !this.masterGain) return;
    const effective = this.muted ? 0 : Math.max(0, value);
    try {
      this.masterGain.gain.setTargetAtTime(effective, this.ctx.currentTime, 0.015);
    } catch {
      this.masterGain.gain.value = effective;
    }
  }

  private bindUnlockRetry(): void {
    if (this.unlockListenerBound || typeof window === "undefined") return;
    this.unlockListenerBound = true;
    const onGesture = () => {
      this.unlockListenerBound = false;
      window.removeEventListener("pointerdown", onGesture, true);
      window.removeEventListener("keydown", onGesture, true);
      window.removeEventListener("touchstart", onGesture, true);
      this.ensureBackground();
    };
    window.addEventListener("pointerdown", onGesture, { capture: true, passive: true });
    window.addEventListener("keydown", onGesture, { capture: true, passive: true });
    window.addEventListener("touchstart", onGesture, { capture: true, passive: true });
  }

  /** Unlock/resume the Web Audio context from inside a user gesture. */
  unlock(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      if (ctx.state !== "running") {
        // Silent 1-sample pulse inside the user gesture latches strict WebKit/iOS Safari AudioContexts open.
        try {
          const pulse = ctx.createBuffer(1, 1, 22050);
          const src = ctx.createBufferSource();
          src.buffer = pulse;
          src.connect(ctx.destination);
          src.start(0);
        } catch {
          /* ignore */
        }
        void ctx.resume().then(() => {
          if (this.backgroundWanted && !this.overlayPaused && !this.manuallyPaused && !this.isFadingIn && !this.bgPlayer?.isPlaying()) {
            this.ensureBackground();
          }
        });
      }
    } catch {
      /* ignore */
    }
  }

  private cancelBgFadeIn(restoreTrackVolume = false): void {
    this.fadeRafId++;
    this.isFadingIn = false;
    if (restoreTrackVolume && this.bgTrackGain && this.ctx) {
      const target = audioConfig.tracks.background.volume;
      try {
        this.bgTrackGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.bgTrackGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
      } catch {
        this.bgTrackGain.gain.value = target;
      }
    }
  }

  setVolume(v: number): void {
    const next = clamp01(v);
    const changed = Math.abs(next - this.masterVolume) > 1e-4;
    this.masterVolume = next;
    if (!this.ducked) this.applyMasterOutput(next);
    this.syncBirthdayAudioOutput();
    // Honour manual slider adjustments immediately during resume fade-in.
    if (changed && this.isFadingIn) {
      this.cancelBgFadeIn(true);
    }
  }

  setMuted(m: boolean): void {
    this.muted = m;
    this.applyMasterOutput(this.ducked ? this.masterVolume * 0.12 : this.masterVolume);
    this.syncBirthdayAudioOutput();
    for (const listener of this.globalMuteListeners) {
      listener(m);
    }
  }

  /** Smoothly lower / restore master volume. */
  duck(on: boolean): void {
    this.ducked = on;
    const target = on ? this.masterVolume * 0.12 : this.masterVolume;
    const start = this.masterGain ? this.masterGain.gain.value : this.masterVolume;
    const id = ++this.rampId;
    const t0 = performance.now();
    const step = () => {
      if (id !== this.rampId) return;
      const k = Math.min(1, (performance.now() - t0) / 600);
      this.applyMasterOutput(start + (target - start) * k);
      if (k < 1) requestAnimationFrame(step);
    };
    step();
  }

  /** Pause background music while preserving its exact loop position. */
  pauseBackground(): void {
    this.manuallyPaused = true;
    this.cancelBgFadeIn(false);
    if (!this.bgPlayer || !this.bgPlayer.isPlaying()) return;
    const pos = this.bgPlayer.pause();
    if (isFinite(pos)) this.savedBgPosition = pos;
  }

  /** Resume manually paused background music with an eased fade-in. */
  resumeBackground(fadeMs = VIDEO_RESUME_FADE_MS): void {
    this.manuallyPaused = false;
    if (this.overlayPaused || this.transitioningState || this.gramophonePlayingState) return;
    this.startOrResumeWithFade(fadeMs, true);
  }

  private resolveFadeWaiters(ready: boolean): void {
    if (this.bgFadeWaiters.size === 0) return;
    const waiters = Array.from(this.bgFadeWaiters);
    this.bgFadeWaiters.clear();
    for (const resolve of waiters) resolve(ready);
  }

  private cancelBgFadeOut(resolveReady = false): void {
    this.bgTransitionToken++;
    if (this.bgFadeOutTimeoutId) {
      window.clearTimeout(this.bgFadeOutTimeoutId);
      this.bgFadeOutTimeoutId = 0;
    }
    this.transitioningState = false;
    this.resolveFadeWaiters(resolveReady);
  }

  private pauseForOverlay(source: "video" | "music" | "celebration"): void {
    if (this.activePauseSources.has(source)) return;
    const isFirst = this.activePauseSources.size === 0;
    this.activePauseSources.add(source);
    this.cancelBgFadeIn(false);
    if (!isFirst) return;

    const p = this.bgPlayer;
    const playing = Boolean(p && p.isPlaying() && !this.manuallyPaused);
    this.wasPlayingBeforeVideo = playing;
    if (!p || !playing) {
      if (this.bgEverPlayed && p && !p.isPlaying()) {
        this.manuallyPaused = true;
      }
      return;
    }

    const pos = p.pause();
    this.savedBgPosition = isFinite(pos) ? pos : null;
  }

  private resumeAfterOverlay(source: "video" | "music", fadeMs = VIDEO_RESUME_FADE_MS): void {
    if (!this.activePauseSources.has(source)) return;
    this.activePauseSources.delete(source);
    if (this.overlayPaused || this.gramophonePlayingState) return;
    this.unlock();

    if (!this.wasPlayingBeforeVideo || this.manuallyPaused) {
      this.wasPlayingBeforeVideo = false;
      if (!this.manuallyPaused) this.savedBgPosition = null;
      return;
    }

    this.wasPlayingBeforeVideo = false;
    this.startOrResumeWithFade(fadeMs, true);
  }

  /** Called when the birthday video viewer opens: pauses Gramophone / celebration song / background music cleanly. */
  pauseForVideo(): void {
    if (this.activePauseSources.has("video")) return;
    if (this.gramophonePausedByCelebration) {
      this.gramophonePausedByVideo = true;
      this.gramophonePausedByCelebration = false;
      this.gramophoneModeState = "paused_for_video";
    } else if (this.videoGramophoneHooks?.onPauseForVideo()) {
      this.gramophonePausedByVideo = true;
      this.gramophoneModeState = "paused_for_video";
    }
    this.stopBirthdaySong(false);
    this.cancelBgFadeOut(false);
    this.pauseForOverlay("video");
    // Guarantee "Romantic Happy Birthday" stops immediately even if canceled mid-280ms-fadeout for Gramophone.
    if (this.bgPlayer?.isPlaying()) {
      const pos = this.bgPlayer.pause();
      if (isFinite(pos)) this.savedBgPosition = pos;
    }
    if (this.bgTrackGain) {
      this.bgTrackGain.gain.value = 0;
    }
  }

  /** Called when the birthday video viewer closes: resumes Gramophone if video paused it, else resumes background music. */
  resumeAfterVideo(): void {
    if (!this.activePauseSources.has("video")) return;
    this.activePauseSources.delete("video");
    if (this.gramophonePausedByVideo) {
      this.gramophonePausedByVideo = false;
      this.videoGramophoneHooks?.onResumeAfterVideo();
      return;
    }
    if (this.overlayPaused || this.gramophonePlayingState || this.isBirthdaySongActive()) return;
    this.unlock();

    if (!this.wasPlayingBeforeVideo || this.manuallyPaused) {
      this.wasPlayingBeforeVideo = false;
      if (!this.manuallyPaused) this.savedBgPosition = null;
      return;
    }

    this.wasPlayingBeforeVideo = false;
    this.startOrResumeWithFade(VIDEO_RESUME_FADE_MS, true);
  }

  /**
   * Begins transitioning out of "Romantic Happy Birthday" for the Gramophone player.
   * Smoothly fades track volume down to zero over `fadeMs` (~280 ms), pauses at exact position,
   * and resolves `true` ONLY once background playback is completely paused.
   * Resolves `false` if canceled (e.g. rapid close/stop) before completion, or if TV video holds priority.
   */
  pauseForMusicPlayer(fadeMs = GRAMOPHONE_TRANSITION_MS): Promise<boolean> {
    if (this.activePauseSources.has("video")) {
      return Promise.resolve(false);
    }
    this.gramophonePausedByCelebration = false;
    this.stopBirthdaySong(false);
    const isFirst = this.activePauseSources.size === 0;
    const alreadyPausedForMusic = this.activePauseSources.has("music");
    if (!alreadyPausedForMusic) {
      this.activePauseSources.add("music");
    }
    this.cancelBgFadeIn(false);

    const p = this.bgPlayer;
    const ctx = this.ctx;
    const trackGain = this.bgTrackGain;

    // If a fade-out transition is already running for Gramophone, join its completion promise.
    if (this.transitioningState) {
      return new Promise<boolean>((resolve) => {
        this.bgFadeWaiters.add(resolve);
      });
    }

    const playing = Boolean(p && p.isPlaying() && !this.manuallyPaused);
    if (isFirst) {
      this.wasPlayingBeforeVideo = playing;
    } else if (playing) {
      this.wasPlayingBeforeVideo = true;
    }

    if (!p || !playing) {
      if (isFirst && this.bgEverPlayed && p && !p.isPlaying() && !this.wasPlayingBeforeVideo) {
        this.manuallyPaused = true;
      }
      this.transitioningState = false;
      return Promise.resolve(true);
    }

    // Immediate fallback if fadeMs <= 0 or no timer/RAF gain context is available
    if (fadeMs <= 0 || !ctx || !trackGain || typeof requestAnimationFrame === "undefined") {
      const pos = p.pause();
      this.savedBgPosition = isFinite(pos) ? pos : null;
      if (trackGain) trackGain.gain.value = 0;
      this.transitioningState = false;
      return Promise.resolve(true);
    }

    // Smoothly ramp background music gain to 0 BEFORE pausing playback
    const token = ++this.bgTransitionToken;
    this.transitioningState = true;
    const startGain = Math.max(0, trackGain.gain.value);
    const t0 = performance.now();

    const finishFadeOut = () => {
      if (token !== this.bgTransitionToken) return;
      if (this.bgFadeOutTimeoutId) {
        window.clearTimeout(this.bgFadeOutTimeoutId);
        this.bgFadeOutTimeoutId = 0;
      }
      try {
        trackGain.gain.cancelScheduledValues(ctx.currentTime);
        trackGain.gain.setValueAtTime(0, ctx.currentTime);
      } catch {
        trackGain.gain.value = 0;
      }
      trackGain.gain.value = 0;
      if (p.isPlaying()) {
        const pos = p.pause();
        this.savedBgPosition = isFinite(pos) ? pos : null;
      }
      this.transitioningState = false;
      this.resolveFadeWaiters(this.activePauseSources.has("music"));
    };

    const step = () => {
      if (token !== this.bgTransitionToken || !this.activePauseSources.has("music")) return;
      const k = clamp01((performance.now() - t0) / Math.max(1, fadeMs));
      const eased = easeInOutCubic(k);
      trackGain.gain.value = startGain * (1 - eased);
      if (k < 1 && startGain > 1e-4) {
        requestAnimationFrame(step);
      } else {
        finishFadeOut();
      }
    };

    this.bgFadeOutTimeoutId = window.setTimeout(finishFadeOut, fadeMs + 40);
    requestAnimationFrame(step);

    return new Promise<boolean>((resolve) => {
      this.bgFadeWaiters.add(resolve);
    });
  }

  /** Resolves once the background track is confirmed completely paused for Gramophone playback. */
  whenBackgroundPausedForMusic(): Promise<boolean> {
    if (!this.activePauseSources.has("music")) return Promise.resolve(false);
    if (!this.transitioningState && !this.bgPlayer?.isPlaying()) return Promise.resolve(true);
    return new Promise<boolean>((resolve) => {
      this.bgFadeWaiters.add(resolve);
    });
  }

  /** Called when Gramophone stops or closes: stops Gramophone immediately and fades background music back in cleanly. */
  resumeAfterMusicPlayer(fadeMs = GRAMOPHONE_TRANSITION_MS): void {
    this.gramophonePlayingState = false;
    this.gramophonePausedState = false;
    if (
      this.gramophoneModeState === "playing" ||
      this.gramophoneModeState === "paused_for_video" ||
      this.gramophoneModeState === "paused_for_celebration"
    ) {
      this.gramophoneModeState = "idle";
    }
    this.clearGramophoneVideoPause();
    this.gramophoneStopHandler?.();
    this.cancelBgFadeOut(false);
    this.resumeAfterOverlay("music", fadeMs);
  }

  private startOrResumeWithFade(fadeMs: number, useSavedPosition: boolean): void {
    const p = this.bgPlayer;
    const ctx = this.ctx;
    const trackGain = this.bgTrackGain;
    if (!p || !p.hasBuffer() || !ctx || !trackGain) {
      if (useSavedPosition) this.savedBgPosition = null;
      return;
    }
    if (this.overlayPaused || this.transitioningState || this.gramophonePlayingState || this.isBirthdaySongActive() || this.manuallyPaused) {
      return;
    }

    const targetTrackVol = audioConfig.tracks.background.volume;

    // If background never actually paused yet (e.g. rapid open->close interrupted fade-out mid-flight),
    // smoothly restore gain from its current level without restarting playback.
    if (p.isPlaying()) {
      if (useSavedPosition) this.savedBgPosition = null;
      if (this.isFadingIn || trackGain.gain.value >= targetTrackVol - 1e-4) return;
      const startGain = Math.max(0, trackGain.gain.value);
      this.isFadingIn = true;
      const token = ++this.fadeRafId;
      const t0 = performance.now();
      const rampUp = () => {
        if (token !== this.fadeRafId || this.overlayPaused || this.manuallyPaused || this.transitioningState || !this.isFadingIn || !this.bgPlayer?.isPlaying()) {
          return;
        }
        const k = clamp01((performance.now() - t0) / Math.max(1, fadeMs));
        const eased = easeInOutCubic(k);
        trackGain.gain.value = startGain + (targetTrackVol - startGain) * eased;
        if (k < 1) {
          requestAnimationFrame(rampUp);
        } else {
          trackGain.gain.value = targetTrackVol;
          this.isFadingIn = false;
        }
      };
      requestAnimationFrame(rampUp);
      return;
    }

    if (ctx.state !== "running") {
      this.bindUnlockRetry();
      void ctx.resume().then(() => {
        if (
          this.backgroundWanted &&
          !this.overlayPaused &&
          !this.manuallyPaused &&
          !this.transitioningState &&
          !this.gramophonePlayingState &&
          !this.bgPlayer?.isPlaying()
        ) {
          this.startOrResumeWithFade(fadeMs, useSavedPosition);
        }
      });
      return;
    }

    this.cancelBgFadeIn(false);
    const offset = useSavedPosition && this.savedBgPosition !== null ? this.savedBgPosition : undefined;
    if (useSavedPosition) this.savedBgPosition = null;

    if (!this.ducked) this.applyMasterOutput(this.masterVolume);
    try {
      trackGain.gain.cancelScheduledValues(ctx.currentTime);
      trackGain.gain.setValueAtTime(0, ctx.currentTime);
    } catch {
      trackGain.gain.value = 0;
    }

    p.play(offset);
    this.bgEverPlayed = true;
    this.isFadingIn = true;

    const token = ++this.fadeRafId;
    const t0 = performance.now();

    const step = () => {
      if (token !== this.fadeRafId || this.overlayPaused || this.manuallyPaused || this.transitioningState || !this.isFadingIn || !this.bgPlayer?.isPlaying()) {
        return;
      }
      const k = clamp01((performance.now() - t0) / Math.max(1, fadeMs));
      const eased = easeInOutCubic(k);
      trackGain.gain.value = targetTrackVol * eased;
      if (k < 1) {
        requestAnimationFrame(step);
      } else {
        trackGain.gain.value = targetTrackVol;
        this.isFadingIn = false;
      }
    };
    requestAnimationFrame(step);
  }

  startBackground(): void {
    this.backgroundWanted = true;
    this.manuallyPaused = false;
    this.ensureBackground();
  }

  /** Starts background loop once unlocked & decoded, safely ignoring duplicate triggers. */
  ensureBackground(): void {
    this.unlock();
    if (!this.backgroundWanted || this.overlayPaused || this.manuallyPaused || this.transitioningState || this.gramophonePlayingState || this.isBirthdaySongActive() || this.isFadingIn) return;
    if (!this.bgPlayer || !this.bgPlayer.hasBuffer() || this.bgPlayer.isPlaying()) return;
    try {
      this.startOrResumeWithFade(INITIAL_START_FADE_MS, this.savedBgPosition !== null);
    } catch {
      /* ignore */
    }
  }

  private playProceduralCelebration(ctx: AudioContext, dest: AudioNode, kind: "default" | "cannon"): void {
    const now = ctx.currentTime;

    if (kind === "cannon") {
      // Crisp celebratory mortar pop thump
      const osc = ctx.createOscillator();
      const popGain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(170, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.13);
      popGain.gain.setValueAtTime(0.001, now);
      popGain.gain.linearRampToValueAtTime(0.42, now + 0.01);
      popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(popGain);
      popGain.connect(dest);
      osc.onended = () => {
        try {
          osc.disconnect();
          popGain.disconnect();
        } catch {
          /* ignore */
        }
      };
      osc.start(now);
      osc.stop(now + 0.19);

      // Filtered crisp air-burst / paper scatter whoosh
      const dur = 0.24;
      const noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.08));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuf;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1100, now);
      filter.frequency.exponentialRampToValueAtTime(2600, now + dur);
      filter.Q.value = 0.9;
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.001, now);
      noiseGain.gain.linearRampToValueAtTime(0.32, now + 0.014);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(dest);
      noise.onended = () => {
        try {
          noise.disconnect();
          filter.disconnect();
          noiseGain.disconnect();
        } catch {
          /* ignore */
        }
      };
      noise.start(now);
    }

    // Gentle festive shimmer arpeggio that blends cleanly with the piano background music
    const notes = kind === "cannon" ? [523.25, 659.25, 783.99, 1046.5] : [659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const t0 = now + (kind === "cannon" ? 0.04 : 0) + i * 0.065;
      const chime = ctx.createOscillator();
      const g = ctx.createGain();
      chime.type = "sine";
      chime.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.095, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.85);
      chime.connect(g);
      g.connect(dest);
      chime.onended = () => {
        try {
          chime.disconnect();
          g.disconnect();
        } catch {
          /* ignore */
        }
      };
      chime.start(t0);
      chime.stop(t0 + 0.88);
    });
  }

  playCelebrationSfx(kind: "default" | "cannon" = "default"): void {
    try {
      this.lastDiscreteSfxAt = typeof performance !== "undefined" ? performance.now() : Date.now();
      const ctx = this.ensureContext();
      if (!ctx || !this.sfxGain) return;
      if (ctx.state !== "running") void ctx.resume();
      if (this.sfxBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.sfxBuffer;
        src.connect(this.sfxGain);
        src.onended = () => {
          try {
            src.disconnect();
          } catch {
            /* ignore */
          }
        };
        src.start();
        if (kind === "cannon") this.playProceduralCelebration(ctx, this.sfxGain, "cannon");
        return;
      }
      this.playProceduralCelebration(ctx, this.sfxGain, kind);
    } catch {
      /* ignore */
    }
  }

  /**
   * Play one deduplicated, non-overlapping procedural sound effect routed strictly through sfxGain.
   * Never pauses, resumes, interrupts, or restarts any music tracks.
   */
  playSfx(kind: SfxKind, opts: SfxOptions = {}): boolean {
    if (this.muted) return false;
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    const prev = this.sfxLastPlayed.get(kind);
    if (prev !== undefined && now - prev < getSfxCooldown(kind)) return false;
    if (kind === "uiHover" && now - this.lastDiscreteSfxAt < 220) return false;
    if (kind === "uiClick" && now - this.lastDiscreteSfxAt < 45) return false;

    this.sfxLastPlayed.set(kind, now);
    if (isDiscreteSfx(kind)) this.lastDiscreteSfxAt = now;

    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.sfxGain) return false;
      if (ctx.state !== "running") void ctx.resume();
      synthesizeSfx(ctx, this.sfxGain, kind, opts);
      return true;
    } catch {
      return false;
    }
  }

  /** Expose the shared Web Audio context so visualizers reuse one AudioContext cleanly. */
  getSharedAudioContext(): AudioContext | null {
    return this.ensureContext();
  }

  private notifyBirthdaySongListeners(): void {
    const playing = this.isBirthdaySongActive();
    for (const listener of this.birthdaySongListeners) {
      listener(playing);
    }
  }

  private syncBirthdayAudioOutput(): void {
    const el = this.birthdayAudioEl;
    if (!el) return;
    el.volume = clamp01(this.masterVolume * audioConfig.tracks.celebration.volume);
    el.muted = this.muted;
  }

  private bindBirthdayAudioEvents(el: HTMLAudioElement): void {
    this.birthdayAudioCleanup?.();
    const onPlaying = () => {
      if (this.birthdayAudioEl !== el) return;
      this.birthdaySongActive = true;
      this.notifyBirthdaySongListeners();
    };
    const onEnded = () => {
      if (this.birthdayAudioEl !== el) return;
      this.finishBirthdaySong(true);
    };
    const onError = () => {
      if (this.birthdayAudioEl !== el) return;
      this.finishBirthdaySong(true);
    };
    el.addEventListener("playing", onPlaying);
    el.addEventListener("ended", onEnded);
    el.addEventListener("error", onError);
    this.birthdayAudioCleanup = () => {
      el.removeEventListener("playing", onPlaying);
      el.removeEventListener("ended", onEnded);
      el.removeEventListener("error", onError);
    };
  }

  private ensureBirthdayAudio(): HTMLAudioElement | null {
    if (this.birthdayAudioEl) return this.birthdayAudioEl;
    if (typeof Audio === "undefined") return null;
    const el = new Audio(encodeURI(audioConfig.tracks.celebration.url));
    el.preload = "auto";
    el.loop = audioConfig.tracks.celebration.loop;
    this.birthdayAudioEl = el;
    this.syncBirthdayAudioOutput();
    this.bindBirthdayAudioEvents(el);
    return el;
  }

  /** Preload the "A_Gentle_Smile" track silently so candle blow-out playback starts with minimal latency. */
  preloadBirthdaySong(): void {
    const el = this.ensureBirthdayAudio();
    if (!el) return;
    try {
      if (el.readyState === 0) el.load();
    } catch {
      /* ignore */
    }
  }

  /** True strictly while "A_Gentle_Smile" is actively playing (`!paused && !ended`). */
  isBirthdaySongActive(): boolean {
    const el = this.birthdayAudioEl;
    if (!this.birthdaySongActive || !el) return false;
    return !el.paused && !el.ended;
  }

  /** Subscribe to birthday song start/end transitions. */
  onBirthdaySongChange(listener: (playing: boolean) => void): () => void {
    this.birthdaySongListeners.add(listener);
    listener(this.isBirthdaySongActive());
    return () => {
      this.birthdaySongListeners.delete(listener);
    };
  }

  /** Start "A_Gentle_Smile" from 0:00 while completely pausing background & Gramophone audio (zero overlap). */
  startBirthdaySong(): boolean {
    if (this.isBirthdaySongActive()) return false;

    const el = this.ensureBirthdayAudio();
    this.cancelBgFadeOut(false);
    this.cancelBgFadeIn(false);

    if (this.videoGramophoneHooks?.onPauseForVideo()) {
      this.gramophonePausedByCelebration = true;
      this.gramophoneModeState = "paused_for_celebration";
    }

    const isFirst = this.activePauseSources.size === 0;
    this.activePauseSources.add("celebration");
    const p = this.bgPlayer;
    const playing = Boolean(p && p.isPlaying() && !this.manuallyPaused);
    if (isFirst) {
      this.wasPlayingBeforeVideo = playing;
    } else if (playing) {
      this.wasPlayingBeforeVideo = true;
    }
    if (p && playing) {
      const pos = p.pause();
      if (isFinite(pos)) this.savedBgPosition = pos;
    }
    if (this.bgTrackGain) this.bgTrackGain.gain.value = 0;

    if (!el) {
      this.finishBirthdaySong(true);
      return false;
    }

    this.syncBirthdayAudioOutput();
    try {
      el.currentTime = 0;
    } catch {
      /* ignore if metadata not yet loaded */
    }

    const token = ++this.birthdayPlayToken;
    this.birthdaySongActive = true;
    try {
      const res = el.play();
      if (res && typeof res.catch === "function") {
        void res.catch(() => {
          if (token === this.birthdayPlayToken && !el.ended) {
            this.finishBirthdaySong(true);
          }
        });
      }
    } catch {
      this.finishBirthdaySong(true);
      return false;
    }
    this.notifyBirthdaySongListeners();
    return true;
  }

  /** Stop "A_Gentle_Smile" manually or on override/teardown. */
  stopBirthdaySong(resumePrevious = false): void {
    this.finishBirthdaySong(resumePrevious);
  }

  /** Dispose listeners & audio handle cleanly on scene unmount/reset. */
  cleanupBirthdaySong(): void {
    this.gramophonePausedByCelebration = false;
    this.finishBirthdaySong(false);
    this.birthdayAudioCleanup?.();
    this.birthdayAudioCleanup = null;
    if (this.birthdayAudioEl) {
      try {
        this.birthdayAudioEl.pause();
        this.birthdayAudioEl.src = "";
      } catch {
        /* ignore */
      }
      this.birthdayAudioEl = null;
    }
  }

  private finishBirthdaySong(resumePrevious: boolean): void {
    this.birthdayPlayToken++;
    const hadLock = this.activePauseSources.has("celebration");
    const wasActive = this.birthdaySongActive || hadLock;
    this.birthdaySongActive = false;

    const el = this.birthdayAudioEl;
    if (el && !el.paused) {
      try {
        el.pause();
      } catch {
        /* ignore */
      }
    }
    if (wasActive) {
      this.notifyBirthdaySongListeners();
    }

    const wasGramPaused = this.gramophonePausedByCelebration;
    this.gramophonePausedByCelebration = false;

    if (!hadLock) return;
    this.activePauseSources.delete("celebration");

    if (!resumePrevious) return;

    if (wasGramPaused && !this.activePauseSources.has("video")) {
      this.videoGramophoneHooks?.onResumeAfterVideo();
      return;
    }

    if (this.overlayPaused || this.gramophonePlayingState) return;
    this.unlock();

    if (!this.wasPlayingBeforeVideo || this.manuallyPaused) {
      this.wasPlayingBeforeVideo = false;
      if (!this.manuallyPaused) this.savedBgPosition = null;
      return;
    }

    this.wasPlayingBeforeVideo = false;
    this.startOrResumeWithFade(CELEBRATION_RESUME_FADE_MS, true);
  }

  /** Inject a mock HTMLAudioElement in headless Node tests. */
  attachBirthdayAudioForTests(el: HTMLAudioElement): void {
    this.birthdayAudioCleanup?.();
    this.birthdayAudioEl = el;
    this.syncBirthdayAudioOutput();
    this.bindBirthdayAudioEvents(el);
  }

  /** Read-only snapshot for tests and diagnostics. */
  getDebugState() {
    return {
      videoOpen: this.activePauseSources.has("video"),
      musicOpen: this.activePauseSources.has("music"),
      celebrationOpen: this.activePauseSources.has("celebration"),
      birthdaySongActive: this.isBirthdaySongActive(),
      wasPlayingBeforeVideo: this.wasPlayingBeforeVideo,
      manuallyPaused: this.manuallyPaused,
      isFadingIn: this.isFadingIn,
      transitioning: this.transitioningState,
      gramophonePlaying: this.gramophonePlayingState,
      gramophonePaused: this.gramophonePausedState,
      gramophonePausedByVideo: this.gramophonePausedByVideo,
      gramophoneMode: this.gramophoneModeState,
      savedBgPosition: this.savedBgPosition,
      masterVolume: this.masterVolume,
      muted: this.muted,
      bgPlaying: Boolean(this.bgPlayer?.isPlaying()),
      loopBounds: this.bgPlayer?.getBounds() ?? null,
    };
  }
}

export const audio = new AudioManager();
