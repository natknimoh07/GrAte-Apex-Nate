// How Nate writes times, days and numbers. Times are Ghana's.
const ZONE = 'Africa/Accra';
export const clock = (at) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: ZONE }).format(at);
const dayKey = (at) => new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeZone: ZONE }).format(at);
export function dayName(at, now) {
  if (dayKey(at) === dayKey(now)) return 'Today';
  if (dayKey(at) === dayKey(now - 86_400_000)) return 'Yesterday';
  return fullDay(at);
}
export const fullDay = (at) => new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: ZONE }).format(at);
export const weekday = (at) => new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: ZONE }).format(at);
export const shortDay = (at) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: ZONE }).format(at);
/** today, yesterday, or "on Friday 1 January". */
export const onDay = (at, now) => { const name = dayName(at, now); return ['Today', 'Yesterday'].includes(name) ? name.toLowerCase() : `on ${name}`; };
export const hourNow = (at) => Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: ZONE }).format(at));
export const greeting = (at) => { const hour = hourNow(at); return hour >= 5 && hour < 12 ? 'Good Morning' : hour >= 12 && hour < 17 ? 'Good Afternoon' : 'Good Evening'; };

export const number = (value) => new Intl.NumberFormat('en-GB').format(value);
export const count = (n, one, many = `${one}s`) => `${number(n)} ${n === 1 ? one : many}`;
/** One decimal place at most. */
export const oneDecimal = (value) => (Math.round(value * 10) / 10).toLocaleString('en-GB');
export const money = (value) => `GH₵ ${value.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Only links to GitHub are followed from what GitHub sends. */
export const safeLink = (url) => (/^https:\/\/github\.com\//.test(url ?? '') ? url : null);
/** Opens another site in a tab of its own. */
export const openSite = (url) => window.open(url, '_blank', 'noopener,noreferrer');
