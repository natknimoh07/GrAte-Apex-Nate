// The chosen theme. GrAte Apex keeps it on the account; Nate keeps it in this browser.
import { useSyncExternalStore } from 'react';

const KEY = 'nate-theme';
const FIRST = { family: 'newer', id: 'system' };
const listeners = new Set();

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (['newer', 'legacy'].includes(saved?.family) && typeof saved.id === 'string') return { family: saved.family, id: saved.id };
  } catch { /* nothing saved, or storage is off */ }
  return FIRST;
}
let chosen = read();

export function chooseTheme(family, id) {
  chosen = { family, id };
  try { localStorage.setItem(KEY, JSON.stringify(chosen)); } catch { /* it still holds until the page closes */ }
  listeners.forEach((listener) => listener());
}
// Another tab changed it.
window.addEventListener('storage', (event) => { if (event.key === KEY) { chosen = read(); listeners.forEach((listener) => listener()); } });

const useChosen = () => useSyncExternalStore((listener) => { listeners.add(listener); return () => listeners.delete(listener); }, () => chosen);
export const useThemeChoice = useChosen;
export const useThemeFamilyPreference = () => useChosen().family;
export const useAppearancePreference = () => { const { family, id } = useChosen(); return family === 'newer' ? id : 'dark'; };
export const useLegacyThemePreference = () => { const { family, id } = useChosen(); return family === 'legacy' ? id : 'dark'; };
export const useFontSizePreference = () => 'default';
