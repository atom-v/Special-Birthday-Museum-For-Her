/**
 * Persistent app-level controller for the Vintage Gramophone playlist.
 *
 * Keeps the underlying HTML5 Audio instance, active track index, progress, volume,
 * and playlist auto-advance alive outside React's modal mount lifecycle so songs
 * continue seamlessly across all museum rooms after closing the Music Collection
 * until the user re-opens the player and manually clicks Pause or Stop.
 */
import { audio } from "./AudioManager.ts";
import { musicConfig, resolveMusicAssetUrl, type MusicTrack } from "../config/musicConfig.ts";
import { setState } from "../game/store.ts";

export const DEFAULT_GRAMOPHONE_VOLUME = 0.5;

export interface GramophoneAudioMetrics {
  overall: number;
  bass: number;
  mid: number;
  treble: number;
  liveFft: boolean;
}

export type GramophonePlaybackMode = "idle" | "playing" | "paused_manual" | "paused_for_video" | "stopped_manual";

export interface GramophoneState {
  tracks: MusicTrack[];
  currentTrackIndex: number;
  isPlaying: boolean;
  isPaused: boolean;
  isLoading: boolean;
  userHalted: boolean;
  pausedForVideo: boolean;
  playbackMode: GramophonePlaybackMode;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  artFailedId: string | null;
  audioError: string | null;
}

function getMediaErrorMessage(err: MediaError | null): string {
  // Standard HTMLMediaError codes: 2 = NETWORK, 3 = DECODE, 4 = SRC_NOT_SUPPORTED
  switch (err?.code) {
    case 4:
      return "Unsupported audio format or missing audio file.";
    case 3:
      return "Unable to decode this audio file. Please verify the file is valid.";
    case 2:
      return "Network error while loading this audio file.";
    default:
      return "Could not load this audio file. Please verify the file path.";
  }
}

class GramophonePlayer {
  private audioEl: HTMLAudioElement | null = null;
  private listeners = new Set<() => void>();
  private requestId = 0;
  private pendingSeek: number | null = null;
  private userSeeking = false;
  private globalMuted = false;
  private pendingPlayAfterFade = false;
  private pendingVideoResumeGesture = false;
  private videoResumeGestureCleanup: (() => void) | null = null;
  private analyser: AnalyserNode | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private freqBins: Uint8Array<ArrayBuffer> | null = null;
  private smoothedEnergy = { overall: 0, bass: 0, mid: 0, treble: 0 };

  private state: GramophoneState = {
    tracks: musicConfig.tracks,
    currentTrackIndex: 0,
    isPlaying: false,
    isPaused: false,
    isLoading: false,
    userHalted: false,
    pausedForVideo: false,
    playbackMode: "idle",
    currentTime: 0,
    duration: 0,
    volume: DEFAULT_GRAMOPHONE_VOLUME,
    muted: false,
    artFailedId: null,
    audioError: null,
  };

  constructor() {
    // Only pause (do not rewind) if AudioManager stops Gramophone externally
    audio.registerGramophoneStopHandler(() => {
      this.requestId++;
      this.pendingPlayAfterFade = false;
      this.clearVideoResumeGesture();
      if (this.audioEl && !this.audioEl.paused) {
        try {
          this.audioEl.pause();
        } catch {
          /* ignore */
        }
      }
      this.update({ isPlaying: false, isLoading: false });
      setState({ gramophonePlaying: false });
    });

    // Temporarily pause active background Gramophone during Birthday Video playback
    audio.registerVideoGramophoneHooks({
      onPauseForVideo: () => this.pauseForVideo(),
      onResumeAfterVideo: () => this.resumeAfterVideo(),
    });

    audio.onGlobalMuteChange((muted) => {
      this.globalMuted = muted;
      if (this.audioEl) {
        this.audioEl.muted = this.state.muted || muted;
      }
    });
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): GramophoneState => this.state;

