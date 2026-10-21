#!/usr/bin/env bash
# Saves a platform's app credentials to Vercel (production + preview) and
# redeploys, so the "Connect" button for that platform switches on.
# Secrets are typed here, never pasted into chat or committed.
#   bash scripts/connect-platform.sh meta|google|tiktok|snapchat|amazon
set -euo pipefail
cd "$(dirname "$0")/.."

case "${1:-}" in
  meta)     vars=("META_APP_ID:App ID" "META_APP_SECRET:App secret:secret" "META_LOGIN_CONFIG_ID:Facebook Login for Business configuration ID") ;;
  google)   vars=("GOOGLE_CLIENT_ID:OAuth client ID" "GOOGLE_CLIENT_SECRET:OAuth client secret:secret" "GOOGLE_ADS_DEVELOPER_TOKEN:Google Ads developer token (optional, press Enter to skip):secret") ;;
  tiktok)   vars=("TIKTOK_APP_ID:App ID" "TIKTOK_APP_SECRET:App secret:secret") ;;
  snapchat) vars=("SNAP_CLIENT_ID:OAuth client ID" "SNAP_CLIENT_SECRET:OAuth client secret:secret") ;;
  amazon)   vars=("AMAZON_CLIENT_ID:Login with Amazon client ID" "AMAZON_CLIENT_SECRET:Login with Amazon client secret:secret") ;;
  *) echo "Usage: bash scripts/connect-platform.sh meta|google|tiktok|snapchat|amazon"; exit 1 ;;
esac

echo "Setting up $1. Paste each value and press Enter (secrets stay hidden)."
for entry in "${vars[@]}"; do
  IFS=: read -r name label kind <<<"$entry"
  if [[ "${kind:-}" == "secret" ]]; then
    read -r -s -p "$label: " value; echo
  else
    read -r -p "$label: " value
  fi
  value="$(printf '%s' "$value" | tr -d '[:space:]')"
  [[ -z "$value" ]] && { echo "  skipped $name (empty)"; continue; }
  for env in production preview; do
    vercel env rm "$name" "$env" --yes >/dev/null 2>&1 || true
    printf '%s' "$value" | vercel env add "$name" "$env" --sensitive >/dev/null 2>&1 \
      || printf '%s' "$value" | vercel env add "$name" "$env" >/dev/null
  done
  echo "  saved $name"
done

echo "Redeploying so the change takes effect…"
vercel deploy --prod --yes >/dev/null
echo "Done. Open Connections in the app — the $1 Connect button is now live."
