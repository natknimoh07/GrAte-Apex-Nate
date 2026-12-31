# Rules for this repo

- **This repo is public.** Never put a key, token, account id, learner's name, email or number from the app in code, tests, commits or pictures. Settings live in Vercel.
- Every file in `api/` starts with `allow(request, response, page)` from `lib/access.mjs`. The one exception is `api/alerts.mjs`, which only Vercel's timer may call (`CRON_SECRET`) and which shows nothing. Hiding a button is not a lock. Worth is for the owner only.
- Never show an invented number. With no data, say so and say why.
- Show totals and trends, never one learner. Leave out groups of fewer than 5.
- Read the main app's data only. Nate writes only its own documents in `grate-apex-8`: an Inbox item's owner and status (`nateInbox`) and the bills typed into Worth (`nate/bills`). `saveOwn` refuses anything else. A rollback is confirmed in Nate and done by the owner in Vercel, so Nate holds no Vercel key.
- When the main app counts a new feature, add it to `lib/features.mjs`.
- Look: GrAte Apex’s OrigiNate design (`docs/design-system.md` in the main repo), light or dark with the device. One answer at the top of a page, one part at a time (`parts` in `src/parts.js`), detail folded (`fold`). Don’t put everything on screen at once.
- Draw text with `h()` from `src/dom.js`, never `innerHTML`.
- `grate-apex-2` is for GrAte Apex Live only. The free Firebase limits are shared with learners: keep answers for a while instead of asking again.
- No "Premium, coming soon" button.
- The owner is a beginner: explain changes in plain words. Run `npm test` before pushing. Pushing to `main` should deploy. Check it did: on 2026-12-31 Vercel wasn't told about a push, and the build had to be started in Vercel.
