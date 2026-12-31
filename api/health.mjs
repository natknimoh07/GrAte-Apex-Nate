// GET /api/health — each Firebase project's free allowance, and crashes after each release.
import { allow } from '../lib/access.mjs';
import { answer } from '../lib/answer.mjs';
import { healthPage } from '../lib/health.mjs';

export default async function handler(request, response) {
  if (await allow(request, response, 'health')) await answer(response, 'Health', healthPage);
}
