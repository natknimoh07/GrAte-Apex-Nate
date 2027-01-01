// The front page: what needs the owner first, then one line for each other page.
import { bar, clock, count, dayName, empty, h, number, s, shortDay, stat, svg } from './dom.js';
import { closest, paceWords } from './health-view.js';
import { fold, group, row, rows, status } from './parts.js';

function hourBars(hours) {
  const [w, height] = [360, 100];
  const most = Math.max(...hours.map((item) => item.people ?? 0));
  if (!most) return empty('Too few people in any hour to show yet.');
  const last = hours.at(-1).hour;
  const wide = w / (last + 1);
  return svg(w, height, `People in each hour today. The busiest had ${most}.`, hours.map((item) => (item.people ? s('rect', { x: item.hour * wide + 1.5, width: Math.max(1, wide - 3), y: height - 18 - (item.people / most) * (height - 22), height: (item.people / most) * (height - 22), rx: 2, class: item.hour === last ? 'c-blue' : 'c-soft' }, s('title', {}, `${item.hour}:00: ${item.people}`)) : null)),
    s('text', { x: 0, y: height - 4 }, '00:00'), last > 3 ? s('text', { x: w, y: height - 4, 'text-anchor': 'end' }, `${String(last).padStart(2, '0')}:00`) : null);
}

export function headline(data) {
  const needs = (data.limits.data?.warnings.length ?? 0) + (data.waiting.data?.crashes ? 1 : 0) + (data.waiting.data?.questions ? 1 : 0) + (data.team.data?.merges ? 1 : 0);
  if (!data.up.up) return ['The app isn’t answering', 'Open it yourself to check.', 'bad'];
  if (needs) return [`The app is up. ${['One thing needs', 'Two things need', 'Three things need', 'Four things need'][needs - 1] ?? `${needs} things need`} you`, null, 'warn'];
  return [data.limits.error || data.waiting.error || data.team.error ? 'The app is up' : 'The app is up. Nothing needs you', null, 'good'];
}

export function todayView(data, allowed) {
  const { limits, use, waiting, team, live } = data;
  const link = (page) => (allowed.includes(page) ? `#${page}` : null);
  const people = use.data;
  // Nothing from Google yet: say it once, not in every part.
  const apart = limits.error && limits.error === use.error;
  const jobs = [
    ...(limits.data?.warnings.map((item) => row(`${item.project}: ${item.kind}`, h('span', { class: 'tag warn' }, `${item.percent}% used`), paceWords(item, limits.data.reset), link('health'), 'limits')) ?? []),
    waiting.data?.crashes ? row(waiting.data.crashes === 1 ? 'New crash' : 'New crashes', h('span', { class: 'count bad' }, number(waiting.data.crashes)), null, link('inbox'), 'crash') : null,
    waiting.data?.questions ? row(waiting.data.questions === 1 ? 'Reported question' : 'Reported questions', h('span', { class: 'count' }, number(waiting.data.questions)), null, link('inbox'), 'question') : null,
    team.data?.merges ? row(team.data.merges === 1 ? 'Change to merge' : 'Changes to merge', h('span', { class: 'count' }, number(team.data.merges)), null, link('team'), 'now') : null,
  ].filter(Boolean);
  const day = new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'Africa/Accra' }).format(data.now - 7 * 86_400_000);
  const released = live.data?.list ?? [];
  const today = released.filter((item) => dayName(item.at, data.now) === 'Today');
  const near = limits.data && !limits.data.byHand ? closest(limits.data) : null;
  const known = people?.features;
  return [
    status(...headline(data)),
    jobs.length || !apart ? group('Needs you', null, jobs.length ? rows(jobs) : empty('Nothing right now.'), waiting.error && waiting.error !== limits.error ? empty(`Inbox: ${waiting.error}`) : null) : null,
    apart ? group('Google isn’t connected', null, h('p', { class: 'muted' }, 'Learners, features, limits and the Inbox show here once it is.'), fold('What to do', null, null, h('p', {}, limits.error))) : null,
    apart ? null : group('Learners today', null, people ? [
      h('div', { class: 'stats' }, stat(people.people ? number(people.people) : 'Under 5', 'so far today'), people.asked ? stat(people.now ? number(people.now) : 'Under 5', 'in the last 30 minutes') : null, people.weekAgo ? stat(number(people.weekAgo), `all of last ${day}`) : null),
      people.hours.length ? fold('Hour by hour', null, 'Google can be several hours behind.', hourBars(people.hours)) : null] : empty(use.error)),
    group('At a glance', null, rows(
      apart ? null : fold('Most used today', known?.[0]?.name ?? '–', null, !people ? empty(use.error) : known === null ? empty('This needs “feature” in Google Analytics first.') : known.length ? known.map((item) => bar(item.name, count(item.learners, 'learner'), item.learners, { max: Math.max(people.people ?? 0, known[0].learners), href: allowed.includes('usage') ? `#usage/${item.id}` : null })) : empty('No feature has 5 learners yet today.')),
      apart ? null : near ? row('Closest to its limit', `${near.name}, ${near.percent}%`, null, link('health'), 'limits') : limits.data ? row('Firebase limits', 'See each', null, link('health'), 'limits') : row('Firebase limits', '–', limits.error),
      live.error ? row('Went live today', '–', live.error) : today.length ? fold('Went live today', String(today.length), null, rows(today.map((item) => row(item.title, clock(item.at), item.who)))) : row('Last went live', released[0] ? shortDay(released[0].at) : '–', released[0]?.title, link('team'), 'history'),
      team.data?.events.length ? fold('Latest from the team', team.data.events[0].who, null, rows(team.data.events.map((event) => row(event.title, null, `${event.who}, ${dayName(event.at, data.now).toLowerCase()} at ${clock(event.at)}`)))) : null)),
  ];
}
