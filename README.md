# GrAte Apex Nate

The private monitoring app for [GrAte Apex Hub](https://github.com/natknimoh07/the-grate-apex-hub-1). The code is public; the data is not. Every page asks the server, and the server answers only the owner.

Live at https://grateapex-nate.vercel.app. Pushing to `main` updates it.

## Settings (Vercel → Project → Settings → Environment Variables)

| Name | What it is |
| --- | --- |
| `OWNER_UID` | The owner's GrAte Apex account id. Until it is set, nobody can get in. Sign in once and the page shows yours. |
| `GITHUB_TOKEN` | A read-only GitHub token (fine-grained, public repositories). Without it GitHub allows few requests. |
| `VIEWERS` | Optional. Other people and the pages each may see: `{"theirAccountId":["team"]}`. Worth is never shared. |

| `NATE_SERVICE_ACCOUNT` | The key file that `setup/google.sh` makes, whole. It sees usage numbers of every project and may read and write only `grate-apex-8`, where the code lets it change Nate's own notes and close question reports, nothing else. |
| `GA_PROPERTY_ID` | Optional. Only if that account can see more than one Google Analytics property. |
| `CRON_SECRET`, `RESEND_API_KEY`, `ALERT_EMAIL` | For the email at 80% of a free limit. Any long random text, a Resend key that may only send, and where to send it. |

Redeploy after changing a setting.

## Connecting Google

In [Cloud Shell](https://shell.cloud.google.com), signed in as the owner of the Firebase projects:

    curl -fsSL https://raw.githubusercontent.com/natknimoh07/GrAte-Apex-Nate/main/setup/google.sh | bash

Then add the email it shows as a Viewer in Google Analytics (Admin, Property access management).

## How it is drawn

`ga/` is GrAte Apex's own interface code, so both apps look the same, themes included. To bring in newer versions: `node scripts/copy-grate-apex.mjs ../the-grate-apex-hub-1`, then look at every page in light and dark. `src/` is Nate's pages. The theme is chosen in Settings, or with the sun and moon button, and kept on the device.

## Where each number comes from

| Page | Source |
| --- | --- |
| Allowance | On the free plan, links to each project's Usage page in Firebase (Google refuses the API without billing). With billing: Google Cloud Monitoring, `firestore.googleapis.com/document/*_ops_count`, since the last reset |
| Crashes, reports, searches | `crashTotals`, `questionReports` (open), `searchMisses` in `grate-apex-8` |
| Releases, Team | GitHub |
| Usage, people, classes | Google Analytics Data API, last 30 days. Groups under 5 are hidden on the server |
| Worth | Usage, plus the bills typed in (`nate/bills` in `grate-apex-8`) |

## Stages

- [x] 1. The main app counts feature use, quiz steps, AI requests, missed searches and crashes
- [x] 2. Sign-in and the Team page
- [x] 3. Health and Inbox
- [x] 4. Usage, one feature, Today
- [x] 5. Worth. The score shows itself after 28 days of counting, on 29 January 2027

`npm test` runs the checks, `npm run build` makes `dist/`.
