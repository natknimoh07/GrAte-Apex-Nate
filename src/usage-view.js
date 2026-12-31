// The Usage page and a feature's own page.
import { bar, count, empty, h, missingCard, number, readAt, s, shortDay, stat, svg, title } from './dom.js';

const one = (value) => (Math.round(value * 10) / 10).toLocaleString('en-GB');
const smallNote = (data) => (data.hidden ? h('p', { class: 'muted small' }, 'Google left out some small groups to protect people’s privacy, so a few numbers may be low.') : null);
const middle = (values) => { const list = [...values].sort((a, b) => a - b); return list[Math.floor(list.length / 2)]; };

/** Right: more learners. Up: used on more days by each. The lines are the middle feature. */
export function keepMap(features) {
  const list = features.filter((item) => item.learners && !item.place);
  if (list.length < 4) return empty(`This needs at least 4 features used by 5 or more learners. So far: ${list.length}.`);
  const [w, height, pad] = [360, 300, 26];
  const xs = list.map((item) => item.share); const ys = list.map((item) => item.daysEach);
  const scale = (values, size) => { const [low, high] = [Math.min(...values), Math.max(...values)]; return (value) => (high === low ? size / 2 : pad + ((value - low) / (high - low)) * (size - 2 * pad)); };
  const x = scale(xs, w); const yUp = scale(ys, height); const y = (value) => height - yUp(value);
  const [mx, my] = [middle(xs), middle(ys)];
  const kind = (item) => (item.share >= mx ? (item.daysEach >= my ? 'c-gold' : 'c-orange') : item.daysEach >= my ? 'c-teal' : 'c-grey');
  const taken = [{ a: 0, b: 120, y: 11 }, { a: w - 90, b: w, y: 11 }, { a: 0, b: 70, y: height - 11 }, { a: w - 105, b: w, y: height - 11 }, ...list.map((item) => ({ a: x(item.share) - 6, b: x(item.share) + 6, y: y(item.daysEach) }))];
  const dots = [...list].sort((a, b) => b.learners - a.learners).map((item) => {
    const [cx, cy] = [x(item.share), y(item.daysEach)];
    const wide = item.name.length * 5.6;
    const left = cx + 9 + wide > w;
    const box = { a: left ? cx - 9 - wide : cx + 9, b: left ? cx - 9 : cx + 9 + wide, y: cy };
    const clear = box.a >= 0 && !taken.some((other) => Math.abs(other.y - box.y) < 13 && other.a < box.b && box.a < other.b);
    if (clear) taken.push(box);
    return s('g', { class: kind(item) }, s('title', {}, `${item.name}: ${item.share}% of learners, ${one(item.daysEach)} days each`), s('circle', { cx, cy, r: 5 }), clear ? s('text', { x: left ? cx - 9 : cx + 9, y: cy + 4, 'text-anchor': left ? 'end' : 'start' }, item.name) : null);
  });
  const corner = (cx, cy, anchor, text) => s('text', { x: cx, y: cy, 'text-anchor': anchor, class: 'corner' }, text);
  return h('div', {}, svg(w, height, 'Features by how many learners use them and how many days each uses them. The same numbers are in the list below.',
    s('rect', { width: w, height, rx: 12, class: 'ground' }), s('line', { x1: x(mx), x2: x(mx), y1: 0, y2: height }), s('line', { x1: 0, x2: w, y1: y(my), y2: y(my) }),
    corner(8, 15, 'start', 'Loved, hidden: push'), corner(w - 8, 15, 'end', 'Your core: keep'), corner(8, height - 7, 'start', 'Rarely used'), corner(w - 8, height - 7, 'end', 'Tried, dropped: fix'), dots),
  h('div', { class: 'bar-top muted small under' }, h('span', {}, 'Up: used on more days'), h('span', {}, 'Right: more learners')));
}

