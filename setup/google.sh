#!/usr/bin/env bash
# Connects GrAte Apex Nate to Google. Run it once in Google Cloud Shell (https://shell.cloud.google.com),
# signed in with the Google account that owns the Firebase projects:
#
#   curl -fsSL https://raw.githubusercontent.com/natknimoh07/GrAte-Apex-Nate/main/setup/google.sh | bash
#
# It makes one account for Nate ("nate-monitor", in grate-apex-8) that may:
#   - see usage numbers (Monitoring Viewer) in each GrAte Apex project, and no learner data there;
#   - read and write the database of grate-apex-8, where crash totals, reports and Nate's own notes are.
# Then it downloads a key file for Vercel. Running it again is safe, but makes one more key.
set -uo pipefail
export CLOUDSDK_CORE_DISABLE_PROMPTS=1

# Everything is in one function, so a half-downloaded script does nothing.
main() {
HOME_PROJECT=grate-apex-8
NAME=nate-monitor
EMAIL="$NAME@$HOME_PROJECT.iam.gserviceaccount.com"
FILE="$HOME/nate-key.json"
say() { printf '\n%s\n' "$*"; }

if ! gcloud projects describe "$HOME_PROJECT" >/dev/null 2>&1; then
  say "This Google account can't open $HOME_PROJECT. Sign in with the account that owns the Firebase projects, then run this again."; exit 1
fi

say "1 of 4: switching on the parts of Google that Nate reads"
gcloud services enable monitoring.googleapis.com analyticsdata.googleapis.com analyticsadmin.googleapis.com iam.googleapis.com firestore.googleapis.com --project "$HOME_PROJECT" || { say "Google refused. Send this message to Claude."; exit 1; }

say "2 of 4: making Nate's account"
gcloud iam service-accounts describe "$EMAIL" --project "$HOME_PROJECT" >/dev/null 2>&1 ||
  gcloud iam service-accounts create "$NAME" --display-name "GrAte Apex Nate (looks only)" --project "$HOME_PROJECT" || exit 1
for _ in 1 2 3 4 5 6; do gcloud iam service-accounts describe "$EMAIL" --project "$HOME_PROJECT" >/dev/null 2>&1 && break; sleep 5; done
sleep 5

say "3 of 4: letting it see each project's usage"
ALL=$(gcloud projects list --format='value(projectId,name)')
find_project() { # $1: grate-apex-2 → the real project id, by its id, or its id with Firebase's ending, or its name
  printf '%s\n' "$ALL" | awk -F'\t' -v want="$1" '
    function flat(text) { text = tolower(text); gsub(/[^a-z0-9]/, "", text); return text }
    $1 == want { print $1; found = 1; exit }
    want != "grate-apex" && !spare && ($1 ~ ("^" want "-[a-z0-9]+$") || flat($2) == flat(want) || flat($1) == flat(want)) { spare = $1 }
    END { if (!found && spare) print spare }'
}
MAP='{}'; MISSING=''
for want in grate-apex grate-apex-live grate-apex-2 grate-apex-3 grate-apex-4 grate-apex-5 grate-apex-6 grate-apex-7 grate-apex-8; do
  id=$(find_project "$want")
  if [ -n "$id" ] && gcloud projects add-iam-policy-binding "$id" --member "serviceAccount:$EMAIL" --role roles/monitoring.viewer --condition None --quiet >/dev/null 2>&1; then
    echo "  ok       $want ($id)"; MAP=$(jq -c --arg k "$want" --arg v "$id" '. + {($k): $v}' <<<"$MAP")
  else echo "  MISSING  $want"; MISSING="$MISSING $want"; fi
done
gcloud projects add-iam-policy-binding "$HOME_PROJECT" --member "serviceAccount:$EMAIL" --role roles/datastore.user --condition None --quiet >/dev/null || { say "Google refused access to $HOME_PROJECT's database. Send this message to Claude."; exit 1; }

say "4 of 4: making the key"
umask 077
gcloud iam service-accounts keys create "$FILE.tmp" --iam-account "$EMAIL" --project "$HOME_PROJECT" || { say "Google refused to make a key. Send this message to Claude."; exit 1; }
jq -c --argjson projects "$MAP" '. + {nate_projects: $projects}' "$FILE.tmp" >"$FILE" && rm -f "$FILE.tmp"

say "Done. Two things left:"
echo "  A. Vercel, grateapex-nate, Settings, Environment Variables: add NATE_SERVICE_ACCOUNT with everything in nate-key.json."
echo "  B. Google Analytics, Admin, Property access management: add this email as a Viewer:"
echo "       $EMAIL"
[ -n "$MISSING" ] && echo "  Not found or not allowed:$MISSING. Nate works without them; tell Claude if they belong to another Google account."
echo "  Never paste the key into a chat. Delete nate-key.json once it is in Vercel."
command -v cloudshell >/dev/null 2>&1 && cloudshell download "$FILE"
return 0
}
main "$@" </dev/null
