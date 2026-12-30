import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { accountOf, allow, PAGES, pagesFor } from '../lib/access.mjs';

const { publicKey, privateKey } = await generateKeyPair('RS256');
const other = await generateKeyPair('RS256');
const keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), kid: 'k', alg: 'RS256' }] });
const token = (uid, { key = privateKey, project = 'grate-apex', expires = '1h' } = {}) => new SignJWT({}).setProtectedHeader({ alg: 'RS256', kid: 'k' }).setSubject(uid).setIssuer(`https://securetoken.google.com/${project}`).setAudience(project).setIssuedAt().setExpirationTime(expires).sign(key);
const asking = (value, method = 'GET') => ({ method, headers: value ? { authorization: `Bearer ${value}` } : {} });
function answer() { const out = { headers: {} }; out.setHeader = (name, value) => { out.headers[name] = value; }; out.status = (code) => { out.code = code; return out; }; out.json = (body) => { out.body = body; return out; }; return out; }

test('only a current sign-in from the GrAte Apex project counts', async () => {
  assert.equal(await accountOf(asking(await token('me')), keys), 'me');
  assert.equal(await accountOf(asking(null), keys), null);
  assert.equal(await accountOf(asking('rubbish'), keys), null);
  assert.equal(await accountOf(asking(await token('me', { key: other.privateKey })), keys), null);
  assert.equal(await accountOf(asking(await token('me', { project: 'someone-else' })), keys), null);
  assert.equal(await accountOf(asking(await token('me', { expires: '-1h' })), keys), null);
});

test('nobody gets in until the owner is set, and then only the owner', () => {
  assert.deepEqual(pagesFor('me', {}), []);
  assert.deepEqual(pagesFor('', { OWNER_UID: '' }), []);
  assert.deepEqual(pagesFor('me', { OWNER_UID: 'me' }), PAGES);
  assert.deepEqual(pagesFor('you', { OWNER_UID: 'me' }), []);
});

test('a viewer sees only the pages named, and never Worth', () => {
  const env = { OWNER_UID: 'me', VIEWERS: '{"you":["team","worth","nonsense"]}' };
  assert.deepEqual(pagesFor('you', env), ['team']);
  assert.deepEqual(pagesFor('constructor', env), []);
  assert.deepEqual(pagesFor('you', { OWNER_UID: 'me', VIEWERS: 'not json' }), []);
});

test('the answer to each kind of request', async () => {
  const env = { OWNER_UID: 'me', VIEWERS: '{"you":["health"]}' };
  const run = async (request, page = 'team') => { const response = answer(); const who = await allow(request, response, page, { keys, env }); return { who, ...response }; };
  assert.equal((await run(asking(null))).code, 401);
  assert.equal((await run(asking(await token('stranger')))).code, 403);
  assert.equal((await run(asking(await token('you')))).code, 403);
  assert.equal((await run(asking(await token('me'), 'POST'))).code, 405);
  const mine = await run(asking(await token('me')));
  assert.equal(mine.who.owner, true);
  assert.equal(mine.headers['Cache-Control'], 'private, no-store');
});