function featureList(features) {
  let most = true;
  const used = features.filter((item) => item.learners && !item.place);
  const few = features.filter((item) => !item.learners && !item.place);
  const list = h('div', { class: 'bars' });
  const tabs = h('div', { class: 'switch', role: 'group', 'aria-label': 'Order' });
  const draw = () => {
    tabs.replaceChildren(...[['Most used', true], ['Least used', false]].map(([name, value]) => h('button', { type: 'button', 'aria-pressed': String(most === value), onclick: () => { most = value; draw(); } }, name)));
    const rows = most ? used : [...used].reverse();
    const quiet = few.length ? h('p', { class: 'muted small' }, h('strong', {}, 'Fewer than 5 learners, or none: '), few.map((item) => item.name).join(', '), '.') : null;
    const bars = rows.map((item) => bar(item.name, `${item.share}%`, item.share, { href: `#usage/${item.id}` }));
    list.replaceChildren(...(most ? [...bars, quiet] : [quiet, ...bars]).filter(Boolean));
  };
  draw();
  return [tabs, list];
}

export function usageView(data, worth) {
  const features = data.features;
  const back = data.back;
  const waiting = `The app started counting on ${shortDay(Date.parse(data.since))}.`;
  return h('div', { class: 'two' },
    h('div', {}, missingCard(data.missing),
      h('section', {}, title('What to keep, push or fix', `Every feature, last ${data.days} days.`), features ? keepMap(features) : empty('This needs “feature” in Google Analytics first.')),
      h('section', {}, title('All features', data.learners ? `Share of the ${number(data.learners)} learners who used it. Tap one to see more.` : waiting), features?.some((item) => item.learners) ? featureList(features) : empty('No data yet.')),
      features ? h('section', {}, title('Pages people pass through'), h('div', { class: 'bars' }, features.filter((item) => item.place && item.learners).map((item) => bar(item.name, `${item.share}%`, item.share, { tone: 'c-grey' }))), features.some((item) => item.place && item.learners) ? null : empty('No data yet.')) : null),
    h('div', {},
      h('section', {}, title('Where quizzes lose people', data.quiz ? `Of ${count(data.quiz.opened, 'quiz', 'quizzes')} opened. Orange is the biggest drop.` : null),
        data.quiz ? h('div', { class: 'bars' }, data.quiz.steps.map((step) => bar(step.name, `${step.share}%`, step.share, { tone: step.id === data.quiz.worst ? 'c-orange' : '' }))) : empty(`No data yet. ${waiting}`)),
      h('section', {}, title('New people who return', 'Of people first seen in a 30-day stretch, how many were back on exactly that day.'),
        h('div', { class: 'stats' }, back.map((item) => stat(item.share === undefined ? '–' : `${item.share}%`, `${item.day === 1 ? 'next day' : `day ${item.day}`}${item.of ? `, of ${number(item.of)}` : item.few ? ', too few yet' : ', no answer'}`)))),
      h('section', {}, title('Searches that found nothing', 'Words searched at least 3 times, this month and last. A list of what to add next.'),
        data.searches ? (data.searches.list.length ? h('div', { class: 'lines' }, data.searches.list.map((row) => h('div', { class: 'line split' }, h('div', {}, row.text), h('strong', {}, number(row.count))))) : empty('Nothing has been searched 3 times without a result.')) : empty('No answer just now.')),
      h('section', {}, title('AI help'), data.ai === null ? empty('This needs “mode” in Google Analytics first.') : h('p', {}, `${count(data.ai, 'question')} to the AI helpers in ${data.days} days.`)),
      worth ? h('a', { class: 'btn', href: '#worth' }, 'What each feature is worth') : null,
      smallNote(data), readAt(data.updatedAt, 'Google Analytics', { ...data, late: true })));
}

