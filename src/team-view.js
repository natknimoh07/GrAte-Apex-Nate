// The Team page.
import { clock, dayName, h, safeLink } from './dom.js';

const colour = (who) => (['OrigiNAte', 'Claude', 'Pernell'].includes(who) ? `c-${who}` : 'c-other');
const link = (url, text) => (safeLink(url) ? h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, text) : text);
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const CHECKS = { passed: ['good', 'Checks passed'], failed: ['bad', 'Checks failed'], running: ['soon', 'Checks running'], none: ['', 'No checks'], unknown: ['', 'Checks unknown'] };
const SHOWN_AT_FIRST = 25;
const NOTES_AT_FIRST = 5;

export function teamView(data) {
  const now = data.updatedAt;
  const most = Math.max(1, ...data.people.map((row) => row.pushed));
  const waitingToGoLive = data.events.filter((event) => event.live === false).length;

  const live = h('section', { class: 'card' },
    h('div', { class: 'head' },
      h('h2', {}, !data.live ? 'Live version unknown' : waitingToGoLive ? `${count(waitingToGoLive, 'change')} not live yet` : 'Everything pushed is live'),
      h('p', { class: 'muted' }, data.live ? `The live app was last updated ${dayName(data.live.at, now).toLowerCase().replace(/^(?!today|yesterday)/, 'on ')} at ${clock(data.live.at)}.` : 'GitHub has no finished release to compare with.')),
    data.stale ? h('p', { class: 'problem' }, `GitHub didn’t answer, so this is from ${clock(now)}.`) : null);

  const note = (item) => h('div', { class: 'row' }, h('div', {}, h('div', {}, item.title), item.detail ? h('div', { class: 'muted small' }, item.detail) : null));
  const notes = h('div', {}, data.plainWords.slice(0, NOTES_AT_FIRST).map(note));
  const allNotes = data.plainWords.length > NOTES_AT_FIRST
    ? h('div', {}, h('button', { class: 'btn', type: 'button', onclick: (event) => { notes.replaceChildren(...data.plainWords.map(note)); event.currentTarget.remove(); } }, `Show all ${data.plainWords.length}`)) : null;
  const words = h('section', {},
    h('div', { class: 'head' }, h('h2', {}, 'This week in plain words'), h('p', { class: 'muted small' }, 'From the What’s new notes learners see.')),
    data.plainWords.length
      ? [notes, allNotes]
      : h('p', { class: 'muted' }, 'No What’s new notes in the last 7 days.'));

  const who = h('section', {},
    h('div', { class: 'head' }, h('h2', {}, 'Who did what'), h('p', { class: 'muted small' }, `${data.complete ? '' : 'At least '}${count(data.pushed, 'change')} pushed and ${count(data.merged, 'merge')} in the last ${data.days} days.`)),
    h('div', { class: 'bars' }, data.people.map((row) => h('div', {},
      h('div', { class: 'bar-top' }, h('span', {}, row.who), h('span', { class: 'muted' }, [row.pushed ? count(row.pushed, 'change') : null, row.merged ? count(row.merged, 'merge') : null].filter(Boolean).join(', '))),
      h('progress', { class: colour(row.who), max: most, value: row.pushed, 'aria-label': `${row.who}: ${count(row.pushed, 'change')}` })))),
    data.people.length ? null : h('p', { class: 'muted' }, 'Nothing was pushed in the last 7 days.'));

  const waiting = h('section', {},
    h('h2', {}, 'Waiting to be merged'),
    data.waiting.length
      ? data.waiting.map((pull) => {
        const [tone, text] = CHECKS[pull.checks] ?? CHECKS.unknown;
        return h('div', { class: 'card' },
          h('div', { class: 'head' }, h('strong', {}, pull.title), h('span', { class: 'muted small' }, `Number ${pull.number}, by ${pull.who}. Opened ${dayName(pull.at, now).toLowerCase().replace(/^(?!today|yesterday)/, 'on ')}.`), h('span', { class: `tag small ${tone}` }, pull.draft ? `Draft. ${text}` : text)),
          safeLink(pull.url) ? h('div', {}, h('a', { class: 'btn', href: pull.url, target: '_blank', rel: 'noopener noreferrer' }, 'Open on GitHub')) : null);
      })
      : h('p', { class: 'muted' }, 'Nothing is waiting.'));

  const list = h('div', {});
  const fill = (events) => {
    const days = new Map();
    for (const event of events) { const day = dayName(event.at, now); days.set(day, [...(days.get(day) ?? []), event]); }
    list.replaceChildren(...[...days].map(([day, items]) => h('div', {}, h('div', { class: 'day' }, day), h('div', {}, items.map((event) => h('div', { class: 'event' },
      h('time', { datetime: new Date(event.at).toISOString() }, clock(event.at)),
      h('span', { class: `dot ${colour(event.who)}` }),
      h('div', { class: 'what' }, h('div', {}, link(event.url, event.title)), h('div', { class: 'muted small' }, `${event.who} · ${event.kind}${event.pull ? ` number ${event.pull}` : ''}`, event.live === false ? h('span', { class: 'tag soon' }, ' · not live yet') : null))))))));
  };
  fill(data.events.slice(0, SHOWN_AT_FIRST));
  const more = data.events.length > SHOWN_AT_FIRST ? h('button', { class: 'btn', type: 'button', onclick: () => { fill(data.events); more.remove(); } }, `Show all ${data.events.length}`) : null;
  const history = h('section', {}, h('h2', {}, 'Everything that happened'), data.events.length ? list : h('p', { class: 'muted' }, 'Nothing in the last 7 days.'), more);

  return h('div', { class: 'two' },
    h('div', {}, live, waiting, who, words),
    h('div', {}, history, h('p', { class: 'muted small' }, `Read from GitHub at ${clock(now)}.`)));
}
