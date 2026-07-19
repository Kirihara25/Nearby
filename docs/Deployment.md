# Nearby Production Deployment

> Owner：Platform / DevOps  
> Target：Vercel + Supabase Cloud  
> Node.js：22.x（本地与 CI 基线为 22.23.1）

## 当前生产实例

| 资源 | 当前值 | 状态 |
|---|---|---|
| GitHub | [`Kirihara25/Nearby`](https://github.com/Kirihara25/Nearby) | 已发布，`main` 已保护 |
| Vercel | [`nearby-rouge.vercel.app`](https://nearby-rouge.vercel.app) | Git Integration，`main` 自动 Production |
| Supabase | `nearby-dev`（`urcwqexubtxtadibjrrl`，Singapore） | 经项目所有者确认作为 Production |

当前作品展示阶段的 Vercel Preview 与 Production 暂时共用上述 Supabase 项目。此配置只适合低流量个人作品展示；Preview 冒烟必须使用专用测试账号并清理测试数据。进入多人协作或真实运营前，必须拆分 Preview/Staging 与 Production 数据库。

## 1. 部署拓扑

Nearby 是一个模块化单体：Vercel 运行 Next.js 页面、Server Components 和 `/api/v1` Route Handlers；Supabase Cloud 提供 PostgreSQL/PostGIS、Auth 和 Storage。没有需要单独部署的 Backend 服务。

```mermaid
flowchart LR
    User["User"] --> Domain["Custom domain / Vercel"]
    Domain --> App["Next.js application"]
    App --> Auth["Supabase Auth"]
    App --> DB["PostgreSQL + PostGIS"]
    App --> Storage["Supabase Storage"]
    Git["GitHub main"] --> CI["CI / Merge gate"]
    CI --> Vercel["Vercel production deployment"]
```

## 2. 环境规划

| 环境 | Web | Supabase | 数据 |
|---|---|---|---|
| Local | `npm run dev` | Supabase CLI | 可重建 Seed 数据 |
| Preview | Vercel Preview | 独立 Preview/Staging 项目或 Supabase Branch | 测试数据，不连接生产库 |
| Production | Vercel Production | 独立 Production 项目 | 真实数据，不运行 Seed |

Preview 不得复用 Production 的数据库连接串、测试账号密码或运维 Token。若当前 Supabase 套餐不支持 Branching，应维护单独的 Staging 项目。

## 3. 生产环境变量

在 Vercel Project Settings → Environment Variables 中按环境配置：

| 变量 | Production | Preview | 说明 |
|---|---:|---:|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Production URL | Preview/Staging URL | 公开配置 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Production anon/publishable key | Preview/Staging key | 公开配置，安全性依赖 RLS |
| `NEXT_PUBLIC_MAP_STYLE_URL` | 建议配置 | 建议配置 | 地图 Style URL，确认许可与额度 |

`DATABASE_URL` 不属于应用运行时变量，不需要放进 Vercel。以下变量属于秘密，只能进入本地 `.env.local`、GitHub Actions Secrets 或平台 Secret Store：

- `DATABASE_URL`
- `SUPABASE_ACCESS_TOKEN`
- `SUPABASE_DB_PASSWORD`
- `VERCEL_TOKEN`（仅使用 CLI 部署时需要）
- 所有 `SMOKE_*PASSWORD` 测试凭据
- `SMOKE_VERCEL_BYPASS_SECRET`（仅用于受保护 Preview 的自动化 smoke）

禁止配置任何 `NEXT_PUBLIC_*SERVICE_ROLE*` 变量，也不要把 Supabase Service Role Key 提供给浏览器应用。

修改 Vercel 环境变量后必须重新部署；旧 Deployment 不会自动获得新值。

## 4. 首次部署 Supabase

1. 创建 Production Supabase 项目，并记录 Project Reference、数据库密码、Project URL 和 anon/publishable key。
2. 使用 CLI 登录并关联项目：

   ```bash
   npm exec supabase -- login
   npm exec supabase -- link --project-ref <production-project-ref>
   ```

3. 先检查待应用 Migration：

   ```bash
   npm exec supabase -- db push --dry-run
   npm exec supabase -- migration list
   ```

4. 在维护窗口应用版本库中的 Migration：

   ```bash
   npm exec supabase -- db push
   ```

   不要对生产环境使用 `--include-seed`。`event-images` Storage Bucket、MIME/大小限制和相关 Policy 已由 Migration 管理，无需在 Dashboard 手工建表或建 Bucket。

5. 在 Supabase Auth URL Configuration 中设置：

   - Site URL：生产域名，例如 `https://nearby.example.com`
   - Redirect URLs：生产域名和明确允许的 Preview 回调地址

6. 检查所有 `public` 表已启用 RLS、RPC Grant 与 Migration 一致，并保留数据库备份/PITR 策略。

远程数据库一旦采用 Migration 管理，不应继续通过 Dashboard SQL Editor 或 Table Editor 直接改变 Schema。

## 5. 首次部署 Vercel

1. 将 GitHub 仓库导入 Vercel。
2. 使用以下项目设置：

   | 设置 | 值 |
   |---|---|
   | Framework Preset | Next.js |
   | Root Directory | 仓库根目录 |
   | Install Command | `npm ci` |
   | Build Command | `npm run build` |
   | Node.js Version | `22.x` |
   | Production Branch | `main` |

3. 为 Production 与 Preview 分别配置第 3 节的变量。
4. 创建首次 Preview Deployment，完成登录、地图、事件读写和图片上传 smoke。
5. 通过后合并到 `main`，由 Vercel Git Integration 创建 Production Deployment。
6. 绑定自定义域名并启用 HTTPS。更新 Supabase Auth Site URL 后再次验证登录与退出。

Vercel Git Integration 会为非生产分支创建 Preview，为 `main` 创建 Production；项目不需要把 Vercel Token 放入仓库或普通 CI Job。

## 6. GitHub 合并门禁

`.github/workflows/ci.yml` 在 Pull Request、`main` push 和手动触发时运行：

- `npm ci`
- Production dependency audit（High/Critical 必须为零）
- Prisma Schema 校验
- TypeScript 检查
- ESLint 检查
- Vitest
- 本地 Supabase Migration + Seed 重建
- pgTAP、Seed Auth 与数据库 Lint
- Next.js 生产构建

在 GitHub Settings → Rules → Rulesets（或 Branch protection rules）中为 `main` 配置：

1. Require a pull request before merging。
2. Require status checks to pass。
3. 选择唯一必需检查：`CI / Merge gate`。
4. Require branches to be up to date before merging。
5. 禁止绕过规则，并限制直接 Push 到 `main`。

任一质量或数据库 Job 失败，`CI / Merge gate` 都会失败并阻止合并。

## 7. 发布顺序

### 无数据库变更

1. Pull Request 通过 `CI / Merge gate`。
2. 验证 Vercel Preview。
3. 合并到 `main`。
4. Vercel 自动构建并发布 Production。
5. 执行发布后检查。

### 有数据库变更

1. Migration 必须向后兼容当前 Production 应用。
2. 在 Local/Preview 执行重建与 pgTAP。
3. 先对 Production 执行 `db push --dry-run` 并审核。
4. 应用 Migration，再发布兼容的新应用版本。
5. 删除旧字段或收紧合同应放到后续独立发布，不与首次代码切换同批执行。

CI 默认不自动写入 Production 数据库，这是防止未经确认的 Migration 直接影响真实数据的安全边界。若以后启用 Supabase GitHub Integration，应仍保留独立 Staging、Branch Protection 和向后兼容 Migration 策略。

## 8. 发布后检查

- Vercel Deployment 状态为 Ready，生产域名返回 200。
- 注册、登录、退出与刷新后的 Session 保持正常。
- 地图可加载；定位拒绝时仍可浏览默认区域。
- bbox/nearby 事件接口响应正常。
- 测试账号可以创建含图事件、编辑、结束和删除。
- 点赞、评论和关注操作符合权限预期。
- 图片上传只接受 JPEG/PNG/WebP 且不超过 5 MB。
- Vercel Runtime Logs 无持续 5xx、环境变量解析错误或超时。
- Supabase Database Logs 无 RLS 越权或 RPC 异常峰值。
- 客户端资源与日志中不存在数据库密码、Access Token 或 Service Role Key。

可使用专用测试账号执行：

```bash
npm run test:smoke
```

不要对生产真实用户数据运行会创建/删除内容的 smoke。

## 9. 回滚

### Web 应用

在 Vercel Deployments 中选择上一份已验证 Deployment 并执行 Promote/Rollback；也可以回退 Git commit 后重新发布。回滚后立即复查运行日志与核心 smoke。

### 数据库

优先使用向前修复 Migration，不要在生产库手工删除表、字段或 Migration 历史。若 Migration 造成数据破坏，停止 Web 写流量并按照 Supabase 备份/PITR 流程恢复，再由负责人确认重新发布顺序。

应用回滚只有在旧版本仍兼容当前数据库 Schema 时才安全，因此所有生产 Migration 都必须采用 expand/contract 策略。

## 10. 常见故障

| 问题 | 处理 |
|---|---|
| Build 报环境变量缺失 | 检查 Vercel 对应 Environment 的两个必需 Supabase 变量并重新部署 |
| 本地 Build 在 `.next` 报 EPERM | 停止旧 `next dev/build` 进程，删除生成的 `.next` 后重新构建 |
| 登录后立即退出 | 核对 Supabase Auth Site URL、Redirect URL、HTTPS 与 Cookie 域 |
| 图片上传 403 | 检查 `event-images` Bucket/Policy Migration 和用户 Session |
| `db push` 提示历史不一致 | 先运行 `migration list`，不要直接改远程 Schema；确认后再使用官方 repair 流程 |
| Preview 误连生产数据 | 立即替换 Preview 变量并轮换暴露的测试/数据库凭据 |

## 11. 官方参考

- [Vercel Git deployments](https://vercel.com/docs/git)
- [Vercel environment variables](https://vercel.com/docs/environment-variables)
- [GitHub protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
- [Supabase database migrations](https://supabase.com/docs/guides/deployment/database-migrations)
- [Supabase production checklist](https://supabase.com/docs/guides/deployment/going-into-prod)
