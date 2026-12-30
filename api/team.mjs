// GET /api/team — who changed what in the main app this week.
import { allow } from '../lib/access.mjs';
import { GitHubError, team } from '../lib/github.mjs';

export default async function handler(request, response) {
  if (!(await allow(request, response, 'team'))) return;
  try {
    response.status(200).json(await team());
  } catch (error) {
    console.error('Team page failed:', error?.message);
    response.status(502).json({ error: error instanceof GitHubError ? error.message : 'GitHub could not be reached. Try again in a moment.' });
  }
}
