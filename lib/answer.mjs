// Sends a page's data, or says in plain words why there is none.
import { GitHubError } from './github.mjs';
import { SetupError } from './google.mjs';

export async function answer(response, name, work) {
  try {
    response.status(200).json(await work());
  } catch (error) {
    if (error instanceof SetupError) { response.status(503).json({ error: error.message, setup: true }); return; }
    console.error(`${name} failed:`, error?.message);
    const google = [403, 429].includes(error?.status) ? (error.status === 403 ? 'Google refused: Nate hasn’t been given access to this yet, or it was given a moment ago. Wait five minutes, then try again.' : 'Google’s free limit for this is used up for now. Try again later.') : null;
    response.status(502).json({ error: error instanceof GitHubError ? error.message : google ?? 'That could not be read just now. Try again in a moment.' });
  }
}
