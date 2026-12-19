import { useSyncExternalStore } from 'react'

export type Language = 'tr' | 'en'
const storageKey = 'riskin.language'
function preferred(): Language {
  if (typeof window === 'undefined') return 'en'
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved === 'tr' || saved === 'en') return saved
  } catch {
    /* Private browsing can disable storage. */
  }
  return 'tr'
}
let current = preferred()
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
export function language() {
  return current
}
export function useLanguage() {
  return useSyncExternalStore(subscribe, language)
}
export function setLanguage(lang: Language) {
  current = lang
  if (typeof document !== 'undefined') document.documentElement.lang = lang
  try {
    localStorage.setItem(storageKey, lang)
  } catch {
    /* In-memory selection stays available. */
  }
  listeners.forEach((listener) => listener())
}
export function t(en: string, tr: string) {
  return current === 'tr' ? tr : en
}
