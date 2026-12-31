// The Inbox: crashes and reported questions, who has each, and how far it is.
import { clock, count, empty, h, onDay, readAt, safeLink } from './dom.js';
import { firstFew, fold, group, parts } from './parts.js';

const STATUS = { new: ['New', 'bad'], doing: ['Being fixed', 'warn'], fixed: ['Fixed', 'good'] };
const DEVICES = { iphone: 'iPhone', android: 'Android', computer: 'Computer', other: 'Other' };
const FILTERS = [['question', 'Questions', (item) => item.kind === 'question' && item.status !== 'fixed', 'Questions learners say are wrong or unclear.'], ['crash', 'Crashes', (item) => item.kind === 'crash' && item.status !== 'fixed', 'Errors the app hit on learners’ devices.'], ['fixed', 'Fixed', (item) => item.status === 'fixed', 'What you marked as fixed.']];

export function inboxView(data, save) {
  let page;
  const line = (item) => {
    const problem = h('p', { class: 'problem small', role: 'alert' });
    const change = async (next) => {
      const before = { owner: item.owner, status: item.status, back: item.back };
      Object.assign(item, next, { back: false });
      problem.textContent = '';
      try { await save({ id: item.id, owner: item.owner, status: item.status }); if ((before.status === 'fixed') !== (item.status === 'fixed')) draw(); else { const fresh = line(item); fresh.open = true; node.replaceWith(fresh); } } catch (error) { Object.assign(item, before); owner.value = item.owner ?? ''; status.value = item.status; problem.textContent = `Not saved. ${error.message}`; }
    };
    const owner = h('select', { onchange: () => void change({ owner: owner.value || null }) }, h('option', { value: '' }, 'Nobody yet'), data.owners.map((name) => h('option', { value: name }, name)));
    const status = h('select', { onchange: () => void change({ status: status.value }) }, Object.entries(STATUS).map(([id, [name]]) => h('option', { value: id }, name)));
    owner.value = item.owner ?? '';
    status.value = item.status;
    const [words, tone] = STATUS[item.status];
    const node = fold(h('span', { class: 'clip' }, item.title), h('span', { class: `tag small ${tone}` }, words, item.owner ? h('div', { class: 'muted' }, item.owner) : null), item.kind === 'crash' ? `${count(item.count, 'time')} on ${item.place}` : `${count(item.count, 'report')}${item.place ? `, ${item.place}` : ''}`,
      item.back ? h('p', { class: 'tag bad' }, 'Seen again after it was marked fixed') : null,
      item.kind === 'question' ? item.reasons.map((reason) => h('p', {}, `${reason.name}${reason.count > 1 ? ` (${reason.count})` : ''}`)) : h('p', {}, `Seen on ${item.devices.map((name) => DEVICES[name] ?? name).join(', ') || 'an unknown device'}`),
      item.kind === 'question' ? item.notes.slice(0, 5).map((note) => h('blockquote', {}, note)) : null,
      h('p', { class: 'muted small' }, `${item.firstAt ? `First seen ${onDay(item.firstAt, data.updatedAt)}` : 'First seen: not known'}${item.release && item.release !== 'unknown' ? ` on version ${item.release}` : ''}.${item.lastAt ? ` Last seen ${onDay(item.lastAt, data.updatedAt)} at ${clock(item.lastAt)}.` : ''}`),
      data.canChange ? h('div', { class: 'pair' }, h('label', {}, 'Who has it', owner), h('label', {}, 'How far it is', status)) : null,
      item.kind === 'question' && data.canChange ? h('p', { class: 'muted small' }, 'This list is yours alone. To clear “Being checked” for learners, also mark it in GrAte Apex: Settings, Help, Reported questions.') : null, problem);
    return node;
  };
  const make = () => parts('inbox', FILTERS.map(([id, name, test, note]) => {
    const shown = data.items.filter(test);
    return [id, `${name} ${shown.length}`, () => group(null, null, h('p', { class: 'muted small' }, note), shown.length ? firstFew(shown.map(line), 10) : empty(id === 'fixed' ? 'Nothing is marked fixed yet.' : 'Nothing is waiting.'))];
  }));
  const draw = () => { const next = make(); page.replaceWith(next); page = next; };
  page = make();
  const reviews = data.reviews.filter((pull) => safeLink(pull.url));
  return [h('div', {}, page),
    reviews.length ? group('From the nightly review', 'Fixes waiting to be merged. They may cover some of these.', reviews.map((pull) => h('a', { class: 'btn', href: pull.url, target: '_blank', rel: 'noopener noreferrer' }, `Open number ${pull.number}`))) : null,
    data.complete ? null : h('p', { class: 'muted small' }, 'Only the first 300 open reports are shown.'), readAt(data.updatedAt, 'project 8', data)];
}