  private update(patch: Partial<GramophoneState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) {
      listener();
    }
  }

  private ensureAudio(): HTMLAudioElement | null {
    if (this.audioEl) return this.audioEl;
    if (typeof Audio === "undefined") return null;
    const el = new Audio();
    el.preload = "metadata";
    el.crossOrigin = "anonymous";
    this.bindAudioEvents(el);
    this.audioEl = el;
    return el;
  }

  private detachAnalyser(): void {
    try {
      this.mediaSource?.disconnect();
    } catch {
      /* ignore */
    }
    try {
      this.analyser?.disconnect();
    } catch {
      /* ignore */
    }
    this.mediaSource = null;
    this.analyser = null;
    this.freqBins = null;
  }

  private isSameOriginUrl(rawUrl: string): boolean {
    if (typeof window === "undefined" || !window.location?.href) return false;
    try {
      const parsed = new URL(rawUrl, window.location.href);
      return parsed.protocol !== "file:" && parsed.origin === window.location.origin;
    } catch {
      return false;
    }
  }

  private async ensureAnalyserForElement(el: HTMLAudioElement, resolvedUrl: string): Promise<void> {
    if (this.analyser) return;
    if (typeof HTMLAudioElement === "undefined" || !(el instanceof HTMLAudioElement)) return;
    if (!this.isSameOriginUrl(resolvedUrl)) return;

    const ctx = audio.getSharedAudioContext();
    if (!ctx || typeof ctx.createMediaElementSource !== "function" || typeof ctx.createAnalyser !== "function") return;

    try {
      if (ctx.state === "suspended") {
        await ctx.resume();
      }
      if (ctx.state !== "running") return;

      const source = ctx.createMediaElementSource(el);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.78;
      source.connect(analyser);
      analyser.connect(ctx.destination);
      this.mediaSource = source;
      this.analyser = analyser;
      this.freqBins = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    } catch {
      /* Fallback to playback-synced envelope when Web Audio capture is unavailable */
    }
  }

  /** Test helper to attach a mock HTMLAudioElement in Node verification runs. */
  attachAudioElementForTests(el: HTMLAudioElement | null): void {
    this.detachAnalyser();
    this.audioEl = el;
    if (el) this.bindAudioEvents(el);
  }

  /**
   * Sample normalized [0..1] low/mid/high energy for 3D visualizers with zero heap allocations per frame.
   * Uses live Web Audio FFT bins when connected & active, falling back cleanly while playing if muted/mocked.
   */
  sampleAudioMetrics(elapsedSec: number): GramophoneAudioMetrics {
    if (!this.state.isPlaying) {
      this.smoothedEnergy.overall = 0;
      this.smoothedEnergy.bass = 0;
      this.smoothedEnergy.mid = 0;
      this.smoothedEnergy.treble = 0;
      return { overall: 0, bass: 0, mid: 0, treble: 0, liveFft: false };
    }

    if (this.analyser && this.freqBins && !this.state.muted && !this.globalMuted && this.state.volume > 0.01) {
      this.analyser.getByteFrequencyData(this.freqBins);
      const bins = this.freqBins;
      const len = bins.length;
      if (len >= 24) {
        let bassSum = 0;
        for (let i = 0; i < 5; i++) bassSum += bins[i];
        let midSum = 0;
        for (let i = 5; i < 18; i++) midSum += bins[i];
        let trebleSum = 0;
        const highEnd = Math.min(len, 40);
        for (let i = 18; i < highEnd; i++) trebleSum += bins[i];

        const bassRaw = bassSum / (5 * 255);
        const midRaw = midSum / (13 * 255);
        const trebleRaw = trebleSum / (Math.max(1, highEnd - 18) * 255);
        const overallRaw = bassRaw * 0.45 + midRaw * 0.38 + trebleRaw * 0.17;

        if (overallRaw > 0.012) {
          this.smoothedEnergy.bass += (Math.min(1, bassRaw * 1.45) - this.smoothedEnergy.bass) * 0.28;
          this.smoothedEnergy.mid += (Math.min(1, midRaw * 1.65) - this.smoothedEnergy.mid) * 0.28;
          this.smoothedEnergy.treble += (Math.min(1, trebleRaw * 1.9) - this.smoothedEnergy.treble) * 0.28;
          this.smoothedEnergy.overall += (Math.min(1, overallRaw * 1.55) - this.smoothedEnergy.overall) * 0.28;
          return {
            overall: this.smoothedEnergy.overall,
            bass: this.smoothedEnergy.bass,
            mid: this.smoothedEnergy.mid,
            treble: this.smoothedEnergy.treble,
            liveFft: true,
          };
        }
      }
    }

    const t = this.audioEl && Number.isFinite(this.audioEl.currentTime) && this.audioEl.currentTime > 0 ? this.audioEl.currentTime : elapsedSec;
    const bass = 0.28 + 0.22 * (0.5 + 0.5 * Math.sin(t * 4.4));
    const mid = 0.32 + 0.2 * (0.5 + 0.5 * Math.sin(t * 6.8 + 0.9));
    const treble = 0.26 + 0.22 * (0.5 + 0.5 * Math.sin(t * 9.5 + 1.7));
    const overall = bass * 0.42 + mid * 0.38 + treble * 0.2;
    return { overall, bass, mid, treble, liveFft: false };
  }

  private applyOutputSettings(el: HTMLAudioElement): void {
    el.volume = Math.max(0, Math.min(1, this.state.volume));
    el.muted = this.state.muted || this.globalMuted;
  }

  private bindAudioEvents(el: HTMLAudioElement): void {
    this.applyOutputSettings(el);

    const readDuration = () => {
      const d = el.duration;
      return typeof d === "number" && Number.isFinite(d) && d > 0 ? d : 0;
    };

    el.addEventListener?.("loadedmetadata", () => {
      this.applyOutputSettings(el);
      const d = readDuration();
      if (d > 0) this.update({ duration: d });
      if (this.pendingSeek !== null && el.readyState >= 1) {
        const target = Math.max(0, Math.min(d > 0 ? d : this.pendingSeek, this.pendingSeek));
        el.currentTime = target;
        this.pendingSeek = null;
        this.update({ currentTime: target });
      }
    });

    el.addEventListener?.("durationchange", () => {
      const d = readDuration();
      if (d > 0) this.update({ duration: d });
    });

    el.addEventListener?.("loadeddata", () => this.update({ isLoading: false }));
    el.addEventListener?.("canplay", () => this.update({ isLoading: false }));
    el.addEventListener?.("waiting", () => this.update({ isLoading: true }));

    el.addEventListener?.("playing", () => {
      if (audio.isVideoPlayerOpen() || this.state.pausedForVideo || this.state.userHalted) {
        try {
          el.pause();
        } catch {
          /* ignore */
        }
        return;
      }
      this.applyOutputSettings(el);
      this.update({ isLoading: false, isPlaying: true, isPaused: false, playbackMode: "playing", audioError: null });
      setState({ gramophonePlaying: true });
      audio.setGramophonePlaybackState(true, false, "playing");
    });

    el.addEventListener?.("timeupdate", () => {
      if (!this.userSeeking && !this.state.pausedForVideo) {
        const t = el.currentTime;
        if (typeof t === "number" && Number.isFinite(t)) {
          this.update({ currentTime: t });
        }
      }
    });

    el.addEventListener?.("ended", () => {
      this.handleEnded();
    });

    el.addEventListener?.("pause", () => {
      this.update({ isPlaying: false, isLoading: false });
      setState({ gramophonePlaying: false });
    });

    el.addEventListener?.("play", () => {
      if (audio.isVideoPlayerOpen() || this.state.pausedForVideo || this.state.userHalted) {
        try {
          el.pause();
        } catch {
          /* ignore */
        }
        return;
      }
      this.applyOutputSettings(el);
      this.update({ isPlaying: true, isPaused: false, playbackMode: "playing" });
      setState({ gramophonePlaying: true });
    });

    el.addEventListener?.("error", () => {
      if (!el.getAttribute?.("src") && !el.src) return;
      this.pendingPlayAfterFade = false;
      this.update({
        isLoading: false,
        isPlaying: false,
        isPaused: false,
        audioError: getMediaErrorMessage(el.error ?? null),
      });
      setState({ gramophonePlaying: false });
      audio.setGramophonePlaybackState(false, false);
    });
  }

  private isSameAudioSource(el: HTMLAudioElement, resolvedUrl: string): boolean {
    const attrSrc = el.getAttribute?.("src") || "";
    const rawSrc = el.src || "";
    const candidates = [attrSrc, rawSrc].filter(Boolean);
    for (const candidate of candidates) {
      if (candidate === resolvedUrl || candidate.endsWith("/" + resolvedUrl)) {
        return true;
      }
      if (typeof window !== "undefined" && window.location?.href) {
        try {
          const left = new URL(candidate, window.location.href).href;
          const right = new URL(resolvedUrl, window.location.href).href;
          if (left === right) return true;
        } catch {
          /* ignore */
        }
      }
    }
    return false;
  }

  private clearVideoResumeGesture(): void {
    this.pendingVideoResumeGesture = false;
    this.videoResumeGestureCleanup?.();
    this.videoResumeGestureCleanup = null;
  }

  private scheduleVideoResumeGesture(): void {
    this.clearVideoResumeGesture();
    if (typeof window === "undefined" || typeof window.addEventListener !== "function") return;
    this.pendingVideoResumeGesture = true;
    const retry = () => {
      if (!this.pendingVideoResumeGesture) return;
      this.clearVideoResumeGesture();
      if (this.state.userHalted || audio.isVideoPlayerOpen() || this.state.isPlaying) return;
      const safeIdx = Math.min(this.state.currentTrackIndex, Math.max(0, this.state.tracks.length - 1));
      const track = this.state.tracks[safeIdx];
      const resolved = track ? resolveMusicAssetUrl(track.audioUrl) : null;
      if (this.audioEl && resolved && !this.audioEl.error && this.isSameAudioSource(this.audioEl, resolved)) {
        this.resumeElementSynchronously(this.audioEl, resolved, this.state.currentTime, safeIdx);
      } else {
        void this.playTrack(safeIdx, false);
      }
    };
    window.addEventListener("pointerdown", retry, { capture: true, passive: true });
    window.addEventListener("keydown", retry, { capture: true, passive: true });
    window.addEventListener("touchstart", retry, { capture: true, passive: true });
    this.videoResumeGestureCleanup = () => {
      window.removeEventListener("pointerdown", retry, true);
      window.removeEventListener("keydown", retry, true);
      window.removeEventListener("touchstart", retry, true);
    };
  }

  private resumeElementSynchronously(
    el: HTMLAudioElement,
    resolvedUrl: string,
    preservedTime: number,
    fallbackIndex: number
  ): void {
    const reqId = ++this.requestId;
    this.pendingPlayAfterFade = false;
    this.applyOutputSettings(el);
    if (Number.isFinite(preservedTime) && preservedTime >= 0) {
      try {
        if (el.readyState >= 1) {
          if (Math.abs((el.currentTime || 0) - preservedTime) > 0.25) {
            el.currentTime = preservedTime;
          }
          this.pendingSeek = null;
        } else {
          this.pendingSeek = preservedTime;
        }
      } catch {
        this.pendingSeek = preservedTime;
      }
    }
    void audio.pauseForMusicPlayer(0);
    audio.setGramophonePlaybackState(true, false, "playing");
    if (!this.analyser) {
      void this.ensureAnalyserForElement(el, resolvedUrl);
    }

    try {
      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === "function") {
        void playPromise
          .then(() => {
            if (reqId !== this.requestId || audio.isVideoPlayerOpen() || this.state.userHalted) {
              el.pause();
              return;
            }
            this.update({
              isLoading: false,
              isPlaying: true,
              isPaused: false,
              pausedForVideo: false,
              playbackMode: "playing",
              audioError: null,
            });
            setState({ gramophonePlaying: true });
          })
          .catch((err: unknown) => {
            if (reqId !== this.requestId || audio.isVideoPlayerOpen() || this.state.userHalted) return;
            const errName = err && typeof err === "object" && "name" in err ? String((err as { name?: unknown }).name) : "";
            if (errName === "AbortError") return;
            if (errName === "NotAllowedError") {
              this.scheduleVideoResumeGesture();
              this.update({
                isLoading: false,
                isPlaying: false,
                isPaused: true,
                playbackMode: "paused_manual",
              });
              setState({ gramophonePlaying: false });
              audio.setGramophonePlaybackState(false, true, "paused_manual");
              return;
            }
            this.update({
              isLoading: false,
              isPlaying: false,
              audioError: getMediaErrorMessage(el.error ?? null),
            });
            setState({ gramophonePlaying: false });
            audio.setGramophonePlaybackState(false, this.state.isPaused);
          });
      } else {
        this.update({
          isLoading: false,
          isPlaying: true,
          isPaused: false,
          pausedForVideo: false,
          playbackMode: "playing",
          audioError: null,
        });
        setState({ gramophonePlaying: true });
      }
    } catch {
      if (Number.isFinite(preservedTime) && preservedTime > 0) this.pendingSeek = preservedTime;
      void this.playTrack(fallbackIndex, false);
    }
  }

  hasActivePlayback(): boolean {
    return this.state.isPlaying || this.pendingPlayAfterFade || (this.state.pausedForVideo && !this.state.userHalted);
  }

  shouldAutoStartOnOpen(): boolean {
    return (
      this.state.tracks.length > 0 &&
      !audio.isVideoPlayerOpen() &&
      !this.state.isPlaying &&
      !this.pendingPlayAfterFade &&
      !this.state.userHalted &&
      !this.state.pausedForVideo
    );
  }

  syncTracks(tracksOverride?: MusicTrack[]): void {
    const nextTracks = tracksOverride ?? musicConfig.tracks;
    if (this.state.tracks !== nextTracks) {
      const clampedIdx = nextTracks.length > 0 ? Math.min(this.state.currentTrackIndex, nextTracks.length - 1) : 0;
      this.update({ tracks: nextTracks, currentTrackIndex: clampedIdx });
    }
  }

  /** Called when the Music Collection modal opens; syncs existing playback or auto-starts first open cleanly. */
  onModalOpened(tracksOverride?: MusicTrack[]): void {
    this.syncTracks(tracksOverride);
    if (this.state.tracks.length === 0) return;

    if (this.state.isPlaying || this.pendingPlayAfterFade) {
      return;
    }

    if (this.state.userHalted || this.state.pausedForVideo || audio.isVideoPlayerOpen()) {
      // Preserve previously manually paused/stopped/TV-paused state & progress when re-opening
      const el = this.ensureAudio();
      const track = this.state.tracks[this.state.currentTrackIndex];
      const resolved = track ? resolveMusicAssetUrl(track.audioUrl) : null;
      if (el && resolved && !el.getAttribute?.("src") && !el.src) {
        el.src = resolved;
        this.applyOutputSettings(el);
        el.load?.();
      }
      return;
    }

    const startIdx = Math.min(this.state.currentTrackIndex, this.state.tracks.length - 1);
    void this.playTrack(startIdx, false);
  }

  async playTrack(index: number, resetTime = true): Promise<void> {
    const { tracks } = this.state;
    if (tracks.length === 0) return;
    if (audio.isVideoPlayerOpen()) return;
    this.clearVideoResumeGesture();
    const safeIdx = Math.max(0, Math.min(tracks.length - 1, index));
    const track = tracks[safeIdx];
    const resolved = resolveMusicAssetUrl(track.audioUrl);

    const reqId = ++this.requestId;
    const switchingTrack = safeIdx !== this.state.currentTrackIndex;
    if (switchingTrack || resetTime) {
      this.pendingSeek = null;
    } else if (this.state.currentTime > 0) {
      this.pendingSeek = this.state.currentTime;
    }

    this.update({
      currentTrackIndex: safeIdx,
      userHalted: false,
      pausedForVideo: false,
      playbackMode: "playing",
      audioError: null,
      ...(switchingTrack || resetTime ? { currentTime: 0 } : {}),
      ...(switchingTrack ? { duration: 0 } : {}),
    });

    const el = this.ensureAudio();
    if (!track || !resolved) {
      this.pendingPlayAfterFade = false;
      if (el) {
        try {
          el.pause();
        } catch {
          /* ignore */
        }
      }
      this.update({
        isPlaying: false,
        isPaused: false,
        isLoading: false,
        audioError: track ? "Invalid audio path for this track." : null,
      });
      setState({ gramophonePlaying: false });
      audio.setGramophonePlaybackState(false, false);
      return;
    }

    if (!el) return;

    await this.startAudioElement(el, resolved, switchingTrack || resetTime, reqId);
  }

  private async startAudioElement(el: HTMLAudioElement, resolvedUrl: string, resetTime: boolean, reqId: number): Promise<void> {
    try {
      el.pause();
    } catch {
      /* ignore */
    }

    const sourceChanged = !this.isSameAudioSource(el, resolvedUrl);
    if (sourceChanged || el.error) {
      this.update({ isLoading: true });
      el.src = resolvedUrl;
      el.load?.();
    } else if (resetTime) {
      try {
        if (el.readyState >= 1) el.currentTime = 0;
      } catch {
        /* ignore */
      }
    }

    this.applyOutputSettings(el);

    // Fade "Romantic Happy Birthday" smoothly to zero and confirm pause before starting Gramophone
    const syncState = audio.getAudioState();
    if (syncState.backgroundPlaying || syncState.transitioning) {
      this.pendingPlayAfterFade = true;
      this.update({ isLoading: true });
      const ready = await audio.pauseForMusicPlayer();
      this.pendingPlayAfterFade = false;
      if (!ready || reqId !== this.requestId || audio.isVideoPlayerOpen()) {
        if (reqId === this.requestId) {
          this.update({ isLoading: false, isPlaying: false });
          setState({ gramophonePlaying: false });
        }
        return;
      }
    } else {
      void audio.pauseForMusicPlayer(0);
    }

    if (reqId !== this.requestId || audio.isVideoPlayerOpen() || audio.getAudioState().backgroundPlaying) {
      if (reqId === this.requestId) {
        this.update({ isLoading: false, isPlaying: false });
        setState({ gramophonePlaying: false });
      }
      return;
    }

    audio.setGramophonePlaybackState(true, false, "playing");
    await this.ensureAnalyserForElement(el, resolvedUrl);
    if (reqId !== this.requestId || audio.isVideoPlayerOpen()) return;

    try {
      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === "function") {
        await playPromise;
      }
      if (reqId !== this.requestId || audio.isVideoPlayerOpen()) {
        el.pause();
        return;
      }
      this.pendingSeek = null;
      this.update({
        isLoading: false,
        isPlaying: true,
        isPaused: false,
        playbackMode: "playing",
        audioError: null,
      });
      setState({ gramophonePlaying: true });
    } catch (err: unknown) {
      if (reqId !== this.requestId) return;
      const errName = err && typeof err === "object" && "name" in err ? String((err as { name?: unknown }).name) : "";
      if (errName === "AbortError") return;
      this.update({
        isLoading: false,
        isPlaying: false,
        audioError:
          errName === "NotAllowedError"
            ? "Tap Play once more to start audio playback."
            : errName === "NotSupportedError"
              ? "Unsupported audio format or missing audio file."
              : "Unable to play this track. Check that the audio file exists and is supported.",
      });
      setState({ gramophonePlaying: false });
      audio.setGramophonePlaybackState(false, this.state.isPaused);
    }
  }

  /** Manual Play / Pause control inside the Music Collection modal. */
  togglePlayPause(): void {
    const { tracks, currentTrackIndex, isPlaying } = this.state;
    if (tracks.length === 0) return;

    if (isPlaying || this.pendingPlayAfterFade) {
      this.requestId++;
      this.pendingPlayAfterFade = false;
      this.clearVideoResumeGesture();
      const el = this.audioEl;
      if (el) {
        try {
          el.pause();
        } catch {
          /* ignore */
        }
      }
      const elTime = el && typeof el.currentTime === "number" && Number.isFinite(el.currentTime) ? el.currentTime : 0;
      const preservedTime = elTime > 0 ? elTime : this.state.currentTime;
      this.update({
        isPlaying: false,
        isPaused: true,
        isLoading: false,
        userHalted: true,
        pausedForVideo: false,
        playbackMode: "paused_manual",
        currentTime: preservedTime,
      });
      setState({ gramophonePlaying: false });
      audio.clearGramophoneVideoPause();
      audio.resumeAfterMusicPlayer();
      audio.setGramophonePlaybackState(false, true, "paused_manual");
      return;
    }

    if (audio.isVideoPlayerOpen()) return;
    const safeIdx = Math.min(currentTrackIndex, tracks.length - 1);
    void this.playTrack(safeIdx, false);
  }

  /** Manual Stop control inside the Music Collection modal. */
  stopTrack(): void {
    this.requestId++;
    this.pendingPlayAfterFade = false;
    this.pendingSeek = null;
    this.userSeeking = false;
    this.clearVideoResumeGesture();
    const el = this.audioEl;
    if (el) {
      try {
        el.pause();
        if (el.readyState >= 1) el.currentTime = 0;
      } catch {
        /* ignore */
      }
    }
    this.update({
      isPlaying: false,
      isPaused: false,
      isLoading: false,
      userHalted: true,
      pausedForVideo: false,
      playbackMode: "stopped_manual",
      currentTime: 0,
      audioError: null,
    });
    setState({ gramophonePlaying: false });
    audio.clearGramophoneVideoPause();
    audio.resumeAfterMusicPlayer();
    audio.setGramophonePlaybackState(false, false, "stopped_manual");
  }

  nextTrack(): void {
    const { tracks, currentTrackIndex } = this.state;
    if (tracks.length === 0 || audio.isVideoPlayerOpen()) return;
    const nextIdx = (currentTrackIndex + 1) % tracks.length;
    void this.playTrack(nextIdx, true);
  }

  prevTrack(): void {
    const { tracks, currentTrackIndex } = this.state;
    if (tracks.length === 0 || audio.isVideoPlayerOpen()) return;
    const prevIdx = (currentTrackIndex - 1 + tracks.length) % tracks.length;
    void this.playTrack(prevIdx, true);
  }

  selectTrack(index: number): void {
    if (index === this.state.currentTrackIndex && !this.state.audioError) {
      this.togglePlayPause();
      return;
    }
    if (audio.isVideoPlayerOpen()) return;
    void this.playTrack(index, true);
  }

  setSeeking(seeking: boolean): void {
    this.userSeeking = seeking;
  }

  seek(seconds: number): void {
    if (!Number.isFinite(seconds)) return;
    const track = this.state.tracks[this.state.currentTrackIndex];
    const effDur = this.state.duration > 0 ? this.state.duration : typeof track?.duration === "number" ? track.duration : 0;
    const clamped = Math.max(0, effDur > 0 ? Math.min(effDur, seconds) : seconds);
    this.update({ currentTime: clamped });

    const el = this.ensureAudio();
    if (el && el.readyState >= 1) {
      el.currentTime = clamped;
      this.pendingSeek = null;
    } else {
      this.pendingSeek = clamped;
    }
  }

  setVolume(volume: number): void {
    const next = Math.max(0, Math.min(1, volume));
    this.update({ volume: next, muted: false });
    if (this.audioEl) {
      this.audioEl.volume = next;
      this.audioEl.muted = this.globalMuted;
    }
  }

  toggleMuted(): void {
    const nextMuted = !this.state.muted;
    this.update({ muted: nextMuted });
    if (this.audioEl) {
      this.audioEl.muted = nextMuted || this.globalMuted;
    }
  }

  setArtFailed(trackId: string): void {
    this.update({ artFailedId: trackId });
  }

  /** Background track finish handler: automatically plays next track even while modal is closed. */
  handleEnded(): void {
    const { tracks, currentTrackIndex, userHalted, pausedForVideo } = this.state;
    if (userHalted || pausedForVideo || audio.isVideoPlayerOpen() || tracks.length === 0) {
      this.update({
        isPlaying: false,
        isPaused: pausedForVideo,
        isLoading: false,
        ...(pausedForVideo ? {} : { currentTime: 0, playbackMode: userHalted ? this.state.playbackMode : "idle" }),
      });
      setState({ gramophonePlaying: false });
      if (!pausedForVideo && !audio.isVideoPlayerOpen()) {
        audio.resumeAfterMusicPlayer();
        audio.setGramophonePlaybackState(false, false);
      }
      return;
    }

    const nextIdx = (currentTrackIndex + 1) % tracks.length;
    void this.playTrack(nextIdx, true);
  }

  /** Temporarily pause active Gramophone playback while Birthday Video plays (keeps background paused). */
  pauseForVideo(): boolean {
    if (this.state.pausedForVideo && !this.state.userHalted) {
      return true;
    }
    const activePlayback =
      this.state.isPlaying || this.pendingPlayAfterFade || (this.state.isLoading && !this.state.userHalted);
    if (!activePlayback) return false;
    this.requestId++;
    this.pendingPlayAfterFade = false;
    this.clearVideoResumeGesture();
    const el = this.audioEl;
    if (el) {
      try {
        el.pause();
      } catch {
        /* ignore */
      }
    }
    const elTime = el && typeof el.currentTime === "number" && Number.isFinite(el.currentTime) ? el.currentTime : 0;
    const preservedTime = elTime > 0 ? elTime : this.state.currentTime;
    this.update({
      isPlaying: false,
      isPaused: true,
      isLoading: false,
      pausedForVideo: true,
      userHalted: false,
      playbackMode: "paused_for_video",
      currentTime: preservedTime,
    });
    setState({ gramophonePlaying: false });
    audio.setGramophonePlaybackState(false, true, "paused_for_video");
    return true;
  }

  /** Resume Gramophone seamlessly from preserved playback position once Birthday Video closes. */
  resumeAfterVideo(): void {
    if (!this.state.pausedForVideo || this.state.userHalted || audio.isVideoPlayerOpen()) return;
    const safeIdx = Math.min(this.state.currentTrackIndex, Math.max(0, this.state.tracks.length - 1));
    const track = this.state.tracks[safeIdx];
    const resolved = track ? resolveMusicAssetUrl(track.audioUrl) : null;
    const el = this.audioEl;
    const preservedTime = this.state.currentTime;

    this.update({ pausedForVideo: false });

    if (el && resolved && !el.error && this.isSameAudioSource(el, resolved)) {
      this.resumeElementSynchronously(el, resolved, preservedTime, safeIdx);
      return;
    }

    if (Number.isFinite(preservedTime) && preservedTime > 0) {
      this.pendingSeek = preservedTime;
    }
    void this.playTrack(safeIdx, false);
  }

  /** Reset state cleanly between isolated unit test scenarios. */
  resetForTests(): void {
    this.requestId++;
    this.pendingPlayAfterFade = false;
    this.pendingSeek = null;
    this.userSeeking = false;
    this.clearVideoResumeGesture();
    if (this.audioEl) {
      try {
        this.audioEl.pause();
      } catch {
        /* ignore */
      }
    }
    this.state = {
      tracks: musicConfig.tracks,
      currentTrackIndex: 0,
      isPlaying: false,
      isPaused: false,
      isLoading: false,
      userHalted: false,
      pausedForVideo: false,
      playbackMode: "idle",
      currentTime: 0,
      duration: 0,
      volume: DEFAULT_GRAMOPHONE_VOLUME,
      muted: false,
      artFailedId: null,
      audioError: null,
    };
    setState({ gramophonePlaying: false });
    audio.setGramophonePlaybackState(false, false);
    for (const listener of this.listeners) listener();
  }
}

export const gramophone = new GramophonePlayer();
