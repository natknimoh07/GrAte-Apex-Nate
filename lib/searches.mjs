// Searches in the app that found nothing. The main app keeps a word only once it was searched 3 times.
import { readDoc } from './google.mjs';
import { keep } from './keep.mjs';

export function topMisses(months) {
  const all = new Map();
  for (const month of months) for (const [key, row] of Object.entries(month?.searches ?? {})) {
    const before = all.get(key) ?? { text: null, count: 0 };
    all.set(key, { text: row.text ?? before.text, count: before.count + (row.n ?? 0) });
  }
  return [...all.values()].filter((row) => row.text).sort((a, b) => b.count - a.count).slice(0, 15);
}
export const misses = keep(30 * 60_000, async (now) => {
  const month = new Date(now).toISOString().slice(0, 7);
  const before = new Date(Date.parse(`${month}-01T00:00:00Z`) - 86_400_000).toISOString().slice(0, 7);
  return { list: topMisses(await Promise.all([month, before].map((name) => readDoc(`searchMisses/${name}`)))) };
});
