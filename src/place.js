// Which page is open: the part of the address after #, such as #usage/lessons. Also which part of each
// page was left open, so going back finds it as it was.
import { useSyncExternalStore } from 'react';

const listeners = new Set();
window.addEventListener('hashchange', () => listeners.forEach((listener) => listener()));
export const useHash = () => useSyncExternalStore((listener) => { listeners.add(listener); return () => listeners.delete(listener); }, () => location.hash.slice(1));

const chosen = new Map();
export const partOf = (page) => chosen.get(page);
export const keepPart = (page, part) => chosen.set(page, part);

/** Opens a page, on one of its parts if asked. */
export function go(page, part) {
  if (part) keepPart(page, part);
  location.hash = page;
}
export const goBack = (parent) => { if (history.length > 1 && cameFromHere) history.back(); else go(parent); };
let cameFromHere = false;
window.addEventListener('hashchange', () => { cameFromHere = true; });
