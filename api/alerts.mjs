// GET /api/alerts — run every hour by Vercel (vercel.json). Emails the owner when a project passes 80% of
// a free limit, once a day for each limit: Resend itself refuses a second email with the same key.
//   CRON_SECRET, RESEND_API_KEY, ALERT_EMAIL. Without them it does nothing.
import { timingSafeEqual } from 'node:crypto';
import { allowance, warnings } from '../lib/health.mjs';

const same = (a, b) => { const [x, y] = [Buffer.from(a), Buffer.from(b)]; return x.length === y.length && timingSafeEqual(x, y); };
const time = (at) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' }).format(at);

export function letter(item, reset) {
  const when = item.percent >= 100 ? 'It is used up.' : item.runsOutAt ? `At this pace it runs out around ${time(item.runsOutAt)}.` : 'At this pace it should last until the reset.';
  return { subject: `${item.project}: ${item.percent}% of today’s ${item.kind} used`, text: `${item.used.toLocaleString('en-GB')} ${item.kind} used today. ${when} It starts again at ${time(reset)}.\n\nhttps://grateapex-nate.vercel.app/#health` };
}

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  const { CRON_SECRET: secret, RESEND_API_KEY: key, ALERT_EMAIL: to } = process.env;
  if (!secret || !same(request.headers?.authorization ?? '', `Bearer ${secret}`)) { response.status(401).json({ error: 'No.' }); return; }
  if (!key || !to) { response.status(200).json({ ok: true, alerts: 'off' }); return; }
  try {
    const data = await allowance();
    let failed = 0;
    for (const item of data.stale ? [] : warnings(data)) {
      const result = await fetch('https://api.resend.com/emails', {
        method: 'POST', headers: { authorization: `Bearer ${key.trim()}`, 'content-type': 'application/json', 'Idempotency-Key': `nate-${new Date(data.from).toISOString().slice(0, 10)}-${item.id}-${item.kind}` },
        body: JSON.stringify({ from: process.env.ALERT_FROM || 'GrAte Apex Nate <onboarding@resend.dev>', to: [to.trim()], ...letter(item, data.reset) }), signal: AbortSignal.timeout(8000),
      });
      // 409: this one was already sent today (the numbers in it have changed since).
      if (!result.ok && result.status !== 409) { failed += 1; console.error('Alert email refused:', result.status); }
    }
    response.status(failed ? 502 : 200).json({ ok: !failed });
  } catch (error) {
    console.error('Alerts failed:', error?.message);
    response.status(502).json({ ok: false });
  }
}
