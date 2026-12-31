// Worth: what learners value and what it costs. Owner only.
import { count, empty, h, number, readAt, shortDay, stat, title } from './dom.js';

const money = (value) => `GH₵ ${value.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function worthView(data, save) {
  const who = data.people.data;
  let bills = (data.bills.data ?? []).map((item) => ({ ...item }));
  const cost = h('div', { class: 'stats by-two' });
  const list = h('div', { class: 'bars' });
  const problem = h('p', { class: 'problem', role: 'alert' });
  const name = h('input', { required: true, maxlength: 60, placeholder: 'e.g. Domain name' });
  const amount = h('input', { required: true, type: 'number', min: 0, step: '0.01', inputmode: 'decimal' });
  const store = async (next) => { problem.textContent = ''; try { await save(next); bills = next; draw(); return true; } catch (error) { problem.textContent = `Not saved. ${error.message}`; return false; } };
  const draw = () => {
    const total = bills.reduce((sum, item) => sum + item.amount, 0);
    cost.replaceChildren(stat(bills.length ? money(total) : '–', bills.length ? 'a month to run' : 'add your bills below'), stat(bills.length && who?.people ? money(total / who.people) : '–', 'for each person a month'),
      stat(who?.people ? number(who.people) : '–', `people in ${who?.days ?? 30} days`), stat(who?.minutesEach ? `${Math.round(who.minutesEach)} min` : '–', 'each, in that time'));
    list.replaceChildren(...bills.slice().sort((a, b) => b.amount - a.amount).map((item) => h('div', {}, h('div', { class: 'bar-top' }, h('span', {}, item.name), h('span', { class: 'muted' }, `${money(item.amount)} `, h('button', { class: 'link', type: 'button', 'aria-label': `Remove ${item.name}`, onclick: () => void store(bills.filter((other) => other !== item)) }, 'Remove'))), h('progress', { max: total || 1, value: item.amount, 'aria-label': `${item.name}: ${money(item.amount)}` }))));
  };
  draw();
  const left = data.wait - data.counted;
  const value = data.scores
    ? data.scores.length ? h('div', { class: 'lines' }, data.scores.map((item) => h('div', { class: 'line score' }, h('strong', { class: `big ${item.score >= 70 ? 'c-gold' : item.score < 35 ? 'c-grey' : ''}` }, item.score), h('div', {}, h('div', {}, item.name), h('div', { class: 'muted small' }, `${item.reach} of 40 for how many, ${item.often} of 30 for how often, ${item.back} of 30 for coming back`))))) : empty('No feature has 5 learners yet.')
    : left > 0 ? h('div', { class: 'card' }, h('p', {}, `Ready on ${shortDay(data.readyOn)}.`), h('progress', { max: data.wait, value: data.counted, 'aria-label': `${data.counted} of ${data.wait} days counted` }), h('p', { class: 'muted small' }, `${data.counted} of ${data.wait} days counted. A score from a few days would mislead you.`))
      : empty(data.scoreError);
  return h('div', { class: 'two' },
    h('div', {}, h('a', { href: '#usage', class: 'tag good phone' }, '‹ Usage'), h('p', { class: 'muted' }, 'Only you can open this. Nothing here shows in the learners’ app.'), cost,
      data.people.error ? empty(data.people.error) : null,
      h('section', {}, title('Value score', 'Out of 100, each part measured against your best feature: how many use it, how often, and on how many days.'), value)),
    h('div', {}, h('section', {}, title('Where the money goes', 'Your bills for one month, in cedis. Nate can’t read these by itself.'),
      data.bills.error ? empty(data.bills.error) : [list, h('form', { onsubmit: async (event) => { event.preventDefault(); if (await store([...bills, { name: name.value.trim(), amount: Math.round(Number(amount.value) * 100) / 100 }])) event.target.reset(); } }, h('label', {}, 'Bill', name), h('label', {}, 'Amount each month (GH₵)', amount), h('button', { class: 'btn', type: 'submit' }, 'Add bill')), problem]),
      h('section', {}, title('Learners by class', `Who was active in ${who?.days ?? 30} days, by the class they chose.`), !who ? empty(data.people.error) : who.classes === null ? empty('This needs “class_id” in Google Analytics first.') : who.classes.length ? h('div', { class: 'lines' }, who.classes.map((row) => h('div', { class: 'line split' }, h('div', {}, row.name), h('strong', {}, count(row.learners, 'learner'))))) : empty('No class has 5 learners counted yet.')),
      who ? readAt(who.updatedAt, 'Google Analytics', { ...who, late: true }) : null));
}
