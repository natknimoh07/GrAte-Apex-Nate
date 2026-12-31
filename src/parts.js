// The pieces every page is built from, drawn like GrAte Apex (its docs/design-system.md): a page shows one
// part at a time, and detail stays folded until it is tapped.
import { h, mark } from './dom.js';

const CHEVRON = 'M9 6l6 6-6 6';
const chosen = new Map(); // which part each page was left on

/** One part of a page at a time: [[id, label, draw]]. The page remembers which one was open. */
export function parts(page, list) {
  const tabs = h('div', { class: 'segments', role: 'group', 'aria-label': 'Parts of this page' });
  const body = h('div', { class: 'part' });
  const draw = (id) => {
    const at = list.find((item) => item[0] === id) ?? list[0];
    chosen.set(page, at[0]);
    tabs.replaceChildren(...list.map(([name, label]) => h('button', { type: 'button', 'aria-pressed': String(name === at[0]), onclick: () => { draw(name); [...tabs.children].find((item) => item.getAttribute('aria-pressed') === 'true')?.focus(); } }, label)));
    const fresh = h('div', { class: 'part enter' }, at[2]());
    body.replaceChildren(fresh);
  };
  draw(chosen.get(page));
  return h('div', { class: 'parts' }, tabs, body);
}
/** Opens a page on a chosen part, used by links from other pages. */
export const choosePart = (page, id) => { chosen.set(page, id); };

/** A box around things that belong together. */
export const group = (name, note, ...content) => h('section', { class: 'group' }, name ? h('div', { class: 'head' }, h('h2', {}, name), note ? h('p', { class: 'muted small' }, note) : null) : null, content);

/** A row that unfolds: what it is, its short answer, and the detail inside. */
export const fold = (name, value, note, ...content) => h('details', { class: 'fold' },
  h('summary', {}, h('div', { class: 'grow' }, h('div', { class: 'name' }, name), note ? h('div', { class: 'muted small' }, note) : null), value ? h('div', { class: 'value' }, value) : null, h('span', { class: 'chevron' }, mark(CHEVRON))),
  h('div', { class: 'inside' }, content));

/** A row that says something, and opens a page when it has an address. */
export const row = (name, value, note, href, part) => h(href ? 'a' : 'div', { class: 'row', href: href ?? null, onclick: part ? () => choosePart(href.slice(1), part) : null },
  h('div', { class: 'grow' }, h('div', { class: 'name' }, name), note ? h('div', { class: 'muted small' }, note) : null), value === null || value === undefined ? null : h('div', { class: 'value' }, value), href ? h('span', { class: 'chevron' }, mark(CHEVRON)) : null);
export const rows = (...content) => h('div', { class: 'rows' }, content);

/** The first few, and a button for the rest. */
export function firstFew(items, few, what = 'all') {
  const list = h('div', { class: 'rows' }, items.slice(0, few));
  if (items.length <= few) return list;
  const more = h('button', { class: 'btn', type: 'button', onclick: () => { list.append(...items.slice(few)); more.remove(); } }, `Show ${what} ${items.length}`);
  return [list, more];
}

/** The page's answer in one line. tone: good, warn, bad or none. */
export const status = (words, note, tone = '') => h('div', { class: `status ${tone}` }, h('span', { class: 'light', 'aria-hidden': 'true' }), h('div', {}, h('strong', {}, words), note ? h('p', { class: 'small' }, note) : null));
