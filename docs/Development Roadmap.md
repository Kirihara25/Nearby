# Nearby Iteration 2 Roadmap

> 状态：Ready for Iteration 2  
> Owner：Tech Lead  
> 日期：2026-07-16  
> 依据：[Architecture](./Architecture.md) · [Database Design](./Database%20Design.md) · [API Design](./API%20Design.md) · [UI/UX](./UI-UX.md)

## 1. 迭代目标

Iteration 2 不继续扩展新概念，目标是把第一版从“功能原型”推进到“满足 MVP 上线门禁”。执行优先级固定为：

1. 数据库权限与 RLS 可证明安全。
2. 核心用户闭环真实可用，不再依赖“待开放”占位。
3. 地图 Marker 聚合满足功能和性能要求。
4. MVP 次级能力补齐。
5. 自动化质量门禁恢复并完成发布验收。

在所有 P0 完成前，不安排 P2 功能开发，不进行正式上线。

---

## 2. Integration Review 基线

### 2.1 已确认问题

| Review 发现 | 当前证据 | 结论 |
|---|---|---|
| RLS 与数据库权限尚未形成可发布证据 | 已存在 RLS 加固 Migration 和 pgTAP 文件，但本次 Review 环境未成功执行真实数据库测试 | P0，上线阻断 |
| Stable API 未覆盖完整 MVP | README 明确记录公开用户资料、用户事件/点赞列表、收藏、通知、设置和图片上传端点缺失 | 核心闭环相关项为 P0，其余为 P1 |
| Marker 未实现聚合 | 地图当前为每个事件创建独立 DOM Marker，没有 GeoJSON cluster source/layer | P0，上线阻断 |
| 公开用户主页为降级占位 | 他人资料、用户事件和点赞列表显示“等待 API” | P0，阻断“查看用户 → 关注 → 查看其事件” |
| 图片上传未实现 | 创建页发送空图片数组，详情页显示“图片等待 API” | P0，阻断事件发布完整闭环 |
| 事件管理 UI 不完整 | 后端已有更新、结束和删除能力，但前端缺少完整编辑/结束/删除闭环 | P0，MVP CRUD 不完整 |
| Drawer 多个入口不可用 | 我的事件、点赞、收藏、关注、通知、设置仍为禁用状态 | P1，MVP 必须补齐 |
| 质量门禁不可用 | `typecheck` 受 `.next-frontend` 生成类型影响失败；Lint 扫描 `.next-frontend` 产物并失败 | P0，上线阻断 |
| 真实 API 冒烟未执行 | 单元测试 9 项通过，但真实 Supabase smoke 因环境变量缺失被跳过 | P0，上线阻断 |
| Build 尚无有效结论 | 本次 Review 因受限环境写入 `.next` 失败，不能据此判断产品构建失败 | 必须在 CI/可写环境复验 |

### 2.2 当前可复用基础

- Auth、事件创建/读取、点赞、评论、关注的基础 API 与页面已存在。
- 事件 bbox 查询、附近查询和事件生命周期 RPC 已存在。
- RLS 加固 Migration、权限面测试、评论测试、通知测试和 RPC 权限测试已建立。
- 地图移动请求已具备 350ms 防抖。
- 单元测试当前结果为 9 项通过；真实集成 smoke 被跳过，不计为通过。

### 2.3 发布判定原则

- “代码存在”“Migration 存在”“测试文件存在”均不代表验收通过。
- P0 必须提供可复现的自动化结果和关键路径证据。
- 受限本地环境造成的 EPERM 只能记为“未验证”，必须在 CI 或标准开发环境复验。
- 任何 RLS 越权、跨用户写入、客户端 Service Role 泄露、核心 E2E 失败均直接阻止上线。

---

## 3. 优先级分类

### 3.1 P0：必须修复，阻止上线

1. 数据库权限、RLS 和 RPC 权限验证。
2. CI 质量门禁恢复。
3. 事件图片上传和事件管理闭环。
4. 公开用户主页、用户事件列表和关注状态闭环。
5. 地图 Marker 聚合。
6. 核心路径真实 Supabase E2E 与发布回归。

### 3.2 P1：MVP 必须补齐

