// GET /api/worth — value and cost, for the owner only. POST { bills } — the monthly bills.
import { allow } from '../lib/access.mjs';
import { answer } from '../lib/answer.mjs';
import { saveBills, worthPage } from '../lib/worth.mjs';

export default async function handler(request, response) {
  if (!(await allow(request, response, 'worth', { change: true }))) return;
  if (request.method === 'POST') await answer(response, 'Bills', async () => { const problem = await saveBills(request.body?.bills); return problem ? { problem } : { saved: true }; });
  else await answer(response, 'Worth', () => worthPage());
}
