# Nearby Release Checklist

> Release owner：Platform / DevOps
>
> Release date：2026-07-19
>
> Production URL：<https://nearby-rouge.vercel.app>
>
> Repository：<https://github.com/Kirihara25/Nearby>
>
> Business logic changes：None

状态说明：`PASS` 已验证；`PENDING` 等待本次发布链路完成；`ACCEPTED` 为作品展示阶段明确接受的限制。

## 1. GitHub

| 检查项 | 状态 | 结果 |
|---|---|---|
| 仓库发布 | PASS | 公开仓库 `Kirihara25/Nearby`，默认分支 `main` |
| 提交历史 | PASS | 初始发布提交 `5cc98fe6fa493f13e8483688fc52a22e34bdc4eb` |
| 环境文件 | PASS | `.env`、`.env.local`、`.env.production` 均被忽略；仅 `.env.example` 被跟踪 |
| Secret 扫描 | PASS | 未发现 GitHub/Vercel/Supabase 私密 Token、数据库密码或 Service Role Key |
| README | PASS | 项目介绍、功能、技术栈、架构、运行、环境变量、部署、截图位置与线上地址齐全 |

## 2. CI 与 Merge Gate

| 检查项 | 状态 | 结果 |
|---|---|---|
| Install / Audit | PASS | `npm ci`；High/Critical 为 0 |
| TypeScript | PASS | `npm run typecheck` |
| ESLint | PASS | `npm run lint` |
| Tests | PASS | 25 个常规测试通过；部署 smoke 独立执行 |
| Build | PASS | Next.js production build 通过 |
| Database Job | PASS | migration reset、pgTAP、Auth seed 与 schema lint 通过 |
| GitHub Actions | PASS | Run `29641120011` 全部成功 |
| Branch Protection | PASS | `Quality gates`、`Supabase database`、`Merge gate` 必须通过；严格同步；禁止强推和删除 |

## 3. Supabase Production

| 检查项 | 状态 | 结果 |
|---|---|---|
| Production 项目 | PASS | `nearby-dev` / `urcwqexubtxtadibjrrl` / Singapore，经所有者确认作为生产库 |
| Migration 历史 | PASS | `202607140001` 至 `202607180001` 共 5 个版本，本地与远端完全一致 |
| Schema lint | PASS | 远端 `public` schema 无错误 |
| Seed | PASS | 未向 Production 执行本地 `supabase/seed.sql` |
| Preview 数据隔离 | ACCEPTED | 作品展示阶段暂时共用 Production；测试必须使用临时账号并清理数据 |

## 4. Vercel

| 检查项 | 状态 | 结果 |
|---|---|---|
| GitHub 连接 | PASS | Vercel 项目 `kirihara/nearby` 已连接仓库 |
| Production 分支 | PASS | `main` 自动部署 Production |
| Preview 分支 | PASS | 非 `main` 分支自动创建 Preview |
| Production URL | PASS | <https://nearby-rouge.vercel.app> |
| 环境变量 | PASS | `NEXT_PUBLIC_SUPABASE_URL` 与 `NEXT_PUBLIC_SUPABASE_ANON_KEY` 已配置到 Production/Preview；敏感值未写入仓库 |
| 环境变量后重新部署 | PENDING | 由本次 PR 合并后的 `main` Production Deployment 完成 |

## 5. Preview Smoke Test

| 用户流程 | 状态 | 证据/备注 |
|---|---|---|
| 首页与地图加载 | PENDING | 等待本次发布分支 Preview URL |
| 注册 | PENDING | 使用唯一临时邮箱 |
| 登录与 Session | PENDING | 注册后的专用测试账号 |
| 创建事件 | PENDING | 临时 smoke 事件 |
| 查看事件/附近查询 | PENDING | 验证详情与地图接口 |
| 点赞 | PENDING | 创建后点赞并撤销 |
| 评论 | PENDING | 创建并删除临时评论 |
| 关注 | PENDING | 使用第二个临时账号，关注后撤销 |
| 清理 | PENDING | 删除临时事件并退出账号 |

## 6. Production Verification

| 检查项 | 状态 | 证据/备注 |
|---|---|---|
| Production Deployment Ready | PENDING | 等待 PR 合并后 Vercel 自动部署 |
| Production HTTP 200 | PENDING | `https://nearby-rouge.vercel.app` |
| 登录/地图/事件/互动 | PENDING | 合并后复跑核心 smoke |
| 持续 5xx | PENDING | 验证期间检查响应和部署状态 |
| 临时数据清理 | PENDING | 所有 smoke 内容必须删除 |

## 7. Rollback

- Web：在 Vercel 将上一份已验证 Deployment 重新 Promote；随后复查首页、登录和核心 API。
- Database：本次 release 没有新增 migration；如以后发生问题，优先追加向前修复 migration，不直接删除生产 schema 或 migration 历史。
- Secrets：如怀疑泄露，立即在对应平台轮换并重新部署；不要把新值写入 Git。

## 8. Final Sign-off

| 责任方 | 状态 | 条件 |
|---|---|---|
| Platform / DevOps | PENDING | Preview、PR、Production 全链路完成 |
| Database | PASS | migration 与 schema lint 已验证 |
| QA smoke | PENDING | 核心用户流程通过且数据清理完成 |
| Release | PENDING | Production URL 可稳定展示 |
