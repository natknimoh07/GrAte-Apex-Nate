// Reads Google Analytics (the same data as Firebase Analytics): totals only, never one learner.
//   GA_PROPERTY_ID  optional: only needed if the service account can see more than one property.
import { COUNTING_SINCE, FEATURES, FEW, featureById, pageName } from './features.mjs';
import { google, SetupError } from './google.mjs';
import { keep, keepEach } from './keep.mjs';

const DATA = 'https://analyticsdata.googleapis.com/v1beta';
export const DAYS = 30;
const RANGE = [{ startDate: `${DAYS - 1}daysAgo`, endDate: 'today' }];
export const NEEDED = [['customEvent:feature', 'feature', 'Event'], ['customEvent:step', 'step', 'Event'], ['customEvent:kind', 'kind', 'Event'], ['customEvent:mode', 'mode', 'Event'], ['customUser:class_id', 'class_id', 'User'], ['customUser:semester', 'semester', 'User']];

const property = keep(6 * 60 * 60_000, async () => {
  const chosen = process.env.GA_PROPERTY_ID?.trim().replace(/^properties\//, '');
  let id = chosen;
  if (!id) {
    const { accountSummaries = [] } = await google('https://analyticsadmin.googleapis.com/v1beta/accountSummaries?pageSize=200');
    const all = accountSummaries.flatMap((item) => item.propertySummaries ?? []);
    if (!all.length) throw new SetupError('Google Analytics hasn’t let Nate in yet. In Google Analytics, open Admin, Property access management, and add the service account’s email as a Viewer.');
    if (all.length > 1) throw new SetupError('Nate can see more than one Analytics property. Put the right number in Vercel as GA_PROPERTY_ID.');
    id = all[0].property.replace('properties/', '');
  }
  return { id };
});
const definitions = keep(10 * 60_000, async () => {
  const { dimensions = [] } = await google(`${DATA}/properties/${(await property()).id}/metadata`);
  const known = new Set(dimensions.map((item) => item.apiName));
  return { known, missing: NEEDED.filter(([api]) => !known.has(api)).map(([, name, scope]) => ({ name, scope })) };
});

export const rowsOf = (report) => (report?.rows ?? []).map((row) => ({ d: (row.dimensionValues ?? []).map((item) => item.value), m: (row.metricValues ?? []).map((item) => Number(item.value) || 0) }));
export const spec = (dimensions, metrics, filter, dateRanges = RANGE, more = {}) => ({ dimensions: dimensions.map((name) => ({ name })), metrics: metrics.map((name) => ({ name })), dateRanges, limit: '10000', ...(filter ? { dimensionFilter: filter } : {}), ...more });
export const is = (fieldName, value) => ({ filter: { fieldName, stringFilter: { matchType: 'EXACT', value } } });
export const both = (...expressions) => ({ andGroup: { expressions } });
const OPENED = is('eventName', 'feature_open');

/** Up to five reports in one request; null stays null, so a report that can't be asked for is skipped. */
async function run(requests) {
  const id = (await property()).id;
  const asked = requests.filter(Boolean);
  const reports = [];
  for (let start = 0; start < asked.length; start += 5) reports.push(...((await google(`${DATA}/properties/${id}:batchRunReports`, { method: 'POST', body: { requests: asked.slice(start, start + 5) } })).reports ?? []));
  let next = 0;
  return { reports: requests.map((item) => (item ? reports[next++] : null)), hidden: reports.some((item) => item.metadata?.subjectToThresholding) };
}

// ── Pure: what the reports mean (tests/usage.test.mjs) ──────────────────────

const percent = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);

/** Every feature with how many used it, how often and on how many days each. Small groups keep only `few`. */
export function featureRows({ byFeature, byDay, learners }) {
  const totals = new Map(rowsOf(byFeature).map((row) => [row.d[0], row.m]));
  const days = new Map();
  for (const row of rowsOf(byDay)) days.set(row.d[0], (days.get(row.d[0]) ?? 0) + row.m[0]);
  return FEATURES.map(({ id, name, place }) => {
    const [used = 0, opens = 0] = totals.get(id) ?? [];
    if (used < FEW) return { id, name, place, few: used > 0, none: used === 0 };
    return { id, name, place, learners: used, share: Math.min(100, percent(used, learners)), opensEach: opens / used, daysEach: Math.max(1, (days.get(id) ?? 0) / used) };
  }).sort((a, b) => (b.learners ?? (b.few ? 1 : 0)) - (a.learners ?? (a.few ? 1 : 0)));
}

