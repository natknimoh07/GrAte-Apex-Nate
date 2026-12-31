// What each feature is worth and what the app costs to run. Owner only.
import { people, usage } from './analytics.mjs';
import { COUNTING_SINCE } from './features.mjs';
import { readDoc, saveOwn, SetupError } from './google.mjs';

export const WAIT_DAYS = 28;
const DAY = 86_400_000;
export const daysCounted = (now) => Math.max(0, Math.floor((now - Date.parse(`${COUNTING_SINCE}T00:00:00Z`)) / DAY));

/** 40 points for how many use it, 30 for how often, 30 for coming back on other days; each against the best feature. */
export function scores(features) {
  const list = (features ?? []).filter((item) => item.learners && !item.place);
  const best = (key) => Math.max(...list.map((item) => item[key]), 0) || 1;
  const top = { share: best('share'), opensEach: best('opensEach'), daysEach: best('daysEach') };
  return list.map((item) => {
    const parts = { reach: Math.round((item.share / top.share) * 40), often: Math.round((item.opensEach / top.opensEach) * 30), back: Math.round((item.daysEach / top.daysEach) * 30) };
    return { id: item.id, name: item.name, learners: item.learners, score: parts.reach + parts.often + parts.back, ...parts };
  }).sort((a, b) => b.score - a.score);
}

export function cleanBills(items) {
  if (!Array.isArray(items) || items.length > 30) return null;
  const out = [];
  for (const item of items) {
    const name = String(item?.name ?? '').trim().slice(0, 60);
    const amount = Math.round(Number(item?.amount) * 100) / 100;
    if (!name || !Number.isFinite(amount) || amount < 0 || amount > 1_000_000) return null;
    out.push({ name, amount });
  }
  return out;
}

const settle = async (work) => { try { return { data: await work }; } catch (error) { return { error: error instanceof SetupError ? error.message : 'No answer just now.' }; } };
export async function worthPage(now = Date.now()) {
  const counted = daysCounted(now);
  const ready = counted >= WAIT_DAYS;
  const [who, use, bills] = await Promise.all([settle(people()), ready ? settle(usage()) : null, settle(readDoc('nate/bills'))]);
  return { counted, wait: WAIT_DAYS, readyOn: Date.parse(`${COUNTING_SINCE}T00:00:00Z`) + WAIT_DAYS * DAY, scores: use?.data ? scores(use.data.features) : null, scoreError: use?.error ?? null, people: who, bills: bills.error ? bills : { data: bills.data?.items ?? [] } };
}

export async function saveBills(items, now = Date.now()) {
  const clean = cleanBills(items);
  if (!clean) return 'Each bill needs a name and an amount.';
  await saveOwn('nate/bills', { items: clean, updatedAt: now });
  return null;
}
