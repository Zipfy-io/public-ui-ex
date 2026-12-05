import { Inter } from "next/font/google";

/**
 * Self-hosted Inter via `next/font/google` (zero remote CDN requests).
 * The generated CSS variable `--font-inter` is bound to `fontFamily.sans`
 * in `tailwind.config.ts`, mirroring upstream Papermark's Inter wiring
 * (`app/layout.tsx` renders Inter on `<body>`).
 */
const inter = Inter({
  display: "swap",
  subsets: ["latin"],
  variable: "--font-inter",
});

export interface GetFontVariablesInput {
  /** Extra class names appended after the font variable className. */
  additionalClassName?: string;
}

export interface GetFontVariablesOutput {
  /** Variable-mode font className for the RootLayout (`<html>`/`<body>`). */
  className: string;
  /** CSS variable reference for direct `font-family` usage. */
  interVariable: string;
}

export function getFontVariables(
  input?: GetFontVariablesInput,
): GetFontVariablesOutput {
  const className: string = input?.additionalClassName
    ? `${inter.variable} ${input.additionalClassName}`
    : inter.variable;

  return {
    className,
    interVariable: "var(--font-inter)",
  };
}
