#!/usr/bin/env bash
set -euo pipefail

APP_NAME="${APP_NAME:-planos}"
APP_DIR="${APP_DIR:-/opt/planos}"
APP_PORT="${APP_PORT:-3000}"

cd "$APP_DIR"

echo "Normalizing release file permissions..."
if command -v sudo >/dev/null 2>&1 && sudo -n true 2>/dev/null; then
  sudo find "$APP_DIR" -type d -exec chmod 755 {} +
  sudo find "$APP_DIR" -type f -exec chmod 644 {} +
else
  find "$APP_DIR" -type d -exec chmod 755 {} + 2>/dev/null || true
  find "$APP_DIR" -type f -exec chmod 644 {} + 2>/dev/null || true
fi
chmod +x scripts/deploy/*.sh 2>/dev/null || true

if [ ! -f ".env" ]; then
  echo "Missing .env. Copy .env.production.example to .env and set production secrets."
  exit 1
fi

set -a
# shellcheck disable=SC1091
source .env
set +a

for required_var in DATABASE_URL BETTER_AUTH_URL BETTER_AUTH_SECRET APP_ENCRYPTION_KEY AUTOMATION_TICK_TOKEN; do
  if [ -z "${!required_var:-}" ]; then
    echo "Missing required environment variable: ${required_var}"
    exit 1
  fi
done

mkdir -p logs

echo "Installing dependencies..."
npm ci

echo "Repairing Node executable permissions..."
find node_modules/.bin -type f -exec chmod +x {} + 2>/dev/null || true
find node_modules/@prisma node_modules/prisma node_modules/next node_modules/tsx -type f -exec chmod u+x {} + 2>/dev/null || true

echo "Preparing database..."
npm run db:deploy

if [ "${SEED_DEMO:-0}" = "1" ] && [ -n "${SEED_USER_ID:-}" ]; then
  echo "Seeding demo data..."
  npm run db:seed
fi

echo "Building Next.js app..."
npm run build

if ! command -v pm2 >/dev/null 2>&1; then
  echo "Installing PM2..."
  npm install -g pm2
fi

echo "Starting $APP_NAME on port $APP_PORT..."
APP_NAME="$APP_NAME" APP_PORT="$APP_PORT" pm2 startOrReload ecosystem.config.cjs --env production
pm2 save

echo "Deployment complete."
pm2 status "$APP_NAME"
