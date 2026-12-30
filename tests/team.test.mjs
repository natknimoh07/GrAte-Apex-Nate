import assert from 'node:assert/strict';
import { test } from 'node:test';
import { get, GitHubError, loadTeam } from '../lib/github.mjs';
import { eventsFrom, personFor, plainWords, teamPage } from '../lib/team.mjs';

const now = Date.UTC(2026, 11, 30, 15);
const commit = (sha, name, message, hour, parents = 1) => ({ sha, html_url: `https://github.com/x/y/commit/${sha}`, author: null, commit: { message, author: { name }, committer: { date: new Date(Date.UTC(2026, 11, 30, hour)).toISOString() } }, parents: Array(parents).fill({}) });
const commits = [
  commit('c4', 'Pernell', 'A new sign-in page\n\nDetails', 14),
  commit('c3', 'natknimoh07', 'Merge pull request #43 from x/z\n\nCount features', 13, 2),
  commit('c2', 'Claude', "Merge remote-tracking branch 'origin/master'", 12, 2),
  commit('c1', 'OrigiNAte', 'Slide pictures', 11),
];

test('names that belong to one person are joined', () => {
  assert.equal(personFor('pernelluvsya'), 'Pernell');
  assert.equal(personFor('natknimoh07'), 'OrigiNAte');
  assert.equal(personFor('Nate', 'natknimoh07'), 'OrigiNAte');
  assert.equal(personFor('theapexhub921-del'), 'theapexhub921-del');
  assert.equal(personFor(null, undefined), 'Unknown');
});

test('pushes and merges, without the merges of a branch into itself', () => {
  assert.deepEqual(eventsFrom(commits).map((event) => [event.who, event.kind, event.title]), [
    ['Pernell', 'pushed', 'A new sign-in page'], ['OrigiNAte', 'merged', 'Count features'], ['OrigiNAte', 'pushed', 'Slide pictures'],
  ]);
});

test('what is live and what is not', () => {
  const page = teamPage({ commits, pulls: [], live: { sha: 'c3', at: now }, whatsNew: null, now });
  assert.deepEqual(page.events.map((event) => event.live), [false, true, true]);
  assert.equal(page.pushed, 2);
  assert.equal(page.merged, 1);
  const unknown = teamPage({ commits, pulls: [], live: { sha: 'older-than-a-week', at: now }, whatsNew: null, now });
  assert.deepEqual(unknown.events.map((event) => event.live), [null, null, null]);
});

test('plain words: this week only, and odd data is left out', () => {
  const updates = [{ date: '2026-12-30', title: 'New', points: ['One'] }, { date: '2026-12-20', title: 'Old' }, { title: 'No date' }, null];
  assert.deepEqual(plainWords({ updates }, now), [{ date: '2026-12-30', title: 'New', detail: 'One' }]);
  assert.deepEqual(plainWords(null, now), []);
});

test('the whole page from GitHub’s answers', async () => {
  const fetcher = async (url) => {
    const path = url.split('/repos/')[1].split('/').slice(2).join('/');
    const body = path.startsWith('commits?') ? commits
      : path.startsWith('pulls') ? [{ number: 42, title: 'Fix', html_url: 'https://github.com/x/y/pull/42', user: { login: 'natknimoh07' }, created_at: '2026-12-30T10:00:00Z', head: { sha: 'h' } }]
        : path.startsWith('deployments?') ? [{ id: 1, sha: 'pr', environment: 'Preview' }, { id: 2, sha: 'c4', environment: 'Production – x' }, { id: 3, sha: 'c3', environment: 'Production – x' }]
          : path.startsWith('deployments/2') ? [{ state: 'pending' }]
            : path.startsWith('deployments/3') ? [{ state: 'success', created_at: '2026-12-30T13:20:00Z' }]
              : path.includes('check-runs') ? { check_runs: [{ status: 'completed', conclusion: 'success' }] }
                : { updates: [] };
    return { ok: true, json: async () => body };
  };
  const page = await loadTeam({ now, fetcher });
  assert.equal(page.live.sha, 'c3');
  assert.equal(page.waiting[0].checks, 'passed');
  assert.equal(page.waiting[0].who, 'OrigiNAte');
  assert.equal(page.complete, true);
});

test('GitHub’s refusals are explained', async () => {
  await assert.rejects(get('x', { fetcher: async () => ({ ok: false, status: 401 }) }), GitHubError);
  await assert.rejects(get('x', { fetcher: async () => ({ ok: false, status: 403 }) }), /limiting/);
});
