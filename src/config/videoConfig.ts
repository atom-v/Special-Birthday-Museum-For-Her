/**
 * Showcase video configuration.
 * Put the primary video at `public/assets/video/sample-video.mp4` (H.264/AAC).
 * `mobileSrc` provides an optional fast-start compressed mobile source with automatic fallback to `src`.
 */
export const videoConfig = {
  src: "assets/video/sample-video.mp4",
  mobileSrc: "assets/video/sample-video-mobile.mp4",
  poster: "assets/video/sample-video-poster.jpg",
  title: "Celebration Demo Video",
  missingHelp: "public/assets/video/sample-video.mp4",
} as const;
