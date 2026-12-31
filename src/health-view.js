// The Health page.
import { bar, clock, count, empty, h, number, onDay, readAt, title } from './dom.js';

const ROLLBACK = 'https://vercel.com/grateapex/the-grate-apex-hub-1/deployments';
const tone = (percent) => (percent >= 80 ? 'c-gold' : '');
export const paceWords = (item, reset) => (item.percent >= 100 ? `It is used up. It starts again at ${clock(reset)}.` : item.runsOutAt ? `At this pace it runs out around ${clock(item.runsOutAt)}. It starts again at ${clock(reset)}.` : `It starts again at ${clock(reset)}.`);

export function allowanceList(data) {
  const meter = (name, item, limit) => h('div', {}, bar(name, `${item.percent}%`, Math.min(100, item.percent), { tone: tone(item.percent) }), h('div', { class: 'muted small under' }, `${number(item.used)} of ${number(limit)}`));
  return h('div', { class: 'lines' }, data.projects.map((project) => h('div', { class: 'line' },
    h('div', { class: 'bar-top' }, h('strong', {}, project.name), h('span', { class: 'muted small' }, project.job)),
    project.error ? h('p', { class: 'muted small' }, project.error) : h('div', { class: 'pair' }, meter('Reads', project.reads, data.limits.reads), meter('Writes', project.writes, data.limits.writes)),
    ['reads', 'writes'].filter((kind) => project[kind]?.runsOutAt).map((kind) => h('p', { class: 'tag soon small' }, `${kind === 'reads' ? 'Reads' : 'Writes'}: ${paceWords(project[kind], data.reset).replace(/^[AI]/, (letter) => letter.toLowerCase())}`)))));
}

/** The short version, for the front page on a laptop. */
export function allowanceTable(data) {
  const cell = (item) => h('td', { class: item?.percent >= 80 ? 'tag soon' : '' }, item ? `${item.percent}%` : '–');
  return h('table', {}, h('thead', {}, h('tr', {}, ['Project', 'What it holds', 'Reads', 'Writes'].map((name) => h('th', { scope: 'col' }, name)))),
    h('tbody', {}, data.projects.map((project) => h('tr', {}, h('th', { scope: 'row' }, project.name), h('td', { class: 'muted' }, project.job), cell(project.reads), cell(project.writes)))));
}

function goBack(releases) {
  const [now, before] = releases;
  const area = h('div', {});
  const start = () => area.replaceChildren(h('button', { class: 'btn warn', type: 'button', onclick: ask }, 'Go back to the version before'));
  const ask = () => area.replaceChildren(h('div', { class: 'card', role: 'group', 'aria-label': 'Go back to the version before' },
    h('p', {}, 'This swaps “', h('strong', {}, now.title), '” for “', h('strong', {}, before.title), `” from ${clock(before.at)} ${onDay(before.at, now.at)}.`),
    h('ul', {}, h('li', {}, 'Learners’ data stays as it is.'), h('li', {}, 'After it, new pushes won’t go live until you undo it in Vercel.')),
    h('p', { class: 'muted small' }, 'Vercel does the swap. On the page that opens, check you are choosing ', h('strong', {}, before.sha), ', then use its menu and pick Instant Rollback.'),
    h('div', { class: 'row-buttons' }, h('a', { class: 'btn warn', href: ROLLBACK, target: '_blank', rel: 'noopener noreferrer' }, `Open Vercel to go back to ${before.sha}`), h('button', { class: 'btn', type: 'button', onclick: start }, 'Cancel'))));
  start();
  return area;
}

export function healthView(data) {
  const up = data.up.up
    ? title('The app is up', `It answered in ${(data.up.ms / 1000).toFixed(1)} seconds at ${clock(data.up.at)}.`)
    : title('The app isn’t answering', `Tried at ${clock(data.up.at)}. Open it yourself to check.`);
  const limits = data.limits;
  const live = data.releases;
  return h('div', { class: 'two' },
    h('div', {}, h('section', {}, up),
      h('section', {}, title('Firebase allowance today', limits.data ? `Free limits for each project, started again at ${clock(limits.data.from)}. They reset next at ${clock(limits.data.reset)}.` : null),
        limits.data ? [allowanceList(limits.data), readAt(limits.data.updatedAt, 'Google Cloud', { stale: limits.data.stale })] : empty(limits.error))),
    h('div', {}, h('section', {}, title('Is each release safe?', 'Crashes counted on each version, however long it was live.'),
      live.data ? [
        live.crashError ? h('p', { class: 'muted' }, `Crash counts: ${live.crashError}`) : null,
        live.data.length > 1 ? goBack(live.data) : null,
        h('div', { class: 'lines' }, live.data.map((release, at) => h('div', { class: 'line split' },
          h('div', {}, h('div', {}, release.title), h('div', { class: 'muted small' }, `${at === 0 ? 'Live now. ' : ''}${release.who}, ${clock(release.at)} ${onDay(release.at, Date.now())}`)),
          live.counted ? h('div', { class: `right ${release.crashes ? 'tag bad' : 'muted'}` }, release.crashes ? count(release.crashes, 'crash', 'crashes') : 'None', release.begun ? h('div', { class: 'small' }, `${count(release.begun, 'new error')}`) : null) : null)))]
        : empty(live.error))));
}
