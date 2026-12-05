/**
 * @file src/lib/dataroom-viewer-layout.ts
 * @description Clone fold of upstream `ee/features/branding/lib/dataroom-viewer-layout`
 * (absent from the sparse checkout). Narrowing helpers for the brand-driven
 * dataroom viewer presentation options the components read off the brand.
 */
export type DataroomCardLayout = "GRID" | "LIST" | "COMPACT";

export type DataroomViewerHeaderStyle = "SPLIT" | "NOTION" | "CLASSIC";

const CARD_LAYOUTS: readonly DataroomCardLayout[] = [
  "GRID",
  "LIST",
  "COMPACT",
];

const HEADER_STYLES: readonly DataroomViewerHeaderStyle[] = [
  "SPLIT",
  "NOTION",
  "CLASSIC",
];

/** Narrow an arbitrary brand-provided card layout, defaulting to `"LIST"`. */
export function asDataroomCardLayout(
  value: string | null | undefined,
): DataroomCardLayout {
  return value && (CARD_LAYOUTS as readonly string[]).includes(value)
    ? (value as DataroomCardLayout)
    : "LIST";
}

/** Narrow an arbitrary brand-provided header style, defaulting to `"CLASSIC"`. */
export function asDataroomViewerHeaderStyle(
  value: string | null | undefined,
): DataroomViewerHeaderStyle {
  return value && (HEADER_STYLES as readonly string[]).includes(value)
    ? (value as DataroomViewerHeaderStyle)
    : "CLASSIC";
}