const STEPS = [['open', 'Open a quiz'], ['first_answer', 'Answer the first question'], ['halfway', 'Reach halfway'], ['finish', 'See their score']];
export function quizSteps(report) {
  const counts = new Map(rowsOf(report).map((row) => [row.d[0], row.m[0]]));
  const opened = counts.get('open') ?? 0;
  if (opened < FEW) return null;
  const steps = STEPS.map(([id, name]) => ({ id, name, count: counts.get(id) ?? 0, share: Math.min(100, percent(counts.get(id) ?? 0, opened)) }));
  let worst = 1;
  for (let at = 2; at < steps.length; at += 1) if (steps[at - 1].share - steps[at].share > steps[worst - 1].share - steps[worst].share) worst = at;
  return { opened, steps, worst: steps[worst - 1].share > steps[worst].share ? steps[worst].id : null };
}

/** Of the people first seen in the range, the share who were back on day `n`. */
export function cohortShare(report, n) {
  const rows = rowsOf(report);
  const total = Math.max(0, ...rows.map((row) => row.m[1]));
  if (total < FEW) return null;
  return { share: percent(rows.find((row) => Number(row.d[1]) === n)?.m[0] ?? 0, total), of: total };
}

// ── The pages ───────────────────────────────────────────────────────────────

const day = (now, ago) => new Date(now - ago * 86_400_000).toISOString().slice(0, 10);
async function returning(now) {
  const id = (await property()).id;
  return Promise.all([1, 7, 30].map(async (n) => {
    try {
      const report = await google(`${DATA}/properties/${id}:runReport`, { method: 'POST', body: {
        dimensions: [{ name: 'cohort' }, { name: 'cohortNthDay' }], metrics: [{ name: 'cohortActiveUsers' }, { name: 'cohortTotalUsers' }],
        cohortSpec: { cohorts: [{ name: 'new', dimension: 'firstSessionDate', dateRange: { startDate: day(now, DAYS + n), endDate: day(now, n + 1) } }], cohortsRange: { granularity: 'DAILY', startOffset: 0, endOffset: n } },
      } });
      return { day: n, ...(cohortShare(report, n) ?? { few: true }) };
    } catch (error) { console.warn(`Return on day ${n} failed:`, error?.message); return { day: n, failed: true }; }
  }));
}

export const usage = keep(20 * 60_000, async (now) => {
  const { known, missing } = await definitions();
  const has = (name) => known.has(name);
  const F = 'customEvent:feature';
  const [{ reports: [all, byFeature, byDay, steps, ai], hidden }, back] = await Promise.all([
    run([
      spec([], ['activeUsers', 'userEngagementDuration'], OPENED),
      has(F) && spec([F], ['activeUsers', 'eventCount'], OPENED),
      has(F) && spec([F, 'date'], ['activeUsers'], OPENED),
      has('customEvent:step') && spec(['customEvent:step'], ['eventCount'], is('eventName', 'quiz_step')),
      has('customEvent:mode') && spec(['customEvent:mode'], ['eventCount'], is('eventName', 'ai_request')),
    ]),
    returning(now),
  ]);
  const learners = rowsOf(all)[0]?.m[0] ?? 0;
  return {
    updatedAt: now, days: DAYS, since: COUNTING_SINCE, missing, hidden,
    learners: learners >= FEW ? learners : null,
    features: byFeature ? featureRows({ byFeature, byDay, learners }) : null,
    quiz: steps ? quizSteps(steps) : null,
    ai: ai ? rowsOf(ai).filter((row) => row.d[0] !== '(not set)').reduce((sum, row) => sum + row.m[0], 0) : null,
    back,
  };
});

export const feature = keepEach(20 * 60_000, async (id, now) => {
  const item = featureById(id);
  const { known, missing } = await definitions();
  const base = { updatedAt: now, id, name: item.name, days: DAYS, since: COUNTING_SINCE, missing };
  if (!known.has('customEvent:feature')) return { ...base, daily: null };
  const mine = both(OPENED, is('customEvent:feature', id));
  const classes = known.has('customUser:class_id');
  const from = item.path && item.path !== '/' ? both(is('eventName', 'page_view'), { filter: { fieldName: 'pageReferrer', stringFilter: { matchType: 'PARTIAL_REGEXP', value: `^https?://[^/]+${item.path}/?([?#]|$)` } } }) : null;
  const { reports: [mineAll, all, daily, mineByClass, byClass, next], hidden } = await run([
    spec([], ['activeUsers', 'eventCount'], mine), spec([], ['activeUsers'], OPENED), spec(['date'], ['activeUsers'], mine),
    classes && spec(['customUser:class_id'], ['activeUsers'], mine), classes && spec(['customUser:class_id'], ['activeUsers'], OPENED),
    from && spec(['pagePath'], ['screenPageViews', 'activeUsers'], from),
  ]);
  const used = rowsOf(mineAll)[0]?.m ?? [0, 0];
  if (used[0] < FEW) return { ...base, few: used[0] > 0, none: used[0] === 0 };
  const everyone = new Map(rowsOf(byClass).map((row) => [row.d[0], row.m[0]]));
  const perDay = rowsOf(daily).map((row) => ({ date: `${row.d[0].slice(0, 4)}-${row.d[0].slice(4, 6)}-${row.d[0].slice(6)}`, learners: row.m[0] })).sort((a, b) => a.date.localeCompare(b.date));
  return {
    ...base, hidden, learners: used[0], share: Math.min(100, percent(used[0], rowsOf(all)[0]?.m[0] ?? 0)), opensEach: used[1] / used[0],
    daysEach: Math.max(1, perDay.reduce((sum, row) => sum + row.learners, 0) / used[0]),
    daily: perDay.map((row) => (row.learners < FEW ? { date: row.date, few: true } : row)),
    classes: classes ? classShares(rowsOf(mineByClass), everyone) : null,
    next: next ? nextPages(rowsOf(next), item.name) : null,
  };
});

