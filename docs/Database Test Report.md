# Nearby Database Test Report

> 日期：2026-07-18  
> Owner：Database Engineer  
> 测试对象：Supabase PostgreSQL/PostGIS、GoTrue Seed 登录、RLS、表权限、RPC EXECUTE 权限  
> 当前结论：**PASS**；本地数据库已完成可复现重置与真实权限验证

## 1. 测试范围

本轮覆盖以下业务实体及其底层表：

| 业务实体 | 数据表 |
|---|---|
| User | `profiles`（身份来自 `auth.users`） |
| Event | `events`、`event_images` |
| Comment | `comments` |
| Like | `event_likes` |
| Follow | `follows` |
| Notification | `notifications` |

同时覆盖 `event_bookmarks`，确保所有 public exposed tables 都已启用 RLS。

检查维度：

- `anon` / `authenticated` 表级与列级权限。
- 所有 exposed tables 的 `relrowsecurity` 状态。
- Policy 的目标角色、USING 与 WITH CHECK。
- RPC EXECUTE allowlist。
- 事件查询、创建、点赞、评论、关注和越权删除。
- Event 软删除后 Comment 立即不可读。
- Notification 接收者只能更新 `read_at`。
- Seed 用户可通过当前 GoTrue 密码登录。
- Seed 业务实体使用 RFC4122 v4 UUID，并保持外键引用一致。

## 2. Migration 与 Seed 结果

BUG-02 / BUG-03 不需要修改数据库结构，因此本次没有新增 Migration。修复集中在 `supabase/seed.sql`、固定 ID 引用及数据库环境测试；既有 Migration 仍可完整重放。

既有安全 Migration：

```text
supabase/migrations/202607160001_rls_rpc_hardening.sql
```

主要变更：

1. 撤销 `anon` / `authenticated` 在 public tables 上的宽泛默认权限，重新建立显式最小权限 allowlist。
2. `anon` 仅能读取公开 Profile、Event、Image、Comment、Like、Follow。
3. Event、EventImage、Comment 不允许客户端直接写入，必须调用校验身份、所有权和生命周期的 RPC。
4. Profile 只允许本人更新 `username`、`display_name`、`avatar_path`、`bio`。
5. Notification 只允许 recipient 读取；表级 UPDATE 被撤销，仅授予 `UPDATE(read_at)`。
6. `comments_read` 同时要求 `comments.deleted_at IS NULL` 和 `events.deleted_at IS NULL`，无事件创建者例外。
7. 新增 `delete_comment` RPC；评论作者身份来自 `auth.uid()` 校验。
8. `get_event_detail` 不再信任客户端传入的 viewer ID，viewer 状态和删除事件访问均使用 `auth.uid()`。
9. 所有 public functions 撤销默认 PUBLIC EXECUTE，再建立 RPC allowlist。

## 3. 权限矩阵

| 对象 | anon | authenticated |
|---|---|---|
| Profile | 读取未删除公开资料 | 读取；仅更新本人公开字段 |
| Event | 读取未删除事件；调用公开查询 RPC | 读取；通过写 RPC 创建、修改、结束、软删除本人事件 |
| EventImage | 跟随可见 Event 读取 | 读取；写入由 Event RPC 管理 |
| Comment | 仅评论和父 Event 都未删除时读取 | 同 anon；通过 RPC 创建和软删除本人评论 |
| Like | 可读 | 可读；只能创建/删除自己的关系 |
| Follow | 可读 | 可读；只能创建/删除自己的 follower 关系 |
| Notification | 无权限 | 仅 recipient 可读；只能更新 `read_at` |
| Bookmark | 无权限 | 仅本人读写 |

## 4. RPC 权限

允许 `anon` 与 `authenticated`：

- `nearby_events`
- `events_in_bbox`
- `get_event_detail`

仅允许 `authenticated`：

- `create_event`
- `update_event`
- `delete_event`
- `end_event`
- `create_comment`
- `delete_comment`
- `like_event`
- `follow_user`

触发器辅助函数 `set_updated_at`、`handle_new_user` 不向客户端角色授予 EXECUTE。

## 5. 可复现数据

`supabase/seed.sql` 已创建，并与 `supabase/config.toml` 的 `./seed.sql` 配置一致。Seed 包含：

- 3 个本地测试用户。
- active、deleted、expired 三种 Event。
- active Event 评论、deleted Event 评论、soft-deleted Comment。
- EventImage、Like、Bookmark、Follow、Notification 关系。

