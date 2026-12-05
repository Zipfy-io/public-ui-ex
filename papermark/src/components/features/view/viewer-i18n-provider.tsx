/**
 * @file src/components/features/view/viewer-i18n-provider.tsx
 * @description Clone port of upstream `components/view/viewer-i18n-provider.tsx`
 * (pin `ed19717`). The `I18nextProvider` singleton folds to the dependency-free
 * viewer-i18n context (see `@/lib/viewer-i18n`) with the same props contract:
 * the locale comes from branding and bundles inline via page props.
 */
"use client";

import { useEffect, useMemo } from "react";

import {
  SUPPORTED_LOCALE_CODES,
  VIEWER_NAMESPACES,
  setViewerNamespaceBundle,
  ViewerI18nContext,
  asSupportedLocale,
  DEFAULT_LOCALE,
  type SupportedLocaleCode,
  type ViewerNamespace,
  type ViewerResourceBundle,
} from "@/lib/viewer-i18n";

export type ViewerI18nProviderProps = {
  /** Locale picked by the admin in branding (always one of SUPPORTED_LOCALE_CODES). */
  locale: SupportedLocaleCode;
  /**
   * Translation bundles inlined by the page layer so the first paint is
   * already translated. We only ever inline the one active locale.
   */
  resources: Partial<Record<ViewerNamespace, ViewerResourceBundle>>;
  children: React.ReactNode;
};

/**
 * Wraps the viewer tree in the i18n context so every child component can call
 * `useViewerTranslation()` without prop-drilling.
 *
 * Deliberately minimal — there is no visitor-side language switching, cookie
 * reading, or Accept-Language detection. Whatever locale the admin set on
 * the brand is the locale the page renders in.
 */
export function ViewerI18nProvider({
  locale,
  resources,
  children,
}: ViewerI18nProviderProps) {
  const resolvedLocale = useMemo(
    () =>
      (SUPPORTED_LOCALE_CODES as readonly string[]).includes(locale)
        ? locale
        : asSupportedLocale(locale) ?? DEFAULT_LOCALE,
    [locale],
  );

  // When the page re-renders with fresh resources (e.g. the visitor navigates
  // to a deeper route that ships more namespaces), merge them into the cached
  // dictionary so any newly-required key resolves instead of falling back to en.
  useEffect(() => {
    for (const ns of VIEWER_NAMESPACES) {
      setViewerNamespaceBundle(resolvedLocale, ns, resources[ns]);
    }
  }, [resources, resolvedLocale]);

  return (
    <ViewerI18nContext.Provider value={{ locale: resolvedLocale }}>
      {children}
    </ViewerI18nContext.Provider>
  );
}
