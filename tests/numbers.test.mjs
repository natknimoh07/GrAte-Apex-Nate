import assert from 'node:assert/strict';
import { test } from 'node:test';
import { letter } from '../api/alerts.mjs';
import { classShares, cohortShare, featureRows, nextPages, quizSteps } from '../lib/analytics.mjs';
import { FEATURES, pageName } from '../lib/features.mjs';
import { decodeFields, encode, saveOwn, saveOwnMany } from '../lib/google.mjs';
import { addUp, byHand, lastReset, nextReset, releaseCrashes, runsOutAt, warnings } from '../lib/health.mjs';
import { cleanNote, inboxFrom, mark } from '../lib/inbox.mjs';
import { keep } from '../lib/keep.mjs';
import { topMisses } from '../lib/searches.mjs';
import { cleanBills, daysCounted, scores } from '../lib/worth.mjs';

const report = (...rows) => ({ rows: rows.map(([d, m]) => ({ dimensionValues: d.map((value) => ({ value })), metricValues: m.map((value) => ({ value: String(value) })) })) });
const HOUR = 3_600_000;

test('the free limits reset at midnight in California', () => {
  const winter = Date.UTC(2026, 11, 31, 0, 30);
  assert.equal(lastReset(winter), Date.UTC(2026, 11, 30, 8));
  assert.equal(nextReset(winter), Date.UTC(2026, 11, 31, 8));
  assert.equal(lastReset(Date.UTC(2026, 11, 31, 8)), Date.UTC(2026, 11, 31, 8));
  assert.equal(lastReset(Date.UTC(2027, 6, 1, 12)), Date.UTC(2027, 6, 1, 7));
});

test('running out is only guessed from enough of today', () => {
  const from = Date.UTC(2026, 11, 30, 8); const reset = from + 24 * HOUR;
  const at = (hours, used, recent) => runsOutAt({ used, limit: 50_000, recent, now: from + hours * HOUR, from, reset });
  assert.equal(at(1, 40_000, 40_000), null);
  assert.equal(at(5, 5_000, 5_000), null);
  assert.equal(at(5, 40_000, 10_000), from + 7 * HOUR);
  assert.equal(at(5, 20_000, 200), null);
  assert.equal(at(5, 51_000, 0), from + 5 * HOUR);
  const end = from + 5 * HOUR;
  const point = (hours, value) => ({ interval: { endTime: new Date(from + hours * HOUR).toISOString() }, value: { int64Value: String(value) } });
  assert.deepEqual(addUp([{ points: [point(5, 3), point(4, 2)] }, { points: [point(1, 10)] }], end), { used: 15, recent: 5 });
});

test('on the free plan the limits are links, and nothing is claimed about them', () => {
  const data = byHand(Date.UTC(2027, 0, 1, 3), { 'grate-apex-2': 'grate-apex-2-real' });
  assert.equal(data.projects.length, 9);
  assert.match(data.projects[2].url, /project\/grate-apex-2-real\/firestore\/usage$/);
  assert.ok(data.projects.every((project) => !project.reads));
  assert.deepEqual(warnings(data), []);
});

test('a group smaller than 5 never shows its number', () => {
  const rows = featureRows({ byFeature: report([['lessons'], [40, 200]], [['tutor'], [4, 90]], [['unknown'], [50, 1]]), byDay: report([['lessons', '20261230'], [40]], [['lessons', '20261231'], [40]]), learners: 80 });
  assert.equal(rows.length, FEATURES.length);
  assert.deepEqual(rows[0], { id: 'lessons', name: 'Lessons', place: false, learners: 40, share: 50, opensEach: 5, daysEach: 2 });
  assert.deepEqual(rows[1], { id: 'tutor', name: 'Voice tutor', place: false, few: true, none: false });
  assert.deepEqual(classShares([{ d: ['HB2'], m: [30] }, { d: ['HB1'], m: [3] }, { d: ['(not set)'], m: [9] }], new Map([['HB2', 40], ['HB1', 20]])), [{ name: 'HB2', learners: 30, share: 75 }]);
  assert.equal(cohortShare(report([['new', '0000'], [4, 4]]), 1), null);
  assert.deepEqual(cohortShare(report([['new', '0000'], [10, 10]], [['new', '0001'], [4, 10]]), 1), { share: 40, of: 10 });
  assert.equal(quizSteps(report([['open'], [4]])), null);
});

