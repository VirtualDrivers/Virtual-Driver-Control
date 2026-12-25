import { create } from 'zustand'
import { getActiveLocale, resolveLocale, setActiveLocale, translate } from '@shared/i18n'
import type { Locale, LocalePreference, MessageKey } from '@shared/i18n'

export type { Locale, LocalePreference, MessageKey }
export { t } from '@shared/i18n'

interface LocaleState {
  locale: Locale
}

/**
 * Locale store. Components subscribe through the useT() hook so a language
 * switch re-renders the whole UI; non-React code calls the shared t() helper.
 */
export const useLocaleStore = create<LocaleState>(() => ({ locale: getActiveLocale() }))

export function setLocale(locale: Locale): void {
  setActiveLocale(locale)
  document.documentElement.lang = locale
  if (useLocaleStore.getState().locale !== locale) useLocaleStore.setState({ locale })
}

/** Applies the stored preference (which may be "system" - follow Windows). */
export function applyLocalePreference(preference: LocalePreference | undefined, systemLocale: string): Locale {
  const locale = resolveLocale(preference, systemLocale)
  setLocale(locale)
  return locale
}

/** Translation function bound to the active language; re-renders on change. */
export function useT(): (key: MessageKey, params?: Record<string, string | number>) => string {
  const locale = useLocaleStore((s) => s.locale)
  return (key, params) => translate(locale, key, params)
}