1. 收藏及我的收藏。
2. 我的事件、我的点赞、我的关注。
3. 关注动态。
4. 站内通知与已读状态。
5. 个人资料设置与头像。
6. 全局加载、空、错误、弱网、定位拒绝和图片失败状态。
7. 移动端、响应式与可访问性验收。

### 3.3 P2：可以延后

1. 用户搜索。
2. 多图、视频和复杂媒体管理。
3. 评论回复树、私信和实时聊天。
4. 个性化推荐、热门排序和付费推广。
5. 服务端网格聚合；只有客户端聚合在 500 Feature 上限下仍不达标时才提前。
6. 完整离线模式和后台同步。
7. 原生 App、复杂推送、支付和商业活动管理。

---

## 4. Agent 责任分配

| Agent | 唯一责任域 | 主要交付 |
|---|---|---|
| Tech Lead Agent | 范围、契约、依赖、发布决策 | 优先级冻结、契约审批、P0 Sign-off |
| Database Security Agent | Migration、RLS、Grants、RPC 安全 | 权限矩阵、pgTAP、重建证据 |
| Backend API Agent | Stable API 与业务规则 | Profile、Upload、Bookmark、Feed、Notification API |
| Map Frontend Agent | MapLibre、Marker、聚合、地图性能 | 聚合、展开、选中、视窗请求 |
| Business Frontend Agent | 事件、用户、社交和设置界面 | 核心闭环、Drawer 可用页面、状态反馈 |
| Platform/CI Agent | 工程质量门禁和环境一致性 | lint、typecheck、test、build、CI |
| QA Agent | 集成、E2E、安全与发布验收 | 跨用户测试、核心路径、回归报告 |

每项任务只有一个最终负责人。协作 Agent 可以贡献实现或测试，但不能替代最终负责人签字。

---

## 5. 修复顺序

```text
Wave 0：范围与契约冻结
  ↓
Wave 1：RLS/权限验证 + CI 门禁恢复
  ↓
Wave 2：事件发布管理闭环 + 用户社交闭环
  ↓
Wave 3：Marker 聚合与地图性能
  ↓
Wave 4：核心 E2E / P0 发布评审
  ↓
Wave 5：P1 MVP 能力补齐
  ↓
Wave 6：全量回归与 Release Candidate
```

并行规则：

- Wave 1 的数据库与 CI 可并行。
- Wave 2 中 Backend API 与前端可基于已冻结契约并行，但前端不得绕过 API 直读业务表。
- Marker 聚合可以在 Wave 2 后半段并行开发，但必须使用已稳定的 Marker DTO。
- P1 可在 P0 Release Review 通过后开始；不得抢占 P0 修复资源。

---

## 6. P0 任务清单：必须修复

### I2-P0-00：Iteration 2 契约与发布门禁冻结

**负责人 Agent：** Tech Lead Agent  
**依赖：** 无  
**顺序：** Wave 0

任务：

- 将缺失 MVP 能力拆成可验收的 API 和页面任务。
- 冻结事件、用户、图片、关注状态和 Marker DTO。
- 统一 `/api/v1` 路径、字段、错误码和鉴权约定。
- 建立 P0 Release Checklist；未通过不得上线。

验收标准：

- API Design、Database Design、UI/UX 与本 Roadmap 无字段或行为冲突。
- 每个 P0 有唯一负责人、依赖和测试方式。
- 不再以“临时直连 Supabase 表”绕过缺失 API。
- 所有 Agent 确认 P0 范围，新增需求默认进入 P2 Backlog。

### I2-P0-01：数据库权限、RLS 与 RPC 安全验证

**负责人 Agent：** Database Security Agent  
**协作：** QA Agent  
**依赖：** I2-P0-00  
**顺序：** Wave 1，最高优先级

任务：

- 从空数据库执行完整 Migration 和 Seed。
- 验证所有 public 表均启用 RLS。
- 验证 anon、authenticated、资源所有者、其他登录用户四类角色矩阵。
- 验证表级 Grants、列级 Grants 与 RLS 同时生效。
- 验证所有 Security Definer RPC 的 `search_path`、`auth.uid()` 和所有权检查。
- 验证匿名用户只能执行只读 RPC；authenticated 只能执行允许的写 RPC。
- 验证通知只能由接收者读取，且只能更新 `read_at`。
- 验证客户端 Bundle 和环境变量不包含 Service Role Key。

验收标准：