export function classShares(rows, everyone) {
  return rows.filter((row) => row.d[0] && row.d[0] !== '(not set)' && row.m[0] >= FEW && (everyone.get(row.d[0]) ?? 0) >= FEW)
    .map((row) => ({ name: row.d[0], learners: row.m[0], share: Math.min(100, percent(row.m[0], everyone.get(row.d[0]))) })).sort((a, b) => b.share - a.share);
}
export function nextPages(rows, own) {
  const pages = new Map();
  let total = 0;
  for (const row of rows) {
    total += row.m[0];
    if (row.m[1] < FEW) continue;
    const name = pageName(row.d[0]);
    pages.set(name, (pages.get(name) ?? 0) + row.m[0]);
  }
  if (!pages.size) return null;
  return [...pages].map(([name, views]) => ({ name: name === own ? 'The same again' : name, share: percent(views, total) })).filter((row) => row.share > 0).sort((a, b) => b.share - a.share).slice(0, 6);
}

export const todayUse = keep(5 * 60_000, async (now) => {
  const { known } = await definitions();
  const id = (await property()).id;
  const today = [{ startDate: 'today', endDate: 'today' }];
  const [{ reports: [all, hours, before, byFeature] }, live] = await Promise.all([
    run([spec([], ['activeUsers'], null, today), spec(['hour'], ['activeUsers'], null, today), spec([], ['activeUsers'], null, [{ startDate: '7daysAgo', endDate: '7daysAgo' }]), known.has('customEvent:feature') && spec(['customEvent:feature'], ['activeUsers'], OPENED, today)]),
    google(`${DATA}/properties/${id}:runRealtimeReport`, { method: 'POST', body: { metrics: [{ name: 'activeUsers' }] } }).catch(() => null),
  ]);
  const big = (value) => (value >= FEW ? value : null);
  return {
    updatedAt: now, people: big(rowsOf(all)[0]?.m[0] ?? 0), weekAgo: big(rowsOf(before)[0]?.m[0] ?? 0), now: live ? big(rowsOf(live)[0]?.m[0] ?? 0) : null, asked: Boolean(live),
    hours: rowsOf(hours).filter((row) => /^\d+$/.test(row.d[0])).map((row) => ({ hour: Number(row.d[0]), people: row.m[0] >= FEW ? row.m[0] : null })).sort((a, b) => a.hour - b.hour),
    zone: all?.metadata?.timeZone ?? null,
    features: byFeature ? rowsOf(byFeature).map((row) => ({ ...featureById(row.d[0]), learners: row.m[0] })).filter((row) => row.name && !row.place && row.learners >= FEW).sort((a, b) => b.learners - a.learners).slice(0, 5) : null,
  };
});

export const people = keep(60 * 60_000, async (now) => {
  const { known, missing } = await definitions();
  const { reports: [all, classes] } = await run([spec([], ['activeUsers', 'userEngagementDuration'], null), known.has('customUser:class_id') && spec(['customUser:class_id'], ['activeUsers'], OPENED)]);
  const [count = 0, seconds = 0] = rowsOf(all)[0]?.m ?? [];
  return { updatedAt: now, days: DAYS, missing, people: count >= FEW ? count : null, minutesEach: count >= FEW ? seconds / 60 / count : null,
    classes: classes ? rowsOf(classes).filter((row) => row.d[0] && row.d[0] !== '(not set)' && row.m[0] >= FEW).map((row) => ({ name: row.d[0], learners: row.m[0] })).sort((a, b) => b.learners - a.learners) : null };
});
