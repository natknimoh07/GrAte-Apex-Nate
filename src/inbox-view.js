// The Inbox: crashes and reported questions, who has each, and how far it is.
import { clock, count, empty, h, onDay, readAt, safeLink, title } from './dom.js';

const STATUS = { new: ['New', 'bad'], doing: ['Being fixed', 'soon'], fixed: ['Fixed', 'good'] };
const DEVICES = { iphone: 'iPhone', android: 'Android', computer: 'Computer', other: 'Other' };
const FILTERS = [['open', 'To do', (item) => item.status !== 'fixed'], ['crash', 'Crashes', (item) => item.kind === 'crash' && item.status !== 'fixed'], ['question', 'Questions', (item) => item.kind === 'question' && item.status !== 'fixed'], ['fixed', 'Fixed', (item) => item.status === 'fixed']];
const AT_FIRST = 30;

export function inboxView(data, save) {
  let filter = 'open';
  let all = false;
  const list = h('div', { class: 'lines' });
  const tabs = h('div', { class: 'chips', role: 'group', 'aria-label': 'Show' });

  const row = (item) => {
    const problem = h('p', { class: 'problem small', role: 'alert' });
    const change = async (next) => {
      const before = { owner: item.owner, status: item.status, back: item.back };
      Object.assign(item, next, { back: false });
      problem.textContent = '';
      try { await save({ id: item.id, owner: item.owner, status: item.status }); draw(); } catch (error) { Object.assign(item, before); owner.value = item.owner ?? ''; status.value = item.status; problem.textContent = `Not saved. ${error.message}`; }
    };
    const owner = h('select', { 'aria-label': 'Who has it', onchange: () => void change({ owner: owner.value || null }) }, h('option', { value: '' }, 'Nobody yet'), data.owners.map((name) => h('option', { value: name }, name)));
    const status = h('select', { 'aria-label': 'How far it is', onchange: () => void change({ status: status.value }) }, Object.entries(STATUS).map(([id, [name]]) => h('option', { value: id }, name)));
    owner.value = item.owner ?? '';
    status.value = item.status;
    const [words, tone] = STATUS[item.status];
    const facts = item.kind === 'crash'
      ? [count(item.count, 'time'), item.place, item.devices.map((name) => DEVICES[name] ?? name).join(', ')]
      : [count(item.count, 'report'), item.place];
    return h('details', { class: 'line' },
      h('summary', {}, h('div', {}, h('div', { class: 'item-title' }, item.title), h('div', { class: 'muted small' }, facts.filter(Boolean).join(' · ')), item.back ? h('div', { class: 'tag bad small' }, 'Seen again after it was marked fixed') : null),
        h('span', { class: `tag small ${tone}` }, words, item.owner ? h('div', { class: 'muted' }, item.owner) : null)),
      h('div', { class: 'inside' },
        item.kind === 'question' ? item.reasons.map((reason) => h('p', {}, `${reason.name}${reason.count > 1 ? ` (${reason.count})` : ''}`)) : null,
        item.kind === 'question' ? item.notes.slice(0, 5).map((note) => h('blockquote', {}, note)) : null,
        h('p', { class: 'muted small' }, `${item.firstAt ? `First seen ${onDay(item.firstAt, data.updatedAt)}` : 'First seen: not known'}${item.release && item.release !== 'unknown' ? ` on version ${item.release}` : ''}.${item.lastAt ? ` Last seen ${onDay(item.lastAt, data.updatedAt)} at ${clock(item.lastAt)}.` : ''}`),
        data.canChange ? h('div', { class: 'row-buttons' }, h('label', {}, 'Who has it', owner), h('label', {}, 'How far it is', status)) : null,
        item.kind === 'question' && data.canChange ? h('p', { class: 'muted small' }, 'This list is yours alone. To clear “Being checked” for learners, also mark it in GrAte Apex: Settings, Help, Reported questions.') : null,
        problem));
  };
  const draw = () => {
    tabs.replaceChildren(...FILTERS.map(([id, name, test]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(id === filter), onclick: () => { filter = id; all = false; draw(); } }, `${name} ${data.items.filter(test).length}`)));
    const shown = data.items.filter(FILTERS.find(([id]) => id === filter)[2]);
    list.replaceChildren(...(shown.length ? shown.slice(0, all ? undefined : AT_FIRST).map(row) : [empty(filter === 'fixed' ? 'Nothing is marked fixed yet.' : 'Nothing is waiting.')]),
      ...(shown.length > AT_FIRST && !all ? [h('button', { class: 'btn', type: 'button', onclick: () => { all = true; draw(); } }, `Show all ${shown.length}`)] : []));
  };
  draw();
  return h('div', { class: 'one' },
    data.reviews.length ? h('section', { class: 'card' }, title('The nightly review has fixes waiting', 'Some of these may already be fixed there.'), data.reviews.map((pull) => (safeLink(pull.url) ? h('a', { class: 'btn', href: pull.url, target: '_blank', rel: 'noopener noreferrer' }, `Open number ${pull.number}: ${pull.title}`) : null))) : null,
    tabs, list, data.complete ? null : h('p', { class: 'muted small' }, 'Only the first 300 open reports are shown.'), readAt(data.updatedAt, 'project 8', data));
}