- `supabase db reset` 可在空环境一次成功完成。
- 全部数据库 pgTAP 测试通过，不允许 skip。
- 其他用户无法读取私有收藏、通知或修改他人资料、事件和评论。
- anon 无法创建事件、评论、点赞、关注或调用写 RPC。
- authenticated 无法通过直接表写入绕过事件生命周期 RPC。
- 已结束、过期、删除事件不能新增点赞、收藏或评论。
- RPC 不信任客户端传入的 user ID，身份以 `auth.uid()` 为准。
- 提供权限矩阵和测试日志，Tech Lead 与 QA 双签。

### I2-P0-02：恢复工程质量门禁

**负责人 Agent：** Platform/CI Agent  
**依赖：** I2-P0-00  
**顺序：** Wave 1

任务：

- 统一 Next.js 构建产物目录策略。
- 修复 typecheck 对陈旧或并行构建生成类型的依赖。
- 确保 ESLint 忽略所有构建产物和生成目录，但不忽略源码。
- 在干净 checkout 中固定 Node、包管理器和依赖安装方式。
- 将 lint、typecheck、unit、database、build 纳入 CI 必过门禁。

验收标准：

- 干净 checkout 后 `lint`、`typecheck`、`test`、`build` 全部通过。
- CI 不依赖本机残留的 `.next` 或 `.next-frontend`。
- Lint 只检查源码、测试和配置，不扫描编译产物。
- 任一门禁失败时 PR 不允许合并。
- CI 产出可下载的测试日志或摘要。

### I2-P0-03：事件图片与事件管理闭环

**负责人 Agent：** Backend API Agent  
**协作：** Business Frontend Agent、QA Agent  
**依赖：** I2-P0-01、I2-P0-00  
**顺序：** Wave 2

任务：

- 补齐事件图片上传 API、Storage Policy、MIME/大小校验和孤立文件清理。
- 创建事件支持真实图片路径，不再固定发送空数组。
- 补齐编辑事件页面与原数据回填。
- 补齐创建者结束事件、软删除事件入口和确认流程。
- 保证地图、详情和用户事件列表的事件状态一致。

验收标准：

- 登录用户可上传 JPEG、PNG、WebP；单图最大 5MB。
- 非法格式返回 415，超大文件返回 413；失败不清空表单。
- 用户只能管理自己的事件和图片。
- 创建、编辑、结束、删除在刷新后状态一致。
- 固定结束时间到期后事件自动从地图隐藏。
- 事件删除后不可被公开读取，关联 Storage 清理有明确策略与测试。
- 未登录和非创建者操作分别返回 401/403 或合同规定错误。
- E2E 覆盖“创建含图事件 → 编辑 → 结束 → 删除”。

### I2-P0-04：公开用户主页与关注闭环

**负责人 Agent：** Backend API Agent  
**协作：** Business Frontend Agent、QA Agent  
**依赖：** I2-P0-01、I2-P0-00  
**顺序：** Wave 2

任务：

- 补齐公开用户资料 API。
- 补齐用户有效事件列表 API。
- 返回当前登录用户对目标用户的真实关注状态。
- 用户主页移除 Profile API 和事件列表占位内容。
- 事件详情显示真实创建者摘要并可进入其主页。

验收标准：

- 匿名用户可查看未删除用户的公开资料和有效事件。
- 用户主页展示真实头像、用户名、显示名、简介和事件列表。
- A 用户可关注/取消关注 B，刷新后状态正确。
- 用户不能关注自己，返回 `CANNOT_FOLLOW_SELF`。
- 已删除或不可见用户返回一致的 404 与空状态。
- 事件详情 → 用户主页 → 关注 → 查看其事件的 E2E 通过。
- 公开 API 不返回 Email、Token、私有收藏或通知数据。

### I2-P0-05：地图 Marker 聚合

**负责人 Agent：** Map Frontend Agent  
**协作：** QA Agent  
**依赖：** Marker DTO 冻结；可与 I2-P0-03/04 后半段并行  
**顺序：** Wave 3

任务：

- 使用 MapLibre GeoJSON Source 和客户端 cluster 能力替代逐事件 DOM Marker。
- 定义聚合点、单事件点、选中点和分类视觉。
- 点击聚合点后放大或展开到合理层级。
- 保持搜索、分类、视窗更新和事件预览行为一致。
- 验证 500 个轻量 Feature 上限下的交互性能。

