// GET /api/team — who changed what in the main app this week.
import { allow } from '../lib/access.mjs';
import { answer } from '../lib/answer.mjs';
import { team } from '../lib/github.mjs';

export default async function handler(request, response) {
  if (await allow(request, response, 'team')) await answer(response, 'Team', () => team());
}
