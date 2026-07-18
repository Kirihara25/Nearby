# Nearby 项目文档

本目录是 Nearby MVP 的项目协作入口。所有架构、数据库、API 和迭代决策应先更新对应文档，再进入开发。

## 文档导航

| 文档 | 内容 | 建议负责人 |
|---|---|---|
| [Architecture.md](./Architecture.md) | 总体架构、技术选型、模块边界、目录结构、非功能要求 | Tech Lead / 全栈负责人 |
| [Database Design.md](./Database%20Design.md) | ER 图、表结构、约束、索引、RLS、空间查询 | 后端 / 数据库负责人 |
| [Database Test Report.md](./Database%20Test%20Report.md) | RLS、角色权限、RPC 与真实数据库测试记录 | 数据库负责人 |
| [API Design.md](./API%20Design.md) | REST API、请求响应、错误码、鉴权、分页与幂等 | 后端负责人 |
| [Development Roadmap.md](./Development%20Roadmap.md) | 阶段计划、任务拆分、依赖、验收与分工建议 | Tech Lead / 项目负责人 |
| [Deployment.md](./Deployment.md) | Vercel、Supabase、环境隔离、发布与回滚 | Platform / DevOps |
| [Release Readiness Report.md](./Release%20Readiness%20Report.md) | 工程质量证据、阻塞项与上线结论 | Platform / QA |
| [screenshots/](./screenshots/README.md) | 作品集截图规范与文件位置 | Frontend / QA |

## 项目目标

Nearby 是一个面向年轻城市用户的地理事件社交 Web App。用户可以通过地图发现附近事件，创建真实事件，并进行点赞、收藏、评论和关注。

项目定位是可公开演示的个人全栈作品集 MVP，不以大型商业系统为目标。

## MVP 范围

### P0 必须完成

- Email + 密码注册、登录、退出和会话保持。
- 用户资料和用户主页。
- 地图首页、浏览器定位、定位拒绝降级。
- 事件 Marker、分类样式和 Marker 聚合。
- 按地图视窗、关键字和分类搜索事件。
- 创建、查看、编辑、结束和软删除事件。
- 固定时间事件自动隐藏。
- 事件图片上传。
- 点赞、收藏、评论、关注和关注动态。
- 基础站内通知。
- 自动测试、GitHub、README 和在线部署。

### 非 MVP

- 实时聊天、私信和群组。
- 付费推广、支付和商业活动管理。
- AI 自动生成事实事件。
- 个性化推荐算法。
- 原生移动端 App。
- 视频、直播和复杂推送。
- 微服务、消息队列、Kubernetes 和 Elasticsearch。

## 核心技术结论

- 架构：Next.js 模块化单体。
- 前端：React、TypeScript、Tailwind CSS、shadcn/ui。
- 地图：MapLibre GL JS + 合规地图瓦片服务。
- API：Next.js Route Handlers，统一 `/api/v1`。
- 数据：Supabase PostgreSQL + PostGIS。
- 登录：Supabase Auth + SSR Cookie Session。
- 文件：Supabase Storage。
- 权限：API 授权校验 + PostgreSQL RLS。
- 测试：Vitest、Testing Library、Playwright。
- 部署：Vercel + Supabase。

## 推荐分工

| 工作流 | 主要工作 | 前置依赖 |
|---|---|---|
| 工程与架构 | 初始化、目录、CI、环境配置、公共规范 | 无 |
| 数据库 | Migration、PostGIS、RLS、Seed、数据库测试 | 架构确认 |
| 后端 API | 事件、互动、用户、上传、通知接口 | 数据库基础表 |
| 地图前端 | MapLibre、定位、视窗查询、Marker、聚合 | 事件查询 API 契约 |
| 业务前端 | 登录、事件表单、详情、用户主页、Drawer | Auth 和业务 API |
| 测试与发布 | E2E、安全测试、性能验证、部署、README | 各核心流程完成 |

同一个人可以承担多个工作流，但每项任务只能有一个最终负责人。

## 协作规则

1. `main` 始终保持可部署，使用短生命周期 feature branch。
2. 每个 Issue 对应一个可验收的功能或缺陷。
3. API 或数据结构变更必须先更新本目录对应文档。
4. 数据库结构、函数、索引和 RLS 必须通过 SQL Migration 进入 Git。
5. Commit 使用 `feat:`、`fix:`、`test:`、`docs:`、`refactor:`、`chore:`。
6. PR 必须说明范围、测试方法、截图或演示证据，以及是否包含 Migration。
7. 不允许把密钥、Token、Service Role Key 或真实用户数据提交到 Git。

## 全局 Definition of Done

- 满足任务验收标准。
- 完成输入校验、鉴权、授权和异常处理。
- 包含加载、空数据、错误和弱网状态。
- lint、typecheck、test、build 全部通过。
- 相关文档、Migration 和环境变量示例已更新。
- 关键功能通过桌面端和移动端验证。
- PR 有可复现的验证证据。

## 文档维护

| 文档 | 触发更新的情况 |
|---|---|
| Architecture.md | 引入新服务、调整模块边界、更换核心技术 |
| Database Design.md | 表、字段、约束、索引、RLS 或 RPC 变化 |
| API Design.md | 端点、参数、响应、错误码或鉴权规则变化 |
| Development Roadmap.md | 范围、优先级、依赖、排期或负责人变化 |
