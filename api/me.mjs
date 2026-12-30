// GET /api/me — which pages the signed-in account may open.
import { allow } from '../lib/access.mjs';

export default async function handler(request, response) {
  const who = await allow(request, response, null);
  if (who) response.status(200).json({ owner: who.owner, pages: who.pages });
}
