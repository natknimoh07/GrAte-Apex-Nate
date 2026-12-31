// GET /api/today — the front page: what needs the owner, who is studying, what went live. Counts only.
import { allow } from '../lib/access.mjs';
import { todayUse } from '../lib/analytics.mjs';
import { answer } from '../lib/answer.mjs';
import { releases, team } from '../lib/github.mjs';
import { SetupError } from '../lib/google.mjs';
import { allowance, isUp, warnings } from '../lib/health.mjs';
import { inbox } from '../lib/inbox.mjs';

const part = async (work) => { try { return { data: await work() }; } catch (error) { console.warn('Today, one part failed:', error?.message); return { error: error instanceof SetupError ? error.message : 'No answer just now.' }; } };

export default async function handler(request, response) {
  if (!(await allow(request, response, 'today'))) return;
  await answer(response, 'Today', async () => {
    const [up, limits, use, waiting, github, live] = await Promise.all([isUp(), part(allowance), part(todayUse), part(async () => {
      const fresh = (await inbox()).items.filter((item) => item.status === 'new');
      return { crashes: fresh.filter((item) => item.kind === 'crash').length, questions: fresh.filter((item) => item.kind === 'question').length };
    }), part(async () => { const data = await team(); return { merges: data.waiting.length, events: data.events.slice(0, 5), updatedAt: data.updatedAt }; }), part(releases)]);
    return { now: Date.now(), up, limits: limits.data ? { data: { ...limits.data, warnings: warnings(limits.data) } } : limits, use, waiting, team: github, live };
  });
}
