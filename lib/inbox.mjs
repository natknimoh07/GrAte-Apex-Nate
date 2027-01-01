// Crashes and reported questions in one list. Who has each one and how far it is are Nate's own notes
// (nateInbox/{id} in grate-apex-8). Marking a question fixed also closes its reports in GrAte Apex, the way its
// own Reported questions page does, and keeps what the list needs to go on showing it.
import { createHash } from 'node:crypto';
import { findDocs, readDocs, saveAll } from './google.mjs';
import { crashes } from './health.mjs';
import { keep } from './keep.mjs';

export const OWNERS = ['OrigiNAte', 'Pernell', 'Claude'];
export const STATUSES = ['new', 'doing', 'fixed'];
const DAY = 86_400_000;
const REASONS = { 'wrong-answer': 'The marked answer is wrong', typo: 'Typo or spelling mistake', unclear: 'Unclear or confusing', options: 'Problem with the options', other: 'Something else' };

/** A learner's note without anything that could say who wrote it. */
export const cleanNote = (note) => String(note ?? '').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]').replace(/(^|\s)@\w+/g, '$1[name]').replace(/\+?\d[\d\s-]{7,}\d/g, '[number]').trim().slice(0, 300);
const print = (text) => createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16);

/** The open reports, one item for each question. `reportIds` and `qkey` stay on the server. */
function questionsFrom(reports) {
  const questions = new Map();
  for (const report of reports) {
    const key = report.qkey ?? report.qid;
    if (!key) continue;
    const item = questions.get(key) ?? { id: `q_${print(key)}`, kind: 'question', title: report.text || report.qid, place: report.where ?? '', count: 0, firstAt: null, lastAt: null, reasons: new Map(), notes: [], reportIds: [], qkey: report.qkey ?? null };
    item.count += 1;
    item.reportIds.push(report.id);
    item.firstAt = Math.min(item.firstAt ?? Infinity, report.createdAt ?? Infinity);
    item.lastAt = Math.max(item.lastAt ?? 0, report.createdAt ?? 0);
    const reason = REASONS[report.reason] ?? REASONS.other;
    item.reasons.set(reason, (item.reasons.get(reason) ?? 0) + 1);
    if (cleanNote(report.note)) item.notes.push(cleanNote(report.note));
    questions.set(key, item);
  }
  return [...questions.values()].map((item) => ({ ...item, firstAt: Number.isFinite(item.firstAt) ? item.firstAt : null, reasons: [...item.reasons].map(([name, count]) => ({ name, count })) }));
}

export function inboxFrom({ crashList, reports, notes }) {
  const marked = new Map(notes.map((note) => [note.id, note]));
  const items = crashList.filter((crash) => /^[a-f0-9]{16}$/.test(crash.id)).map((crash) => ({
    id: `c_${crash.id}`, kind: 'crash', title: crash.message, place: crash.page, count: crash.count ?? 1, firstAt: crash.firstAt ?? null, lastAt: crash.lastAt ?? null, release: crash.firstRelease ?? null,
    devices: Object.entries(crash.devices ?? {}).sort((a, b) => b[1] - a[1]).map(([name]) => name),
  }));
  const questions = questionsFrom(reports);
  items.push(...questions.map(({ reportIds, qkey, ...item }) => item));
  // Fixed ones have no open reports any more: shown from what was kept when they were closed.
  const open = new Set(questions.map((item) => item.id));
  for (const note of notes) if (note.status === 'fixed' && note.kept && !open.has(note.id)) items.push({ reasons: [], ...note.kept, id: note.id, kind: 'question', notes: [], closed: true });
  return items.map((item) => {
    const note = marked.get(item.id);
    const status = STATUSES.includes(note?.status) ? note.status : 'new';
    // Phones keep the old version for a while after a fix, so only a crash a day later counts as back.
    const back = status === 'fixed' && (item.lastAt ?? 0) > (note.at ?? 0) + (item.kind === 'crash' ? DAY : 0);
    return { ...item, status: back ? 'new' : status, back, stillOpen: item.kind === 'question' && status === 'fixed' && !back && !item.closed, owner: OWNERS.includes(note?.owner) ? note.owner : null };
  }).sort((a, b) => (b.lastAt ?? 0) - (a.lastAt ?? 0));
}

const LIMIT = 300;
const openReports = (options) => findDocs('questionReports', { ...options, equals: ['status', 'open'], limit: LIMIT });
export const inbox = keep(3 * 60_000, async (now) => {
  const [seen, reports, notes] = await Promise.all([crashes(), openReports(), findDocs('nateInbox', { newestBy: 'at', limit: 1000 })]);
  return { updatedAt: now, owners: OWNERS, complete: reports.length < LIMIT, items: inboxFrom({ crashList: seen.list, reports, notes }) };
});

