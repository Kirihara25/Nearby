# Nearby Release Readiness Report

> 更新日期：2026-07-19
>
> 负责人：Platform / DevOps
>
> 范围：GitHub、CI/CD、Supabase、Vercel、生产验证
>
> 业务逻辑变更：无

## 结论

**发布基础设施已就绪。** GitHub 仓库、CI、数据库 Job、`main` 合并门禁、Supabase Production schema、Vercel Git Integration 和生产环境变量均已配置。

当前发布判定为 **CONDITIONAL GO**：远端 CI 与数据库验证已经通过；最终 GO 取决于本次文档分支的 Vercel Preview 冒烟、合并后的 Production 重新部署与生产冒烟。逐项证据见 [`Release Checklist.md`](./Release%20Checklist.md)。

## 已验证结果

| 检查 | 结果 | 证据 |
|---|---|---|
| GitHub 发布 | PASS | 公开仓库 `Kirihara25/Nearby`，`main` 指向 `5cc98fe` |
| 密钥保护 | PASS | `.env*` 默认忽略，仅 `.env.example` 进入 Git；已扫描版本库 |
| GitHub Actions | PASS | Run `29641120011`：Quality、Database、Merge gate 全部通过 |
| Branch Protection | PASS | `Quality gates`、`Supabase database`、`Merge gate` 均为必需检查；禁止强推/删除，管理员同样受约束 |
| Node/npm | PASS | Node 22.23.1、npm 10.9.8；`.nvmrc`、engines、CI 一致 |
| TypeScript / ESLint / Test / Build | PASS | 本地与 GitHub Actions 均通过；25 个测试通过，4 个真实 smoke 用例等待部署地址与账号 |
| Supabase Migration | PASS | 本地与 Production 的 5 个 migration 版本完全一致 |
| Supabase schema lint | PASS | 远端 `public` schema 无错误 |
| Vercel Git Integration | PASS | `main` → Production，非生产分支 → Preview |
| Vercel 环境变量 | PASS | 必需的两个公开 Supabase 变量已配置到 Production 与 Preview，值未进入 Git |

## 已接受限制

| 风险 | 处理 |
|---|---|
| Preview 与 Production 暂时共用 `nearby-dev` | 仅限个人作品展示；使用专用测试账号、及时清理；正式运营前拆分数据库 |
| `NEXT_PUBLIC_*` 在浏览器中可见 | 这是 Supabase anon/publishable key 的预期行为；安全边界由 RLS/RPC 提供，绝不使用 Service Role Key |
| 依赖审计有 Moderate 项 | High/Critical 为 0 且会阻断 CI；继续跟踪 Next/PostCSS/Prisma 上游补丁 |
| 暂无自定义域名 | 使用 Vercel HTTPS 域名展示；后续绑定域名时同步更新 Supabase Auth URL |
| 地图使用回退瓦片 | 适合低流量作品演示；公开推广前配置有明确额度与许可的 Map Style/Tile 服务 |

## 发布判定

以下条件全部满足后改为 **GO**：

- Vercel Preview 状态为 Ready，首页与 API 无持续 5xx。
- Preview 完成注册、登录、地图、事件创建/查看、点赞、评论、关注路径验证。
- Pull Request 的 Quality、Database、Merge gate 全绿后合并。
- `main` 自动生成新的 Production Deployment。
- Production URL 返回 200，核心流程通过，临时数据已清理。

最终执行记录以 [`Release Checklist.md`](./Release%20Checklist.md) 为准。
