# Nearby

[![CI](https://github.com/Kirihara25/Nearby/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Kirihara25/Nearby/actions/workflows/ci.yml)

- 在线演示：[nearby-rouge.vercel.app](https://nearby-rouge.vercel.app)
- 源码仓库：[Kirihara25/Nearby](https://github.com/Kirihara25/Nearby)
- 发布状态与验证记录：[Release Checklist](./docs/Release%20Checklist.md)

Nearby 是一个面向城市用户的地理事件社交 Web App。用户可以在地图上发现附近事件，创建和管理事件，并完成点赞、评论与关注等互动。项目采用模块化单体架构，适合作为可公开演示、可独立部署的全栈作品。

## 功能列表

- 地图定位、定位拒绝降级、视窗查询与附近事件查询。
- MapLibre GeoJSON Marker、分类样式与客户端聚合。
- Email/密码注册、登录、退出与 Supabase SSR Cookie Session。
- 创建、查看、编辑、结束和软删除事件。
- JPEG、PNG、WebP 事件图片上传，单图限制 5 MB。
- 事件点赞、评论创建/删除和用户关注/取消关注。
- 用户主页、我的页面，以及统一的加载、空、错误与 404 状态。
- PostgreSQL RLS、RPC 权限控制、速率限制和自动化数据库测试。

当前 Stable API 尚未开放收藏、通知、用户搜索和设置等入口；界面不会使用 Mock 数据伪装这些能力。

## 技术栈

| 层级 | 技术 |
|---|---|
| Web | Next.js 16 App Router、React 19、TypeScript |
| UI | Tailwind CSS 4、React Hook Form、TanStack Query |
| 地图 | MapLibre GL JS、GeoJSON Cluster |
| Backend | Next.js Route Handlers、Zod |
| Database | Supabase PostgreSQL、PostGIS、SQL RPC、RLS |
| Auth / Storage | Supabase Auth、Supabase Storage |
| 数据模型 | Prisma Schema（关系模型合同） |
| 测试 | Vitest、pgTAP、Stable API smoke |
| CI/CD | GitHub Actions、Vercel、Supabase |

## 项目架构

```mermaid
flowchart LR
    Browser["Browser"] --> Next["Next.js Web + Route Handlers"]
    Next --> Map["MapLibre tile service"]
    Next --> Auth["Supabase Auth"]
    Next --> DB["Supabase PostgreSQL + PostGIS"]
    Next --> Storage["Supabase Storage"]
    DB --> RLS["RLS + SQL RPC"]
    GitHub["GitHub Actions"] --> Gate["Type + Lint + Test + Build"]
    Gate --> Vercel["Vercel Preview / Production"]
```

浏览器只使用 Supabase anon/publishable key；业务写操作仍由 Route Handlers、Session、资源所有权和数据库 RLS 共同保护。完整架构见 [`docs/Architecture.md`](./docs/Architecture.md)。

## 本地运行

### 1. 准备环境

- Node.js `22.23.1`（项目根目录提供 `.nvmrc`）
- npm `10.9.8`
- Docker Desktop 或兼容 Docker API 的容器运行时

```bash
nvm install
nvm use
npm ci
```

如果不使用 nvm，请手动安装 Node.js 22，并确认 `node --version` 与 `npm --version` 符合上述版本。项目启用了 npm engine 严格检查，错误版本会在安装阶段失败。

### 2. 启动本地 Supabase

```bash
npm exec supabase -- start
npm run db:reset
npm exec supabase -- status
```

`db:reset` 会依次应用 `supabase/migrations/` 并加载仅用于本地开发的 `supabase/seed.sql`。从 `supabase status` 取得本地 API URL、anon key 和数据库连接串。

### 3. 配置环境变量

```bash
cp .env.example .env.local
```

Windows PowerShell 可使用：

```powershell
Copy-Item .env.example .env.local
```

至少填写：

```dotenv
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<supabase status 输出的 anon key>
```

只有执行 Prisma CLI 时才需要填写本地 `DATABASE_URL`。不要把 `.env.local` 提交到 Git。

### 4. 启动应用

```bash
npm run dev
```

访问 <http://localhost:3000>。API Base URL 为 <http://localhost:3000/api/v1>。

停止本地服务：

```bash
npm exec supabase -- stop
```

## 环境变量

| 变量 | 必需 | 可见范围 | 用途 |
|---|---:|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | 是 | 浏览器 + 服务端 | Supabase 项目 URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 是 | 浏览器 + 服务端 | anon/publishable key；必须依赖 RLS，不是 Service Role Key |
| `NEXT_PUBLIC_MAP_STYLE_URL` | 否 | 浏览器 | 生产地图 Style URL；未配置时使用开发回退瓦片 |
| `DATABASE_URL` | 仅工具 | 服务端秘密 | Prisma 校验或数据库管理；应用运行时不使用 |
| `SMOKE_BASE_URL` | 仅 smoke | 测试环境 | 被测应用地址 |
| `SMOKE_EMAIL` / `SMOKE_PASSWORD` | 仅 smoke | 测试秘密 | 已确认的测试账号 |
| `SMOKE_TARGET_USER_ID` | 仅 smoke | 测试环境 | 另一个测试用户 ID |
| `SMOKE_TARGET_EMAIL` / `SMOKE_TARGET_PASSWORD` | 否 | 测试秘密 | 启用跨用户 403 smoke |
| `SMOKE_VERCEL_BYPASS_SECRET` | 否 | 测试秘密 | 仅用于受 Vercel Deployment Protection 保护的 Preview；不要提交到 Git |

`NEXT_PUBLIC_*` 会进入浏览器包，绝不能用于数据库密码、Supabase Access Token、Service Role Key 或 Vercel Token。生产、Preview 和本地开发应使用不同的 Supabase 项目或隔离环境。

## 质量检查

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run prisma:validate
npm run audit:prod
```

本地数据库验收还需要：

```bash
npm run db:reset
npm run test:db
npm run test:db:auth
npm exec supabase -- db lint --local --schema public --level warning
```

真实 Stable API smoke 需要先启动应用并填写全部 `SMOKE_*` 必需变量，然后运行：

```bash
npm run test:smoke
```

GitHub Actions 会在每个面向 `main` 的提交或 Pull Request 上执行依赖安装、Prisma 校验、TypeScript、ESLint、测试、数据库验收和生产构建。仓库规则应将 `CI / Merge gate` 设为必需检查。

## 部署

推荐组合是：

- Next.js 页面与 Route Handlers：Vercel。
- PostgreSQL/PostGIS、Auth、Storage：Supabase Cloud。
- Preview：非 `main` 分支自动部署，并使用独立 Supabase Preview/Staging 环境。
- Production：只有通过 `CI / Merge gate` 的变更才能合并到 `main`，随后由 Vercel Git Integration 自动发布。

首次生产部署、环境隔离、数据库 Migration、回滚和发布后检查见 [`docs/Deployment.md`](./docs/Deployment.md)。

## 截图位置

作品集截图统一存放在 [`docs/screenshots/`](./docs/screenshots/README.md)。推荐至少提供地图首页、事件详情、事件创建和移动端四张截图；不要在截图中显示真实邮箱、Token 或精确私人位置。

## 目录结构

```text
src/app/                 页面、布局与 /api/v1 Route Handlers
src/features/            地图、事件、认证和用户域前端模块
src/server/              服务与数据库 RPC repository
src/lib/                 环境、Session、响应与 API 客户端
supabase/migrations/     PostgreSQL/PostGIS、RLS、RPC 与 Storage Migration
supabase/tests/          pgTAP 和本地 Auth 验收
tests/                   Vitest 单元与真实 API smoke
.github/workflows/       CI 合并门禁
docs/                    架构、部署和发布文档
```

## 相关文档

- [`docs/Architecture.md`](./docs/Architecture.md)
- [`docs/Database Design.md`](./docs/Database%20Design.md)
- [`docs/API Design.md`](./docs/API%20Design.md)
- [`docs/Deployment.md`](./docs/Deployment.md)
- [`docs/Release Readiness Report.md`](./docs/Release%20Readiness%20Report.md)
