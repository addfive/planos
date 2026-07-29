# PlanOS

项目驱动的个人任务与时间管理系统，支持工作/学习项目看板、每日计划、回顾、自动化提醒和大语言模型生成。

## 技术栈

- Next.js 15 App Router
- Better Auth 数据库会话与邀请制账号
- Prisma + PostgreSQL 多租户数据隔离
- ExcelJS 服务端项目数据导出
- AES-256-GCM 敏感配置加密

## 本地开发

复制 `.env.production.example` 并替换为本地 PostgreSQL、站点地址和独立开发密钥，然后执行：

```bash
npm install
npm run db:deploy
BOOTSTRAP_ADMIN_EMAIL="admin@example.com" npm run db:bootstrap-admin
npm run dev
```

## 检查

```bash
npm run typecheck
npm test
npm run build
```

腾讯云 PostgreSQL、旧 SQLite 数据迁移、PM2、Nginx HTTPS 和自动化 cron 的完整步骤见 [DEPLOYMENT.md](./DEPLOYMENT.md)。
