// The front page, which is also the laptop dashboard.
import { bar, clock, count, dayName, empty, h, number, s, shortDay, svg, title } from './dom.js';
import { allowanceTable, paceWords } from './health-view.js';

function hourBars(hours) {
  const [w, height] = [360, 110];
  const most = Math.max(...hours.map((row) => row.people ?? 0));
  if (!most) return empty('Too few people in any hour to show yet.');
  const last = hours.at(-1).hour;
  const wide = w / (last + 1);
  return svg(w, height, `People in each hour today. The busiest had ${most}.`, hours.map((row) => (row.people ? s('rect', { x: row.hour * wide + 1.5, width: Math.max(1, wide - 3), y: height - 18 - (row.people / most) * (height - 22), height: (row.people / most) * (height - 22), rx: 2, class: row.hour === last ? 'c-teal' : 'c-blue' }, s('title', {}, `${row.hour}:00: ${row.people}`)) : null)),
    s('text', { x: 0, y: height - 4 }, '00:00'), last > 3 ? s('text', { x: w, y: height - 4, 'text-anchor': 'end' }, `${String(last).padStart(2, '0')}:00`) : null);
}

export function headline(data) {
  const needs = (data.limits.data?.warnings.length ?? 0) + (data.waiting.data?.crashes ? 1 : 0) + (data.waiting.data?.questions ? 1 : 0) + (data.team.data?.merges ? 1 : 0);
  if (!data.up.up) return 'The app isn’t answering.';
  if (needs) return `The app is up. ${['One thing needs', 'Two things need', 'Three things need', 'Four things need'][needs - 1] ?? `${needs} things need`} you.`;
  return data.limits.error || data.waiting.error || data.team.error ? 'The app is up.' : 'The app is up. Nothing needs you.';
}

export function todayView(data, allowed) {
  const { limits, use, waiting, team, live } = data;
  const go = (page, value, words, tone) => (value ? h(allowed.includes(page) ? 'a' : 'div', { href: allowed.includes(page) ? `#${page}` : null, class: 'line split' }, h('div', { class: 'needs' }, h('strong', { class: `big ${tone}` }, number(value)), words), h('span', { class: 'muted' }, '›')) : null);
  const jobs = [go('inbox', waiting.data?.crashes, waiting.data?.crashes === 1 ? 'new crash' : 'new crashes', 'c-orange'), go('inbox', waiting.data?.questions, waiting.data?.questions === 1 ? 'reported question' : 'reported questions', 'c-gold'), go('team', team.data?.merges, team.data?.merges === 1 ? 'change waiting to be merged' : 'changes waiting to be merged', 'c-blue')].filter(Boolean);
  const people = use.data;
  // Nothing from Google yet: say it once, not in every part.
  const apart = limits.error && limits.error === use.error;
  const day = new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'Africa/Accra' }).format(data.now - 7 * 86_400_000);
  const today = live.data?.list.filter((item) => dayName(item.at, data.now) === 'Today') ?? [];
  return h('div', { class: 'one wide' },
    h('p', { class: 'lead big' }, headline(data)),
    apart ? h('div', { class: 'card' }, h('h2', {}, 'Google isn’t connected'), h('p', {}, limits.error)) : null,
    limits.data?.warnings.map((item) => h('div', { class: 'warning' }, h('strong', {}, `${item.project}: ${item.percent}% of today’s ${item.kind} used`), h('span', {}, paceWords(item, limits.data.reset)))),
    h('div', { class: 'two' },
      h('div', {},
        apart ? null : h('section', {}, h('h2', { class: 'small-title' }, 'People today'), people ? [
          h('div', { class: 'today' }, h('strong', { class: 'big huge' }, people.people ? number(people.people) : 'Under 5'), h('div', { class: 'muted small' }, people.weekAgo ? h('div', {}, `Last ${day} ended on ${number(people.weekAgo)}`) : null, people.asked ? h('div', {}, people.now ? `${number(people.now)} in the last 30 minutes` : 'Under 5 in the last 30 minutes') : null)),
          people.hours.length ? hourBars(people.hours) : null, h('p', { class: 'muted small' }, 'Google Analytics can be several hours behind.')] : empty(use.error)),
        h('section', {}, title('Waiting for you'), jobs.length ? h('div', { class: 'lines' }, jobs) : waiting.error ? null : empty('Nothing.'), waiting.error && waiting.error !== limits.error ? empty(`Inbox: ${waiting.error}`) : null),
        limits.data ? h('section', { class: 'laptop' }, title('Firebase allowance today'), allowanceTable(limits.data)) : apart ? null : h('section', {}, title('Firebase allowance today'), empty(limits.error))),
      h('div', {},
        apart ? null : h('section', {}, title('Most used today'), !people ? empty(use.error) : people.features === null ? empty('This needs “feature” in Google Analytics first.') : people.features.length ? h('div', { class: 'bars' }, people.features.map((item) => bar(item.name, count(item.learners, 'learner'), item.learners, { max: Math.max(people.people ?? 0, people.features[0].learners), href: allowed.includes('usage') ? `#usage/${item.id}` : null }))) : empty('No feature has 5 learners yet today.')),
        h('section', {}, title('Went live today'), live.error ? empty(live.error) : today.length ? h('div', { class: 'lines' }, today.map((item) => h('div', { class: 'line' }, h('div', {}, item.title), h('div', { class: 'muted small' }, `${item.who}, ${clock(item.at)}`)))) : empty(live.data.list[0] ? `Nothing yet. The last was on ${shortDay(live.data.list[0].at)}: ${live.data.list[0].title}` : 'Nothing yet.')),
        h('section', { class: 'laptop' }, title('Latest from the team'), team.data ? h('div', { class: 'lines' }, team.data.events.map((event) => h('div', { class: 'line' }, h('div', {}, event.title), h('div', { class: 'muted small' }, `${event.who} · ${event.kind} · ${dayName(event.at, data.now)}, ${clock(event.at)}`)))) : empty(team.error)))));
}
