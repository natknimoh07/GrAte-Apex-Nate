// Reads the main app's history from GitHub. Reading only.
//   GITHUB_TOKEN  a read-only token. The repo is public, so this works without one, but GitHub then
//                 allows very few requests and the page may fail at busy times.
import { keep } from './keep.mjs';
import { eventsFrom, personFor, plainWords, teamPage, WEEK_DAYS } from './team.mjs';

const REPO = process.env.MAIN_REPO || 'natknimoh07/the-grate-apex-hub-1';
const BRANCH = process.env.MAIN_BRANCH || 'master';
const KEEP_MS = 3 * 60_000;
const MAX_PAGES = 5;

export class GitHubError extends Error {}

export async function get(path, { raw = false, fetcher = fetch } = {}) {
  const token = process.env.GITHUB_TOKEN?.trim();
  const response = await fetcher(`https://api.github.com/repos/${REPO}/${path}`, {
    headers: {
      accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
      'user-agent': 'grate-apex-nate',
      'x-github-api-version': '2022-11-28',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    signal: AbortSignal.timeout(8000),
  });
  if (response.ok) return response.json();
  if (response.status === 401) throw new GitHubError('GitHub did not accept the token. Make a new one and put it in Vercel as GITHUB_TOKEN.');
  if (response.status === 403 || response.status === 429) throw new GitHubError(token ? 'GitHub is limiting requests. Try again in a few minutes.' : 'GitHub is limiting requests. Add GITHUB_TOKEN in Vercel to raise the limit.');
  throw new GitHubError(`GitHub answered with an error (${response.status}).`);
}

async function commitsSince(since, options) {
  const all = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const list = await get(`commits?sha=${BRANCH}&since=${since}&per_page=100&page=${page}`, options);
    all.push(...list);
    if (list.length < 100) return { commits: all, complete: true };
  }
  return { commits: all, complete: false };
}

/** The newest production deployment that finished. */
async function liveVersion(options) {
  const list = await get('deployments?per_page=20', options);
  for (const item of list.filter((entry) => /^production/i.test(entry.environment ?? '')).slice(0, 4)) {
    const states = await get(`deployments/${item.id}/statuses?per_page=5`, options);
    const done = states.find((state) => state.state === 'success');
    if (done) return { sha: item.sha, at: Date.parse(done.created_at) };
  }
  return null;
}

async function checksOf(sha, options) {
  const { check_runs: runs = [] } = await get(`commits/${sha}/check-runs?per_page=50`, options);
  if (!runs.length) return 'none';
  if (runs.some((run) => run.status !== 'completed')) return 'running';
  return runs.every((run) => ['success', 'neutral', 'skipped'].includes(run.conclusion)) ? 'passed' : 'failed';
}

export async function loadTeam({ now = Date.now(), fetcher = fetch } = {}) {
  const options = { fetcher };
  const since = new Date(now - WEEK_DAYS * 24 * 60 * 60_000).toISOString();
  const [{ commits, complete }, pulls, live, whatsNew] = await Promise.all([
    commitsSince(since, options),
    get('pulls?state=open&per_page=30', options),
    liveVersion(options).catch(() => null),
    get(`contents/public/whats-new.json?ref=${BRANCH}`, { ...options, raw: true }).catch(() => null),
  ]);
  await Promise.all(pulls.slice(0, 8).map(async (pull) => { pull.checks = await checksOf(pull.head.sha, options).catch(() => 'unknown'); }));
  return teamPage({ commits, complete, pulls, live, whatsNew, now });
}

/** The Team page, asked of GitHub at most once every few minutes. When GitHub fails, the last good copy. */
export const team = keep(KEEP_MS, (now) => loadTeam({ now }));

/** The last versions that went live, newest first, with what each changed. */
export async function loadReleases({ now = Date.now(), fetcher = fetch, count = 8 } = {}) {
  const options = { fetcher };
  const environment = encodeURIComponent(process.env.MAIN_ENVIRONMENT || 'Production – the-grate-apex-hub-1');
  const [list, commits] = await Promise.all([get(`deployments?environment=${environment}&per_page=15`, options), get(`commits?sha=${BRANCH}&per_page=100`, options)]);
  const checked = await Promise.all(list.map(async (item) => ({ item, done: (await get(`deployments/${item.id}/statuses?per_page=5`, options)).find((state) => state.state === 'success') })));
  const seen = new Set();
  const live = checked.filter(({ item, done }) => done && !seen.has(item.sha) && seen.add(item.sha)).slice(0, count);
  return { updatedAt: now, list: live.map(({ item, done }) => {
    const commit = commits.find((entry) => entry.sha === item.sha);
    const event = commit ? eventsFrom([commit])[0] : null;
    return { sha: item.sha, at: Date.parse(done.created_at), title: event?.title ?? (commit ? 'Changes joined together' : `Version ${item.sha.slice(0, 7)}`), who: event?.who ?? personFor(commit?.commit?.author?.name) };
  }) };
}
export const releases = keep(5 * 60_000, (now) => loadReleases({ now }));

/** What learners were told was new, for the marks on a feature's chart. */
export const news = keep(60 * 60_000, async (now) => ({ list: plainWords(await get(`contents/public/whats-new.json?ref=${BRANCH}`, { raw: true }), now, 30) }));
