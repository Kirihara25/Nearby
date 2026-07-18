# Nearby Architecture

> 状态：Approved for MVP  
> Owner：Tech Lead  
> 相关文档：[Database Design](./Database%20Design.md) · [API Design](./API%20Design.md) · [Development Roadmap](./Development%20Roadmap.md)

## 1. 架构目标

Nearby 需要完成完整用户闭环，同时保持个人或小团队可以维护。架构优先级如下：

1. 正确处理地图空间查询和事件生命周期。
2. 建立可信的认证、授权和 UGC 安全边界。
3. 支持前后端并行开发和独立测试。
4. 可快速部署为公开作品集。
5. 避免为了“看起来复杂”引入无实际收益的基础设施。

## 2. 架构决策

采用**模块化单体（Modular Monolith）**：一个 Next.js 应用承载页面、服务端渲染和 REST API；Supabase 提供 PostgreSQL/PostGIS、Auth 和 Storage。

```mermaid
flowchart LR
    U["浏览器"] --> WEB["Next.js Web App"]
    WEB --> MAP["MapLibre GL JS"]
    MAP --> TILE["地图瓦片服务"]
    WEB --> API["Route Handlers / BFF"]
    WEB --> AUTH["Supabase Auth"]
    API --> AUTH
    API --> DB["PostgreSQL + PostGIS"]
    API --> STORAGE["Supabase Storage"]
    DB --> RLS["Row Level Security"]
    API --> OBS["日志与错误监控"]
    VERCEL["Vercel"] --> WEB
```

### 为什么不使用微服务

MVP 只有一个开发团队、一个核心数据库和一套部署链路。微服务会引入分布式鉴权、跨服务事务、服务通信和额外运维成本。当前通过业务模块边界保持可维护性；只有某个模块出现独立扩缩容或团队所有权需求时才考虑拆分。

## 3. 技术选型

| 层级 | 选型 | 决策理由 |
|---|---|---|
| 语言 | TypeScript | 前后端共享类型，降低接口漂移 |
| 框架 | Next.js App Router | 统一页面、SSR、API 和部署 |
| UI | React + Tailwind CSS + shadcn/ui | 响应式、可访问、组件源码可维护 |
| 地图 | MapLibre GL JS | 开源、WebGL、GeoJSON、定位和客户端聚合 |
| API | Next.js Route Handlers | 标准 REST 接口，可供未来移动端复用 |
| 数据库 | Supabase PostgreSQL + PostGIS | 事务、关系约束和高效空间查询 |
| 数据访问 | Supabase SDK + SQL RPC | 直接使用 PostGIS，并通过生成类型保证类型安全 |
| 认证 | Supabase Auth + `@supabase/ssr` | Cookie Session，与 `auth.uid()`/RLS 集成 |
| 文件 | Supabase Storage | 头像和事件图片，支持策略控制 |
| 校验 | Zod + React Hook Form | API 与表单共用校验规则 |
| 服务端状态 | TanStack Query | 地图请求缓存、取消、重试和乐观更新 |
| UI 状态 | Zustand/局部状态 | 管理 Drawer、筛选器和地图视窗，不保存服务端实体 |
| 测试 | Vitest + Testing Library + Playwright | 覆盖业务规则、组件和核心用户流程 |
| CI/CD | GitHub Actions + Vercel | 自动质量门禁和 Preview 部署 |

## 4. 运行时边界

- Server Components：页面骨架、公开详情和用户主页首屏数据。
- Client Components：地图、定位、Marker、Drawer、筛选和表单交互。
- Route Handlers：所有业务写操作和需要业务规则的读操作。
- PostgreSQL Functions：地图 bbox、距离排序、原子计数等空间或事务逻辑。
- RLS：数据库最后一道数据访问边界，不替代 API 层业务授权。
- Storage：只保存文件；业务表保存 Object Path，不保存临时签名 URL。

## 5. 业务模块

| 模块 | 职责 | 不负责 |
|---|---|---|
| auth | 注册、登录、退出、Session | 用户公开资料 |
| profiles | 用户名、头像、简介、主页 | 密码和登录凭据 |
| map | 地图视窗、定位、Marker 和聚合 | 事件写入规则 |
| events | 事件 CRUD、生命周期、分类 | 点赞、收藏和评论 |
| reactions | 点赞和收藏 | 评论内容 |
| comments | 评论创建、列表和软删除 | 私信和回复树 |
| follows | 关注关系和关注动态 | 推荐算法 |
| notifications | 基础站内通知与已读状态 | 邮件、短信和系统推送 |
| uploads | 图片校验、路径和 Storage 权限 | 业务实体所有权 |

## 6. 推荐目录结构

