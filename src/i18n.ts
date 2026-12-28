// Two languages, chosen once at load: the saved choice, else the phone's.
// Texts stay next to their use as tr('español', 'English').
export type Lang = 'es' | 'en';
const KEY = 'genesis-lang';

function detect(): Lang {
  // Node (tests) and other non-browser contexts use Spanish, the source language.
  if (typeof window === 'undefined') return 'es';
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'es' || saved === 'en') return saved;
  } catch {
    // Private mode or blocked storage: fall back to the phone's language.
  }
  for (const value of navigator.languages ?? [navigator.language]) {
    const code = value?.toLowerCase() ?? '';
    if (code.startsWith('es')) return 'es';
    if (code.startsWith('en')) return 'en';
  }
  return 'en';
}

export const lang: Lang = detect();
export const locale = lang === 'es' ? 'es-ES' : 'en-US';
export const tr = (es: string, en: string) => (lang === 'es' ? es : en);

export function setLang(next: Lang) {
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Without storage the choice lasts only until reload.
  }
  location.reload();
}
