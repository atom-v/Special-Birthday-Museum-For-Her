/**
 * Centralized playlist configuration for the Vintage Gramophone Music Player.
 *
 * Audio files in `public/music/` are referenced via public root URLs (`/music/...`) and
 * optional artwork in `public/album-art/` via `/album-art/...`.
 */

export interface MusicTrack {
  id: string;
  title: string;
  artist?: string;
  /** Public path under `public/` (e.g. "/music/song.mp3") or full URL. */
  audioUrl: string;
  /** Optional public path under `public/` (e.g. "/album-art/cover.jpg") or full URL. */
  artwork?: string;
  /** Optional fallback duration string (e.g. "3:45") or seconds shown before audio metadata loads. */
  duration?: string | number;
}

export const musicConfig = {
  heading: "Curated Lounge Playlist",
  emptyTitle: "Your favorite songs will be here soon.",
  emptySubtitle: "Some melodies are waiting to become memories.",
  tracks: [
    {
      id: "sample-track-1",
      title: "Sample Melody 1",
      audioUrl: "/music/sample-track-1.mp3",
      duration: 12,
    },
    {
      id: "sample-track-2",
      title: "Sample Melody 2",
      audioUrl: "/music/sample-track-2.mp3",
      duration: 12,
    },
    {
      id: "sample-track-3",
      title: "Sample Melody 3",
      audioUrl: "/music/sample-track-3.mp3",
      duration: 12,
    },
  ] as MusicTrack[],
};

/** Resolve public-relative media URLs safely for dev, preview, singlefile, and production deploys. */
export function resolveMusicAssetUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (/^(https?:|data:|blob:)/i.test(trimmed)) return trimmed;
  const cleaned = trimmed.replace(/^\/+/, "");
  return encodeURI(cleaned).replace(/#/g, "%23").replace(/\?/g, "%3F");
}

/** Format duration cleanly from seconds or optional metadata string/number. */
export function formatDuration(seconds: number | string | undefined): string {
  if (typeof seconds === "string") return seconds.trim() || "0:00";
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0) return "0:00";
  const whole = Math.floor(seconds);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}