const ID = /^[cq]_[a-f0-9]{16}$/;
const MOST = 400;
const pathOf = (id) => `nateInbox/${id}`;
const flagOf = (qkey) => `questionFlags/${qkey}`;

/**
 * Checks and saves who has an item and how far it is ({ id, owner, status }), or how far many items are
 * ({ ids, status }: who has each one stays). Returns an error to show, or null.
 */
export async function mark(body, now = Date.now(), options) {
  const many = Array.isArray(body?.ids);
  const ids = many ? [...new Set(body.ids)] : [body?.id];
  const { status, owner = null } = body ?? {};
  if (!ids.length || ids.length > MOST || !ids.every((id) => typeof id === 'string' && ID.test(id)) || !STATUSES.includes(status) || (!many && owner !== null && !OWNERS.includes(owner))) return 'That change isn’t allowed.';
  const before = await readDocs(ids.map(pathOf), options);
  const change = status === 'fixed' ? await closing(ids, before, options) : await reopening(ids, before, options);
  const groups = ids.map((id) => {
    const { note = {}, others = [] } = change.get(id) ?? {};
    return [{ path: pathOf(id), data: { status, at: now, ...(many ? {} : { owner }), ...note } }, ...others];
  });
  try { await saveAll(groups, options); } catch (error) {
    if (error.saved) return `Only ${error.saved} of ${ids.length} were saved. Refresh the page and try the rest again.`;
    throw error;
  } finally { inbox.forget(); }
  return null;
}

/** Fixed: the question's open reports are closed, and its “Being checked” note is cleared, as GrAte Apex does it. */
async function closing(ids, before, options) {
  const change = new Map();
  if (!ids.some((id) => id.startsWith('q_'))) return change;
  const open = new Map(questionsFrom(await openReports(options)).map((item) => [item.id, item]));
  const found = ids.map((id) => open.get(id)).filter(Boolean);
  const flags = await readDocs(found.filter((item) => item.qkey).map((item) => flagOf(item.qkey)), options);
  for (const { id, qkey, reportIds, title, place, count, firstAt, lastAt, reasons } of found) {
    // Reported again since it was marked fixed: what was closed then stays as it is.
    const last = before[pathOf(id)];
    const earlier = last?.status === 'fixed' && !(lastAt > last.at) ? last : {};
    const flag = qkey ? flags[flagOf(qkey)] : null;
    change.set(id, {
      // A report's id holds who sent it, so only its print is kept.
      note: { qkey, closed: [...new Set([...(earlier.closed ?? []), ...reportIds.map(print)])], cleared: earlier.cleared ?? flag?.cleared ?? 0, kept: { title, place, count: count + (earlier.closed?.length ?? 0), firstAt: earlier.kept?.firstAt ?? firstAt, lastAt, reasons } },
      others: [...reportIds.map((report) => ({ path: `questionReports/${report}`, data: { status: 'fixed' } })), ...(flag ? [{ path: flagOf(qkey), data: { cleared: flag.wrong ?? 0 } }] : [])],
    });
  }
  return change;
}

/** Not fixed after all: opens again the reports that Nate closed, and no others. Not when new ones came in since: those are the ones waiting. */
async function reopening(ids, before, options) {
  const change = new Map();
  const closed = ids.map((id) => [id, before[pathOf(id)]]).filter(([, note]) => note?.status === 'fixed' && note.qkey && note.closed?.length);
  const reports = [];
  for (let at = 0; at < closed.length; at += 30) reports.push(...await findDocs('questionReports', { ...options, oneOf: ['qkey', closed.slice(at, at + 30).map(([, note]) => note.qkey)], limit: 1000 }));
  const flags = await readDocs(closed.map(([, note]) => flagOf(note.qkey)), options);
  for (const [id, note] of closed) {
    if (reports.some((report) => report.qkey === note.qkey && report.status === 'open' && report.createdAt > note.at)) { change.set(id, { note: { closed: [] } }); continue; }
    const back = reports.filter((report) => report.qkey === note.qkey && report.status === 'fixed' && note.closed.includes(print(report.id)));
    change.set(id, { note: { closed: [] }, others: [...back.map((report) => ({ path: `questionReports/${report.id}`, data: { status: 'open' } })), ...(flags[flagOf(note.qkey)] ? [{ path: flagOf(note.qkey), data: { cleared: note.cleared ?? 0 } }] : [])] });
  }
  return change;
}
