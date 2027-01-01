import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { audio } from "../audio/AudioManager.ts";
import { gramophone } from "../audio/GramophonePlayer.ts";
import { formatDuration, musicConfig, resolveMusicAssetUrl, type MusicTrack } from "../config/musicConfig.ts";
import { closeOverlay } from "../game/actions.ts";
import { useGame } from "../game/store.ts";
import { backdropTransitionClass, panelTransitionClass, useAnimatedPresence } from "../utils/transitions.ts";

export function MusicPlayerModal({ tracksOverride }: { tracksOverride?: MusicTrack[] } = {}) {
  const overlay = useGame((s) => s.overlay);
  const open = overlay === "music";
  const { mounted, visible } = useAnimatedPresence(open, { exitMs: 240 });

  // Persistent root-level Gramophone audio state stays alive seamlessly across modal open/close cycles
  const g = useSyncExternalStore(gramophone.subscribe, gramophone.getSnapshot, gramophone.getSnapshot);

  const mountedAt = useRef(0);

  const tracks = tracksOverride ?? g.tracks ?? musicConfig.tracks;
  const hasTracks = tracks.length > 0;
  const safeIndex = hasTracks ? Math.min(g.currentTrackIndex, tracks.length - 1) : 0;
  const currentTrack = hasTracks ? tracks[safeIndex] : null;
  const currentArtUrl = currentTrack && g.artFailedId !== currentTrack.id ? resolveMusicAssetUrl(currentTrack.artwork) : null;

  const isPlaying = g.isPlaying;
  const isPaused = g.isPaused;
  const isLoading = g.isLoading;
  const elapsed = g.currentTime;
  const duration = g.duration;
  const volume = g.volume;
  const muted = g.muted;
  const audioError = g.audioError;

  const sparkles = useMemo(
    () => [
      { top: "6%", left: "5%", delay: "0s" },
      { top: "9%", right: "11%", delay: "0.7s" },
      { bottom: "8%", left: "48%", delay: "1.2s" },
    ],
    []
  );

  // Clear seek-drag lock even if pointer is released outside the slider thumb
  useEffect(() => {
    const endSeek = () => {
      gramophone.setSeeking(false);
    };
    window.addEventListener("pointerup", endSeek);
    window.addEventListener("pointercancel", endSeek);
    window.addEventListener("touchend", endSeek);
    window.addEventListener("touchcancel", endSeek);
    return () => {
      window.removeEventListener("pointerup", endSeek);
      window.removeEventListener("pointercancel", endSeek);
      window.removeEventListener("touchend", endSeek);
      window.removeEventListener("touchcancel", endSeek);
    };
  }, []);

  // Sync or start playback cleanly on open; closing/unmounting never pauses or resets Gramophone audio
  useEffect(() => {
    if (!open) {
      gramophone.setSeeking(false);
      return;
    }
    mountedAt.current = performance.now();
    gramophone.onModalOpened(tracksOverride);
  }, [open, tracksOverride]);

  const effectiveDuration = duration > 0 ? duration : typeof currentTrack?.duration === "number" ? currentTrack.duration : 0;
  const maxSlider = effectiveDuration > 0 ? effectiveDuration : 1;
  const progressPct = effectiveDuration > 0 ? Math.min(100, (elapsed / effectiveDuration) * 100) : 0;

  if (!mounted) return null;

  return (
    <div
      className={`fixed inset-0 z-[52] flex items-center justify-center bg-[#28121b]/62 p-2.5 backdrop-blur-md sm:p-4 ${backdropTransitionClass(
        visible,
        "duration-250"
      )}`}
      style={{
        paddingTop: "max(0.6rem, env(safe-area-inset-top))",
        paddingBottom: "max(0.6rem, env(safe-area-inset-bottom))",
      }}
      onClick={() => {
        if (!open) return;
        if (performance.now() - mountedAt.current < 350) return;
        closeOverlay();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="music-player-heading"
    >
      <div
        className={`relative flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-[1.75rem] border border-[#c9a45c]/75 bg-gradient-to-b from-[#fffaf2] via-[#fdf3e7] to-[#f8e7ee] text-[#451d25] shadow-[0_24px_65px_rgba(32,12,20,0.45)] ${panelTransitionClass(
          visible,
          { durationClass: "duration-250" }
        )}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle inset museum double-gold trim & warm ambient sparkles */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-2 rounded-[1.3rem] border border-[#c9a45c]/30" />
        {sparkles.map((sp, i) => (
          <span
            key={i}
            aria-hidden="true"
            className="photo-sparkle pointer-events-none absolute text-xs text-[#c9a45c]"
            style={{ top: sp.top, bottom: sp.bottom, left: sp.left, right: sp.right, animationDelay: sp.delay }}
          >
            ✦
          </span>
        ))}

        {/* Header Bar */}
        <div className="relative flex shrink-0 items-center justify-between border-b border-[#c9a45c]/35 px-4 pt-3.5 pb-2.5 sm:px-6 sm:pt-4 sm:pb-3">
          <div className="min-w-0 pr-10">
            <p className="text-[10px] font-semibold tracking-[0.2em] text-[#8d5c2a] uppercase">
              Vintage Gramophone Corner
            </p>
            <h2
              id="music-player-heading"
              className="truncate font-serif-display text-xl font-bold tracking-wide text-[#4e1c26] sm:text-2xl md:text-[1.7rem]"
            >
              {musicConfig.heading}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => open && closeOverlay()}
            aria-label="Close music player"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#c9a45c]/60 bg-[#fffaf4] text-sm font-semibold text-[#5a202c] shadow-xs transition hover:border-[#c9a45c] hover:bg-white active:scale-95"
          >
            ✕
          </button>
        </div>

        {/* Main Responsive Two-Column Cabinet Content */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto px-4 py-3 sm:grid-cols-[1.02fr_0.98fr] sm:gap-5 sm:px-6 sm:py-4">
          {/* Left Column: Vintage Turntable + Artwork + Song Info + Controls */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#c9a45c]/40 bg-gradient-to-br from-[#fffdf9]/90 via-[#fdf4eb]/85 to-[#f5e1ea]/75 p-3.5 shadow-inner sm:p-4">
            {/* Turntable & Artwork Display */}
            <div className="flex items-center justify-center gap-3 sm:gap-4">
              {/* Album Sleeve / Cover Medallion */}
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 border-[#c9a45c]/70 bg-gradient-to-br from-[#521e28] via-[#3d151c] to-[#2b0f13] shadow-[0_8px_20px_rgba(67,24,21,0.28)] sm:h-24 sm:w-24">
                {currentArtUrl ? (
                  <img
                    src={currentArtUrl}
                    alt={`${currentTrack?.title ?? "Album"} cover`}
                    onError={() => currentTrack && gramophone.setArtFailed(currentTrack.id)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center p-2 text-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#e3bf6e]/65 bg-[#6a2533]/60 text-lg text-[#f7dca0] sm:h-11 sm:w-11 sm:text-xl">
                      ♫
                    </div>
                    <span className="mt-1 font-serif-display text-[10px] tracking-wider text-[#f3dcb3]/85 italic">
                      {hasTracks ? "LP Record" : "Waiting"}
                    </span>
                  </div>
                )}
              </div>

              {/* Animated Vinyl Turntable Platter + Tonearm */}
              <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-[#c9a45c]/65 bg-gradient-to-br from-[#471c19] to-[#2e100e] p-1.5 shadow-[0_8px_20px_rgba(48,17,15,0.3)] sm:h-28 sm:w-28">
                {/* Spinning Vinyl Disc */}
                <div
                  className={`vinyl-spin relative flex h-full w-full items-center justify-center rounded-full border border-[#c9a45c]/55 shadow-md ${
                    isPlaying ? "vinyl-spin-playing" : ""
                  }`}
                  style={{
                    background:
                      "radial-gradient(circle at center, #782032 0 26%, #d9b36a 26.5% 28.5%, #161317 29% 46%, #29222b 47%, #141116 55%, #2b232d 65%, #141116 76%, #241d26 88%, #110e12 100%)",
                  }}
                >
                  <div className="pointer-events-none h-2.5 w-2.5 rounded-full border border-[#e5c374] bg-[#fff5e2]" />
                </div>

                {/* Pivoting Brass Tonearm */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1.5 right-1.5 h-16 w-2 origin-top transition-transform duration-500 ease-out"
                  style={{ transform: isPlaying ? "rotate(24deg)" : "rotate(-4deg)" }}
                >
                  <div className="mx-auto h-3 w-3 rounded-full border border-[#f5db95] bg-[#c9a45c] shadow-xs" />
                  <div className="mx-auto h-11 w-1 rounded-full bg-gradient-to-b from-[#e4be6c] to-[#a97e32]" />
                  <div className="mx-auto h-2.5 w-2 rounded-sm bg-[#dcd5cd]" />
                </div>
              </div>
            </div>

            {/* Song Title & Artist */}
            <div className="min-w-0 text-center">
              {currentTrack ? (
                <>
                  <h3 className="truncate font-serif-display text-lg font-bold text-[#4e1c26] sm:text-xl">
                    {currentTrack.title}
                  </h3>
                  {currentTrack.artist && (
                    <p className="truncate text-xs font-medium tracking-wide text-[#8c4f67] sm:text-sm">{currentTrack.artist}</p>
                  )}
                  {isLoading && !audioError && (
                    <p role="status" className="mt-1 text-[11px] font-medium tracking-wide text-[#8d5c2a]">
                      Preparing audio…
                    </p>
                  )}
                </>
              ) : (
                <>
                  <h3 className="font-serif-display text-base font-bold text-[#5a2431] italic sm:text-lg">
                    {musicConfig.emptyTitle}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#8d5f75] italic">{musicConfig.emptySubtitle}</p>
                </>
              )}
              {audioError && (
                <p role="status" className="mt-1.5 rounded-lg border border-[#c96a7e]/45 bg-[#fff0f3] px-2.5 py-1 text-[11px] font-medium text-[#8d2c43]">
                  {audioError}
                </p>
              )}
            </div>

            {/* Seekable Progress Scrubber */}
            <div className="space-y-1">
              <div className="relative flex items-center">
                <input
                  type="range"
                  aria-label="Seek song position"
                  disabled={!hasTracks || effectiveDuration <= 0}
                  min={0}
                  max={maxSlider}
                  step={0.1}
                  value={Math.min(elapsed, maxSlider)}
                  onPointerDown={() => gramophone.setSeeking(true)}
                  onPointerUp={() => gramophone.setSeeking(false)}
                  onChange={(e) => gramophone.seek(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[#e6d1c2] accent-[#782032] disabled:cursor-not-allowed disabled:opacity-45"
                  style={{
                    background: `linear-gradient(to right, #782032 ${progressPct}%, #e5d2c4 ${progressPct}%)`,
                  }}
                />
              </div>
              <div className="flex justify-between text-[11px] font-medium tabular-nums text-[#84596f]">
                <span>{formatDuration(Math.min(elapsed, maxSlider))}</span>
                <span>{currentTrack ? formatDuration(effectiveDuration || currentTrack.duration) : "0:00"}</span>
              </div>
            </div>

            {/* Transport & Volume Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              {/* Prev / Play-Pause / Stop / Next */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={tracks.length <= 1}
                  onClick={() => {
                    audio.playSfx("uiClick");
                    gramophone.prevTrack();
                  }}
                  aria-label="Previous song"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#c9a45c]/65 bg-[#fffaf3] text-sm text-[#57202b] shadow-xs transition hover:border-[#c9a45c] hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ⏮
                </button>
                <button
                  type="button"
                  disabled={!hasTracks}
                  onClick={() => {
                    audio.playSfx("uiClick");
                    gramophone.togglePlayPause();
                  }}
                  aria-label={isPlaying ? "Pause music" : "Play music"}
                  className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#e3c072] bg-gradient-to-br from-[#7e2236] via-[#681a2b] to-[#4e1320] text-base text-[#fff5e2] shadow-[0_6px_18px_rgba(94,25,40,0.38)] transition hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 ${
                    isLoading ? "animate-pulse" : ""
                  }`}
                >
                  {isPlaying ? "❚❚" : "▶"}
                </button>
                <button
                  type="button"
                  disabled={!hasTracks || (!isPlaying && !isPaused && elapsed <= 0 && !isLoading)}
                  onClick={() => {
                    audio.playSfx("uiClick");
                    gramophone.stopTrack();
                  }}
                  aria-label="Stop music"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#c9a45c]/65 bg-[#fffaf3] text-xs text-[#57202b] shadow-xs transition hover:border-[#c9a45c] hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ■
                </button>
                <button
                  type="button"
                  disabled={tracks.length <= 1}
                  onClick={() => {
                    audio.playSfx("uiClick");
                    gramophone.nextTrack();
                  }}
                  aria-label="Next song"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#c9a45c]/65 bg-[#fffaf3] text-sm text-[#57202b] shadow-xs transition hover:border-[#c9a45c] hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ⏭
                </button>
              </div>

              {/* Volume Control */}
              <div className="flex items-center gap-1.5 rounded-full border border-[#c9a45c]/45 bg-[#fffaf4]/90 px-2.5 py-1">
                <button
                  type="button"
                  onClick={() => {
                    audio.playSfx("uiClick");
                    gramophone.toggleMuted();
                  }}
                  aria-label={muted ? "Unmute music player" : "Mute music player"}
                  className="cursor-pointer text-xs text-[#6a2736]"
                >
                  {muted || volume === 0 ? "🔇" : "🔊"}
                </button>
                <input
                  type="range"
                  aria-label="Music player volume"
                  min={0}
                  max={1}
                  step={0.01}
                  value={muted ? 0 : volume}
                  onChange={(e) => gramophone.setVolume(Number(e.target.value))}
                  className="h-1.5 w-16 cursor-pointer accent-[#782032] sm:w-20"
                />
              </div>
            </div>
          </div>

          {/* Right Column: Favorite Playlist or Empty State */}
          <div className="flex min-h-[160px] flex-col overflow-hidden rounded-2xl border border-[#c9a45c]/40 bg-[#fffbf5]/80 p-3 sm:p-4">
            <div className="mb-2 flex items-center justify-between border-b border-[#c9a45c]/30 pb-1.5">
              <span className="text-[11px] font-semibold tracking-[0.15em] text-[#8d5c2a] uppercase">
                Favorite Playlist
              </span>
              <span className="text-[11px] font-medium text-[#91667c]">
                {tracks.length} {tracks.length === 1 ? "song" : "songs"}
              </span>
            </div>

            {hasTracks ? (
              <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
                {tracks.map((track, idx) => {
                  const active = idx === safeIndex;
                  const thumbUrl = g.artFailedId !== track.id ? resolveMusicAssetUrl(track.artwork) : null;
                  return (
                    <li key={track.id}>
                      <button
                        type="button"
                        onClick={() => {
                          audio.playSfx("uiClick");
                          gramophone.selectTrack(idx);
                        }}
                        className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition ${
                          active
                            ? "border-[#c9a45c] bg-gradient-to-r from-[#f8e7ee] via-[#f7eef7] to-[#fff7ea] shadow-xs"
                            : "border-transparent bg-white/60 hover:border-[#c9a45c]/45 hover:bg-white"
                        }`}
                      >
                        <span className="w-5 shrink-0 text-center text-xs font-semibold tabular-nums text-[#8e5c72]">
                          {active && isPlaying ? "♪" : `${idx + 1}.`}
                        </span>

                        <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#c9a45c]/50 bg-[#521e28] text-xs text-[#f5d897]">
                          {thumbUrl ? (
                            <img
                              src={thumbUrl}
                              alt=""
                              onError={() => gramophone.setArtFailed(track.id)}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            "♫"
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className={`truncate text-xs font-semibold sm:text-sm ${active ? "text-[#681a2b]" : "text-[#4c242e]"}`}>
                            {track.title}
                          </p>
                          {track.artist && <p className="truncate text-[11px] text-[#8d6175]">{track.artist}</p>}
                        </div>

                        {track.duration !== undefined && (
                          <span className="shrink-0 text-[11px] tabular-nums text-[#956b7f]">
                            {formatDuration(track.duration)}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[#c9a45c]/55 bg-gradient-to-b from-[#fffaf2] to-[#f8ebf1]/70 px-4 py-5 text-center">
                <div className="mb-2.5 flex h-12 w-12 items-center justify-center rounded-full border border-[#c9a45c]/65 bg-gradient-to-br from-[#681d2d] to-[#43151c] text-xl text-[#f7db98] shadow-sm">
                  ♫
                </div>
                <p className="font-serif-display text-lg font-bold text-[#5b212d] italic sm:text-xl">
                  {musicConfig.emptyTitle}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#865970] sm:text-sm">
                  {musicConfig.emptySubtitle}
                </p>
                <p className="mt-3 text-[10px] tracking-wide text-[#9f7d8f]">
                  Add audio files in <code>public/music/</code> & register in <code>src/config/musicConfig.ts</code>
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Subtle footer keyboard cue */}
        <div className="flex shrink-0 items-center justify-center border-t border-[#c9a45c]/25 px-4 py-1.5 text-[11px] text-[#946b7f]">
          Press <span className="mx-1 font-semibold text-[#6b2337]">Esc</span> or click <span className="mx-1 font-semibold text-[#6b2337]">✕</span> to return to the gallery
        </div>
      </div>
    </div>
  );
}
