# Nearby Release Readiness Report

> 日期：2026-07-18  
> 负责人：Platform / DevOps  
> 评估范围：工程化、环境配置、CI/CD、生产构建与发布准备  
> 业务逻辑变更：无

## 1. 结论

**仓库工程化状态：READY FOR CI。** Node/npm、环境变量模板、GitHub Actions、README、部署步骤和回滚方案已经补齐；TypeScript、ESLint、单元测试和 Next.js 生产构建在本次工作区通过。

**实际生产发布状态：NO-GO，等待外部发布门禁。** 当前工作区不是可连接的 Git 仓库，且未提供 GitHub、Vercel、Production Supabase 或域名上下文，因此不能验证远端 CI、Branch Protection、真实数据库 Migration、Preview smoke 和 Production 日志。以下第 5 节全部完成后才能改为 GO。

## 2. 已完成的工程化变更

| 项目 | 状态 | 证据 |
|---|---|---|
| Node 规范 | 完成 | `.nvmrc` 固定 22.23.1，`package.json` 使用 Node 22.x |
| npm 规范 | 完成 | `packageManager` 固定 npm 10.9.8，engine 限制 npm 10.x |
| 依赖安装 | 完成 | CI 使用锁文件和 `npm ci` |
| TypeScript | 完成 | 移除旧 `.next-frontend` 类型目录，只使用标准 `.next` 类型 |
| ESLint | 完成 | 忽略所有 `.next*`、Vercel 和 coverage 生成物，不忽略源码 |
| 环境模板 | 完成 | `.env.example` 按运行时、工具和 smoke 分类 |
| 密钥保护 | 完成 | `.env*` 默认忽略，仅允许 `.env.example`；忽略 `.vercel/` |
| CI | 完成 | TypeScript、Lint、Test、Build、Prisma 与 Supabase 数据库 Job |
| 合并门禁 | 完成 | 汇总状态为 `CI / Merge gate` |
| CD 方案 | 完成 | Vercel Git Integration：分支 Preview，`main` Production |
| 数据库发布 | 完成 | Supabase Migration dry-run、push、环境隔离与回滚策略已文档化 |
| README | 完成 | 项目、功能、技术栈、架构、本地运行、变量、部署和截图位置齐全 |
| 发布文档 | 完成 | `docs/Deployment.md` |

## 3. 本地验证结果

| 检查 | 结果 | 说明 |
|---|---|---|
| `npm run typecheck` | PASS | Build 前后均通过 |
| `npm run lint` | PASS | 无 ESLint 错误 |
| `npm test` | PASS WITH SKIPS | 5 个测试文件通过、25 个测试通过；真实环境 smoke 4 项跳过 |
| `npm run build` | PASS | Next.js 16.2.10 编译、类型检查、页面数据与 13 个静态页面生成成功 |
| JSON / Workflow 语法 | PASS | JSON 全部可解析；Workflow 可解析且包含 3 个 Job |
| 高风险密钥模式扫描 | PASS | 排除本地/生成目录后未发现 Service Role、GitHub、Vercel 或通用 API Secret 模式 |
| `npm audit --omit=dev` | PASS WITH FINDINGS | 0 High、0 Critical；5 个 Moderate 来自 Next/PostCSS 构建链与 Prisma CLI 工具链 |
| `npm run prisma:validate` | NOT VERIFIED LOCALLY | 需要使用项目规定的 Node 22.23.1 执行；CI 已固定同一版本 |
| Supabase Migration / pgTAP | NOT VERIFIED IN THIS SESSION | 当前受限 Windows 会话无权连接 Docker API；CI 的 Ubuntu Job 会执行完整重建和数据库测试 |
| Stable API smoke | NOT RUN | 未提供运行中 Preview 与专用测试账号，4 项按配置跳过 |

本机的 Node 20 警告不是目标发布配置：`.nvmrc`、npm engine、GitHub Actions 和 Vercel 设置均要求 Node 22。

## 4. CI 合并门禁

`.github/workflows/ci.yml` 包含：

1. `Quality gates`：安装依赖、生产依赖审计、Prisma 校验、TypeScript、ESLint、Vitest、Production Build。
2. `Supabase database`：启动本地 Supabase、Migration + Seed 重建、pgTAP、Seed Auth、数据库 Lint。
3. `Merge gate`：无论上游成功或失败都会运行；任一上游 Job 非 success 即返回失败。

GitHub 还需要在仓库设置中将 `CI / Merge gate` 标记为 `main` 的必需 Status Check。Workflow 文件本身不能替代仓库级 Branch Protection。

## 5. 上线前必须完成

- [ ] 把当前项目置于 Git 仓库并推送到 GitHub。
- [ ] 首次运行 GitHub Actions，确认 `Quality gates` 和 `Supabase database` 均为绿色。
- [ ] 为 `main` 启用 Pull Request、最新分支和 `CI / Merge gate` 必需检查。
- [ ] 创建相互隔离的 Preview/Staging 与 Production Supabase 环境。
- [ ] 对 Production 执行 `supabase db push --dry-run`、审核后再 `db push`；禁止生产 Seed。
- [ ] 在 Vercel 配置 Preview/Production 各自的 Supabase URL 与 anon/publishable key。
- [ ] 将 Vercel Node.js Version 设置为 22.x，Production Branch 设置为 `main`。
- [ ] 配置 Supabase Auth Site URL 与 Redirect URLs。
- [ ] 为 Production 配置合规且有额度保障的 MapLibre Style/Tile 服务。
- [ ] 使用专用演示账号在 Preview 运行 Stable API smoke，不允许 skip。
- [ ] 验证 Production 的登录、地图、事件 CRUD、图片、点赞、评论与关注。
- [ ] 检查 Vercel/Supabase 日志，并补充作品集截图。

## 6. 风险与建议

| 风险 | 等级 | 处理 |
|---|---|---|
| 数据库测试尚未在本会话复跑 | 高 | 以 GitHub Ubuntu 数据库 Job 全绿作为必需门禁 |
| 真实 API smoke 尚未执行 | 高 | Preview 提供隔离账号后运行 `npm run test:smoke` |
| Branch Protection 尚未配置 | 高 | GitHub 端要求 `CI / Merge gate`，禁止直接 Push |
| Preview 误连 Production | 高 | 使用独立 Supabase 项目/Branch，并按 Vercel Environment 分别设置变量 |
| 默认 OSM 回退瓦片不适合作为稳定生产依赖 | 中 | 发布前配置具有明确许可、限额和 SLA 的 Map Style URL |
| npm Audit 存在 5 个 Moderate | 中 | 当前无安全的同主版本自动修复；High/Critical 已由 CI 阻断，后续跟踪 Next/PostCSS 与 Prisma 上游补丁 |
| 数据库回滚可能与旧应用不兼容 | 中 | Migration 使用 expand/contract；优先向前修复，应用只回滚到兼容版本 |
| 当前没有作品集截图 | 低 | 按 `docs/screenshots/README.md` 在 Preview 环境补齐四张截图 |

## 7. 发布签字

| 责任方 | 状态 | 条件 |
|---|---|---|
| Platform / DevOps | 条件通过 | 工程文件与本地 Build 已完成 |
| Database Security | 待签字 | CI pgTAP、RLS、RPC 与 Migration 证据 |
| QA | 待签字 | Preview smoke、核心路径与跨用户权限证据 |
| Tech Lead | 待签字 | P0/P1 结论、域名、监控与最终上线批准 |

在三项待签字完成前，发布判定保持 **NO-GO**。
