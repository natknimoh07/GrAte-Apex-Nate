# GrAte Apex Nate

The private monitoring app for [GrAte Apex Hub](https://github.com/natknimoh07/the-grate-apex-hub-1). The code is public; the data is not. Every page asks the server, and the server answers only the owner.

Live at https://grateapex-nate.vercel.app. Pushing to `main` updates it.

## Settings (Vercel → Project → Settings → Environment Variables)

| Name | What it is |
| --- | --- |
| `OWNER_UID` | The owner's GrAte Apex account id. Until it is set, nobody can get in. Sign in once and the page shows yours. |
| `GITHUB_TOKEN` | A read-only GitHub token (fine-grained, public repositories). Without it GitHub allows few requests. |
| `VIEWERS` | Optional. Other people and the pages each may see: `{"theirAccountId":["team"]}`. Worth is never shared. |

Redeploy after changing a setting.

## Stages

- [x] 1. The main app counts feature use, quiz steps, AI requests, missed searches and crashes
- [x] 2. Sign-in and the Team page
- [ ] 3. Health and Inbox
- [ ] 4. Usage, one feature, Today
- [ ] 5. Worth, after about 4 weeks of counting

`npm test` runs the checks, `npm run build` makes `dist/`.