数据只用于本地开发，使用 `.test` 邮箱和固定 UUID，不包含真实用户信息。

BUG-02 / BUG-03 修复：

- `auth.users.confirmation_token`、`recovery_token` 显式初始化为 `''`。
- `email_change_token_new`、`email_change`、`email_change_token_current` 显式初始化为 `''`，`email_change_confirm_status` 初始化为 `0`。
- User、Event、EventImage、Comment、Notification 及测试 JWT 引用全部使用确定性的 RFC4122 v4 UUID。
- `auth.users.instance_id` 保留 GoTrue 本地实例要求的 RFC Nil UUID；该值是 Auth 系统保留标识，不是业务实体或测试配置主键。
- `auth.identities`、Profile、Event、Like、Bookmark、Follow、Comment、Notification 和 Storage Path 的引用已同步更新。

## 6. pgTAP 测试清单

| 文件 | 断言数 | 内容 |
|---|---:|---|
| `00_security_surface.test.sql` | 18 | RLS 开关、Policy 存在性、schema/table 最小权限 |
| `05_seed_integrity.test.sql` | 15 | GoTrue token 状态、RFC UUID、身份/事件/互动引用与事件详情 |
| `10_comments_rls.test.sql` | 6 | anon/authenticated/owner 的 Comment 可见性 |
| `20_notifications_rls.test.sql` | 11 | recipient RLS、`read_at` 列权限、业务字段不可修改 |
| `30_rpc_privileges.test.sql` | 22 | anon/authenticated RPC EXECUTE allowlist |
| `40_core_workflow.test.sql` | 18 | 查询、创建、点赞、评论、关注、越权删除和删除后隐藏 |
| **合计** | **90** | |

所有测试使用事务并在文件末尾 rollback，不污染 Seed 基线。

## 7. 实际执行记录

### `npm run db:reset`

状态：**PASS**（退出码 0）

```text
Applying migration 202607140001_initial.sql...
Applying migration 202607150001_stable_v1_time_contract.sql...
Applying migration 202607160001_rls_rpc_hardening.sql...
Applying migration 202607170001_integration_review.sql...
Seeding data from supabase/seed.sql...
Finished supabase db reset on branch main.
```

结论：空数据库能够依次重放全部 Migration，`seed.sql` 能够成功初始化，环境可复现。

### `npm run test:db`

状态：**PASS**（退出码 0）

```text
Files=6, Tests=90
All tests successful.
Result: PASS
```

结论：`anon` / `authenticated` 表权限、RLS Policy、RPC allowlist、评论父事件删除联动可见性、通知列级更新权限，以及事件查询/创建/点赞/评论/关注流程均通过真实 PostgreSQL 验证。

### `npm run test:db:auth`

状态：**PASS**（退出码 0）

```text
PASS login alice@nearby.test
PASS login bob@nearby.test
PASS login carol@nearby.test
PASS event detail a1111111-1111-4111-8111-111111111111
PASS seed event creator is a valid follow target
```

结论：最终 `db reset` 后，3 个 Seed 用户均通过 GoTrue v2.193.0 密码登录并返回预期 v4 UUID；Seed active Event 可通过真实 REST/RPC 打开详情，其创建者可作为 Follow 目标。

### `supabase db lint --local --schema public --level warning`

状态：**PASS**（退出码 0）

```text
Linting schema: public
No schema errors found
```

结论：Nearby 自有的 `public` schema 未发现 PL/pgSQL lint 错误或警告。未将 PostGIS `extensions` schema 的第三方函数告警计入项目代码问题。

### 项目单元测试

状态：**PASS**

```text
Test Files  2 passed | 1 skipped
Tests       9 passed | 1 skipped
```

被跳过的是现有测试套件中由环境变量控制的应用层集成测试；数据库核心工作流已由 `40_core_workflow.test.sql` 在真实本地 Supabase 中覆盖。

## 8. 复现验收的命令

启动兼容 Docker API 的容器运行时后，在项目根目录执行：

```text
npm run db:reset
npm run test:db
npm run test:db:auth
npm exec supabase -- db lint --local --schema public --level warning
```

`db reset`、90 项 pgTAP 和 GoTrue 登录/REST 验证在 2026-07-18 均已获得退出码 0。禁止使用 `supabase db reset --linked` 对生产或共享远程项目执行破坏性重置。
