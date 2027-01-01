import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { audio } from "../audio/AudioManager.ts";
import { videoConfig } from "../config/videoConfig.ts";
import { closeOverlay } from "../game/actions.ts";
import { getState, useGame } from "../game/store.ts";
import { backdropTransitionClass, panelTransitionClass, useAnimatedPresence } from "../utils/transitions.ts";

const videoCrossOrigin = typeof window !== "undefined" && window.location.protocol !== "file:" ? "anonymous" : undefined;

/** Pauses and detaches the video source so mobile browsers cancel active Range downloads cleanly on close. */
function releaseVideoMedia(v: HTMLVideoElement | null): void {
  if (!v) return;
  try {
    v.pause();
    v.removeAttribute("src");
    v.load();
  } catch {
    /* ignore */
  }
}

/** Releases TV audio priority only if this player acquired it and a new TV session has not re-opened. */
function releaseVideoAudioLock(held: { current: boolean }): void {
  if (!held.current) return;
  held.current = false;
  if (getState().overlay !== "video") {
    audio.resumeAfterVideo();
  }
}

type WebkitVideoEl = HTMLVideoElement & {
  webkitEnterFullscreen?: () => void;
  webkitExitFullscreen?: () => void;
  webkitDisplayingFullscreen?: boolean;
  webkitSupportsFullscreen?: boolean;
};

type WebkitFullscreenDoc = Document & {
  webkitFullscreenElement?: Element;
  webkitExitFullscreen?: () => Promise<void> | void;
};

export interface VideoBoxSize {
  cardW: number;
  stageW: number;
  stageH: number;
  videoW: number;
  videoH: number;
  isPortrait: boolean;
}

/**
 * Computes compact, viewport-safe TV display dimensions from the active video's intrinsic
 * resolution so vertical (9:16) and landscape (16:9) streams never expand across the whole
 * screen, stretch, or overflow the TV frame while leaving the surrounding museum visible.
 */
export function computeResponsiveVideoBox(params: {
  availW: number;
  availH: number;
  controlsH: number;
  videoW: number;
  videoH: number;
  isTouch: boolean;
}): VideoBoxSize {
  const safeAvailW = Math.max(260, params.availW);
  const safeAvailH = Math.max(220, params.availH);
  const controlsH = Math.max(40, params.controlsH || 54);
  const aspect = params.videoW > 0 && params.videoH > 0 ? params.videoW / params.videoH : 16 / 9;
  const isPortrait = aspect < 0.99;

  const compactViewport = params.isTouch || safeAvailW < 768 || safeAvailH < 520;
  const maxCardW = compactViewport
    ? Math.min(640, Math.floor(safeAvailW * 0.86))
    : Math.min(660, Math.floor(safeAvailW * 0.6));
  const rawMaxStageH = compactViewport
    ? Math.min(480, Math.floor((safeAvailH - controlsH - 8) * (isPortrait ? 0.78 : 0.76)))
    : Math.min(isPortrait ? 450 : 390, Math.floor((safeAvailH - controlsH - 16) * (isPortrait ? 0.68 : 0.62)));
  const maxStageH = Math.max(130, rawMaxStageH);

  let fitW = Math.floor(maxStageH * aspect);
  let fitH = maxStageH;
  if (fitW > maxCardW) {
    fitW = maxCardW;
    fitH = Math.max(120, Math.floor(fitW / aspect));
  }

  if (isPortrait) {
    // Center vertical video cleanly inside a compact TV display frame with subtle dark/blurred side panels.
    const minBarW = Math.min(maxCardW, compactViewport ? 296 : 384);
    const stageW = Math.min(maxCardW, Math.max(fitW, minBarW, Math.round(fitW * 1.58)));
    return {
      cardW: stageW,
      stageW,
      stageH: fitH,
      videoW: fitW,
      videoH: fitH,
      isPortrait: true,
    };
  }

  return {
    cardW: fitW,
    stageW: fitW,
    stageH: fitH,
    videoW: fitW,
    videoH: fitH,
    isPortrait: false,
  };
}

