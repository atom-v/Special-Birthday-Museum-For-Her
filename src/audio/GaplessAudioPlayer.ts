/**
 * Sample-accurate, gapless Web Audio looping engine.
 *
 * - Trims leading/trailing encoder & tail silence from decoded AudioBuffers using RMS/peak analysis
 *   snapped to nearest quiet zero-crossings so restarts never introduce dead pauses or clicks.
 * - Schedules overlapping AudioBufferSourceNode voices on the hardware AudioContext clock with
 *   equal-power crossfade GainNode curves (sin/cos, constant perceived loudness) ahead of loop ends.
 * - Guarantees strictly one active loop timeline (stopping stale timers/voices on seek, pause, or restart).
 */
export interface LoopBounds {
  trimStart: number;
  trimEnd: number;
  loopDuration: number;
  crossfadeSec: number;
}

export interface LoopBoundsOptions {
  /** Sample amplitude below which leading padding is considered silent (default ~ -52 dB). */
  startThreshold?: number;
  /** Trailing 40 ms RMS / peak floor below which tail decay is trimmed (default ~ -42 dB). */
  endThreshold?: number;
  /** Desired equal-power crossfade overlap at loop seam in seconds (default 0.14 s = 140 ms). */
  crossfadeSec?: number;
}

const CURVE_STEPS = 128;

/** Builds an equal-power sin/cos gain curve so cos^2 + sin^2 = 1 across the loop crossfade. */
export function buildEqualPowerCurve(steps: number, direction: "in" | "out"): Float32Array {
  const n = Math.max(2, steps);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    out[i] = direction === "in" ? Math.sin(t * Math.PI * 0.5) : Math.cos(t * Math.PI * 0.5);
  }
  return out;
}

/** Finds nearest quiet sample (preferring zero crossing) within `searchRadius` frames around `anchor`. */
function snapToQuietCrossing(buffer: AudioBuffer, anchor: number, dir: -1 | 1, searchRadius = 128): number {
  const len = buffer.length;
  const chCount = buffer.numberOfChannels;
  let bestIdx = Math.max(0, Math.min(len - 1, anchor));
  let bestAmp = Infinity;

  for (let step = 0; step <= searchRadius; step++) {
    const idx = anchor + dir * step;
    if (idx < 0 || idx >= len) break;
    let peak = 0;
    for (let c = 0; c < chCount; c++) {
      const a = Math.abs(buffer.getChannelData(c)[idx]);
      if (a > peak) peak = a;
    }
    if (peak < bestAmp) {
      bestAmp = peak;
      bestIdx = idx;
      if (peak < 1e-4) break;
    }
  }
  return bestIdx;
}

/**
 * Computes sample-accurate loop bounds and crossfade duration after trimming silent MP3 padding
 * and near-inaudible decay tails. Safely handles very short or silent buffers without errors.
 */
export function analyzeLoopBounds(buffer: AudioBuffer, opts?: LoopBoundsOptions): LoopBounds {
  const sr = buffer.sampleRate;
  const len = buffer.length;
  const startThr = opts?.startThreshold ?? 0.0025;
  const endThr = opts?.endThreshold ?? 0.008;
  const targetXfade = opts?.crossfadeSec ?? 0.14;

  const chCount = buffer.numberOfChannels;
  const channels: Float32Array[] = [];
  for (let c = 0; c < chCount; c++) channels.push(buffer.getChannelData(c));

  // Locate first sample exceeding start silence threshold.
  let firstAudible = -1;
  for (let i = 0; i < len; i++) {
    let peak = 0;
    for (let c = 0; c < chCount; c++) {
      const v = Math.abs(channels[c][i]);
      if (v > peak) peak = v;
    }
    if (peak >= startThr) {
      firstAudible = i;
      break;
    }
  }

  if (firstAudible < 0) {
    const fullDur = len / sr;
    return {
      trimStart: 0,
      trimEnd: fullDur,
      loopDuration: fullDur,
      crossfadeSec: Math.min(targetXfade, fullDur * 0.2),
    };
  }

  // Scan trailing 40 ms RMS window backwards so MP3 trailing zeros and faint decay tails are trimmed cleanly.
  const winSize = Math.max(1, Math.min(len, Math.round(sr * 0.04)));
  const hop = Math.max(1, Math.floor(winSize / 4));
  let lastAudible = len - 1;
  let foundTail = false;

  for (let end = len; end >= winSize; end -= hop) {
    let sumSq = 0;
    let peak = 0;
    const start = end - winSize;
    for (let c = 0; c < chCount; c++) {
      const ch = channels[c];
      for (let i = start; i < end; i++) {
        const s = ch[i];
        sumSq += s * s;
        const a = Math.abs(s);
        if (a > peak) peak = a;
      }
    }
    const rms = Math.sqrt(sumSq / (winSize * chCount));
    if (rms >= endThr || peak >= endThr * 2.5) {
      // Narrow down to the exact last audible sample inside the matched window.
      lastAudible = end - 1;
      for (let i = end - 1; i >= start; i--) {
        let p = 0;
        for (let c = 0; c < chCount; c++) {
          const a = Math.abs(channels[c][i]);
          if (a > p) p = a;
        }
        if (p >= endThr) {
          lastAudible = i;
          break;
        }
      }
      foundTail = true;
      break;
    }
  }

  if (!foundTail) {
    lastAudible = len - 1;
  }

  const startSample = snapToQuietCrossing(buffer, firstAudible, -1, 128);
  let endSample = snapToQuietCrossing(buffer, lastAudible, 1, 128) + 1;

  // Ensure trimmed region remains sane even on synthetic tiny buffers.
  const minFrames = Math.min(len, Math.max(64, Math.round(sr * 0.15)));
  if (endSample - startSample < minFrames) {
    const trimStart = 0;
    const trimEnd = len / sr;
    return {
      trimStart,
      trimEnd,
      loopDuration: trimEnd,
      crossfadeSec: Math.min(targetXfade, trimEnd * 0.2),
    };
  }

  endSample = Math.min(len, endSample);
  const trimStart = startSample / sr;
  const trimEnd = endSample / sr;
  const loopDuration = Math.max(0.05, trimEnd - trimStart);
  const crossfadeSec = Math.min(targetXfade, loopDuration * 0.25);

  return { trimStart, trimEnd, loopDuration, crossfadeSec };
}

