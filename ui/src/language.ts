import type { Language } from './i18n';

const STORAGE_KEY = 'nadaeq-ru-language';

export function loadLanguage(): Language {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    if (value === 'ru' || value === 'en') return value;
  } catch {
    // Storage may be unavailable in hardened or private WebView contexts.
  }

  const systemLanguage =
    typeof navigator !== 'undefined' ? navigator.language.toLowerCase() : 'en';
  return systemLanguage.startsWith('ru') ? 'ru' : 'en';
}

export function saveLanguage(language: Language): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // The current selection still applies for this session.
  }
}