验收标准：

- 密集区域必须显示聚合数量，不出现大面积 Marker 重叠。
- 点击聚合点后可以逐步展开到单事件。
- 点击单事件 Marker 正确打开预览和详情。
- 搜索或筛选后聚合结果即时重算且数量正确。
- 地图移动仍保持 300–500ms 防抖并取消旧请求。
- 500 个 Feature 情况下拖动和缩放无明显冻结，页面无持续增长的 Marker/React Root 泄漏。
- 聚合、单点和当前位置视觉可区分，不只依赖颜色。
- 375、768、1024、1440px 均通过交互验证。

### I2-P0-06：核心路径真实集成测试与 P0 发布评审

**负责人 Agent：** QA Agent  
**协作：** 所有 Agent  
**依赖：** I2-P0-01 至 I2-P0-05  
**顺序：** Wave 4

任务：

- 在真实本地或 Preview Supabase 环境执行 Stable API smoke。
- 扩展 E2E 覆盖两个用户和跨权限操作。
- 执行定位允许/拒绝、地图发现、事件发布、互动和关注流程。
- 复验 CI、构建、数据库和前端回归。

验收标准：

- 真实 Supabase smoke 不再 skip，并全部通过。
- E2E 覆盖：注册/登录、创建含图事件、bbox 查询、Marker 聚合、详情、点赞、评论、关注、编辑、结束、删除、退出。
- A 用户不能编辑、结束或删除 B 用户事件。
- 匿名用户不能执行任何写操作。
- P0 测试连续运行两次结果一致，无依赖残留数据。
- lint、typecheck、unit、database、integration、E2E、build 全绿。
- 无未关闭 P0 缺陷；Tech Lead 签署 P0 Release Review。

---

## 7. P1 任务清单：MVP 必须补齐

P1 在全部 P0 通过后开始。P1 未完成时不能宣称“完整 MVP”，但可在内部 Preview 继续验收。

### I2-P1-01：收藏闭环

**负责人 Agent：** Backend API Agent  
**协作：** Business Frontend Agent

验收标准：

- 事件详情可收藏和取消收藏，刷新后状态正确。
- 重复收藏保持幂等，不产生重复记录。
- 我的收藏列表只对本人可见。
- 已结束、过期或删除事件不可新增收藏。
- RLS、API 集成测试和前端交互测试全部通过。

### I2-P1-02：我的事件、点赞与关注

**负责人 Agent：** Business Frontend Agent  
**协作：** Backend API Agent

验收标准：

- Drawer 中“我的事件、我的点赞、我的关注”不再禁用。
- 各列表使用 Cursor Pagination，并覆盖加载、空和错误状态。
- 私有列表不被其他用户或匿名用户读取。
- 从列表进入详情后，返回可恢复滚动位置。

### I2-P1-03：关注动态

**负责人 Agent：** Backend API Agent  
**协作：** Business Frontend Agent

验收标准：

- 登录用户可看到已关注用户发布的有效事件。
- 不包含结束、过期、删除事件。
- 按稳定游标分页，刷新不重复、不漏项。
- 未关注任何用户时展示明确空状态和返回地图入口。

### I2-P1-04：站内通知

**负责人 Agent：** Backend API Agent  
**协作：** Business Frontend Agent、Database Security Agent

验收标准：

- 支持 followed 和 event_commented 两类通知。
- 用户只能读取自己的通知。
- 支持单条已读和全部已读。
- Drawer 显示真实未读数量。
- 通知跳转到相关用户或事件；目标不存在时有降级状态。
- 通知业务字段不能被客户端修改。

### I2-P1-05：个人资料与头像设置

**负责人 Agent：** Business Frontend Agent  
**协作：** Backend API Agent

验收标准：

- 用户可修改用户名、显示名称、简介和头像。
- 用户名唯一性、长度和错误提示符合合同。
- 只能修改自己的资料。
- 头像上传复用安全上传规范，旧头像清理策略明确。
- 保存后 Drawer、用户主页和事件作者摘要同步更新。

### I2-P1-06：全局体验状态与无障碍

**负责人 Agent：** Business Frontend Agent  
**协作：** Map Frontend Agent、QA Agent

验收标准：