interface ScheduledVoice {
  source: AudioBufferSourceNode;
  gainNode: GainNode;
  ctxStart: number;
  trackOffset: number;
  fadeInEnd: number;
  handoffScheduled: boolean;
}

export class GaplessAudioPlayer {
  private ctx: AudioContext;
  private destination: AudioNode;
  private buffer: AudioBuffer | null = null;
  private bounds: LoopBounds | null = null;
  private inCurve = buildEqualPowerCurve(CURVE_STEPS, "in");
  private outCurve = buildEqualPowerCurve(CURVE_STEPS, "out");

  private activeVoices = new Set<ScheduledVoice>();
  private leadingVoice: ScheduledVoice | null = null;
  private playing = false;
  private pausedPosition: number | null = null;
  private nextHandoffCtxTime = 0;
  private nextHandoffFadeSec = 0;
  private schedulerTimer: number | null = null;
  private generation = 0;

  constructor(ctx: AudioContext, destination: AudioNode) {
    this.ctx = ctx;
    this.destination = destination;
  }

  setBuffer(buffer: AudioBuffer | null): void {
    this.stop();
    this.buffer = buffer;
    this.bounds = buffer ? analyzeLoopBounds(buffer) : null;
  }

  hasBuffer(): boolean {
    return this.buffer !== null;
  }

  getBounds(): LoopBounds | null {
    return this.bounds;
  }

  isPlaying(): boolean {
    return this.playing;
  }

  /** Computes current track playback timestamp cleanly within [trimStart, trimEnd). */
  getCurrentPosition(): number {
    const b = this.bounds;
    if (!b) return 0;
    if (!this.playing || !this.leadingVoice) {
      return this.pausedPosition ?? b.trimStart;
    }

    const now = this.ctx.currentTime;
    // Choose the latest voice whose start time has already been reached.
    let current = this.leadingVoice;
    for (const v of this.activeVoices) {
      if (v.ctxStart <= now && v.ctxStart >= current.ctxStart) {
        current = v;
      }
    }

    const elapsed = Math.max(0, now - current.ctxStart);
    const rawPos = current.trackOffset + elapsed;
    if (rawPos < b.trimEnd) return rawPos;
    const overflow = (rawPos - b.trimStart) % b.loopDuration;
    return b.trimStart + overflow;
  }

  /** Starts gapless looping playback from `fromPosition` (or resumed bookmark / trimStart). */
  play(fromPosition?: number): void {
    const buffer = this.buffer;
    const b = this.bounds;
    if (!buffer || !b) return;

    this.stopVoicesOnly();
    const gen = ++this.generation;
    this.playing = true;

    const requested = fromPosition !== undefined && isFinite(fromPosition) ? fromPosition : (this.pausedPosition ?? b.trimStart);
    this.pausedPosition = null;
    const startOffset = Math.max(b.trimStart, Math.min(b.trimEnd - 0.02, requested));
    const remaining = Math.max(0.02, b.trimEnd - startOffset);

    const t0 = this.ctx.currentTime + 0.005;
    const firstVoice = this.spawnVoice(buffer, startOffset, remaining + 0.03, t0, 1, gen);
    firstVoice.fadeInEnd = t0 - 0.002;
    this.leadingVoice = firstVoice;

    if (remaining > b.crossfadeSec) {
      this.nextHandoffFadeSec = b.crossfadeSec;
      this.nextHandoffCtxTime = t0 + remaining - b.crossfadeSec;
    } else {
      // If resumed right at the tail of the track, quickly crossfade smoothly into the next iteration.
      const quickFade = Math.max(0.012, remaining * 0.8);
      this.nextHandoffFadeSec = quickFade;
      this.nextHandoffCtxTime = t0 + Math.max(0, remaining - quickFade);
    }

    this.scheduleAhead();
    this.schedulerTimer = window.setInterval(() => {
      if (gen === this.generation) this.scheduleAhead();
    }, 180);
  }

