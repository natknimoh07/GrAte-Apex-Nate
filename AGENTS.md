# Rules for this repo

- **This repo is public.** Never put a key, token, account id, learner's name, email or number from the app in code, tests, commits or pictures. Settings live in Vercel.
- Every file in `api/` starts with `allow(request, response, page)` from `lib/access.mjs`. The one exception is `api/alerts.mjs`, which only Vercel's timer may call (`CRON_SECRET`) and which shows nothing. Hiding a button is not a lock. Worth is for the owner only.
- Never show an invented number. With no data, say so and say why.
- Show totals and trends, never one learner. Leave out groups of fewer than 5.
- Read the main app's data only, with one exception the owner allowed on 2027-01-01: marking a question fixed in the Inbox closes its reports in GrAte Apex (`questionReports` status, `questionFlags` cleared), and taking it back opens again only the ones Nate closed. Everything else Nate writes is its own, in `grate-apex-8`: `nateInbox` and the bills in Worth (`nate/bills`). `saveOwn` and `saveAll` (`lib/google.mjs`) refuse anything else: never widen them without the owner's yes. A rollback is confirmed in Nate and done by the owner in Vercel, so Nate holds no Vercel key.
- When the main app counts a new feature, add it to `lib/features.mjs`.
- Look: Nate is drawn by GrAte Apex's own code. `ga/` holds its files, copied unchanged by `node scripts/copy-grate-apex.mjs <main repo>`: never edit them here, change the main app and copy again. `stand-ins/` replaces only what belongs to a learner's account. Nate's own pages are in `src/` and use those pieces (`src/pieces.jsx` puts them together).
- Every theme must work: take colours from `useTheme()`, never a fixed colour. One answer at the top of a page (`Hero`), one part at a time (`Parts`), detail folded (`Fold`). Don't put everything on screen at once.
- Words go in as React text, never `dangerouslySetInnerHTML`. The page's security rules (`vercel.json`) refuse styles and scripts added to the page while it runs.
- `grate-apex-2` is for GrAte Apex Live only. The free Firebase limits are shared with learners: keep answers for a while instead of asking again.
- No "Premium, coming soon" button.
- The owner is a beginner: explain changes in plain words. Run `npm test` before pushing. Pushing to `main` should deploy. Check it did: on 2026-12-31 Vercel wasn't told about a push, and the build had to be started in Vercel.