- 所有 P0/P1 页面具备加载、空、错误和重试状态。
- 定位拒绝不阻塞地图使用；图片失败不造成布局跳动。
- 375、768、1024、1440px 无横向滚动或内容遮挡。
- 所有触控区域达到 44×44pt 或 48×48dp。
- 键盘可完成主要流程，焦点可见且顺序正确。
- 正文对比度达到 WCAG AA，支持 reduced motion。

### I2-P1-07：MVP 全量回归与 Release Candidate

**负责人 Agent：** QA Agent  
**依赖：** I2-P1-01 至 I2-P1-06

验收标准：

- P0 与 P1 E2E 全部通过。
- Preview 与 Production 配置隔离。
- 关键 API 错误码、权限行为和 UI 提示一致。
- 无 P0/P1 未关闭缺陷。
- 形成 Release Candidate 测试报告、已知限制和回滚方案。

---

## 8. P2 Backlog：允许延后

| 任务 | 延后原因 | 重新进入条件 |
|---|---|---|
| 用户搜索 | 不属于地图发现核心闭环 | 用户主页与关注闭环稳定后 |
| 多图和视频 | 增加上传、排序和审核复杂度 | 单图方案稳定且有真实需求 |
| 评论回复树/私信 | 数据模型和通知复杂度显著上升 | 基础评论留存数据证明必要 |
| 推荐与热门排序 | MVP 无足够行为数据 | 有稳定用户与事件数据后 |
| 服务端网格聚合 | 客户端聚合先满足 500 Feature 上限 | 性能测试不达标时 |
| 完整离线模式 | 非公开演示首要能力 | 弱网问题成为主要失败来源时 |
| 原生 App/支付/推广 | 明确超出当前 MVP | 单独立项与架构评审 |

---

## 9. Iteration 2 Definition of Done

### 9.1 单项任务 DoD

每个 Issue 必须同时满足：

- 验收标准逐项通过。
- API、数据库或 UI 合同变更已先更新对应文档。
- 输入校验、Session、资源所有权和 RLS 完整。
- 加载、空、错误、弱网或失败恢复状态齐全。
- 包含与风险相称的单元、集成、数据库或 E2E 测试。
- lint、typecheck、相关测试和 build 通过。
- PR 包含范围、验证步骤、测试日志和必要截图。
- 无密钥、Token、Service Role Key 或真实用户数据进入仓库。
- 最终负责人 Agent 完成签字，QA 对 P0/P1 用户路径复核。

### 9.2 Iteration 2 完成定义

Iteration 2 只有在以下条件全部满足时才算完成：

- 所有 P0 和 P1 Issue 关闭，P2 有明确 Backlog 记录。
- 空数据库可通过 Migration 和 Seed 完整重建。
- RLS、Grants 和 RPC 权限测试全部通过且不 skip。
- 核心真实 Supabase smoke 和两用户 E2E 全部通过。
- 地图 Marker 聚合、搜索、分类和详情跳转稳定。
- 用户能完成“发现 → 创建 → 互动 → 关注 → 再发现”的完整闭环。
- Drawer 中所有 MVP 菜单均可用，不再显示“待开放”。
- lint、typecheck、unit、database、integration、E2E、build 在 CI 全绿。
- 375、768、1024、1440px 和键盘操作完成验收。
- Preview 与 Production 环境隔离，发布和回滚步骤可复现。
- 无 P0/P1 缺陷，无已知越权漏洞，无客户端密钥泄露。
- Tech Lead、Database Security Agent 和 QA Agent 完成 Release Sign-off。

---

## 10. 发布门禁清单

| 门禁 | 必须证据 | 签字 Agent |
|---|---|---|
| 数据库安全 | Migration 重建日志、pgTAP、权限矩阵 | Database Security Agent + QA |
| API 合同 | Stable API 列表、集成测试、错误码验证 | Backend API Agent |
| 核心用户闭环 | 两用户 E2E 视频或测试报告 | QA Agent |
| 地图性能 | 500 Feature 聚合与交互测试 | Map Frontend Agent + QA |
| 前端体验 | 响应式、键盘、空/错/弱网检查表 | Business Frontend Agent + QA |
| 工程质量 | CI 全绿、可复现 build | Platform/CI Agent |
| 最终上线 | P0/P1 清零、回滚方案 | Tech Lead Agent |

任何一项门禁缺少证据，发布状态保持 **NO-GO**。