  /** Pauses immediately while storing the exact trimmed track position. */
  pause(): number {
    const pos = this.getCurrentPosition();
    this.pausedPosition = pos;
    this.playing = false;
    this.generation++;
    this.stopVoicesOnly();
    return pos;
  }

  seek(positionSec: number): void {
    const b = this.bounds;
    if (!b) return;
    const clamped = Math.max(b.trimStart, Math.min(b.trimEnd - 0.02, positionSec));
    this.pausedPosition = clamped;
    if (this.playing) this.play(clamped);
  }

  stop(): void {
    this.playing = false;
    this.pausedPosition = null;
    this.generation++;
    this.stopVoicesOnly();
  }

  private spawnVoice(
    buffer: AudioBuffer,
    offset: number,
    playDuration: number,
    when: number,
    initialGain: number,
    gen: number
  ): ScheduledVoice {
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const gainNode = this.ctx.createGain();
    gainNode.gain.setValueAtTime(initialGain, when);
    src.connect(gainNode);
    gainNode.connect(this.destination);

    const voice: ScheduledVoice = {
      source: src,
      gainNode,
      ctxStart: when,
      trackOffset: offset,
      fadeInEnd: when,
      handoffScheduled: false,
    };

    this.activeVoices.add(voice);
    src.onended = () => {
      if (gen === this.generation && this.activeVoices.has(voice)) {
        this.activeVoices.delete(voice);
        try {
          src.disconnect();
          gainNode.disconnect();
        } catch {
          /* ignore */
        }
      }
    };

    src.start(when, offset, playDuration);
    return voice;
  }

  private scheduleAhead(): void {
    if (!this.playing || !this.buffer || !this.bounds || !this.leadingVoice) return;
    const b = this.bounds;
    const gen = this.generation;
    const now = this.ctx.currentTime;

    // Recover gracefully if timers froze past the scheduled handoff (e.g. prolonged mobile sleep).
    if (this.nextHandoffCtxTime < now - 0.15) {
      const resumeOffset = this.getCurrentPosition();
      this.play(resumeOffset);
      return;
    }

    const lookahead = Math.min(2.5, Math.max(0.25, b.loopDuration * 0.45));

    while (this.playing && this.nextHandoffCtxTime <= now + lookahead) {
      const handoff = Math.max(now + 0.002, this.nextHandoffCtxTime);
      const fadeSec = this.nextHandoffFadeSec;
      const prev = this.leadingVoice;

      if (!prev.handoffScheduled) {
        prev.handoffScheduled = true;
        const safeOutStart = Math.max(handoff, prev.fadeInEnd + 0.001);
        try {
          prev.gainNode.gain.setValueCurveAtTime(this.outCurve, safeOutStart, fadeSec);
          prev.source.stop(safeOutStart + fadeSec + 0.02);
        } catch {
          try {
            prev.source.stop(handoff + fadeSec + 0.02);
          } catch {
            /* ignore */
          }
        }
      }

      const nextVoice = this.spawnVoice(this.buffer, b.trimStart, b.loopDuration + 0.03, handoff, 0, gen);
      try {
        nextVoice.gainNode.gain.setValueCurveAtTime(this.inCurve, handoff, fadeSec);
      } catch {
        nextVoice.gainNode.gain.setValueAtTime(1, handoff);
      }
      nextVoice.fadeInEnd = handoff + fadeSec;
      this.leadingVoice = nextVoice;

      this.nextHandoffFadeSec = b.crossfadeSec;
      this.nextHandoffCtxTime = handoff + b.loopDuration - b.crossfadeSec;
    }
  }

  private stopVoicesOnly(): void {
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    for (const v of this.activeVoices) {
      try {
        v.source.onended = null;
        v.source.stop();
      } catch {
        /* ignore if not yet started or already stopped */
      }
      try {
        v.source.disconnect();
        v.gainNode.disconnect();
      } catch {
        /* ignore */
      }
    }
    this.activeVoices.clear();
    this.leadingVoice = null;
  }
}
