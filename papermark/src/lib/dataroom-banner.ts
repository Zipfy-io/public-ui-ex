/**
 * @file src/lib/dataroom-banner.ts
 * @description Clone fold of upstream
 * `ee/features/branding/lib/dataroom-banner` (absent from the open-source
 * checkout — consumed by `DataroomBannerMedia`, `DataroomNav`). Classifies a
 * saved banner URL into the media kind the viewer should render.
 */

export type DataroomBannerKind = "image" | "video" | "youtube" | "none";

export type ClassifiedDataroomBanner =
  | { kind: "none"; src: null; youtubeId: null }
  | { kind: "youtube"; src: string; youtubeId: string }
  | { kind: "video"; src: string; youtubeId: null }
  | { kind: "image"; src: string; youtubeId: null };

/** Media file extensions the viewer renders with a native `<video>` element. */
const VIDEO_EXTENSIONS = [".mp4", ".webm", ".mov", ".m4v", ".ogv"] as const;

/** YouTube URL shapes: watch, short, short-link and embed variants. */
const YOUTUBE_ID_PATTERN =
  /(?:youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?v=|shorts\/)|youtu\.be\/)([^?&#]+)/;

/**
 * Classify a dataroom banner URL. `"no-banner"` (and empty strings) classify
 * as `none` so the consumer hides the banner slot entirely.
 */
export function classifyDataroomBanner(
  src: string | null | undefined,
): ClassifiedDataroomBanner {
  const trimmed = src?.trim() ?? "";
  if (trimmed.length === 0 || trimmed === "no-banner") {
    return { kind: "none", src: null, youtubeId: null };
  }

  const youtubeMatch = trimmed.match(YOUTUBE_ID_PATTERN);
  if (youtubeMatch?.[1]) {
    return { kind: "youtube", src: trimmed, youtubeId: youtubeMatch[1] };
  }

  const lowerSrc = trimmed.toLowerCase();
  const isVideo = VIDEO_EXTENSIONS.some((extension) =>
    lowerSrc.split("?")[0].endsWith(extension),
  );
  if (isVideo) {
    return { kind: "video", src: trimmed, youtubeId: null };
  }

  return { kind: "image", src: trimmed, youtubeId: null };
}
