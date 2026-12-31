// The Team page.
import { bar, clock, count, dayName, empty, h, onDay, readAt, safeLink } from './dom.js';
import { firstFew, group, parts, row, rows, status } from './parts.js';

const colour = (who) => (['OrigiNAte', 'Claude', 'Pernell'].includes(who) ? `c-${who}` : 'c-other');
const CHECKS = { passed: ['good', 'Checks passed'], failed: ['bad', 'Checks failed'], running: ['warn', 'Checks running'], none: ['muted', 'No checks'], unknown: ['muted', 'Checks unknown'] };
const AT_FIRST = 12;

function history(data) {
  const now = data.updatedAt;
  const list = h('div', {});
  const fill = (events) => {
    const days = new Map();
    for (const event of events) { const day = dayName(event.at, now); days.set(day, [...(days.get(day) ?? []), event]); }
    list.replaceChildren(...[...days].map(([day, items]) => h('div', {}, h('h3', {}, day), h('div', {}, items.map((event) => h('div', { class: 'event' },
      h('time', { datetime: new Date(event.at).toISOString() }, clock(event.at)), h('span', { class: `dot ${colour(event.who)}` }),
      h('div', { class: 'what' }, h('div', {}, safeLink(event.url) ? h('a', { href: event.url, target: '_blank', rel: 'noopener noreferrer' }, event.title) : event.title), h('div', { class: 'muted small' }, `${event.who} ${event.kind} it`, event.live === false ? h('span', { class: 'tag warn' }, ' · not live yet') : null))))))));
  };
  fill(data.events.slice(0, AT_FIRST));
  const more = data.events.length > AT_FIRST ? h('button', { class: 'btn', type: 'button', onclick: () => { fill(data.events); more.remove(); } }, `Show all ${data.events.length}`) : null;
  return group('Everything that happened', `The last ${data.days} days, newest first.`, data.events.length ? list : empty('Nothing in the last 7 days.'), more);
}

export function teamView(data) {
  const now = data.updatedAt;
  const most = Math.max(1, ...data.people.map((item) => item.pushed));
  const notLive = data.events.filter((event) => event.live === false).length;
  const updated = data.live ? `The app was last updated ${onDay(data.live.at, now)} at ${clock(data.live.at)}.` : 'GitHub has no finished release to compare with.';
  const waiting = data.waiting.map((pull) => {
    const [tone, words] = CHECKS[pull.checks] ?? CHECKS.unknown;
    return h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', { class: 'name' }, pull.title), h('div', { class: 'muted small' }, `${pull.who}, ${onDay(pull.at, now)}. `, h('span', { class: `tag ${tone}` }, pull.draft ? `Draft. ${words}` : words))), safeLink(pull.url) ? h('a', { class: 'btn', href: pull.url, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Open number ${pull.number} on GitHub` }, 'Open') : null);
  });
  return [
    !data.live ? status('Live version unknown', updated) : notLive ? status(`${count(notLive, 'change')} not live yet`, updated, 'warn') : status('Everything pushed is live', updated, 'good'),
    parts('team', [
      ['now', 'Now', () => [group('Waiting to be merged', waiting.length ? 'Finished work that isn’t in the app yet.' : null, waiting.length ? rows(waiting) : empty('Nothing is waiting.')),
        group('New for learners this week', 'From the What’s new notes they see.', data.plainWords.length ? firstFew(data.plainWords.map((item) => row(item.title, null, item.detail)), 3) : empty('No notes in the last 7 days.'))]],
      ['people', 'People', () => group('Who did what', `${data.complete ? '' : 'At least '}${count(data.pushed, 'change')} and ${count(data.merged, 'merge')} in ${data.days} days.`, h('div', { class: 'bars' }, data.people.map((item) => bar(item.who, [item.pushed ? count(item.pushed, 'change') : null, item.merged ? count(item.merged, 'merge') : null].filter(Boolean).join(', '), item.pushed, { max: most, tone: colour(item.who) }))), data.people.length ? null : empty('Nothing was pushed in the last 7 days.'))],
      ['history', 'History', () => history(data)],
    ]),
    readAt(now, 'GitHub', data),
  ];
}
