// Talks to Google with one service account that can only look (setup/google.sh makes it).
//   NATE_SERVICE_ACCOUNT  its key file, whole. `nate_projects` inside says which Firebase project is which.
// It writes Nate's own documents in grate-apex-8 (nateInbox/…, nate/…), and closes question reports there (saveAll).
import { importPKCS8, SignJWT } from 'jose';

/** Something the owner still has to connect. The page shows the message instead of an error. */
export class SetupError extends Error {}

export function account(env = process.env) {
  const raw = env.NATE_SERVICE_ACCOUNT?.trim();
  if (!raw) throw new SetupError('Google isn’t connected yet. Add NATE_SERVICE_ACCOUNT in Vercel, then redeploy.');
  try {
    const key = JSON.parse(raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8'));
    if (key.client_email && key.private_key) return key;
  } catch { /* said below */ }
  throw new SetupError('NATE_SERVICE_ACCOUNT isn’t a whole key. Copy everything in the file, from the first { to the last }.');
}

const SCOPES = ['https://www.googleapis.com/auth/monitoring.read', 'https://www.googleapis.com/auth/analytics.readonly', 'https://www.googleapis.com/auth/datastore'].join(' ');
let token = null;
async function accessToken(fetcher) {
  const key = account();
  if (token && token.email === key.client_email && token.until > Date.now()) return token.value;
  let assertion;
  try {
    assertion = await new SignJWT({ scope: SCOPES }).setProtectedHeader({ alg: 'RS256', typ: 'JWT' }).setIssuer(key.client_email).setSubject(key.client_email)
      .setAudience('https://oauth2.googleapis.com/token').setIssuedAt().setExpirationTime('1h').sign(await importPKCS8(key.private_key, 'RS256'));
  } catch { throw new SetupError('The key in NATE_SERVICE_ACCOUNT is damaged. Paste the whole file again.'); }
  const response = await fetcher('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }), signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new SetupError('Google refused the key in NATE_SERVICE_ACCOUNT. Run the setup again to make a new one.');
  token = { value: (await response.json()).access_token, email: key.client_email, until: Date.now() + 50 * 60_000 };
  return token.value;
}

export class GoogleError extends Error { constructor(status, message) { super(message); this.status = status; } }

export async function google(url, { method = 'GET', body, fetcher = fetch } = {}) {
  const response = await fetcher(url, { method, headers: { authorization: `Bearer ${await accessToken(fetcher)}`, 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(12_000) });
  const data = await response.json().catch(() => null);
  if (response.ok) return data ?? {};
  throw new GoogleError(response.status, (Array.isArray(data) ? data[0] : data)?.error?.message || `Google answered with an error (${response.status}).`);
}

// ── The totals in grate-apex-8 ──────────────────────────────────────────────

export function decode(value) {
  if (!value) return null;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('timestampValue' in value) return Date.parse(value.timestampValue);
  if ('mapValue' in value) return decodeFields(value.mapValue.fields);
  if ('arrayValue' in value) return (value.arrayValue.values ?? []).map(decode);
  return value.stringValue ?? value.doubleValue ?? value.booleanValue ?? null;
}
export const decodeFields = (fields = {}) => Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, decode(value)]));
export function encode(value) {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(value).map(([name, item]) => [name, encode(item)])) } };
}

const root = () => `https://firestore.googleapis.com/v1/projects/${account().nate_projects?.['grate-apex-8'] ?? 'grate-apex-8'}/databases/(default)/documents`;
const idOf = (name) => name.split('/').pop();

export async function readDoc(path, options) {
  try { return decodeFields((await google(`${root()}/${path}`, options)).fields); } catch (error) { if (error.status === 404) return null; throw error; }
}

export async function findDocs(collection, { equals, oneOf, newestBy, limit = 200, ...options } = {}) {
  const structuredQuery = { from: [{ collectionId: collection }], limit };
  if (equals) structuredQuery.where = { fieldFilter: { field: { fieldPath: equals[0] }, op: 'EQUAL', value: encode(equals[1]) } };
  if (oneOf) structuredQuery.where = { fieldFilter: { field: { fieldPath: oneOf[0] }, op: 'IN', value: encode(oneOf[1]) } };
  if (newestBy) structuredQuery.orderBy = [{ field: { fieldPath: newestBy }, direction: 'DESCENDING' }];
  const rows = await google(`${root()}:runQuery`, { ...options, method: 'POST', body: { structuredQuery } });
  return rows.filter((row) => row.document).map((row) => ({ id: idOf(row.document.name), ...decodeFields(row.document.fields) }));
}

const ownPath = (path) => /^(nateInbox\/[cq]_[a-f0-9]{16}|nate\/bills)$/.test(path);
/** Nate's own documents and nothing else. */
export async function saveOwn(path, data, options) {
  if (!ownPath(path)) throw new Error('Nate may not write there.');
  await google(`${root()}/${path}`, { ...options, method: 'PATCH', body: { fields: encode(data).mapValue.fields } });
}

/**
 * What saveAll may change. Besides Nate's own documents the owner allowed two things in the learners' app
 * (1 January 2027): a question report's status, and how many reports of a question were checked.
 */
function allowed({ path, data }) {
  if (ownPath(path)) return true;
  const fields = Object.keys(data).join();
  if (/^questionReports\/[^/]+$/.test(path)) return fields === 'status' && ['open', 'fixed'].includes(data.status);
  if (/^questionFlags\/[^/]+$/.test(path)) return fields === 'cleared' && Number.isInteger(data.cleared) && data.cleared >= 0;
  return false;
}
const AT_ONCE = 450; // Firestore takes at most 500 changes at once.
const fullName = (path) => `${root().replace('https://firestore.googleapis.com/v1/', '')}/${path}`;
/**
 * Saves groups of changes ([[{ path, data }]]). Each group is saved whole or not at all, only the named fields
 * change, and a document of the learners' app is never created. Returns how many groups were saved before it failed.
 */
export async function saveAll(groups, options) {
  if (!groups.flat().every(allowed)) throw new Error('Nate may not write there.');
  const lots = [];
  for (const group of groups) {
    const lot = lots.at(-1);
    if (lot && lot.writes.length + group.length <= AT_ONCE) { lot.writes.push(...group); lot.groups += 1; } else lots.push({ writes: [...group], groups: 1 });
  }
  let saved = 0;
  for (const lot of lots) {
    try {
      await google(`${root()}:commit`, { ...options, method: 'POST', body: { writes: lot.writes.map(({ path, data }) => ({ update: { name: fullName(path), fields: encode(data).mapValue.fields }, updateMask: { fieldPaths: Object.keys(data) }, ...(ownPath(path) ? {} : { currentDocument: { exists: true } }) })) } });
    } catch (error) { error.saved = saved; throw error; }
    saved += lot.groups;
  }
}

/** Many documents by their path: { path: fields }, without the ones that don't exist. */
export async function readDocs(paths, options) {
  if (!paths.length) return {};
  const rows = await google(`${root()}:batchGet`, { ...options, method: 'POST', body: { documents: paths.map(fullName) } });
  const start = fullName('').length;
  return Object.fromEntries(rows.filter((row) => row.found).map(({ found }) => [found.name.slice(start), decodeFields(found.fields)]));
}
