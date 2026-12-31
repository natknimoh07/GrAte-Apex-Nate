// The Usage page and a feature's own page.
import { bar, count, empty, h, number, readAt, s, shortDay, stat, svg } from './dom.js';
import { missingNames } from './missing.js';
import { firstFew, fold, group, parts, row, rows } from './parts.js';

const one = (value) => (Math.round(value * 10) / 10).toLocaleString('en-GB');
const middle = (values) => { const list = [...values].sort((a, b) => a - b); return list[Math.floor(list.length / 2)]; };

/** The same as the groups, as a picture. Right: more learners. Up: used on more days by each. The lines are the middle feature. */
function keepMap(list) {
  const [w, height, pad] = [360, 300, 26];
  const xs = list.map((item) => item.share); const ys = list.map((item) => item.daysEach);
  const scale = (values, size) => { const [low, high] = [Math.min(...values), Math.max(...values)]; return (value) => (high === low ? size / 2 : pad + ((value - low) / (high - low)) * (size - 2 * pad)); };
  const x = scale(xs, w); const yUp = scale(ys, height); const y = (value) => height - yUp(value);
  const [mx, my] = [middle(xs), middle(ys)];
  const kind = (item) => ({ keep: 'c-blue', push: 'c-good', fix: 'c-bad', rethink: 'c-grey' })[choice(item, mx, my)];
  const taken = [{ a: 0, b: 40, y: 11 }, { a: w - 40, b: w, y: 11 }, { a: 0, b: 70, y: height - 11 }, { a: w - 30, b: w, y: height - 11 }, ...list.map((item) => ({ a: x(item.share) - 6, b: x(item.share) + 6, y: y(item.daysEach) }))];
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
    corner(8, 15, 'start', 'Push'), corner(w - 8, 15, 'end', 'Keep'), corner(8, height - 7, 'start', 'Rethink'), corner(w - 8, height - 7, 'end', 'Fix'), dots),
  h('div', { class: 'bar-top muted small under' }, h('span', {}, 'Up: used on more days'), h('span', {}, 'Right: more learners')));
}

/** Many or few learners, against many or few days each: what that suggests doing. */
export const choice = (item, middleShare, middleDays) => (item.share >= middleShare ? (item.daysEach >= middleDays ? 'keep' : 'fix') : item.daysEach >= middleDays ? 'push' : 'rethink');
const CHOICES = [['keep', 'Keep', 'Many learners, and they come back to it.'], ['push', 'Push', 'Few learners know it, but those who do come back. Show it more.'], ['fix', 'Fix', 'Many learners try it, then leave it. Find out why.'], ['rethink', 'Rethink', 'Few learners, and they rarely come back.']];

const NEEDS = (name) => empty(`This needs “${name}” in Google Analytics first.`);
const smallNote = (data) => (data.hidden ? h('p', { class: 'muted small' }, 'Google left out some small groups to protect people’s privacy, so a few numbers may be low.') : null);

function featuresPart(data, waiting) {
  if (!data.features) return group('What learners use', null, NEEDS('feature'));
  const used = data.features.filter((item) => item.learners && !item.place);
  if (!used.length) return group('What learners use', null, empty(`No data yet. ${waiting}`));
  const line = (item) => bar(item.name, `${item.share}%`, item.share, { href: `#usage/${item.id}` });
  const few = data.features.filter((item) => !item.learners && !item.place);
  const places = data.features.filter((item) => item.place && item.learners);
  return [
    group('Most used', data.learners ? `Out of ${number(data.learners)} learners in ${data.days} days. Tap one to see more.` : waiting, firstFew(used.map(line), 6)),
    group(null, null, rows(
      used.length > 6 ? fold('Least used', null, 'The five at the bottom.', [...used].reverse().slice(0, 5).map(line)) : null,
      few.length ? fold('Hardly used at all', String(few.length), 'Fewer than 5 learners, or none.', h('p', {}, few.map((item) => item.name).join(', '), '.')) : null,
      places.length ? fold('Main pages', null, 'Pages people pass through, like the Feed.', places.map(line)) : null)),
  ];
}

function decidePart(data) {
  if (!data.features) return group('What to do with each feature', null, NEEDS('feature'));
  const list = data.features.filter((item) => item.learners && !item.place);
  if (list.length < 4) return group('What to do with each feature', null, empty(`This needs at least 4 features used by 5 or more learners. So far: ${list.length}.`));
  const [share, days] = [middle(list.map((item) => item.share)), middle(list.map((item) => item.daysEach))];
  return [
    group('What to do with each feature', 'Sorted by how many learners use it and how many days they come back.', rows(CHOICES.map(([id, name, note]) => {
      const mine = list.filter((item) => choice(item, share, days) === id);
      return fold(name, String(mine.length), note, mine.length ? rows(mine.map((item) => row(item.name, `${item.share}%`, `Used on ${one(item.daysEach)} ${one(item.daysEach) === '1' ? 'day' : 'days'} each`, `#usage/${item.id}`))) : empty('None right now.'));
    }))),
    group(null, null, fold('See it as a picture', null, 'Each dot is a feature.', keepMap(list))),
  ];
}

