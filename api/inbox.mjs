// GET /api/inbox — crashes and reported questions. POST { id, owner, status } — who has one, and how far it is;
// or { ids, status } — how far many of them are, all at once.
// Marking a question fixed also closes its reports in GrAte Apex; taking that back opens them again.
import { allow } from '../lib/access.mjs';
import { answer } from '../lib/answer.mjs';
import { team } from '../lib/github.mjs';
import { inbox, mark } from '../lib/inbox.mjs';

export default async function handler(request, response) {
  const who = await allow(request, response, 'inbox', { change: true });
  if (!who) return;
  if (request.method === 'POST') {
    await answer(response, 'Inbox change', async () => { const problem = await mark(request.body); return problem ? { problem } : { saved: true }; });
    return;
  }
  await answer(response, 'Inbox', async () => {
    const [data, github] = await Promise.all([inbox(), team().catch(() => null)]);
    return { ...data, canChange: who.owner, reviews: (github?.waiting ?? []).filter((pull) => pull.review).map(({ number, title, url }) => ({ number, title, url })) };
  });
}
