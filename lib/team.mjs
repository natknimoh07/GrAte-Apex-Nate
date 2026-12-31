// Turns what GitHub says into the Team page. Pure: tests/team.test.mjs.
const DAY = 24 * 60 * 60_000;
export const WEEK_DAYS = 7;

/** One person can commit under several names. Add a line here when a new name appears. */
const PEOPLE = [
  { name: 'OrigiNAte', names: ['originate', 'natknimoh07'] },
  { name: 'Pernell', names: ['pernell', 'pernelluvsya'] },
  { name: 'Claude', names: ['claude'] },
];

export function personFor(...names) {
  const known = names.filter(Boolean).map((name) => String(name).trim());
  for (const name of known) {
    const person = PEOPLE.find((item) => item.names.includes(name.toLowerCase()));
    if (person) return person.name;
  }
  return known[0] || 'Unknown';
}

const firstLine = (text) => String(text ?? '').split('\n')[0].trim();

/** GitHub commits (newest first) as events. Merges of a branch into itself are left out. */
export function eventsFrom(commits) {
  const events = [];
  for (const item of commits) {
    const message = String(item.commit?.message ?? '');
    const at = Date.parse(item.commit?.committer?.date ?? item.commit?.author?.date ?? '');
    if (!Number.isFinite(at)) continue;
    const base = { sha: item.sha, url: item.html_url, at, who: personFor(item.commit?.author?.name, item.author?.login) };
    const pull = /^Merge pull request #(\d+)/.exec(message);
    if (pull) {
      const title = message.split('\n').slice(1).map((line) => line.trim()).find(Boolean);
      events.push({ ...base, kind: 'merged', pull: Number(pull[1]), title: title || `Pull request ${pull[1]}` });
    } else if ((item.parents?.length ?? 0) < 2) {
      events.push({ ...base, kind: 'pushed', title: firstLine(message) });
    }
  }
  return events;
}

export function totalsFrom(events) {
  const people = new Map();
  for (const event of events) {
    const row = people.get(event.who) ?? { who: event.who, pushed: 0, merged: 0 };
    row[event.kind] += 1;
    people.set(event.who, row);
  }
  return [...people.values()].sort((a, b) => b.pushed - a.pushed || b.merged - a.merged);
}

/** What learners were told is new, in the plain words the team wrote for them (public/whats-new.json). */
export function plainWords(whatsNew, now, days = WEEK_DAYS) {
  const from = new Date(now - days * DAY).toISOString().slice(0, 10);
  return (Array.isArray(whatsNew?.updates) ? whatsNew.updates : [])
    .filter((item) => typeof item?.date === 'string' && item.date > from && typeof item.title === 'string')
    .map((item) => ({ date: item.date, title: item.title, detail: typeof item.points?.[0] === 'string' ? item.points[0] : '' }));
}

export function teamPage({ commits, pulls, live, whatsNew, now, complete = true }) {
  const events = eventsFrom(commits);
  const liveAt = live ? commits.findIndex((item) => item.sha === live.sha) : -1;
  // Everything above the live commit has been pushed but is not on learners' phones yet.
  const notLive = new Set(liveAt > 0 ? commits.slice(0, liveAt).map((item) => item.sha) : []);
  return {
    updatedAt: now,
    days: WEEK_DAYS,
    complete,
    live: live ? { sha: live.sha.slice(0, 7), at: live.at } : null,
    pushed: events.filter((event) => event.kind === 'pushed').length,
    merged: events.filter((event) => event.kind === 'merged').length,
    people: totalsFrom(events),
    waiting: pulls.map((pull) => ({
      number: pull.number, title: pull.title, url: pull.html_url, who: personFor(pull.user?.login), at: Date.parse(pull.created_at), draft: Boolean(pull.draft), checks: pull.checks ?? 'unknown', review: /^review\//.test(pull.head?.ref ?? ''),
    })),
    events: events.map((event) => ({ ...event, sha: event.sha.slice(0, 7), live: live && liveAt >= 0 ? !notLive.has(event.sha) : null })),
    plainWords: plainWords(whatsNew, now),
  };
}
