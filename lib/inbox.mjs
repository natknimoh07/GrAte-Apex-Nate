// Crashes and reported questions in one list. The reports stay as they are: who has each one and how far
// it is are Nate's own notes (nateInbox/{id} in grate-apex-8).
import { createHash } from 'node:crypto';
import { findDocs, saveOwn, saveOwnMany } from './google.mjs';
import { crashes } from './health.mjs';
import { keep } from './keep.mjs';

export const OWNERS = ['OrigiNAte', 'Pernell', 'Claude'];
export const STATUSES = ['new', 'doing', 'fixed'];
const DAY = 86_400_000;
const REASONS = { 'wrong-answer': 'The marked answer is wrong', typo: 'Typo or spelling mistake', unclear: 'Unclear or confusing', options: 'Problem with the options', other: 'Something else' };

/** A learner's note without anything that could say who wrote it. */
export const cleanNote = (note) => String(note ?? '').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]').replace(/(^|\s)@\w+/g, '$1[name]').replace(/\+?\d[\d\s-]{7,}\d/g, '[number]').trim().slice(0, 300);
const print = (text) => createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16);

export function inboxFrom({ crashList, reports, notes }) {
  const marked = new Map(notes.map((note) => [note.id, note]));
  const items = crashList.filter((crash) => /^[a-f0-9]{16}$/.test(crash.id)).map((crash) => ({
    id: `c_${crash.id}`, kind: 'crash', title: crash.message, place: crash.page, count: crash.count ?? 1, firstAt: crash.firstAt ?? null, lastAt: crash.lastAt ?? null, release: crash.firstRelease ?? null,
    devices: Object.entries(crash.devices ?? {}).sort((a, b) => b[1] - a[1]).map(([name]) => name),
  }));
  const questions = new Map();
  for (const report of reports) {
    const key = report.qkey ?? report.qid;
    if (!key) continue;
    const item = questions.get(key) ?? { id: `q_${print(key)}`, kind: 'question', title: report.text || report.qid, place: report.where ?? '', count: 0, firstAt: null, lastAt: null, reasons: new Map(), notes: [] };
    item.count += 1;
    item.firstAt = Math.min(item.firstAt ?? Infinity, report.createdAt ?? Infinity);
    item.lastAt = Math.max(item.lastAt ?? 0, report.createdAt ?? 0);
    const reason = REASONS[report.reason] ?? REASONS.other;
    item.reasons.set(reason, (item.reasons.get(reason) ?? 0) + 1);
    if (cleanNote(report.note)) item.notes.push(cleanNote(report.note));
    questions.set(key, item);
  }
  for (const item of questions.values()) items.push({ ...item, firstAt: Number.isFinite(item.firstAt) ? item.firstAt : null, reasons: [...item.reasons].map(([name, count]) => ({ name, count })) });
  return items.map((item) => {
    const note = marked.get(item.id);
    const status = STATUSES.includes(note?.status) ? note.status : 'new';
    // Phones keep the old version for a while after a fix, so only a crash a day later counts as back.
    const back = status === 'fixed' && (item.lastAt ?? 0) > (note.at ?? 0) + (item.kind === 'crash' ? DAY : 0);
    return { ...item, status: back ? 'new' : status, back, owner: OWNERS.includes(note?.owner) ? note.owner : null };
  }).sort((a, b) => (b.lastAt ?? 0) - (a.lastAt ?? 0));
}

const LIMIT = 300;
export const inbox = keep(3 * 60_000, async (now) => {
  const [seen, reports, notes] = await Promise.all([crashes(), findDocs('questionReports', { equals: ['status', 'open'], limit: LIMIT }), findDocs('nateInbox', { limit: 1000 })]);
  return { updatedAt: now, owners: OWNERS, complete: reports.length < LIMIT, items: inboxFrom({ crashList: seen.list, reports, notes }) };
});

const ID = /^[cq]_[a-f0-9]{16}$/;
const MOST = 500; // Firestore takes at most 500 changes at once.
/**
 * Checks and saves who has an item and how far it is, or how far many items are ({ ids, status }: who has each
 * one stays as it is). Returns an error to show, or null.
 */
export async function mark(body, now = Date.now(), options) {
  if (Array.isArray(body?.ids)) {
    const ids = [...new Set(body.ids)];
    if (!ids.length || ids.length > MOST || !ids.every((id) => typeof id === 'string' && ID.test(id)) || !STATUSES.includes(body.status)) return 'That change isn’t allowed.';
    await saveOwnMany(ids.map((id) => `nateInbox/${id}`), { status: body.status, at: now }, options);
    inbox.forget();
    return null;
  }
  const { id, owner = null, status } = body ?? {};
  if (!ID.test(id ?? '') || !STATUSES.includes(status) || (owner !== null && !OWNERS.includes(owner))) return 'That change isn’t allowed.';
  await saveOwn(`nateInbox/${id}`, { owner, status, at: now });
  inbox.forget();
  return null;
}