test('the biggest quiz drop is found', () => {
  const quiz = quizSteps(report([['open'], [100]], [['first_answer'], [91]], [['halfway'], [63]], [['finish'], [55]]));
  assert.equal(quiz.worst, 'halfway');
  assert.deepEqual(quiz.steps.map((step) => step.share), [100, 91, 63, 55]);
});

test('page addresses never reach the screen', () => {
  assert.equal(pageName('/learn/lesson?x=1'), 'Lessons');
  assert.equal(pageName('/games/golden-hour'), 'Games');
  assert.equal(pageName('/somebody/private'), 'Another page');
  assert.deepEqual(nextPages([{ d: ['/learn/lesson'], m: [50, 20] }, { d: ['/social'], m: [30, 9] }, { d: ['/x'], m: [20, 2] }], 'Lessons'), [{ name: 'The same again', share: 50 }, { name: 'Connect page', share: 30 }]);
});

test('crashes are matched to the release that had them', () => {
  const [row] = releaseCrashes([{ sha: 'abcdef1234567890', title: 'x' }], [{ firstRelease: 'abcdef12', releases: { rabcdef12: 3, rother: 9 } }, { firstRelease: 'other', releases: { rabcdef12: 1 } }, {}]);
  assert.deepEqual([row.sha, row.crashes, row.begun], ['abcdef12', 4, 1]);
});

test('the inbox joins reports of one question, names nobody, and notices a crash that came back', () => {
  const id = 'a'.repeat(16); const day = 24 * HOUR;
  const items = inboxFrom({
    crashList: [{ id, message: 'Boom', page: '/x', count: 3, devices: { android: 1, iphone: 2 }, lastAt: 10 * day }],
    reports: [{ qkey: 'k', uid: 'learner-1', text: 'Which?', reason: 'typo', note: 'mail me at a@b.com', createdAt: 5 }, { qkey: 'k', uid: 'learner-2', text: 'Which?', reason: 'typo', note: '', createdAt: 9 }],
    notes: [{ id: `c_${id}`, status: 'fixed', owner: 'Claude', at: 2 * day }],
  });
  assert.deepEqual(items.map((item) => [item.kind, item.count, item.status, item.owner, item.back]), [['crash', 3, 'new', 'Claude', true], ['question', 2, 'new', null, false]]);
  assert.deepEqual(items[1].reasons, [{ name: 'Typo or spelling mistake', count: 2 }]);
  assert.ok(!JSON.stringify(items).includes('learner-') && !JSON.stringify(items).includes('a@b.com'));
  assert.equal(cleanNote('call 024 555 1234 or @kofi'), 'call [number] or [name]');
});

test('nothing but Nate’s own notes can be changed', async () => {
  await assert.rejects(saveOwn('questionReports/x', {}), /may not write/);
  await assert.rejects(saveOwn('nateInbox/../users/x', {}), /may not write/);
  assert.match(await mark({ id: 'c_../../users', status: 'new' }), /allowed/);
  assert.match(await mark({ id: `c_${'a'.repeat(16)}`, status: 'deleted' }), /allowed/);
  assert.match(await mark({ id: `c_${'a'.repeat(16)}`, status: 'new', owner: 'Someone' }), /allowed/);
  await assert.rejects(saveOwnMany([`nateInbox/q_${'a'.repeat(16)}`, 'questionReports/x'], { status: 'fixed' }), /may not write/);
  const good = `q_${'a'.repeat(16)}`;
  assert.match(await mark({ ids: [], status: 'fixed' }), /allowed/);
  assert.match(await mark({ ids: [good, '../users/x'], status: 'fixed' }), /allowed/);
  assert.match(await mark({ ids: [good, { length: 1 }], status: 'fixed' }), /allowed/);
  assert.match(await mark({ ids: [good], status: 'deleted' }), /allowed/);
  assert.match(await mark({ ids: Array.from({ length: 501 }, (_, n) => `q_${String(n).padStart(16, '0')}`), status: 'fixed' }), /allowed/);
});

