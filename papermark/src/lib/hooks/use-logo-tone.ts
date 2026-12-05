"use client";

/**
 * @file src/lib/hooks/use-logo-tone.ts
 * @description Clone fold of upstream
 * `ee/features/branding/lib/use-logo-tone` (absent from the open-source
 * checkout — consumed by the Notion-preset logo chip in `DataroomNav`).
 * Measures a logo image's averaged pixel luminance on a canvas and reports
 * whether the mark is light or dark, so the chip can pick a contrasting
 * background (dark logo → white box, light logo → black box).
 *
 * The display `<img>` doubles as the analysis source: `crossOrigin` keeps the
 * canvas read untainted and the `onLoad` hook reuses this single decode
 * instead of fetching a second `Image()` over the wire. When the image host
 * disallows CORS the canvas read throws and the tone stays `"dark"`
 * (white chip) — the same graceful default the upstream applies while loading.
 */
import { useCallback, useRef, useState } from "react";
import type { CSSProperties, MouseEvent as ReactMouseEvent, ReactNode, SyntheticEvent } from "react";

export type LogoTone = "light" | "dark";

export interface UseLogoToneResult {
  /** `"light"` when the averaged logo pixels are bright (render a dark box). */
  tone: LogoTone;
  /** Spread onto the display `<img>` — wires the ref + onLoad analysis. */
  imgProps: {
    ref: (node: HTMLImageElement | null) => void;
    onLoad: (event: SyntheticEvent<HTMLImageElement>) => void;
    style?: CSSProperties;
    "data-logo-tone": LogoTone;
    "aria-hidden": true | undefined;
    draggable: false;
    onClick: (event: ReactMouseEvent<HTMLImageElement>) => void;
  };
}

/** Luminance threshold (0–255) separating light marks from dark ones. */
const LIGHT_TONE_LUMINANCE_THRESHOLD = 200;

/** Minimum painted pixel area before a sample is trusted. */
const MIN_SAMPLED_PIXELS = 16;

function measureTone(image: HTMLImageElement): LogoTone {
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  if (width === 0 || height === 0) return "dark";

  const canvas = document.createElement("canvas");
  // Downscale to a small sampling grid — average color is all we need and it
  // keeps the pixel read cheap for large uploads.
  const sampleSize = 32;
  canvas.width = sampleSize;
  canvas.height = sampleSize;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return "dark";

  context.drawImage(image, 0, 0, sampleSize, sampleSize);
  let data: Uint8ClampedArray;
  try {
    data = context.getImageData(0, 0, sampleSize, sampleSize).data;
  } catch {
    // Tainted canvas (host without CORS headers) — keep the safe default.
    return "dark";
  }

  let total = 0;
  let sampled = 0;
  for (let index = 0; index < data.length; index += 4) {
    const alpha = data[index + 3]!;
    if (alpha < 16) continue; // skip fully transparent padding
    const red = data[index]!;
    const green = data[index + 1]!;
    const blue = data[index + 2]!;
    // Rec. 709-relative luminance approximation.
    total += 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    sampled += 1;
  }

  if (sampled < MIN_SAMPLED_PIXELS) return "dark";
  return total / sampled >= LIGHT_TONE_LUMINANCE_THRESHOLD ? "light" : "dark";
}

/**
 * Tone hook for the Notion-preset logo chip. Defaults to `"dark"` (white
 * chip) so the chip is white before analysis completes — most logos are
 * designed for white backgrounds, which avoids a black flash on first load.
 */
export function useLogoTone(src: string): UseLogoToneResult {
  const [tone, setTone] = useState<LogoTone>("dark");
  const imageRef = useRef<HTMLImageElement | null>(null);

  const attachImage = useCallback((node: HTMLImageElement | null) => {
    imageRef.current = node;
  }, []);

  const handleLoad = useCallback((event: SyntheticEvent<HTMLImageElement>) => {
    const image = event.currentTarget;
    setTone(measureTone(image));
  }, []);

  // The chip renders the img as pure decoration — swallow interaction and
  // hide it from the a11y tree like upstream's aria-hidden img.
  const swallowInteraction = useCallback((event: ReactMouseEvent<HTMLImageElement>) => {
    event.preventDefault();
    event.stopPropagation();
  }, []);

  const ariaHidden: true | undefined = src ? undefined : true;

  return {
    tone,
    imgProps: {
      ref: attachImage,
      onLoad: handleLoad,
      "data-logo-tone": tone,
      "aria-hidden": ariaHidden,
      draggable: false,
      onClick: swallowInteraction,
    },
  };
}

/** Re-exported for consumers that need to annotate `ReactNode` slots. */
export type LogoToneNode = ReactNode;