```text
Nearby/
├─ src/
│  ├─ app/
│  │  ├─ (auth)/
│  │  ├─ (main)/
│  │  │  ├─ page.tsx
│  │  │  ├─ events/[eventId]/
│  │  │  ├─ users/[username]/
│  │  │  └─ following/
│  │  ├─ api/v1/
│  │  ├─ error.tsx
│  │  └─ not-found.tsx
│  ├─ features/
│  │  ├─ auth/
│  │  ├─ map/
│  │  ├─ events/
│  │  ├─ reactions/
│  │  ├─ comments/
│  │  ├─ profiles/
│  │  ├─ follows/
│  │  └─ notifications/
│  ├─ components/ui/
│  ├─ lib/supabase/
│  ├─ server/
│  │  ├─ repositories/
│  │  ├─ services/
│  │  └─ policies/
│  └─ types/
├─ supabase/
│  ├─ migrations/
│  ├─ seed.sql
│  └─ tests/
├─ tests/{unit,integration,e2e}/
├─ docs/
├─ public/
├─ .env.example
└─ README.md
```

### 分层规则

- `app` 只负责路由、协议和组装，不堆积 SQL 与业务规则。
- `features` 按业务域组织前端代码。
- `server/services` 决定状态变化与业务权限。
- `server/repositories` 负责数据访问，不决定产品规则。
- 通用 UI 组件不能依赖具体业务模块。
- 禁止创建无边界的全局 `utils.ts`。

## 7. 关键流程

### 地图发现

1. 进入首页并请求浏览器定位。
2. 用户拒绝时使用默认城市中心并提供手动搜索。
3. 地图停止移动后 debounce 300–500ms。
4. 客户端按当前 bbox 请求轻量事件 GeoJSON。
5. 服务端限制 bbox 和返回数量，并通过 PostGIS 查询有效事件。
6. MapLibre 聚合 Marker；点击单点后再请求完整详情。

### 事件生命周期

```mermaid
stateDiagram-v2
    [*] --> ACTIVE: 发布
    ACTIVE --> ENDED: 创建者手动结束
    ACTIVE --> EXPIRED: end_at <= now
    ACTIVE --> DELETED: 创建者软删除
    ENDED --> DELETED: 创建者软删除
    EXPIRED --> DELETED: 创建者软删除
```

`expired` 是查询时推导状态。地图统一过滤：

```text
status = active
AND deleted_at IS NULL
AND (end_at IS NULL OR end_at > now())
```

因此 MVP 不依赖定时任务也能自动隐藏过期事件。

## 8. 安全与隐私

- 不保存用户当前位置或移动轨迹，只保存用户主动发布的事件地点。
- 密码完全交由 Supabase Auth，业务表不保存密码字段。
- 所有写请求校验 Session、Zod Schema、资源所有权和 RLS。
- Service Role Key 只能存在服务端，不得使用 `NEXT_PUBLIC_*`。
- 事件描述和评论按纯文本渲染，MVP 不开放富文本。
- 图片限制 MIME、大小和数量，并使用生成的安全文件名。
- 注册、登录、创建事件、评论和上传接口需要速率限制。
- 速率限制使用 PostgreSQL 私有表执行原子固定窗口计数；匿名入口按 IP 摘要，登录后写入口按 Session 用户摘要，不信任客户端身份字段。
- 日志不得记录 Token、密码或用户的完整实时位置。

## 9. 非功能要求

| 领域 | MVP 目标 |
|---|---|
| 性能 | 常规地图 bbox 查询 P95 < 500ms，不含平台冷启动 |
| 地图 | 拖动请求可取消、去重；最多返回 500 个轻量 Feature |
| 响应式 | 验证 375、768、1024、1440px |
| 可访问性 | 可见焦点、表单标签、键盘操作、WCAG AA 对比度 |
| 降级 | 定位拒绝、空结果、弱网、图片失败均有明确反馈 |
| 安全 | 暴露表全部开启 RLS，并有越权集成测试 |
| 可维护性 | API/数据库变更有文档和 Migration |

## 10. 架构验收标准

- 空数据库可通过 Migration 和 Seed 完整重建。
- 地图只加载当前视窗内的有效事件。
- 未登录用户不能执行写操作。
- 用户不能修改、结束或删除其他人的事件。
- 客户端无法获得 Service Role Key。
- 核心流程具备单元、集成或 E2E 测试。
- Preview 和 Production 使用独立配置。

## 11. 官方依据

- Next.js App Router：<https://nextjs.org/docs/app>
- Supabase Auth with Next.js：<https://supabase.com/docs/guides/auth/quickstarts/nextjs>
- Supabase PostGIS：<https://supabase.com/docs/guides/database/extensions/postgis>
- Supabase RLS：<https://supabase.com/docs/guides/database/postgres/row-level-security>
- MapLibre GL JS：<https://maplibre.org/maplibre-gl-js/docs>