/** Learners a day. A day with fewer than 5 is a gap, and the marks are What's new notes. */
export function dayChart(daily, news, now, days) {
  const [w, height, top, foot] = [360, 170, 22, 20];
  const start = Date.parse(new Date(now - (days - 1) * 86_400_000).toISOString().slice(0, 10));
  const x = (at) => 4 + ((at - start) / ((days - 1) * 86_400_000)) * (w - 8);
  const known = daily.filter((row) => row.learners).map((row) => ({ at: Date.parse(row.date), learners: row.learners })).filter((row) => row.at >= start);
  if (!known.length) return empty('No day has had 5 or more learners yet.');
  const most = Math.max(...known.map((row) => row.learners));
  const y = (value) => top + (1 - value / most) * (height - top - foot);
  const runs = [];
  for (const row of known) { const last = runs.at(-1); if (last && row.at - last.at(-1).at <= 86_400_000) last.push(row); else runs.push([row]); }
  const marks = [...new Set(news.map((item) => item.date))].map(Date.parse).filter((at) => at >= start);
  return h('div', {}, svg(w, height, `Learners a day. The most was ${most}, and the latest day shows ${known.at(-1).learners}.`,
    marks.map((at) => s('line', { x1: x(at), x2: x(at), y1: top, y2: height - foot, class: 'mark' })), s('line', { x1: 0, x2: w, y1: height - foot, y2: height - foot }),
    s('text', { x: 4, y: 12 }, `Most: ${most}`), s('text', { x: 4, y: height - 4 }, shortDay(start)), s('text', { x: w - 4, y: height - 4, 'text-anchor': 'end' }, 'Today'),
    runs.map((run) => s('g', { class: 'c-blue' }, run.length > 1 ? s('polyline', { points: run.map((row) => `${x(row.at)},${y(row.learners)}`).join(' ') }) : null, run.map((row) => s('circle', { cx: x(row.at), cy: y(row.learners), r: run.length > 1 ? 2 : 4 }, s('title', {}, `${shortDay(row.at)}: ${row.learners}`)))))));
}

export function featureView(data) {
  const back = h('a', { href: '#usage', class: 'tag good' }, '‹ Usage');
  if (data.daily === null) return h('div', { class: 'one' }, back, missingCard(data.missing));
  if (data.few || data.none) return h('div', { class: 'one' }, back, h('section', {}, title(data.none ? 'Nobody counted yet' : 'Fewer than 5 learners so far'), empty(`Numbers show once 5 learners use it in ${data.days} days. The app started counting on ${shortDay(Date.parse(data.since))}.`)), readAt(data.updatedAt, 'Google Analytics', { ...data, late: true }));
  const news = data.news ?? [];
  return h('div', { class: 'two' },
    h('div', {}, back, h('section', {}, title('Learners a day', 'Dashed lines are days you told learners something was new.'), dayChart(data.daily, news, data.updatedAt, data.days)),
      h('div', { class: 'stats' }, stat(`${data.share}%`, 'of learners use it'), stat(one(data.daysEach), 'days each'), stat(one(data.opensEach), 'opens each')),
      news.length ? h('section', {}, title('What went live'), h('div', { class: 'lines' }, news.slice(0, 8).map((item) => h('div', { class: 'line split' }, h('div', {}, item.title), h('span', { class: 'muted small' }, shortDay(Date.parse(item.date))))))) : null),
    h('div', {}, h('section', {}, title('Who uses it', 'Share of each class.'), !data.classes ? empty('This needs “class_id” in Google Analytics first.') : data.classes.length ? h('div', { class: 'bars' }, data.classes.map((row) => bar(row.name, `${row.share}%`, row.share))) : empty('No class has 5 learners here yet.')),
      h('section', {}, title('What they open next', 'Pages opened straight after it.'), data.next ? h('div', { class: 'bars' }, data.next.map((row) => bar(row.name, `${row.share}%`, row.share))) : empty('Not enough to show, or this one has no page of its own.')),
      h('p', { class: 'muted small' }, 'For the questions most got wrong, open GrAte Apex: Settings, Help, Hardest questions.'),
      smallNote(data), readAt(data.updatedAt, 'Google Analytics', { ...data, late: true })));
}
