// How much of each Firebase project's free daily allowance is used, from Google Cloud Monitoring (the
// same numbers as the Firebase console). Asking costs no reads. Google answers only for projects with
// billing on (seen 2027-01-01), so on the free plan the page links to each project's Usage page instead.
import { account, findDocs, google, SetupError } from './google.mjs';
import { releases } from './github.mjs';
import { keep } from './keep.mjs';

export const LIMITS = { reads: 50_000, writes: 20_000 };
export const WARN_AT = 80;
export const PROJECTS = [
  ['grate-apex', 'Main', 'Accounts, follows, scores'], ['grate-apex-live', 'Live', 'XP and lesson progress'], ['grate-apex-2', 'Project 2', 'GrAte Apex Live quizzes'],
  ['grate-apex-3', 'Project 3', 'Leagues'], ['grate-apex-4', 'Project 4', 'Battles and mocks'], ['grate-apex-5', 'Project 5', 'Who is online'],
  ['grate-apex-6', 'Project 6', 'Chats and groups'], ['grate-apex-7', 'Project 7', 'The feed'], ['grate-apex-8', 'Project 8', 'Alerts, reports and totals'],
].map(([id, name, job]) => ({ id, name, job }));

const HOUR = 60 * 60_000;
const pacific = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hourCycle: 'h23', hour: 'numeric' });
/** The free limits start again at midnight in California: 08:00 in Ghana, 07:00 during their summer time. */
export function lastReset(now) {
  let at = Math.floor(now / HOUR) * HOUR;
  while (Number(pacific.format(at)) !== 0) at -= HOUR;
  return at;
}
export function nextReset(now) {
  let at = Math.floor(now / HOUR) * HOUR + HOUR;
  while (Number(pacific.format(at)) !== 0) at += HOUR;
  return at;
}

/** When it would run out at the pace of the last two hours; null when that isn't today or there is too little to go on. */
export function runsOutAt({ used, limit, recent, now, from, reset }) {
  if (used >= limit) return now;
  if (now - from < 2 * HOUR || used < limit * 0.2 || recent <= 0) return null;
  const at = now + ((limit - used) / (recent / 2)) * HOUR;
  return at < reset ? at : null;
}

const NO_BILLING = /requires billing to be enabled/i;
/** On the free plan: each project and where to read its numbers by hand. */
export const byHand = (now, ids) => ({ updatedAt: now, byHand: true, from: lastReset(now), reset: nextReset(now), projects: PROJECTS.map((project) => ({ ...project, url: `https://console.firebase.google.com/project/${ids[project.id] ?? project.id}/firestore/usage` })) });
let freePlanUntil = 0;

const STEP = 5 * 60_000;
async function count(project, metric, from, now) {
  const end = Math.floor(now / STEP) * STEP;
  if (end <= from) return { used: 0, recent: 0 };
  const ask = async (type) => {
    const query = new URLSearchParams({ filter: `metric.type="firestore.googleapis.com/document/${type}"`, 'interval.startTime': new Date(from).toISOString(), 'interval.endTime': new Date(end).toISOString(), 'aggregation.alignmentPeriod': `${STEP / 1000}s`, 'aggregation.perSeriesAligner': 'ALIGN_SUM', 'aggregation.crossSeriesReducer': 'REDUCE_SUM' });
    return (await google(`https://monitoring.googleapis.com/v3/projects/${project}/timeSeries?${query}`)).timeSeries ?? [];
  };
  let series = await ask(`${metric}_ops_count`);
  if (!series.length) series = await ask(`${metric}_count`);
  return addUp(series, end);
}
export function addUp(series, end) {
  let used = 0;
  let recent = 0;
  for (const point of series.flatMap((item) => item.points ?? [])) {
    const value = Number(point.value?.int64Value ?? point.value?.doubleValue ?? 0);
    used += value;
    if (Date.parse(point.interval.endTime) > end - 2 * HOUR) recent += value;
  }
  return { used: Math.round(used), recent };
}

export const allowance = keep(5 * 60_000, async (now) => {
  const ids = account().nate_projects ?? {};
  if (now < freePlanUntil) return byHand(now, ids);
  const from = lastReset(now);
  const reset = nextReset(now);
  let noBilling = false;
  const projects = await Promise.all(PROJECTS.map(async (project) => {
    const real = ids[project.id];
    if (!real) return { ...project, error: 'Not connected. The setup didn’t find this project.' };
    try {
      const [reads, writes] = await Promise.all([count(real, 'read', from, now), count(real, 'write', from, now)]);
      const row = (kind, { used, recent }) => ({ used, percent: Math.round((used / LIMITS[kind]) * 100), runsOutAt: runsOutAt({ used, limit: LIMITS[kind], recent, now, from, reset }) });
      return { ...project, reads: row('reads', reads), writes: row('writes', writes) };
    } catch (error) {
      if (error instanceof SetupError) throw error;
      if (NO_BILLING.test(error?.message)) { noBilling = true; return { ...project, error: 'free plan' }; }
      console.warn(`Allowance of ${project.id} failed:`, error?.message);
      return { ...project, error: error.status === 403 ? 'Google won’t show this one yet. Run the setup again.' : 'No answer just now.' };
    }
  }));
  if (noBilling) { freePlanUntil = now + 24 * HOUR; return byHand(now, ids); }
  if (projects.every((project) => project.error)) throw new SetupError('Google Cloud Monitoring gave no numbers for any project. Run the setup again, wait five minutes, then reload.');
  return { updatedAt: now, limits: LIMITS, from, reset, projects };
});

/** The limits that are nearly used up, worst first. */
export function warnings(data) {
  if (data.byHand) return [];
  return data.projects.flatMap((project) => ['reads', 'writes'].filter((kind) => (project[kind]?.percent ?? 0) >= WARN_AT).map((kind) => ({ project: project.name, id: project.id, kind, ...project[kind] }))).sort((a, b) => b.percent - a.percent);
}

export const isUp = keep(60_000, async (now) => {
  const started = Date.now();
  try {
    const response = await fetch(process.env.MAIN_SITE || 'https://grateapex.vercel.app/login', { signal: AbortSignal.timeout(10_000) });
    await response.text();
    return { at: now, up: response.ok, ms: Date.now() - started };
  } catch { return { at: now, up: false, ms: null }; }
});

export const crashes = keep(5 * 60_000, async (now) => ({ at: now, list: await findDocs('crashTotals', { newestBy: 'lastAt', limit: 100 }) }));

/** Each release with the crashes counted on it, and how many of those errors were first seen on it. */
export function releaseCrashes(list, crashList) {
  return list.map((release) => {
    const short = release.sha.slice(0, 8);
    const seen = crashList.filter((crash) => crash.releases?.[`r${short}`]);
    return { ...release, sha: short, crashes: seen.reduce((sum, crash) => sum + crash.releases[`r${short}`], 0), begun: seen.filter((crash) => crash.firstRelease === short).length };
  });
}

const settle = async (work) => { try { return { data: await work }; } catch (error) { return { error: error instanceof SetupError ? error.message : 'No answer just now.', setup: error instanceof SetupError }; } };
export async function healthPage() {
  const [limits, up, live, seen] = await Promise.all([settle(allowance()), isUp(), settle(releases()), settle(crashes())]);
  return { up, limits, releases: live.data ? { data: seen.data ? releaseCrashes(live.data.list, seen.data.list) : live.data.list.map((item) => ({ ...item, sha: item.sha.slice(0, 8) })), crashError: seen.error ?? null, counted: Boolean(seen.data) } : live };
}
