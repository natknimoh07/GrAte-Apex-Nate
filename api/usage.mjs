// GET /api/usage — every feature; GET /api/usage?feature=lessons — one of them.
import { allow } from '../lib/access.mjs';
import { feature, usage } from '../lib/analytics.mjs';
import { answer } from '../lib/answer.mjs';
import { featureById } from '../lib/features.mjs';
import { news } from '../lib/github.mjs';
import { misses } from '../lib/searches.mjs';

export default async function handler(request, response) {
  if (!(await allow(request, response, 'usage'))) return;
  const id = request.query?.feature;
  if (id !== undefined) {
    if (!featureById(id)) { response.status(404).json({ error: 'There is no such feature.' }); return; }
    await answer(response, 'Feature', async () => {
      const [data, told] = await Promise.all([feature(id), news().catch(() => ({ list: [] }))]);
      return { ...data, news: told.list };
    });
    return;
  }
  await answer(response, 'Usage', async () => {
    const [data, searches] = await Promise.all([usage(), misses().catch(() => null)]);
    return { ...data, searches };
  });
}
