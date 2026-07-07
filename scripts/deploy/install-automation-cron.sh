#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/planos}"
APP_PORT="${APP_PORT:-3001}"
APP_URL="${APP_URL:-http://127.0.0.1:${APP_PORT}}"
CRON_LOG="${CRON_LOG:-${APP_DIR}/logs/automation-cron.log}"
TOKEN="${AUTOMATION_TICK_TOKEN:-}"

mkdir -p "$(dirname "$CRON_LOG")"

if [ -n "$TOKEN" ]; then
  CRON_COMMAND="curl -fsS -X POST -H 'x-automation-token: ${TOKEN}' '${APP_URL}/api/automation/tick' >> '${CRON_LOG}' 2>&1"
else
  CRON_COMMAND="curl -fsS -X POST '${APP_URL}/api/automation/tick' >> '${CRON_LOG}' 2>&1"
fi

CRON_LINE="*/5 * * * * ${CRON_COMMAND}"
TMP_CRON="$(mktemp)"

crontab -l 2>/dev/null | grep -v "/api/automation/tick" > "$TMP_CRON" || true
printf "%s\n" "$CRON_LINE" >> "$TMP_CRON"
crontab "$TMP_CRON"
rm -f "$TMP_CRON"

echo "Installed PlanOS automation cron:"
echo "$CRON_LINE"
