// Marking questions fixed, against a small database in memory.
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { beforeEach, test } from 'node:test';
import { decodeFields, encode } from '../lib/google.mjs';
import { inboxFrom, mark } from '../lib/inbox.mjs';

process.env.NATE_SERVICE_ACCOUNT = JSON.stringify({ client_email: 'test@example.com', private_key: generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' }) });
const BASE = 'projects/grate-apex-8/databases/(default)/documents/';
let db; let commits; let failAt;
const body = (data, status = 200) => new Response(JSON.stringify(data), { status });
const shown = (path) => ({ document: { name: BASE + path, fields: encode(db[path]).mapValue.fields } });
const fetcher = async (url, init) => {
  if (url.includes('oauth2')) return body({ access_token: 't' });
  const sent = JSON.parse(init.body);
  if (url.endsWith(':batchGet')) return body(sent.documents.map((name) => { const path = name.slice(BASE.length); return db[path] ? { found: shown(path).document } : { missing: name }; }));
  if (url.endsWith(':runQuery')) {
    const { from, where, limit } = sent.structuredQuery;
    const { field, op, value } = where.fieldFilter;
    const wanted = op === 'IN' ? value.arrayValue.values.map((item) => item.stringValue) : [value.stringValue];
    assert.ok(wanted.length <= 30);
    return body(Object.keys(db).filter((path) => path.startsWith(`${from[0].collectionId}/`) && wanted.includes(db[path][field.fieldPath])).slice(0, limit).map(shown));
  }
  assert.ok(url.endsWith(':commit'));
  assert.ok(sent.writes.length <= 500);
  commits += 1;
  if (commits === failAt) return body({ error: { message: 'busy' } }, 503);
  for (const write of sent.writes) assert.ok(!write.currentDocument || db[write.update.name.slice(BASE.length)], 'never makes a learner document');
  for (const { update, updateMask } of sent.writes) { const path = update.name.slice(BASE.length); const data = decodeFields(update.fields); assert.deepEqual(Object.keys(data), updateMask.fieldPaths); db[path] = { ...db[path], ...data }; }
  return body({});
};
const report = (qkey, uid, createdAt, more = {}) => { db[`questionReports/${qkey}_${uid}`] = { qkey, qid: qkey, uid, text: `About ${qkey}`, where: 'Physiology', reason: 'wrong-answer', note: '', status: 'open', createdAt, ...more }; };
const list = () => {
  const all = (name) => Object.entries(db).filter(([path]) => path.startsWith(`${name}/`)).map(([path, data]) => ({ id: path.split('/')[1], ...data }));
  return inboxFrom({ crashList: [], reports: all('questionReports').filter((item) => item.status === 'open'), notes: all('nateInbox') });
};
const go = (change, now) => mark(change, now, { fetcher });
const statuses = () => Object.fromEntries(Object.entries(db).filter(([path]) => path.startsWith('questionReports/')).map(([path, { status }]) => [path.split('/')[1], status]));

beforeEach(() => {
  db = { 'questionFlags/k1': { qid: 'k1', count: 3, wrong: 3, cleared: 1 } }; commits = 0; failAt = 0;
  report('k1', 'learner-a', 10); report('k1', 'learner-b', 20); report('k1', 'learner-old', 5, { status: 'fixed' });
  report('k2', 'learner-a', 30); // no public counter
});

test('fixed closes the reports in GrAte Apex, and undo opens only those again', async () => {
  const ids = list().map((item) => item.id);
  assert.equal(await go({ ids, status: 'fixed' }, 100), null);
  assert.deepEqual(new Set(Object.values(statuses())), new Set(['fixed']));
  assert.deepEqual(db['questionFlags/k1'], { qid: 'k1', count: 3, wrong: 3, cleared: 3 });
  assert.equal(db['questionFlags/k2'], undefined);
  const after = list();
  assert.deepEqual(after.map((item) => [item.title, item.status, item.count, item.stillOpen]), [['About k2', 'fixed', 1, false], ['About k1', 'fixed', 2, false]]);
  const kept = JSON.stringify([after, Object.entries(db).filter(([path]) => path.startsWith('nateInbox/'))]);
  assert.ok(!kept.includes('learner-'));
  assert.equal(await go({ ids, status: 'new' }, 200), null);
  assert.deepEqual(statuses(), { 'k1_learner-a': 'open', 'k1_learner-b': 'open', 'k1_learner-old': 'fixed', 'k2_learner-a': 'open' });
  assert.equal(db['questionFlags/k1'].cleared, 1);
  assert.deepEqual(list().map((item) => item.status), ['new', 'new']);
});

test('one at a time does the same, and keeps who has it', async () => {
  const { id } = list().find((item) => item.title === 'About k1');
  await go({ id, owner: 'Claude', status: 'doing' }, 50);
  assert.equal(statuses()['k1_learner-a'], 'open');
  await go({ ids: [id], status: 'fixed' }, 100);
  assert.equal(list().find((item) => item.id === id).owner, 'Claude');
  await go({ id, owner: 'Pernell', status: 'fixed' }, 110);
  await go({ id, owner: 'Pernell', status: 'new' }, 120);
  assert.equal(statuses()['k1_learner-b'], 'open');
});

test('marked fixed before Nate could close reports: shown as still open, then closed', async () => {
  const { id } = list().find((item) => item.title === 'About k1');
  db[`nateInbox/${id}`] = { owner: null, status: 'fixed', at: 90 };
  assert.deepEqual(list().filter((item) => item.stillOpen).map((item) => item.id), [id]);
  await go({ ids: [id], status: 'fixed' }, 100);
  assert.equal(statuses()['k1_learner-a'], 'fixed');
  assert.equal(list().some((item) => item.stillOpen), false);
});

test('a new report after a fix is the only one waiting', async () => {
  const { id } = list().find((item) => item.title === 'About k1');
  await go({ ids: [id], status: 'fixed' }, 100);
  report('k1', 'learner-c', 150);
  const [item] = list().filter((one) => one.id === id);
  assert.deepEqual([item.status, item.back, item.count], ['new', true, 1]);
  await go({ ids: [id], status: 'doing' }, 160);
  assert.equal(statuses()['k1_learner-a'], 'fixed');
  await go({ ids: [id], status: 'fixed' }, 170);
  await go({ ids: [id], status: 'new' }, 180);
  assert.deepEqual([statuses()['k1_learner-a'], statuses()['k1_learner-c']], ['fixed', 'open']);
});

test('many questions go in lots, and a failure half way says so', async () => {
  for (let n = 0; n < 200; n += 1) { report(`m${n}`, 'learner-a', 40); db[`questionFlags/m${n}`] = { wrong: 1, cleared: 0 }; }
  const ids = list().map((item) => item.id);
  failAt = 2;
  assert.match(await go({ ids, status: 'fixed' }, 100), /^Only 1\d\d of 202 were saved/);
  failAt = 0;
  assert.equal(await go({ ids, status: 'fixed' }, 110), null);
  assert.equal(list().filter((item) => item.status === 'fixed' && !item.stillOpen).length, 202);
  assert.equal(await go({ ids, status: 'new' }, 120), null);
  assert.equal(list().filter((item) => item.status === 'new').length, 202);
});
