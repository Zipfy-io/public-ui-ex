/**
 * @file src/lib/viewer-i18n.ts
 * @description Clone fold of upstream `lib/i18n/{locales,viewer-i18n,viewer-page-props}.ts`
 * (pin `ed19717`). `react-i18next` is not in the clone dependency set, so the
 * viewer i18n runtime is a dependency-free context + dictionary lookup with the
 * same surface: per-locale singleton bundles, `{{var}}` interpolation, English
 * fallbacks via the call-site default text, and `ViewerI18nPageProps`-shaped
 * page props (`{ i18n: { locale, resources } }`).
 */
import { createContext, useContext } from "react";

/* -------------------------------------------------------------------------- */
/* Locales & namespaces (upstream `lib/i18n/locales.ts` surface)                */
/* -------------------------------------------------------------------------- */

export const SUPPORTED_LOCALE_CODES = [
  "en",
  "de",
  "fr",
  "es",
  "it",
  "nl",
  "pt-BR",
  "ja",
] as const;

export type SupportedLocaleCode = (typeof SUPPORTED_LOCALE_CODES)[number];

export const DEFAULT_LOCALE: SupportedLocaleCode = "en";

export const VIEWER_NAMESPACES = [
  "viewer",
  "dataroom",
  "access-form",
] as const;

export type ViewerNamespace = (typeof VIEWER_NAMESPACES)[number];

/** Narrow an arbitrary brand-provided language tag to a supported locale. */
export function asSupportedLocale(
  value: string | null | undefined,
): SupportedLocaleCode | null {
  if (!value) return null;
  return (SUPPORTED_LOCALE_CODES as readonly string[]).includes(value)
    ? (value as SupportedLocaleCode)
    : null;
}

/* -------------------------------------------------------------------------- */
/* Dictionary store (per-locale singleton, upstream instance-cache fold)       */
/* -------------------------------------------------------------------------- */

export type ViewerResourceBundle = Record<string, unknown>;

const viewerDictionaries = new Map<
  SupportedLocaleCode,
  Partial<Record<ViewerNamespace, ViewerResourceBundle>>
>();

/** Merge page-provided bundles into the cached locale dictionary. */
export function setViewerNamespaceBundle(
  locale: SupportedLocaleCode,
  namespace: ViewerNamespace,
  bundle: ViewerResourceBundle | null | undefined,
): void {
  if (!bundle) return;
  const cached = viewerDictionaries.get(locale) ?? {};
  const existing = cached[namespace] ?? {};
  cached[namespace] = { ...existing, ...bundle };
  viewerDictionaries.set(locale, cached);
}

/** Read the cached dictionary snapshot for a locale (server + client safe). */
export function getViewerDictionary(
  locale: SupportedLocaleCode,
  namespace: ViewerNamespace,
): ViewerResourceBundle {
  return viewerDictionaries.get(locale)?.[namespace] ?? {};
}

/* -------------------------------------------------------------------------- */
/* Translation runtime                                                         */
/* -------------------------------------------------------------------------- */

/** `{{name}}` interpolation, mirroring i18next's default interpolation syntax. */
function interpolate(template: string, vars: Record<string, unknown>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match,
  );
}

/** Dot-path lookup into a nested namespace bundle. */
function lookup(
  bundle: ViewerResourceBundle,
  key: string,
): string | undefined {
  let node: unknown = bundle;
  for (const segment of key.split(".")) {
    if (node === null || typeof node !== "object") return undefined;
    node = (node as Record<string, unknown>)[segment];
  }
  return typeof node === "string" ? node : undefined;
}

export type ViewerTranslateOptions = { vars?: Record<string, unknown> };

/**
 * Translate a namespaced key: cached bundle → call-site English fallback →
 * `{{var}}` interpolation. The `t(key, fallback)` call-shape matches the
 * upstream `useTranslation(ns)` usage so ported components stay verbatim.
 */
export function translateViewerKey(
  locale: SupportedLocaleCode,
  namespace: ViewerNamespace,
  key: string,
  fallback?: string,
  options?: ViewerTranslateOptions,
): string {
  const bundled = lookup(getViewerDictionary(locale, namespace), key);
  const template = bundled ?? fallback ?? key;
  return interpolate(template, options?.vars ?? {});
}

/* -------------------------------------------------------------------------- */
/* React context                                                               */
/* -------------------------------------------------------------------------- */

export interface ViewerI18nContextValue {
  locale: SupportedLocaleCode;
}

/**
 * Provider context — `null` outside a viewer page, where translation falls
 * back to the English default locale (mirrors i18next's `fallbackLng`).
 */
export const ViewerI18nContext = createContext<ViewerI18nContextValue | null>(
  null,
);

/**
 * Viewer-side replacement for upstream `useTranslation(namespace)` — returns a
 * `t` bound to the active (or default) locale and the requested namespace.
 */
export function useViewerTranslation(namespace: ViewerNamespace): {
  t: (
    key: string,
    fallback?: string,
    options?: ViewerTranslateOptions,
  ) => string;
  locale: SupportedLocaleCode;
} {
  const context = useContext(ViewerI18nContext);
  const locale = context?.locale ?? DEFAULT_LOCALE;
  return {
    t: (key, fallback, options) =>
      translateViewerKey(locale, namespace, key, fallback, options),
    locale,
  };
}

/* -------------------------------------------------------------------------- */
/* Page props (upstream `lib/i18n/viewer-page-props.ts` surface)               */
/* -------------------------------------------------------------------------- */

export type ViewerI18nPageProps = {
  i18n: {
    locale: SupportedLocaleCode;
    resources: Partial<Record<ViewerNamespace, ViewerResourceBundle>>;
  };
};
