// Small helpers for drawing. Text always goes in as text, never as HTML, so nothing written on GitHub
// can run here.
export function h(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === null || value === undefined || value === false) continue;
    if (name.startsWith('on')) node.addEventListener(name.slice(2), value);
    else node.setAttribute(name, value === true ? '' : value);
  }
  node.append(...children.flat(3).filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

export function mark(path) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  line.setAttribute('d', path);
  svg.append(line);
  return svg;
}

const ZONE = 'Africa/Accra';
export const clock = (at) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: ZONE }).format(at);
const dayKey = (at) => new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeZone: ZONE }).format(at);
export function dayName(at, now) {
  if (dayKey(at) === dayKey(now)) return 'Today';
  if (dayKey(at) === dayKey(now - 86_400_000)) return 'Yesterday';
  return new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: ZONE }).format(at);
}

const SVG = 'http://www.w3.org/2000/svg';
/** A drawing, its parts and its words. `label` is what a screen reader says. */
export function svg(width, height, label, ...children) {
  const node = s('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': label, class: 'chart' }, ...children);
  return node;
}
export function s(tag, attributes = {}, ...children) {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) if (value !== null && value !== undefined) node.setAttribute(name, value);
  node.append(...children.flat(3).filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

export const number = (value) => new Intl.NumberFormat('en-GB').format(value);
export const count = (n, one, many = `${one}s`) => `${number(n)} ${n === 1 ? one : many}`;
export const shortDay = (at) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: ZONE }).format(at);
export const onDay = (at, now) => dayName(at, now).toLowerCase() === 'today' ? 'today' : dayName(at, now) === 'Yesterday' ? 'yesterday' : `on ${dayName(at, now)}`;

export const title = (text, note) => h('div', { class: 'head' }, h('h2', {}, text), note ? h('p', { class: 'muted small' }, note) : null);
export const bar = (name, words, value, { max = 100, tone = '', href } = {}) => {
  const inside = [h('div', { class: 'bar-top' }, h('span', {}, name), h('span', { class: 'muted' }, words)), h('progress', { class: tone, max, value, 'aria-label': `${name}: ${words}` })];
  return href ? h('a', { href, class: 'bar-link' }, inside) : h('div', {}, inside);
};
export const stat = (value, words) => h('div', { class: 'stat' }, h('strong', { class: 'big' }, value), h('span', { class: 'muted small' }, words));
export const empty = (text) => h('p', { class: 'muted' }, text);
/** What to do about names that Google Analytics hasn't been told about. */
export const missingCard = (missing) => (missing?.length ? h('section', { class: 'card' }, title('Google Analytics needs a few names'),
  h('p', {}, 'In Google Analytics, open Admin, Custom definitions, and create a dimension for each. The numbers start from the day you add them.'),
  h('ul', {}, missing.map((item) => h('li', {}, h('strong', {}, item.name), ` with ${item.scope} scope`)))) : null);
export const readAt = (at, where, { stale, late } = {}) => h('p', { class: 'muted small' }, `${stale ? `${where} didn’t answer, so this is from` : `Read from ${where} at`} ${clock(at)}.${late ? ' Its numbers can be several hours behind.' : ''}`);

/** Only links to GitHub are followed. */
export const safeLink = (url) => (/^https:\/\/github\.com\//.test(url ?? '') ? url : null);