test('many are marked in one go, and who has each one stays', async () => {
  const { generateKeyPairSync } = await import('node:crypto');
  const key = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' });
  const before = process.env.NATE_SERVICE_ACCOUNT;
  process.env.NATE_SERVICE_ACCOUNT = JSON.stringify({ client_email: 'test@example.com', private_key: key });
  const sent = [];
  const fetcher = async (url, init) => { sent.push([url, init.body]); return new Response(JSON.stringify(url.includes('oauth2') ? { access_token: 't' } : {})); };
  const ids = ['a', 'b', 'a'].map((letter) => `q_${letter.repeat(16)}`);
  try { assert.equal(await mark({ ids, status: 'fixed' }, 7, { fetcher }), null); } finally { if (before === undefined) delete process.env.NATE_SERVICE_ACCOUNT; else process.env.NATE_SERVICE_ACCOUNT = before; }
  const [url, body] = sent.at(-1);
  assert.match(url, /documents:commit$/);
  const { writes } = JSON.parse(body);
  assert.equal(writes.length, 2);
  assert.equal(writes[0].update.name, `projects/grate-apex-8/databases/(default)/documents/nateInbox/${ids[0]}`);
  assert.deepEqual(writes[0].updateMask.fieldPaths, ['status', 'at']);
  assert.deepEqual(Object.keys(writes[0].update.fields), ['status', 'at']);
});

test('scores, bills and waiting', () => {
  assert.equal(daysCounted(Date.UTC(2027, 0, 2, 1)), 1);
  const [best, next] = scores([{ id: 'a', name: 'A', learners: 50, share: 50, opensEach: 4, daysEach: 4 }, { id: 'b', name: 'B', learners: 25, share: 25, opensEach: 2, daysEach: 2 }, { id: 'c', name: 'C', few: true }, { id: 'feed', place: true, learners: 99 }]);
  assert.deepEqual([best.score, next.score], [100, 50]);
  assert.deepEqual(cleanBills([{ name: ' Domain ', amount: '12.345' }]), [{ name: 'Domain', amount: 12.35 }]);
  assert.equal(cleanBills([{ name: '', amount: 1 }]), null);
  assert.equal(cleanBills([{ name: 'x', amount: -1 }]), null);
});

test('searches show only once the app kept their words', () => {
  assert.deepEqual(topMisses([{ searches: { s1: { n: 3, text: 'pharmacokinetics' }, s2: { n: 2 } } }, { searches: { s1: { n: 2 } } }, null]), [{ text: 'pharmacokinetics', count: 5 }]);
});

test('an answer is kept, and used again when the next one fails', async () => {
  let calls = 0;
  const ask = keep(100, async () => { calls += 1; if (calls === 2) throw new Error('down'); return { n: calls }; });
  assert.deepEqual([await ask(0), await ask(50), await ask(200)], [{ n: 1 }, { n: 1 }, { n: 1, stale: true }]);
});

test('database values survive the trip, and the alert reads well', () => {
  const data = { a: 'x', b: 2, c: 1.5, d: null, e: [{ f: true }], g: { h: 0 } };
  assert.deepEqual(decodeFields(encode(data).mapValue.fields), data);
  const mail = letter({ project: 'Main', kind: 'reads', percent: 82, used: 41_000, runsOutAt: Date.UTC(2026, 11, 30, 15, 50) }, Date.UTC(2026, 11, 31, 8));
  assert.equal(mail.subject, 'Main: 82% of today’s reads used');
  assert.match(mail.text, /41,000 reads used today\. At this pace it runs out around 15:50\. It starts again at 08:00/);
});
