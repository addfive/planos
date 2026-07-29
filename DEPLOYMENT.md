# PlanOS 腾讯云部署与数据迁移

PlanOS 使用 Next.js、Better Auth、Prisma 和 PostgreSQL。生产环境不再支持 SQLite 作为运行数据库。

## 1. 基础设施

- 腾讯云 PostgreSQL 仅允许 PlanOS 应用服务器的内网地址或安全组访问。
- 数据库连接启用 TLS，配置每日自动备份，保留至少 7 天。
- 应用服务器安装 Node.js 22+、npm、PM2、Nginx 和 Certbot。
- 域名解析至服务器，并在上线前签发 HTTPS 证书。

## 2. 环境变量

```bash
cd /opt/planos
cp .env.production.example .env
chmod 600 .env
```

必须设置以下互不复用的密钥：

```dotenv
DATABASE_URL="postgresql://planos:password@postgres.internal:5432/planos?sslmode=require"
BETTER_AUTH_URL="https://planos.example.com"
BETTER_AUTH_SECRET="..."
APP_ENCRYPTION_KEY="..."
AUTOMATION_TICK_TOKEN="..."
```

可以用 `openssl rand -base64 48` 分别生成三个独立密钥。`APP_ENCRYPTION_KEY` 丢失后将无法解密已有 AI Key、Webhook 和机器人 Secret。

## 3. 建库与首个管理员

```bash
npm ci
npm run db:deploy
BOOTSTRAP_ADMIN_EMAIL="admin@example.com" \
BOOTSTRAP_ADMIN_NAME="PlanOS 管理员" \
npm run db:bootstrap-admin
```

脚本仅在首次创建时输出一次临时密码。管理员首次登录后必须修改密码。

## 4. 迁移旧 SQLite

切换前停止旧应用写入并制作备份：

```bash
pm2 stop planos
mkdir -p /opt/planos/backup
cp /opt/planos/prod.db /opt/planos/backup/prod.db
chmod 440 /opt/planos/backup/prod.db
```

先 dry-run，核对管理员和各表数量：

```bash
LEGACY_DATABASE_URL="file:/opt/planos/backup/prod.db" \
MIGRATION_ADMIN_EMAIL="admin@example.com" \
npm run db:migrate-legacy
```

确认后执行写入：

```bash
LEGACY_DATABASE_URL="file:/opt/planos/backup/prod.db" \
MIGRATION_ADMIN_EMAIL="admin@example.com" \
npm run db:migrate-legacy:apply
```

迁移会保留旧业务 ID、时间戳和关联，把全部旧数据归属该管理员，并在写入前加密 AI Key、机器人 Webhook 与 Secret。脚本完成后会核对各表数量和计划项关联；仍应人工抽查项目、今日计划、回顾和自动化设置。

## 5. 构建与启动

```bash
bash scripts/deploy/tencent-lighthouse.sh
pm2 status planos
pm2 logs planos
```

脚本会检查生产环境变量、执行 `prisma migrate deploy`、构建应用并通过 PM2 启动。不要在生产环境使用 `prisma db push`。

## 6. Nginx 与 HTTPS

编辑 `scripts/deploy/nginx-planos.conf.example` 中的域名和证书路径后安装：

```bash
sudo cp scripts/deploy/nginx-planos.conf.example /etc/nginx/conf.d/planos.conf
sudo nginx -t
sudo systemctl reload nginx
```

确认 `BETTER_AUTH_URL` 与浏览器实际访问的 HTTPS 域名完全一致。

## 7. 自动化 tick

自动化接口会遍历所有启用设置且未禁用的用户，并按各自时区计算本地日期与触发时间。生产环境缺少或不匹配 `AUTOMATION_TICK_TOKEN` 时请求会被拒绝。

```bash
set -a
source /opt/planos/.env
set +a
APP_PORT=3000 bash scripts/deploy/install-automation-cron.sh
```

cron 每 5 分钟调用一次 `/api/automation/tick`；`AutomationRun` 的用户、任务类型和本地日期复合唯一约束负责幂等。

## 8. 上线验收

1. 使用管理员创建邀请，并以两个不同邮箱完成注册。
2. 验证两名用户的项目、任务、计划、设置、AI 日志和导出内容互不可见。
3. 验证禁用、临时密码、强制改密、撤销会话和退出。
4. 验证本月、上月、自定义范围 Excel 的四个工作表和 366 天限制。
5. 验证不同时区的今日日期、自动化触发和导出边界。
6. 查看 PostgreSQL 备份策略、Nginx HTTPS、PM2 日志与 cron 日志。
