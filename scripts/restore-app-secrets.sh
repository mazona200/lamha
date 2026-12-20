#!/usr/bin/env bash
# One-off after moving the Vercel project to mazona200 (Dec 2026):
# copies APP_SECRET and CRON_SECRET from .env.local into the moved project
# (production + preview) without printing them, then connects the GitHub repo.
#   bash scripts/restore-app-secrets.sh
set -euo pipefail
cd "$(dirname "$0")/.."

me="$(vercel api /v2/user 2>/dev/null | grep -oE '"username":"[^"]*"' | cut -d'"' -f4 || true)"
if [[ "$me" != "mazona200" ]]; then
  echo "Vercel CLI is signed in as '${me:-nobody}'. Sign in as mazona200 (approve in the browser as mazona200):"
  vercel login
fi

echo "Pointing this folder at the moved project…"
vercel link --yes --project ads-saas --scope mazona200s-projects >/dev/null

for name in APP_SECRET CRON_SECRET; do
  value="$(grep -E "^${name}=" .env.local | head -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//" | tr -d '[:space:]')"
  [[ ${#value} -lt 32 ]] && { echo "  $name missing or too short in .env.local — stopping"; exit 1; }
  for env in production preview; do
    printf '%s' "$value" | vercel env add "$name" "$env" --sensitive --force >/dev/null
  done
  echo "  saved $name"
done

echo "Connecting GitHub repo mazona200/lamha…"
vercel git connect https://github.com/mazona200/lamha --yes || echo "  GitHub connect needs the Vercel GitHub app — finish it in the Vercel dashboard (Settings → Git)."
echo "Done."
