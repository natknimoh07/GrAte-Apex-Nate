// Worth: what learners value and what it costs. Owner only.
import { count, empty, h, number, readAt, shortDay, stat } from './dom.js';
import { firstFew, fold, group, parts, row, rows } from './parts.js';

const money = (value) => `GH₵ ${value.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function worthView(data, save) {
  const who = data.people.data;
  let bills = (data.bills.data ?? []).map((item) => ({ ...item }));
  const cost = h('div', { class: 'stats' });
  const total = () => bills.reduce((sum, item) => sum + item.amount, 0);
  const top = () => cost.replaceChildren(stat(bills.length ? money(total()) : '–', bills.length ? 'a month to run' : 'add your bills under Costs'), stat(bills.length && who?.people ? money(total() / who.people) : '–', 'for each person a month'));
  top();

  const value = () => {
    const left = data.wait - data.counted;
    if (data.scores?.length) return group('Value score', 'Out of 100, against your best feature. Tap one to see why.', firstFew(data.scores.map((item) => fold(item.name, h('strong', { class: 'big' }, item.score), null, h('p', {}, `${item.reach} of 40 for how many use it`), h('p', {}, `${item.often} of 30 for how often`), h('p', {}, `${item.back} of 30 for coming back on other days`))), 8));
    if (left > 0) return group(`Ready on ${shortDay(data.readyOn)}`, 'A score from only a few days would mislead you.', h('progress', { max: data.wait, value: data.counted, 'aria-label': `${data.counted} of ${data.wait} days counted` }), h('p', { class: 'muted small' }, `${data.counted} of ${data.wait} days counted.`));
    return group('Value score', null, empty(data.scores ? 'No feature has 5 learners yet.' : data.scoreError));
  };

  const costs = () => {
    if (data.bills.error) return group('Your bills', null, empty(data.bills.error));
    const list = h('div', { class: 'rows' });
    const problem = h('p', { class: 'problem', role: 'alert' });
    const name = h('input', { required: true, maxlength: 60, placeholder: 'e.g. Domain name' });
    const amount = h('input', { required: true, type: 'number', min: 0, step: '0.01', inputmode: 'decimal' });
    const store = async (next) => { problem.textContent = ''; try { await save(next); bills = next; draw(); top(); return true; } catch (error) { problem.textContent = `Not saved. ${error.message}`; return false; } };
    const draw = () => list.replaceChildren(...(bills.length ? [...bills].sort((a, b) => b.amount - a.amount).map((item) => fold(item.name, money(item.amount), `${Math.round((item.amount / (total() || 1)) * 100)}% of what you spend`, h('button', { class: 'btn', type: 'button', onclick: () => void store(bills.filter((other) => other !== item)) }, `Remove ${item.name}`))) : [empty('No bills yet.')]));
    draw();
    return [group('Your bills', 'For one month, in cedis. Nate can’t read these by itself.', list, problem),
      group(null, null, fold('Add a bill', null, null, h('form', { onsubmit: async (event) => { event.preventDefault(); const form = event.target; if (await store([...bills, { name: name.value.trim(), amount: Math.round(Number(amount.value) * 100) / 100 }])) form.reset(); } }, h('label', {}, 'What is it for?', name), h('label', {}, 'Amount each month (GH₵)', amount), h('button', { class: 'btn main', type: 'submit' }, 'Add bill'))))];
  };

  const classes = () => group('Learners by class', who ? `Active in the last ${who.days} days, by the class they chose.` : null, !who ? empty(data.people.error) : [
    who.classes === null ? empty('This needs “class_id” in Google Analytics first.') : who.classes.length ? rows(who.classes.map((item) => row(item.name, count(item.learners, 'learner')))) : empty('No class has 5 learners counted yet.'),
    h('div', { class: 'stats' }, stat(who.people ? number(who.people) : '–', 'people in all'), stat(who.minutesEach ? `${Math.round(who.minutesEach)} min` : '–', 'in the app each'))]);

  return [h('a', { href: '#usage', class: 'back phone' }, '‹ Usage'), group(null, null, cost), parts('worth', [['value', 'Value', value], ['costs', 'Costs', costs], ['classes', 'Classes', classes]]), who ? readAt(who.updatedAt, 'Google Analytics', { ...who, late: true }) : null];
}
