// The Health page: is anything about to run out, and did a release break something.
import { bar, clock, count, empty, h, number, onDay, readAt } from './dom.js';
import { firstFew, fold, group, parts, rows, status } from './parts.js';

const ROLLBACK = 'https://vercel.com/grateapex/the-grate-apex-hub-1/deployments';
const tone = (percent) => (percent >= 80 ? 'c-warn' : '');
export const paceWords = (item, reset) => (item.percent >= 100 ? `It is used up. It starts again at ${clock(reset)}.` : item.runsOutAt ? `At this pace it runs out around ${clock(item.runsOutAt)}. It starts again at ${clock(reset)}.` : `It starts again at ${clock(reset)}.`);
export const worst = (project) => (project.error ? null : project.reads.percent >= project.writes.percent ? { kind: 'reads', ...project.reads } : { kind: 'writes', ...project.writes });
/** The project closest to its limit. */
export const closest = (data) => data.projects.filter((project) => !project.error).map((project) => ({ name: project.name, ...worst(project) })).sort((a, b) => b.percent - a.percent)[0];

function limitsPart(limits) {
  if (!limits.data) return group('Not connected yet', null, empty(limits.error));
  const data = limits.data;
  if (data.byHand) return group('Firebase limits today', `Google lets other apps read these only when a project has billing on, and yours are on the free plan. Tap one to see its usage in Firebase. They all start again at ${clock(data.reset)}.`, rows(data.projects.map((project) => h('a', { class: 'row', href: project.url, target: '_blank', rel: 'noopener noreferrer' }, h('div', { class: 'grow' }, h('div', { class: 'name' }, project.name), h('div', { class: 'muted small' }, project.job)), h('span', { class: 'value' }, 'Open')))), h('p', { class: 'muted small' }, 'Free each day for each project: 50,000 reads and 20,000 writes.'));
  const line = (project) => {
    const top = worst(project);
    if (!top) return fold(project.name, '–', project.job, h('p', {}, project.error));
    const meter = (name, item, limit) => h('div', {}, bar(name, `${number(item.used)} of ${number(limit)}`, Math.min(100, item.percent), { tone: tone(item.percent) }), item.runsOutAt ? h('p', { class: 'small tag warn' }, paceWords(item, data.reset)) : null);
    return fold(project.name, h('div', { class: 'meter' }, h('progress', { class: tone(top.percent), max: 100, value: Math.min(100, top.percent), 'aria-hidden': 'true' }), h('span', { class: tone(top.percent) ? 'tag warn' : '' }, `${top.percent}%`)), project.job, meter('Reads', project.reads, data.limits.reads), meter('Writes', project.writes, data.limits.writes));
  };
  const sorted = [...data.projects].sort((a, b) => (worst(b)?.percent ?? -1) - (worst(a)?.percent ?? -1));
  return [group('Firebase limits today', `How much of each project’s free limit is used. Tap one for reads and writes. All start again at ${clock(data.reset)}.`, rows(sorted.map(line))), readAt(data.updatedAt, 'Google Cloud', data)];
}

function goBack([now, before]) {
  return fold('Go back to the version before', null, 'If the newest update broke something.',
    h('p', {}, 'This swaps “', h('strong', {}, now.title), '” for “', h('strong', {}, before.title), `” from ${clock(before.at)} ${onDay(before.at, now.at)}.`),
    h('ul', {}, h('li', {}, 'Learners’ data stays as it is.'), h('li', {}, 'After it, new pushes won’t go live until you undo it in Vercel.')),
    h('p', { class: 'muted small' }, 'Vercel does the swap. On the page that opens, find ', h('strong', {}, before.sha), ', open its menu and pick Instant Rollback.'),
    h('a', { class: 'btn warn', href: ROLLBACK, target: '_blank', rel: 'noopener noreferrer' }, `Open Vercel to go back to ${before.sha}`));
}

function releasesPart(live) {
  if (!live.data) return group('Releases', null, empty(live.error));
  const lines = live.data.map((release, at) => h('div', { class: 'row' },
    h('div', { class: 'grow' }, h('div', { class: 'name' }, release.title), h('div', { class: 'muted small' }, `${at === 0 ? 'Live now. ' : ''}${release.who}, ${clock(release.at)} ${onDay(release.at, Date.now())}`)),
    live.counted ? h('div', { class: 'value' }, h('span', { class: release.crashes ? 'tag bad' : 'muted' }, release.crashes ? count(release.crashes, 'crash', 'crashes') : 'No crashes'), release.begun ? h('div', { class: 'small tag bad' }, count(release.begun, 'new error')) : null) : null));
  return [group('Crashes after each update', live.crashError ? `Crash counts: ${live.crashError}` : 'Counted on each version, however long it was live.', firstFew(lines, 4)), live.data.length > 1 ? group(null, null, goBack(live.data)) : null];
}

export function healthView(data) {
  const { up, limits } = data;
  const high = limits.data?.byHand ? [] : limits.data?.projects.filter((project) => (worst(project)?.percent ?? 0) >= 80) ?? [];
  const words = !up.up ? ['The app isn’t answering', `Tried at ${clock(up.at)}. Open it yourself to check.`, 'bad']
    : high.length ? [`The app is up. ${high.length === 1 ? `${high[0].name} is close to its limit` : `${high.length} projects are close to their limits`}`, `It answered in ${(up.ms / 1000).toFixed(1)} seconds at ${clock(up.at)}.`, 'warn']
      : [limits.data && !limits.data.byHand ? 'The app is up, with room to spare' : 'The app is up', `It answered in ${(up.ms / 1000).toFixed(1)} seconds at ${clock(up.at)}.`, 'good'];
  return [status(...words), parts('health', [['limits', 'Limits', () => limitsPart(limits)], ['releases', 'Updates', () => releasesPart(data.releases)]])];
}