function quizPart(data, waiting) {
  if (!data.quiz) return group('Where learners stop in a quiz', null, empty(`No data yet. ${waiting}`));
  const { steps, worst, opened } = data.quiz;
  const at = steps.findIndex((step) => step.id === worst);
  return group('Where learners stop in a quiz', at > 0 ? `The biggest drop is between “${steps[at - 1].name}” and “${steps[at].name}”.` : null, h('div', { class: 'bars' }, steps.map((step) => bar(step.name, `${step.share}%`, step.share, { tone: step.id === worst ? 'c-bad' : '' }))), h('p', { class: 'muted small' }, `Out of ${count(opened, 'quiz', 'quizzes')} opened.`));
}

function learnersPart(data) {
  return [
    group('Do new people come back?', 'Of people first seen in a 30-day stretch, how many were back on exactly that day.', h('div', { class: 'stats' }, data.back.map((item) => stat(item.share === undefined ? '–' : `${item.share}%`, `${item.day === 1 ? 'the next day' : `on day ${item.day}`}${item.few ? ': too few yet' : item.failed ? ': no answer' : ''}`)))),
    group(null, null, rows(
      fold('Searches that found nothing', data.searches ? String(data.searches.list.length) : '–', 'What learners looked for and couldn’t find.', data.searches ? (data.searches.list.length ? rows(data.searches.list.map((item) => row(item.text, `${number(item.count)} times`))) : empty('No word has been searched 3 times without a result, this month or last.')) : empty('No answer just now.')),
      data.ai === null ? fold('AI help', '–', 'Questions to the AI helpers.', NEEDS('mode')) : row('AI help', number(data.ai), `Questions to the AI helpers in ${data.days} days.`))),
  ];
}

export function usageView(data, worth) {
  const waiting = `The app started counting on ${shortDay(Date.parse(data.since))}.`;
  return [parts('usage', [['features', 'Features', () => featuresPart(data, waiting)], ['decide', 'Decide', () => decidePart(data)], ['quizzes', 'Quizzes', () => quizPart(data, waiting)], ['learners', 'Learners', () => learnersPart(data)]]),
    worth ? group(null, null, rows(row('What each feature is worth', null, 'Value scores and running costs. Only you can see it.', '#worth'))) : null,
    missingNames(data.missing), smallNote(data), readAt(data.updatedAt, 'Google Analytics', { ...data, late: true })];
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
  const back = h('a', { href: '#usage', class: 'back' }, '‹ Usage');
  const foot = readAt(data.updatedAt, 'Google Analytics', { ...data, late: true });
  if (data.daily === null) return [back, group('Not counted yet', null, NEEDS('feature')), missingNames(data.missing)];
  if (data.few || data.none) return [back, group(data.none ? 'Nobody counted yet' : 'Fewer than 5 learners so far', null, empty(`Numbers show once 5 learners use it in ${data.days} days. The app started counting on ${shortDay(Date.parse(data.since))}.`)), foot];
  const news = data.news ?? [];
  return [back,
    group(null, null, h('div', { class: 'stats' }, stat(`${data.share}%`, 'of learners use it'), stat(one(data.daysEach), 'days each'), stat(one(data.opensEach), 'opens each'))),
    parts('feature', [
      ['days', 'By day', () => [group('Learners a day', 'Dashed lines are days you told learners something was new.', dayChart(data.daily, news, data.updatedAt, data.days)),
        news.length ? group(null, null, fold('What went live', String(news.length), 'The updates behind the dashed lines.', rows(news.map((item) => row(item.title, shortDay(Date.parse(item.date))))))) : null]],
      ['who', 'Who', () => group('Who uses it', 'The share of each class.', !data.classes ? NEEDS('class_id') : data.classes.length ? h('div', { class: 'bars' }, data.classes.map((item) => bar(item.name, `${item.share}%`, item.share))) : empty('No class has 5 learners here yet.'))],
      ['next', 'What next', () => group('What they open next', 'Pages opened straight after it.', data.next ? h('div', { class: 'bars' }, data.next.map((item) => bar(item.name, `${item.share}%`, item.share))) : empty('Not enough to show, or this one has no page of its own.'))],
    ]),
    h('p', { class: 'muted small' }, 'For the questions most got wrong, open GrAte Apex: Settings, Help, Hardest questions.'), smallNote(data), foot];
}