function useMeasuredVideoBox(
  backdropRef: RefObject<HTMLDivElement | null>,
  controlsRef: RefObject<HTMLDivElement | null>,
  videoDims: { w: number; h: number } | null,
  isTouch: boolean,
  isFullscreen: boolean
): VideoBoxSize {
  const [avail, setAvail] = useState<{ w: number; h: number; controlsH: number }>(() => {
    if (typeof window === "undefined") return { w: 960, h: 640, controlsH: 54 };
    return { w: Math.max(260, window.innerWidth - 32), h: Math.max(220, window.innerHeight - 32), controlsH: 54 };
  });

  useLayoutEffect(() => {
    if (isFullscreen) return;
    const measure = () => {
      const bd = backdropRef.current;
      const ct = controlsRef.current;
      if (!bd) return;
      const cs = getComputedStyle(bd);
      const innerW = bd.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const innerH = bd.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const controlsH = ct ? ct.offsetHeight : 54;
      setAvail((prev) =>
        prev.w === innerW && prev.h === innerH && prev.controlsH === controlsH
          ? prev
          : { w: innerW, h: innerH, controlsH }
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (backdropRef.current) ro.observe(backdropRef.current);
    if (controlsRef.current) ro.observe(controlsRef.current);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [backdropRef, controlsRef, isFullscreen, videoDims]);

  return computeResponsiveVideoBox({
    availW: avail.w,
    availH: avail.h,
    controlsH: avail.controlsH,
    videoW: videoDims?.w ?? 0,
    videoH: videoDims?.h ?? 0,
    isTouch,
  });
}

function fmtTime(s: number): string {
  return isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00";
}

function PortraitAmbientSides() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden bg-[#12060e]">
      <div className="absolute -inset-6 bg-[radial-gradient(circle_at_15%_35%,rgba(163,77,124,0.34),transparent_48%),radial-gradient(circle_at_85%_65%,rgba(217,179,106,0.22),transparent_48%)] blur-2xl" />
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/45" />
    </div>
  );
}

function VideoStageFrame({
  box,
  isFullscreen,
  error,
  playing,
  buffering,
  compact,
  onToggle,
  children,
}: {
  box: VideoBoxSize;
  isFullscreen: boolean;
  error: boolean;
  playing: boolean;
  buffering?: boolean;
  compact?: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className={
        isFullscreen
          ? "relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden bg-black"
          : "relative flex shrink-0 items-center justify-center overflow-hidden bg-[#140710] transition-[width,height] duration-150 ease-out"
      }
      style={isFullscreen ? undefined : { width: box.stageW, height: box.stageH }}
    >
      {!isFullscreen && box.isPortrait && <PortraitAmbientSides />}

      {!error ? (
        <div
          className={
            isFullscreen
              ? "relative flex h-full w-full items-center justify-center"
              : box.isPortrait
              ? "relative z-[1] flex items-center justify-center overflow-hidden border-x border-[#d9b36a]/25 bg-black/50 shadow-[0_0_26px_rgba(0,0,0,0.65)] transition-[width,height] duration-150 ease-out"
              : "relative flex h-full w-full items-center justify-center bg-black/40"
          }
          style={isFullscreen ? undefined : { width: box.videoW, height: box.videoH }}
        >
          {children}
        </div>
      ) : (
        <VideoMissingFallback compact={compact} />
      )}

      {!error && buffering && (
        <div className="pointer-events-none absolute inset-0 z-[2] flex flex-col items-center justify-center gap-2.5 bg-[#2b1424]/25">
          <div className="h-11 w-11 animate-spin rounded-full border-[3.5px] border-white/35 border-t-[#ff8fb7]" />
          <span className="rounded-full bg-[#2b1024]/70 px-3 py-1 text-[11px] font-medium tracking-wide text-[#ffe8f1]">
            Loading video…
          </span>
        </div>
      )}

      {!error && !playing && !buffering && (
        <button
          aria-label="Play"
          onClick={onToggle}
          className={`absolute top-1/2 left-1/2 z-[2] flex -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/88 pl-1 text-[#d9588f] shadow-xl active:scale-95 ${
            compact ? "h-14 w-14 text-2xl" : "h-16 w-16 text-3xl"
          }`}
        >
          ▶
        </button>
      )}
    </div>
  );
}

function VideoMissingFallback({ compact }: { compact?: boolean }) {
  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#ffd0e2] to-[#d9c6f7] text-center ${
        compact ? "gap-2 px-5" : "gap-3 px-6"
      }`}
    >
      <div className={compact ? "text-4xl" : "text-5xl"}>🎬</div>
      <h3 className={`font-script text-[#a34d7c] ${compact ? "text-3xl" : "text-4xl"}`}>
        The showcase video isn't here yet
      </h3>
      <p className={`max-w-md text-[#6a3a5c] ${compact ? "text-xs" : "text-sm"}`}>
        Add your video file at{" "}
        <code className="rounded bg-white/70 px-1.5 py-0.5 font-semibold">{videoConfig.missingHelp}</code> and reload —
        it will play right here.
      </p>
    </div>
  );
}

function MobileVideoPlayer({ open, visible }: { open: boolean; visible: boolean }) {
  const vref = useRef<WebkitVideoEl>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const mountedAt = useRef(performance.now());
  const heldVideoAudio = useRef(false);

  const [activeSrc, setActiveSrc] = useState<string | undefined>(undefined);
  const [videoDims, setVideoDims] = useState<{ w: number; h: number } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [error, setError] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [vol, setVol] = useState(0.8);
  const [time, setTime] = useState({ cur: 0, dur: 0 });

  const box = useMeasuredVideoBox(backdropRef, controlsRef, videoDims, true, isFullscreen);

  const syncVideoDims = (v: HTMLVideoElement) => {
    if (v.videoWidth > 0 && v.videoHeight > 0) {
      setVideoDims((prev) =>
        prev && prev.w === v.videoWidth && prev.h === v.videoHeight ? prev : { w: v.videoWidth, h: v.videoHeight }
      );
    }
  };

  // Lazy-attach the mobile-optimized stream on open; pause background music & release stream cleanly on close.
  useEffect(() => {
    const v = vref.current;
    const doc = document as WebkitFullscreenDoc;
    if (open) {
      mountedAt.current = performance.now();
      setError(false);
      setPlaying(false);
      setBuffering(true);
      setVideoDims(null);
      setTime({ cur: 0, dur: 0 });
      const targetSrc = videoConfig.mobileSrc;
      setActiveSrc(targetSrc);
      heldVideoAudio.current = true;
      audio.pauseForVideo();
      if (v) {
        if (v.getAttribute("src") !== targetSrc) {
          v.src = targetSrc;
        }
        v.volume = vol;
        v.muted = muted;
        v.play().catch(() => {
          // Mobile browsers may require an explicit tap inside the player to start audio playback.
          setPlaying(false);
          setBuffering(false);
        });
      }
    } else {
      releaseVideoMedia(v);
      setActiveSrc(undefined);
      setVideoDims(null);
      setPlaying(false);
      setBuffering(false);
      const fsEl = doc.fullscreenElement || doc.webkitFullscreenElement;
      if (fsEl === wrap.current) {
        if (doc.exitFullscreen) void doc.exitFullscreen().catch(() => undefined);
        else void doc.webkitExitFullscreen?.();
      } else if (v?.webkitDisplayingFullscreen) {
        v.webkitExitFullscreen?.();
      }
      releaseVideoAudioLock(heldVideoAudio);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(
    () => () => {
      releaseVideoMedia(vref.current);
      releaseVideoAudioLock(heldVideoAudio);
    },
    []
  );

  useEffect(() => {
    const syncFs = () => {
      const doc = document as WebkitFullscreenDoc;
      const elFs = (doc.fullscreenElement || doc.webkitFullscreenElement) === wrap.current;
      const iosFs = Boolean(vref.current?.webkitDisplayingFullscreen);
      setIsFullscreen(elFs || iosFs);
      if (!elFs && !iosFs) audio.unlock();
    };
    const v = vref.current;
    document.addEventListener("fullscreenchange", syncFs);
    document.addEventListener("webkitfullscreenchange", syncFs);
    v?.addEventListener("webkitbeginfullscreen", syncFs);
    v?.addEventListener("webkitendfullscreen", syncFs);
    return () => {
      document.removeEventListener("fullscreenchange", syncFs);
      document.removeEventListener("webkitfullscreenchange", syncFs);
      v?.removeEventListener("webkitbeginfullscreen", syncFs);
      v?.removeEventListener("webkitendfullscreen", syncFs);
    };
  }, []);

  useEffect(() => {
    if (vref.current) {
      vref.current.volume = vol;
      vref.current.muted = muted;
    }
  }, [vol, muted]);

  const toggle = () => {
    const v = vref.current;
    if (!v) return;
    audio.playSfx("uiClick");
    if (v.paused) {
      setBuffering(v.readyState < 3);
      void v.play().catch(() => setBuffering(false));
    } else {
      v.pause();
    }
  };

  const fullscreen = () => {
    audio.playSfx("uiClick");
    const el = wrap.current as (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void }) | null;
    const v = vref.current;
    const doc = document as WebkitFullscreenDoc;
    const fsEl = doc.fullscreenElement || doc.webkitFullscreenElement;
    if (fsEl === wrap.current) {
      if (doc.exitFullscreen) void doc.exitFullscreen().catch(() => undefined);
      else void doc.webkitExitFullscreen?.();
      return;
    }
    if (v?.webkitDisplayingFullscreen) {
      v.webkitExitFullscreen?.();
      return;
    }
    if (el?.requestFullscreen) {
      void el
        .requestFullscreen({ navigationUI: "hide" })
        .catch(() => el.requestFullscreen?.().catch(() => v?.webkitEnterFullscreen?.()));
    } else if (el?.webkitRequestFullscreen) {
      try {
        void el.webkitRequestFullscreen();
      } catch {
        v?.webkitEnterFullscreen?.();
      }
    } else if (v?.webkitEnterFullscreen) {
      try {
        v.webkitEnterFullscreen();
      } catch {
        /* ignore */
      }
    }
  };

  const handleClose = () => {
    const doc = document as WebkitFullscreenDoc;
    const fsEl = doc.fullscreenElement || doc.webkitFullscreenElement;
    if (fsEl === wrap.current) {
      if (doc.exitFullscreen) void doc.exitFullscreen().catch(() => undefined);
      else void doc.webkitExitFullscreen?.();
    } else if (vref.current?.webkitDisplayingFullscreen) {
      vref.current.webkitExitFullscreen?.();
    }
    closeOverlay();
  };

  const canFs =
    typeof document !== "undefined" &&
    (Boolean(document.fullscreenEnabled) ||
      Boolean((document.documentElement as HTMLElement & { webkitRequestFullscreen?: unknown }).webkitRequestFullscreen) ||
      Boolean(vref.current?.webkitEnterFullscreen ?? true));

  return (
    <div
      ref={backdropRef}
      className={`absolute inset-0 z-[52] flex touch-none items-center justify-center bg-[#240d1d]/48 p-2 backdrop-blur-[2px] ${backdropTransitionClass(
        visible,
        "duration-250"
      )}`}
      style={{
        paddingTop: "max(0.5rem, env(safe-area-inset-top))",
        paddingRight: "max(0.5rem, env(safe-area-inset-right))",
        paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))",
        paddingLeft: "max(0.5rem, env(safe-area-inset-left))",
      }}
      onClick={() => {
        if (!open) return;
        // Ignore ghost click from releasing the TouchControls Interact button right as the modal mounts.
        if (performance.now() - mountedAt.current < 350) return;
        handleClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={videoConfig.title}
    >
      <div
        ref={wrap}
        style={isFullscreen ? undefined : { width: box.cardW }}
        className={
          isFullscreen
            ? "relative flex h-full w-full flex-col bg-black"
            : `relative flex max-w-full flex-col overflow-hidden rounded-2xl border-2 border-[#d9b36a]/70 bg-[#140710] shadow-[0_14px_45px_rgba(32,10,24,0.48)] transition-[width] duration-150 ease-out ${panelTransitionClass(
                visible,
                { durationClass: "duration-250" }
              )}`
        }
        onClick={(e) => e.stopPropagation()}
      >
        <button
          aria-label="Close video"
          className="btn-soft absolute top-2 right-2 z-10 flex h-9 w-9 cursor-pointer items-center justify-center text-base transition-transform duration-150 active:scale-95"
          onClick={handleClose}
        >
          ✕
        </button>

        <VideoStageFrame
          box={box}
          isFullscreen={isFullscreen}
          error={error}
          playing={playing}
          buffering={buffering}
          compact
          onToggle={toggle}
        >
          <video
            ref={vref}
            src={activeSrc}
            poster={videoConfig.poster}
            crossOrigin={videoCrossOrigin}
            className="h-full w-full cursor-pointer object-contain"
            playsInline
            preload="metadata"
            disablePictureInPicture
            onClick={toggle}
            onLoadStart={() => vref.current?.getAttribute("src") && setBuffering(true)}
            onLoadedData={(e) => {
              setBuffering(false);
              syncVideoDims(e.currentTarget);
            }}
            onResize={(e) => syncVideoDims(e.currentTarget)}
            onCanPlay={() => setBuffering(false)}
            onWaiting={() => setBuffering(true)}
            onStalled={() => vref.current && vref.current.readyState < 3 && setBuffering(true)}
            onPlaying={() => {
              setPlaying(true);
              setBuffering(false);
            }}
            onPlay={() => setPlaying(true)}
            onPause={() => {
              setPlaying(false);
              setBuffering(false);
            }}
            onEnded={() => setPlaying(false)}
            onError={() => {
              const v = vref.current;
              if (!v || !v.getAttribute("src")) return;
              if (activeSrc === videoConfig.mobileSrc) {
                setVideoDims(null);
                setActiveSrc(videoConfig.src);
                v.src = videoConfig.src;
                v.load();
                void v.play().catch(() => setBuffering(false));
                return;
              }
              setError(true);
              setBuffering(false);
            }}
            onTimeUpdate={(e) => setTime({ cur: e.currentTarget.currentTime, dur: e.currentTarget.duration })}
            onLoadedMetadata={(e) => {
              setTime({ cur: 0, dur: e.currentTarget.duration });
              syncVideoDims(e.currentTarget);
            }}
          />
        </VideoStageFrame>

        <div
          ref={controlsRef}
          className="flex shrink-0 items-center gap-1.5 bg-[#fff6fa] px-2.5 py-2 text-[#8a3d68] sm:gap-2.5 sm:px-3.5 sm:py-2.5"
        >
          <button
            aria-label={playing ? "Pause" : "Play"}
            disabled={error}
            className="btn-soft flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center text-sm disabled:opacity-40"
            onClick={toggle}
          >
            {playing ? "❚❚" : "▶"}
          </button>
          <span className="shrink-0 text-[11px] tabular-nums sm:text-xs">
            {fmtTime(time.cur)} / {fmtTime(time.dur)}
          </span>
          <input
            aria-label="Seek"
            disabled={error}
            className="min-w-0 flex-1 cursor-pointer"
            type="range"
            min={0}
            max={time.dur || 0}
            step={0.1}
            value={time.cur}
            onChange={(e) => vref.current && (vref.current.currentTime = Number(e.target.value))}
          />
          <button
            aria-label={muted || vol === 0 ? "Unmute video" : "Mute video"}
            disabled={error}
            className="btn-soft flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center text-sm disabled:opacity-40 min-[520px]:hidden"
            onClick={() => setMuted((m) => !m)}
          >
            <span className={muted || vol === 0 ? "line-through opacity-50" : ""}>♪</span>
          </button>
          <div className="hidden items-center gap-1.5 min-[520px]:flex">
            <span aria-hidden className={muted || vol === 0 ? "line-through opacity-50" : ""}>
              ♪
            </span>
            <input
              aria-label="Video volume"
              className="w-14 cursor-pointer sm:w-16"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : vol}
              onChange={(e) => {
                const next = Number(e.target.value);
                setVol(next);
                setMuted(next === 0);
              }}
            />
          </div>
          {canFs && (
            <button
              aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
              disabled={error}
              className="btn-soft flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center text-sm disabled:opacity-40"
              onClick={fullscreen}
            >
              ⛶
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function VideoPlayer({ open, visible }: { open: boolean; visible: boolean }) {
  const vref = useRef<HTMLVideoElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const heldVideoAudio = useRef(false);

  const [activeSrc, setActiveSrc] = useState<string | undefined>(undefined);
  const [videoDims, setVideoDims] = useState<{ w: number; h: number } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [vol, setVol] = useState(0.8);
  const [time, setTime] = useState({ cur: 0, dur: 0 });

  const box = useMeasuredVideoBox(backdropRef, controlsRef, videoDims, false, isFullscreen);

  const syncVideoDims = (v: HTMLVideoElement) => {
    if (v.videoWidth > 0 && v.videoHeight > 0) {
      setVideoDims((prev) =>
        prev && prev.w === v.videoWidth && prev.h === v.videoHeight ? prev : { w: v.videoWidth, h: v.videoHeight }
      );
    }
  };

  // Pause background music at its exact position when opening and attach desktop video lazily; release stream cleanly on close.
  useEffect(() => {
    const v = vref.current;
    if (open) {
      setError(false);
      setPlaying(false);
      setVideoDims(null);
      setTime({ cur: 0, dur: 0 });
      setActiveSrc(videoConfig.src);
      heldVideoAudio.current = true;
      audio.pauseForVideo();
      if (v) {
        if (v.getAttribute("src") !== videoConfig.src) {
          v.src = videoConfig.src;
        }
        v.volume = vol;
        // Opening the viewer was a user action (E / click), so playback is allowed; fall back to the play button if not.
        v.play().catch(() => undefined);
      }
    } else {
      releaseVideoMedia(v);
      setActiveSrc(undefined);
      setVideoDims(null);
      setPlaying(false);
      if (document.fullscreenElement === wrap.current) {
        void document.exitFullscreen().catch(() => undefined);
      }
      releaseVideoAudioLock(heldVideoAudio);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(
    () => () => {
      releaseVideoMedia(vref.current);
      releaseVideoAudioLock(heldVideoAudio);
    },
    []
  );

  useEffect(() => {
    const onFs = () => setIsFullscreen(document.fullscreenElement === wrap.current);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  useEffect(() => {
    if (vref.current) vref.current.volume = vol;
  }, [vol]);

  const toggle = () => {
    const v = vref.current;
    if (!v) return;
    audio.playSfx("uiClick");
    if (v.paused) void v.play().catch(() => undefined);
    else v.pause();
  };
  const fullscreen = () => {
    audio.playSfx("uiClick");
    const el = wrap.current;
    if (!el) return;
    if (document.fullscreenElement === wrap.current) void document.exitFullscreen().catch(() => undefined);
    else void el.requestFullscreen?.().catch(() => undefined);
  };
  const handleClose = () => {
    if (document.fullscreenElement === wrap.current) void document.exitFullscreen().catch(() => undefined);
    closeOverlay();
  };

  return (
    <div
      ref={backdropRef}
      className={`absolute inset-0 z-[52] flex items-center justify-center bg-[#240d1d]/45 p-4 backdrop-blur-[2px] sm:p-8 ${backdropTransitionClass(
        visible,
        "duration-250"
      )}`}
      onClick={() => open && closeOverlay()}
      role="dialog"
      aria-modal="true"
      aria-label={videoConfig.title}
    >
      <div
        ref={wrap}
        style={isFullscreen ? undefined : { width: box.cardW }}
        className={
          isFullscreen
            ? "relative flex h-full w-full flex-col bg-black"
            : `relative flex max-w-full flex-col overflow-hidden rounded-2xl border-2 border-[#d9b36a]/70 bg-[#140710] shadow-[0_16px_48px_rgba(32,10,24,0.48)] transition-[width] duration-150 ease-out ${panelTransitionClass(
                visible,
                { durationClass: "duration-250" }
              )}`
        }
        onClick={(e) => e.stopPropagation()}
      >
        <button
          aria-label="Close video"
          className="btn-soft absolute top-2.5 right-2.5 z-10 flex h-9 w-9 cursor-pointer items-center justify-center text-base transition-transform duration-150 active:scale-95"
          onClick={handleClose}
        >
          ✕
        </button>

        <VideoStageFrame
          box={box}
          isFullscreen={isFullscreen}
          error={error}
          playing={playing}
          onToggle={toggle}
        >
          <video
            ref={vref}
            src={activeSrc}
            poster={videoConfig.poster}
            crossOrigin={videoCrossOrigin}
            className="h-full w-full cursor-pointer object-contain"
            playsInline
            preload="metadata"
            disablePictureInPicture
            onClick={toggle}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onLoadedData={(e) => syncVideoDims(e.currentTarget)}
            onResize={(e) => syncVideoDims(e.currentTarget)}
            onError={() => vref.current?.getAttribute("src") && setError(true)}
            onTimeUpdate={(e) => setTime({ cur: e.currentTarget.currentTime, dur: e.currentTarget.duration })}
            onLoadedMetadata={(e) => {
              setTime({ cur: 0, dur: e.currentTarget.duration });
              syncVideoDims(e.currentTarget);
            }}
          />
        </VideoStageFrame>

        <div
          ref={controlsRef}
          className="flex shrink-0 items-center gap-2 bg-[#fff6fa] px-3 py-2.5 text-[#8a3d68] sm:gap-2.5 sm:px-3.5"
        >
          <button
            aria-label={playing ? "Pause" : "Play"}
            disabled={error}
            className="btn-soft flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center text-sm disabled:opacity-40"
            onClick={toggle}
          >
            {playing ? "❚❚" : "▶"}
          </button>
          <span className="hidden text-xs tabular-nums sm:block">
            {fmtTime(time.cur)} / {fmtTime(time.dur)}
          </span>
          <input
            aria-label="Seek"
            disabled={error}
            className="min-w-0 flex-1 cursor-pointer"
            type="range"
            min={0}
            max={time.dur || 0}
            step={0.1}
            value={time.cur}
            onChange={(e) => vref.current && (vref.current.currentTime = Number(e.target.value))}
          />
          <span aria-hidden className={vol === 0 ? "line-through opacity-50" : ""}>
            ♪
          </span>
          <input
            aria-label="Video volume"
            className="w-16 cursor-pointer"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={vol}
            onChange={(e) => setVol(Number(e.target.value))}
          />
          <button
            aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
            disabled={error}
            className="btn-soft flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center text-sm disabled:opacity-40"
            onClick={fullscreen}
          >
            ⛶
          </button>
        </div>
      </div>
    </div>
  );
}

export function VideoViewer() {
  const overlay = useGame((s) => s.overlay);
  const isTouch = useGame((s) => s.isTouch);
  const isOpen = overlay === "video";
  const { mounted, visible } = useAnimatedPresence(isOpen, { exitMs: 240 });
  if (!mounted) return null;
  if (isTouch) return <MobileVideoPlayer open={isOpen} visible={visible} />;
  return <VideoPlayer open={isOpen} visible={visible} />;
}
