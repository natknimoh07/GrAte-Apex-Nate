// Who may see what. Every request to api/ goes through here: the sign-in is checked against Google's
// keys, then the account is compared with settings kept in Vercel. Hiding a button is never the lock.
//
//   OWNER_UID  the owner's account id. Without it nobody gets in.
//   VIEWERS    optional: other people and the pages each may see, e.g. {"theirAccountId":["team"]}
import { createRemoteJWKSet, jwtVerify } from 'jose';

export const PROJECT = 'grate-apex';
export const PAGES = ['today', 'usage', 'team', 'health', 'inbox', 'worth'];
const OWNER_ONLY = ['worth'];
const KEYS = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));

/** The account id in a GrAte Apex sign-in token, or null when it is missing, expired or not ours. */
export async function accountOf(request, keys = KEYS) {
  const token = /^Bearer (.+)$/.exec(request.headers?.authorization ?? '')?.[1];
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, keys, { issuer: `https://securetoken.google.com/${PROJECT}`, audience: PROJECT, algorithms: ['RS256'] });
    return typeof payload.sub === 'string' && payload.sub ? payload.sub : null;
  } catch {
    return null;
  }
}

/** The pages an account may open. An empty list means no access. */
export function pagesFor(uid, env = process.env) {
  if (!uid) return [];
  const owner = (env.OWNER_UID ?? '').trim();
  if (owner && uid === owner) return [...PAGES];
  let viewers;
  try { viewers = JSON.parse(env.VIEWERS || '{}'); } catch { return []; }
  if (!viewers || !Object.hasOwn(viewers, uid) || !Array.isArray(viewers[uid])) return [];
  return PAGES.filter((page) => viewers[uid].includes(page) && !OWNER_ONLY.includes(page));
}

/** Answers and returns null unless this request may open `page`. Only the owner may change anything, where `change` allows it. */
export async function allow(request, response, page, { keys, env = process.env, change = false } = {}) {
  response.setHeader('Cache-Control', 'private, no-store');
  if (request.method !== 'GET' && !(change && request.method === 'POST')) { response.status(405).json({ error: 'Not allowed.' }); return null; }
  const uid = await accountOf(request, keys);
  if (!uid) { response.status(401).json({ error: 'Please sign in again.' }); return null; }
  const pages = pagesFor(uid, env);
  if (!pages.length || (page && !pages.includes(page))) {
    // Their own id, so the owner can copy it into Vercel the first time.
    response.status(403).json({ error: 'This account can’t open GrAte Apex Nate.', accountId: uid, ownerSet: Boolean((env.OWNER_UID ?? '').trim()) });
    return null;
  }
  const owner = uid === (env.OWNER_UID ?? '').trim();
  if (request.method !== 'GET' && !owner) { response.status(403).json({ error: 'Only the owner can change this.' }); return null; }
  return { uid, pages, owner };
}
