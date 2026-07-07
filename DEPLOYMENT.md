# Tencent Cloud Lighthouse Deployment

This project is a Next.js App Router app using Prisma + SQLite. The recommended first deployment target is a Tencent Cloud Lighthouse Linux server with Node.js, PM2, and optional Nginx reverse proxy.

## Server Requirements

- Ubuntu/Debian/CentOS Linux
- Node.js 22+ or 24+
- npm
- Optional: Nginx
- Open inbound port 80 or 3000 in Tencent Cloud firewall

## Deployment Directory

Default path:

```bash
/opt/planos
```

## Environment

Create `.env` on the server:

```bash
DATABASE_URL="file:./prod.db"
```

Do not upload local `.env` or SQLite database unless you intentionally want to migrate local data.

## Deploy From Uploaded Zip

```bash
sudo mkdir -p /opt/planos
sudo chown -R "$USER":"$USER" /opt/planos
cd /opt/planos
unzip planos-release.zip
bash scripts/deploy/tencent-lighthouse.sh
```

If port `3000` is already used by another service, deploy on another port:

```bash
APP_PORT=3001 bash scripts/deploy/tencent-lighthouse.sh
```

When deploying a zip created on Windows, normalize Linux permissions before building if needed:

```bash
sudo find /opt/planos -type d -exec chmod 755 {} +
sudo find /opt/planos -type f -exec chmod 644 {} +
```

## Deploy From Git

```bash
sudo mkdir -p /opt/planos
sudo chown -R "$USER":"$USER" /opt/planos
git clone <repo-url> /opt/planos
cd /opt/planos
bash scripts/deploy/tencent-lighthouse.sh
```

## PM2 Commands

```bash
pm2 status planos
pm2 logs planos
pm2 restart planos
pm2 stop planos
```

## Nginx Reverse Proxy

Copy the example:

```bash
sudo cp scripts/deploy/nginx-planos.conf.example /etc/nginx/conf.d/planos.conf
sudo nginx -t
sudo systemctl reload nginx
```

Then visit:

```text
http://<server-public-ip>/
```

## Automation Webhook Trigger

The UI stores automation settings. The scheduler endpoint checks automation rules and is idempotent:

```bash
curl -X POST http://127.0.0.1:3001/api/automation/tick
```

Install the server cron job:

```bash
APP_PORT=3001 bash scripts/deploy/install-automation-cron.sh
```

By default the cron calls `/api/automation/tick` every 5 minutes. The app only generates and sends the 09:30 Feishu catch-up when:

- morning reminder is enabled
- AI auto generation is enabled
- Feishu robot sending is enabled and configured
- today's daily plan is still missing
- the catch-up has not already run for the date

Optional manual dispatch endpoint:

```bash
curl -X POST http://127.0.0.1:3001/api/automation/dispatch \
  -H "content-type: application/json" \
  -d '{"type":"daily-todo"}'
```

- `daily-todo`
- `daily-todo-catchup`
- `daily-review`
- `work-report`
- `custom`
