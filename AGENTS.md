# Rules for this repo

- **This repo is public.** Never put a key, token, account id, learner's name, email or number from the app in code, tests, commits or pictures. Settings live in Vercel.
- Every file in `api/` starts with `allow(request, response, page)` from `lib/access.mjs`. Hiding a button is not a lock. Worth is for the owner only.
- Never show an invented number. With no data, say so and say why.
- Show totals and trends, never one learner. Leave out groups of fewer than 5.
- Read the main app's data only. The only things Nate may ever change are an Inbox item's owner and status, and a rollback the owner confirms.
- Draw text with `h()` from `src/dom.js`, never `innerHTML`.
- `grate-apex-2` is for GrAte Apex Live only. The free Firebase limits are shared with learners: keep answers for a while instead of asking again.
- No "Premium, coming soon" button.
- The owner is a beginner: explain changes in plain words. Run `npm test` before pushing. Pushing to `main` deploys.
