# Nearby Database Design Document

> 状态：Ready for implementation  
> Owner：Database Engineer  
> 最后更新：2026-07-18  
> 依赖：[Architecture.md](./Architecture.md)  
> 消费方：[API Design.md](./API%20Design.md)

本文是 Nearby 数据结构、约束、索引、RLS 与空间查询的唯一设计来源。数据库变更必须通过 SQL Migration 进入版本控制；本文不包含前端、后端或 API 实现代码。

## 1. 数据库整体架构说明

### 1.1 技术选型

采用 **Supabase PostgreSQL + PostGIS**：

- PostgreSQL 负责用户资料、事件、评论、点赞、关注和通知等强关系数据，利用事务、外键、唯一约束和行级安全保证一致性。
- PostGIS 负责事件点位、半径查询、地图视窗查询、距离计算和空间索引。
- Supabase Auth 管理邮箱、密码哈希、Session 和身份；业务库不复制密码，也不把邮箱作为公开资料。
- Supabase Storage 保存头像和事件图片对象；数据库只保存稳定的 Object Path，不保存二进制文件或临时签名 URL。
- SQL Migration 是数据库结构的唯一真相源。Prisma Schema 作为关系模型合同；PostGIS、RLS、GiST/部分索引、触发器和 RPC 仍由 SQL Migration 管理。

相比把经纬度拆成两个 decimal 后在应用层执行 Haversine 公式，PostGIS 的 `geography(Point,4326)` 能直接以米为单位进行精确距离过滤，并通过 GiST 索引扩展到更大数据量。[Supabase PostGIS 官方文档](https://supabase.com/docs/guides/database/extensions/postgis)

### 1.2 User 的边界

逻辑上的 User 拆成两部分：

1. `auth.users`：由 Supabase Auth 管理，包含 email、加密后的密码凭据、认证时间等私有身份数据。
2. `public.profiles`：Nearby 管理的公开资料，主键与 `auth.users.id` 一致，包含 username、display name、头像、简介等。

不在 `profiles` 中重复存储 email 或 password hash，避免两个身份真相源。本文和 Prisma 中的 `User` 模型映射到 `public.profiles`。

### 1.3 设计原则

- 主键统一使用 UUID；关系表优先使用联合主键表达唯一关系。
- 时间统一使用 `timestamptz`，数据库存 UTC，展示时转换到用户时区。
- Event、Profile、Comment 等 UGC 使用软删除；Like、Bookmark、Follow 等可重建关系使用硬删除。
- 所有业务写入同时接受 API 授权检查和 PostgreSQL RLS 保护。
- 数据库约束负责不变量，例如唯一点赞、自关注禁止、时间先后和非负排序；产品规则仍在服务层校验。
- 列名、表名使用 `snake_case`；API/Prisma 可映射为 `camelCase`。
- 列表使用稳定游标：排序列后追加 UUID 作为相同时间或相同距离时的确定性顺序。
- 不保存用户的实时位置或移动轨迹；只保存用户主动发布的事件地点。
- 不提前引入微服务、Elasticsearch、消息队列或动态分类后台；当真实规模或运营需求出现后再演进。

## 2. ER Diagram（实体关系图）

```mermaid
erDiagram
    AUTH_USERS ||--|| USERS : "owns profile"
    USERS ||--o{ EVENTS : creates
    EVENTS ||--o{ EVENT_IMAGES : has
    USERS ||--o{ COMMENTS : writes
    EVENTS ||--o{ COMMENTS : receives
    USERS ||--o{ EVENT_LIKES : gives
    EVENTS ||--o{ EVENT_LIKES : receives
    USERS ||--o{ EVENT_BOOKMARKS : saves
    EVENTS ||--o{ EVENT_BOOKMARKS : saved_as
    USERS ||--o{ FOLLOWS : follower
    USERS ||--o{ FOLLOWS : following
    USERS ||--o{ NOTIFICATIONS : recipient
    USERS o|--o{ NOTIFICATIONS : actor
    EVENTS o|--o{ NOTIFICATIONS : context
    COMMENTS o|--o{ NOTIFICATIONS : context

    AUTH_USERS {
        uuid id PK
        text email UK
        encrypted password_credential
        timestamptz created_at
    }
    USERS {
        uuid id PK_FK
        citext username UK
        text display_name
        text avatar_path
        text bio
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }
    EVENTS {
        uuid id PK
        uuid creator_id FK
        text title
        text description
        event_category category
        event_status status
        geography location
        text address_label
        timestamptz start_at
        timestamptz end_at
        timestamptz ended_at
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }
    EVENT_IMAGES {
        uuid id PK
        uuid event_id FK
        text storage_path UK
        smallint sort_order
        text alt_text
        int width
        int height
    }
    COMMENTS {
        uuid id PK
        uuid event_id FK
        uuid user_id FK
        text content
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }
    EVENT_LIKES {
        uuid event_id PK_FK
        uuid user_id PK_FK
        timestamptz created_at
    }
    EVENT_BOOKMARKS {
        uuid event_id PK_FK
        uuid user_id PK_FK
        timestamptz created_at
    }
    FOLLOWS {
        uuid follower_id PK_FK
        uuid following_id PK_FK
        timestamptz created_at
    }
    NOTIFICATIONS {
        uuid id PK
        uuid recipient_id FK
        uuid actor_id FK
        notification_type type
        uuid event_id FK
        uuid comment_id FK
        timestamptz read_at
        timestamptz created_at
    }
```

关系说明：

- 一个认证用户恰好对应一个公开 User/Profile。
- 一个用户可创建多个事件；一个事件只有一个创建者。
- 一个事件可有多张有序图片。MVP 产品层可限制为 1 张，表结构支持未来扩展到 5 或 9 张。
- Comment 同时属于一个用户和一个事件。
- Like、Bookmark 是 User 与 Event 的多对多关系；联合主键阻止重复关系。
- Follow 是 User 对 User 的有方向自关联；`follower_id` 是发起关注者，`following_id` 是被关注者。
- Notification 必须有接收者，通常有触发者；可选关联 Event 和 Comment 作为跳转上下文。

## 3. 数据表设计

### 3.1 枚举

```text
event_category    = event | music | food | exhibition | traffic | other
event_status      = active | ended
notification_type = followed | event_commented
```

`expired` 不落库。它是 `status = active AND end_at <= now()` 时的派生展示状态。内容审核和可见性未来应使用独立的 `moderation_status` / `visibility`，不能复用生命周期 `status`。

`event_category` 在 MVP 使用 enum，简单且与当前 API 合同一致；缺点是新增、删除或重命名分类需要 Migration。只有确认需要后台动态配置和多语言分类时，才迁移为 `event_categories` 字典表。

### 3.2 `auth.users`（Supabase 托管）

| 字段 | 数据类型 | 可空 | 默认值 | 说明 |
|---|---|---:|---|---|
| id | uuid | 否 | Supabase 生成 | 身份主键，也是 `profiles.id` |
| email | text | 由认证配置决定 | 无 | 登录邮箱；不通过公开 User API 返回 |
| encrypted_password | text | 由认证方式决定 | 无 | Supabase Auth 管理，业务代码不可读写明文密码 |
| email_confirmed_at | timestamptz | 是 | null | 邮箱验证时间 |
| last_sign_in_at | timestamptz | 是 | null | 最近登录时间 |
| created_at | timestamptz | 否 | now() | 认证账号创建时间 |

该表由 Supabase 管理，不由 Prisma Migration 创建或修改。

### 3.3 `profiles`（Prisma 模型名：`User`）

| 字段 | 数据类型 | 可空 | 默认值 | 说明 |
|---|---|---:|---|---|
| id | uuid | 否 | 无 | PK；FK → `auth.users.id` |
| username | citext | 否 | 无 | 大小写不敏感唯一；trim 后 3–30 字符 |
| display_name | text | 否 | 无 | 展示名；trim 后 1–50 字符 |
| avatar_path | text | 是 | null | Storage Object Path，不存签名 URL |
| bio | text | 是 | null | 纯文本，最多 300 字符 |
| created_at | timestamptz | 否 | now() | 创建时间 |
| updated_at | timestamptz | 否 | now() | 由数据库触发器统一维护 |
| deleted_at | timestamptz | 是 | null | 账号停用/软删除时间；公开查询排除 |

关键规则：`lower(username)` 语义唯一；username 只允许项目批准的字符集。账号注销不能直接级联误删全部 UGC：普通删除受外键限制，正式注销流程应先软删除或匿名化内容、清理关系，再由受信任的管理流程处理 Auth 用户。

### 3.4 `events`（核心表）

| 字段 | 数据类型 | 可空 | 默认值 | 说明 |
|---|---|---:|---|---|
| id | uuid | 否 | gen_random_uuid() | PK |
| creator_id | uuid | 否 | 无 | FK → `profiles.id`，`ON DELETE RESTRICT` |
| title | text | 否 | 无 | trim 后 1–100 字符 |
| description | text | 否 | 无 | 纯文本，trim 后 1–2000 字符 |
| category | event_category | 否 | 无 | 分类筛选字段 |
| status | event_status | 否 | active | 只记录主动生命周期：active / ended |
| location | geography(Point,4326) | 否 | 无 | 唯一权威位置；坐标顺序始终 longitude, latitude |
| address_label | text | 是 | null | 用户可读的地点名，最多 200 字符；不是空间查询依据 |
| start_at | timestamptz | 否 | 无 | 事件开始时间；未来事件和进行中事件都可展示 |
| end_at | timestamptz | 是 | null | 计划结束时间；null 表示开放式事件 |
| ended_at | timestamptz | 是 | null | 创建者手动结束的审计时间 |
| created_at | timestamptz | 否 | now() | 创建时间 |
| updated_at | timestamptz | 否 | now() | 数据库触发器维护 |
| deleted_at | timestamptz | 是 | null | 软删除时间；MVP 不支持恢复 |

Event 不保存 `latitude` / `longitude` 副本、计算后的 distance、图片签名 URL 或 `expired` 状态，避免双写漂移。

生命周期规则：

- `active`：作者没有主动结束；地图是否可见还要结合 `end_at` 和 `deleted_at`。
- `ended`：作者主动结束，同时写入 `ended_at`；MVP 不允许重新激活。
- `expired`：查询时派生；固定结束时间已过去，但数据库中的 `status` 仍为 active。
- 公共有效事件统一条件：`deleted_at IS NULL AND status = 'active' AND (end_at IS NULL OR end_at > now())`。
- `end_at IS NULL OR end_at > start_at`；`status = 'ended'` 时 `ended_at` 必须非空。
- 默认展示尚未结束的 upcoming 和 ongoing 事件，不强制 `start_at <= now()`；若产品只查看“正在发生”，使用查询参数额外过滤。

### 3.5 `event_images`

| 字段 | 数据类型 | 可空 | 默认值 | 说明 |
|---|---|---:|---|---|
| id | uuid | 否 | gen_random_uuid() | PK |
| event_id | uuid | 否 | 无 | FK → `events.id`，物理清理时级联 |
| storage_path | text | 否 | 无 | 全局唯一的 Storage Object Path |
| sort_order | smallint | 否 | 0 | 非负；0 为封面 |
| alt_text | text | 是 | null | 无障碍替代文本，最多 300 字符 |
| width | integer | 是 | null | 图片处理后宽度，必须大于 0 |
| height | integer | 是 | null | 图片处理后高度，必须大于 0 |
| created_at | timestamptz | 否 | now() | 创建时间 |

`UNIQUE(event_id, sort_order)` 保证封面和排序稳定。图片数量上限无法用普通 CHECK 跨行表达，由受控事务/API 限制；数据库结构不因 MVP 单图限制而返工。软删除 Event 不会触发 Storage 清理，需由可靠清理任务补偿。

事件图片使用公开读取的 `event-images` Storage bucket；Bucket 级限制为 5MB，允许 MIME 为 JPEG、PNG、WebP。写操作仍由 `storage.objects` RLS 控制：对象路径必须为 `events/{auth.uid()}/{generatedFileName}`，只有路径所属用户可插入、查询元数据、更新或删除。`create_event` / `update_event` 在绑定图片前还会核验 Storage 对象的 `owner_id` 和路径归属，数据库只保存 `storage_path`。

### 3.6 `comments`

| 字段 | 数据类型 | 可空 | 默认值 | 说明 |
|---|---|---:|---|---|
| id | uuid | 否 | gen_random_uuid() | PK |
| event_id | uuid | 否 | 无 | FK → `events.id` |
| user_id | uuid | 否 | 无 | FK → `profiles.id` |
| content | text | 否 | 无 | 纯文本，trim 后 1–500 字符 |
| created_at | timestamptz | 否 | now() | 创建时间 |
| updated_at | timestamptz | 否 | now() | 编辑时间；MVP 可不开放编辑接口 |
| deleted_at | timestamptz | 是 | null | 评论软删除时间 |

公开读取排除软删除评论。事件已 ended、expired 或 deleted 时禁止新增评论；该跨表规则由受控数据库函数和服务层共同保证。

### 3.7 `event_likes`

| 字段 | 数据类型 | 可空 | 默认值 | 说明 |
|---|---|---:|---|---|
| event_id | uuid | 否 | 无 | 联合 PK；FK → `events.id` |
| user_id | uuid | 否 | 无 | 联合 PK；FK → `profiles.id` |
| created_at | timestamptz | 否 | now() | 点赞时间 |

联合主键 `(event_id, user_id)` 在数据库层阻止一个用户重复点赞。PUT Like 使用 upsert/冲突忽略语义实现幂等；取消点赞直接删除关系。

### 3.8 `event_bookmarks`

项目已批准的 MVP 包含“收藏/查看互动过内容”，因此保留 Bookmark。其可见性与 Like 不同：收藏列表仅本人可读。

| 字段 | 数据类型 | 可空 | 默认值 | 说明 |
|---|---|---:|---|---|
| event_id | uuid | 否 | 无 | 联合 PK；FK → `events.id` |
| user_id | uuid | 否 | 无 | 联合 PK；FK → `profiles.id` |
| created_at | timestamptz | 否 | now() | 收藏时间 |

### 3.9 `follows`

| 字段 | 数据类型 | 可空 | 默认值 | 说明 |
|---|---|---:|---|---|
| follower_id | uuid | 否 | 无 | 联合 PK；发起关注的 User |
| following_id | uuid | 否 | 无 | 联合 PK；被关注的 User |
| created_at | timestamptz | 否 | now() | 关注时间 |

联合主键 `(follower_id, following_id)` 防止重复关注；CHECK `follower_id <> following_id` 防止关注自己。

### 3.10 `notifications`

MVP **需要基础站内通知**，因为评论和关注若无反馈闭环，社交行为很难被接收者发现。MVP 只实现：

- `followed`：有人关注你。
- `event_commented`：有人评论你的事件。

“有人点赞你的事件”暂不进入 MVP：点赞频率高、可撤销、容易产生噪声和写放大。后续可新增 `event_liked`，或按时间窗口聚合成一条通知，无需重构表。

| 字段 | 数据类型 | 可空 | 默认值 | 说明 |
|---|---|---:|---|---|
| id | uuid | 否 | gen_random_uuid() | PK |
| recipient_id | uuid | 否 | 无 | FK → `profiles.id`；通知接收者 |
| actor_id | uuid | 是 | null | FK → `profiles.id`；触发者，账号匿名化后可空 |
| type | notification_type | 否 | 无 | followed / event_commented |
| event_id | uuid | 是 | null | FK → `events.id`；评论通知的事件上下文 |
| comment_id | uuid | 是 | null | FK → `comments.id`；评论通知的精确上下文 |
| read_at | timestamptz | 是 | null | null 表示未读 |
| created_at | timestamptz | 否 | now() | 创建时间和游标字段 |

通知只能由受信任的事务函数/服务端创建，客户端不可直接 INSERT；接收者只能读取自己的通知并更新 `read_at`。不为自己的行为创建通知。建议定期清理超过产品保留期的已读通知。

### 3.11 外键删除策略

- Profile → Event：`RESTRICT`，防止误删用户时连带物理删除全部 UGC。
- Event → EventImage / Comment / Like / Bookmark：物理清理 Event 时 `CASCADE`；普通产品删除仍是 Event 软删除。
- Profile → Like / Bookmark / Follow：账号正式清理时 `CASCADE`。
- Notification recipient：`CASCADE`；actor、event、comment 使用 `SET NULL`，保留通知历史但不保留悬空引用。

## 4. Prisma Schema

以下 Schema 是关系模型合同。`auth.users`、PostGIS 扩展、空间列 DDL、GiST/部分索引、CHECK、RLS、触发器和 RPC 必须在 `supabase/migrations/*.sql` 中实现。

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
}

enum EventCategory {
  EVENT      @map("event")
  MUSIC      @map("music")
  FOOD       @map("food")
  EXHIBITION @map("exhibition")
  TRAFFIC    @map("traffic")
  OTHER      @map("other")

  @@map("event_category")
}

enum EventStatus {
  ACTIVE @map("active")
  ENDED  @map("ended")

  @@map("event_status")
}

enum NotificationType {
  FOLLOWED        @map("followed")
  EVENT_COMMENTED @map("event_commented")

  @@map("notification_type")
}

model User {
  id            String   @id @db.Uuid
  username      String   @unique @db.Citext
  displayName   String   @map("display_name") @db.Text
  avatarPath    String?  @map("avatar_path") @db.Text
  bio           String?  @db.Text
  createdAt     DateTime @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt     DateTime @default(now()) @map("updated_at") @db.Timestamptz(6)
  deletedAt     DateTime? @map("deleted_at") @db.Timestamptz(6)

  events                Event[]
  comments              Comment[]
  likes                 EventLike[]
  bookmarks             EventBookmark[]
  followingRelations    Follow[]       @relation("Follower")
  followerRelations     Follow[]       @relation("Following")
  receivedNotifications Notification[] @relation("NotificationRecipient")
  actedNotifications    Notification[] @relation("NotificationActor")

  @@map("profiles")
}

model Event {
  id           String        @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  creatorId    String        @map("creator_id") @db.Uuid
  title        String        @db.Text
  description  String        @db.Text
  category     EventCategory
  status       EventStatus   @default(ACTIVE)
  location     Unsupported("geography(Point,4326)")
  addressLabel String?       @map("address_label") @db.Text
  startAt      DateTime      @map("start_at") @db.Timestamptz(6)
  endAt        DateTime?     @map("end_at") @db.Timestamptz(6)
  endedAt      DateTime?     @map("ended_at") @db.Timestamptz(6)
  createdAt    DateTime      @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt    DateTime      @default(now()) @map("updated_at") @db.Timestamptz(6)
  deletedAt    DateTime?     @map("deleted_at") @db.Timestamptz(6)

  creator      User           @relation(fields: [creatorId], references: [id], onDelete: Restrict)
  images       EventImage[]
  comments     Comment[]
  likes        EventLike[]
  bookmarks    EventBookmark[]
  notifications Notification[]

  @@index([creatorId, createdAt])
  @@map("events")
}

model EventImage {
  id          String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  eventId     String   @map("event_id") @db.Uuid
  storagePath String   @unique @map("storage_path") @db.Text
  sortOrder   Int      @default(0) @map("sort_order") @db.SmallInt
  altText     String?  @map("alt_text") @db.Text
  width       Int?
  height      Int?
  createdAt   DateTime @default(now()) @map("created_at") @db.Timestamptz(6)

  event Event @relation(fields: [eventId], references: [id], onDelete: Cascade)

  @@unique([eventId, sortOrder])
  @@map("event_images")
}

model Comment {
  id        String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  eventId   String    @map("event_id") @db.Uuid
  userId    String    @map("user_id") @db.Uuid
  content   String    @db.Text
  createdAt DateTime  @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt DateTime  @default(now()) @map("updated_at") @db.Timestamptz(6)
  deletedAt DateTime? @map("deleted_at") @db.Timestamptz(6)

  event         Event          @relation(fields: [eventId], references: [id], onDelete: Cascade)
  user          User           @relation(fields: [userId], references: [id], onDelete: Restrict)
  notifications Notification[]

  @@index([eventId, createdAt])
  @@map("comments")
}

model EventLike {
  eventId   String   @map("event_id") @db.Uuid
  userId    String   @map("user_id") @db.Uuid
  createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz(6)

  event Event @relation(fields: [eventId], references: [id], onDelete: Cascade)
  user  User  @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@id([eventId, userId])
  @@index([userId, createdAt])
  @@map("event_likes")
}

model EventBookmark {
  eventId   String   @map("event_id") @db.Uuid
  userId    String   @map("user_id") @db.Uuid
  createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz(6)

  event Event @relation(fields: [eventId], references: [id], onDelete: Cascade)
  user  User  @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@id([eventId, userId])
  @@index([userId, createdAt])
  @@map("event_bookmarks")
}

model Follow {
  followerId  String   @map("follower_id") @db.Uuid
  followingId String   @map("following_id") @db.Uuid
  createdAt   DateTime @default(now()) @map("created_at") @db.Timestamptz(6)

  follower  User @relation("Follower", fields: [followerId], references: [id], onDelete: Cascade)
  following User @relation("Following", fields: [followingId], references: [id], onDelete: Cascade)

  @@id([followerId, followingId])
  @@index([followingId, createdAt])
  @@map("follows")
}

model Notification {
  id          String           @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  recipientId String           @map("recipient_id") @db.Uuid
  actorId     String?          @map("actor_id") @db.Uuid
  type        NotificationType
  eventId     String?          @map("event_id") @db.Uuid
  commentId   String?          @map("comment_id") @db.Uuid
  readAt      DateTime?        @map("read_at") @db.Timestamptz(6)
  createdAt   DateTime         @default(now()) @map("created_at") @db.Timestamptz(6)

  recipient User     @relation("NotificationRecipient", fields: [recipientId], references: [id], onDelete: Cascade)
  actor     User?    @relation("NotificationActor", fields: [actorId], references: [id], onDelete: SetNull)
  event     Event?   @relation(fields: [eventId], references: [id], onDelete: SetNull)
  comment   Comment? @relation(fields: [commentId], references: [id], onDelete: SetNull)

  @@index([recipientId, readAt, createdAt])
  @@map("notifications")
}
```

Prisma 7 的连接 URL 放在 `prisma.config.ts`，不再写入上面的关系模型。Prisma 当前把不支持的数据库类型映射为 `Unsupported`；该字段不会出现在生成的 Prisma Client 中，必填 Unsupported 字段还会使模型的 create/update/upsert 方法不可用。因此 Event 的位置写入、附近查询和地图查询必须使用参数化 SQL/RPC，而不是 Prisma 普通 CRUD。[Prisma PostgreSQL 配置](https://www.prisma.io/docs/orm/core-concepts/supported-databases/postgresql) · [Prisma Unsupported 官方说明](https://www.prisma.io/docs/orm/reference/prisma-schema-reference#unsupported)

此外，`updated_at` 必须由数据库触发器维护，不能只依赖 Prisma 客户端行为，因为 Supabase SDK/RPC 也会写入这些表。

## 5. 地理位置数据设计

### 5.1 PostGIS 是否需要

**MVP 就需要 PostGIS。** Nearby 的核心不是静态地址展示，而是高频 bbox 查询、500 米半径过滤和距离排序。即使早期数据量小，PostGIS 在 Supabase 中启用成本低，却能避免后续从 decimal 坐标迁移到空间类型的高风险改造。

不采用的替代方案：

- `latitude numeric + longitude numeric + Haversine`：可做原型，但难以获得同等可靠的空间索引、边界处理和查询计划；不作为本项目方案。
- Geohash：适合预分桶或缓存，不替代精确圆形距离判断；当前无必要。

### 5.2 坐标写入

API 输入先校验 longitude `[-180, 180]`、latitude `[-90, 90]`，数据库统一构造：

```sql
ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)::geography
```

顺序固定为 longitude, latitude。`location` 是唯一权威值；返回 API 时再通过 `ST_X(location::geometry)` 和 `ST_Y(location::geometry)` 提取。

### 5.3 附近 500 米事件查询

查询步骤：

1. 将用户输入构造成 `geography` origin。
2. 先使用 `ST_DWithin(event.location, origin, 500)` 做半径过滤；该条件可使用 GiST 空间索引。
3. 同时过滤 category、软删除、主动结束和派生过期。
4. 对候选结果计算 `ST_Distance`，返回 `distance_meters`。
5. 按 `distance_meters ASC, event.id ASC` 稳定排序，并设置服务端 limit。

设计级 SQL 骨架：

```sql
WITH origin AS (
  SELECT ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography AS point
), ranked AS (
  SELECT
    e.id,
    e.title,
    e.category,
    e.location,
    e.start_at,
    e.end_at,
    ST_Distance(e.location, origin.point) AS distance_meters
  FROM events e
  CROSS JOIN origin
  WHERE e.deleted_at IS NULL
    AND e.status = 'active'
    AND (e.end_at IS NULL OR e.end_at > now())
    AND ($3::event_category[] IS NULL OR e.category = ANY($3))
    AND ST_DWithin(e.location, origin.point, $4)
)
SELECT *
FROM ranked
ORDER BY distance_meters ASC, id ASC
LIMIT $5;
```

`radius` 由服务端限制，例如 50 米到 50 公里；500 米是常用调用值，不应允许客户端请求无限半径。

### 5.4 地图视窗与 Marker

地图拖动后的主查询应使用 bbox，而不是以屏幕中心点做超大半径查询。RPC 输入：

```text
min_lng, min_lat, max_lng, max_lat,
categories[], query_text, result_limit
```

限制 bbox 最大跨度、`result_limit <= 500`，并处理跨国际日期变更线的 bbox：拆成两个 envelope，或拒绝 `min_lng > max_lng` 的请求。客户端用 MapLibre 做 Marker 聚合。

Marker DTO 仅返回：

```text
id, title, category, longitude, latitude,
startAt, endAt, thumbnailPath
```

半径接口额外返回 `distanceMeters`。不返回完整 description、评论列表或正文。点赞数和评论数只在单个事件详情查询时聚合；若将来 Marker UI 强依赖计数，再新增原子维护、可校准的统计列，不能对 500 个 Marker 逐条执行相关子查询。

### 5.5 索引

```sql
CREATE INDEX events_active_location_gist
  ON events USING gist (location)
  WHERE deleted_at IS NULL AND status = 'active';

CREATE INDEX events_active_category_time_idx
  ON events (category, start_at, id)
  WHERE deleted_at IS NULL AND status = 'active';

CREATE INDEX events_creator_cursor_idx
  ON events (creator_id, created_at DESC, id DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX event_images_event_order_idx
  ON event_images (event_id, sort_order);

CREATE INDEX comments_event_cursor_idx
  ON comments (event_id, created_at DESC, id DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX follows_following_cursor_idx
  ON follows (following_id, created_at DESC, follower_id);

CREATE INDEX notifications_recipient_cursor_idx
  ON notifications (recipient_id, read_at, created_at DESC, id DESC);
```

不能把 `now()` 或“尚未过期”放进部分索引谓词，因为索引成员不会随时间自动变化；索引只静态排除 deleted 和 ended，查询再动态判断 `end_at`。上线前使用 `EXPLAIN (ANALYZE, BUFFERS)` 验证 `ST_DWithin` 命中 GiST。

## 6. 数据安全设计

### 6.1 密码与身份

- 密码完全交给 Supabase Auth，业务库不保存 `password_hash`，应用日志不得记录密码、Token 或 Session Cookie。
- 使用 HTTPS、SSR Cookie Session；Service Role Key 只存在服务端环境，禁止 `NEXT_PUBLIC_*` 暴露。
- email 属于私有身份信息，不通过公开 Profile 查询返回。

### 6.2 RLS 权限矩阵

| 表 | SELECT | INSERT | UPDATE / DELETE |
|---|---|---|---|
| profiles | 公开读取未删除资料；本人可读自身 | 仅 `auth.uid() = id` | 仅本人；敏感状态由受信任服务修改 |
| events | 公开只读有效事件；作者可读自己的历史状态 | `creator_id = auth.uid()` | 仅创建者，且不可恢复 ended/deleted |
| event_images | 跟随 Event 可见性 | 仅 Event 创建者 | 仅 Event 创建者 |
| comments | 仅当评论未删除且所属事件未删除时可读；无创建者例外 | 仅通过受控 RPC，且事件可互动 | 仅评论作者通过受控 RPC 软删除 |
| event_likes | 可公开计数；明细按产品隐私策略 | `user_id = auth.uid()` | 仅本人删除 |
| event_bookmarks | 仅本人 | `user_id = auth.uid()` | 仅本人 |
| follows | 公开关注关系 | `follower_id = auth.uid()` | 仅 follower 删除 |
| notifications | 仅 recipient | 禁止客户端直接创建 | RLS 限定 recipient，列权限仅允许更新 read_at |

公共 Event policy 和作者 policy 必须分开，避免“公开只看有效事件”的规则阻止作者查看自己的 ended/deleted 记录。RLS 是最后一道边界，不替代服务层业务授权。

### 6.3 完整性与滥用防护

- 重复点赞：`PRIMARY KEY(event_id, user_id)`。
- 重复关注：`PRIMARY KEY(follower_id, following_id)`。
- 自关注：CHECK `follower_id <> following_id`。
- 非法时间：CHECK `end_at IS NULL OR end_at > start_at`；状态与 `ended_at` 保持一致。
- 非法内容：title、description、comment 使用 trim 后长度 CHECK；仅存纯文本，输出仍需转义。
- 删除权限：Event 只有创建者能软删除；Comment 只有评论者能软删除；管理员操作必须有审计记录。
- 软删除后的 Event 不允许新 Like、Bookmark 或 Comment；受控事务函数再次检查，避免只靠先查后写产生竞态。
- 图片上传限制 MIME、大小、像素和数量；服务端生成 Object Path，用户不能提交任意路径。
- 创建事件、评论、关注、上传和认证入口执行用户/IP 级速率限制。
- API 固定窗口计数保存在 `private.api_rate_limits`，键为 scope、SHA-256 身份摘要和窗口起点；`anon`/`authenticated` 只能调用受控 `consume_rate_limit`，不能直接读取或修改计数表。
- 高权限数据库函数使用固定 `search_path`、最小权限和参数化 SQL，避免 SECURITY DEFINER 越权。
- `anon` 只拥有地图、附近事件和公开事件详情 RPC 的 EXECUTE；写 RPC 只授予 `authenticated`。
- Event 与 Comment 客户端直写被撤销，创建、更新、结束、软删除统一通过校验身份和生命周期的 RPC。
- RLS 只能限制“哪些行”；Notification 使用 PostgreSQL 列权限撤销表级 UPDATE，仅向 `authenticated` 授予 `UPDATE(read_at)`。

### 6.4 事务一致性

- 创建 Event 与绑定已上传图片必须处于同一受控事务；失败时清理孤儿上传对象。
- 创建 Comment 与写入 `event_commented` Notification 同一事务提交。
- 创建 Follow 与写入 `followed` Notification 同一事务提交。
- Like/Unlike、Follow/Unfollow、Bookmark/Unbookmark 使用幂等写法。
- Storage 与 PostgreSQL 不是同一事务域；删除图片采用待清理记录或可重试任务，不能假设数据库回滚会恢复 Storage 对象。

## 7. API 数据需求说明（交接 Backend Engineer）

本节描述数据输入、数据库读取/写入和返回字段，不定义 Route Handler 实现。

### 7.1 注册与用户资料

**注册/登录**

- 输入：email、password；由 Supabase Auth 处理。
- 注册成功后：用 `auth.users.id` 创建 `profiles`；username 冲突返回 409。
- 返回：Session/Auth User 与公开 Profile；不得返回 password credential。

**获取用户主页**

- 输入：username。
- 读取：Profile、有效 Event 列表、Event 总数、follower/following 计数；登录时可返回 `viewerIsFollowing`。
- 返回：公开资料和游标分页内容，不返回 email、收藏或通知。

**更新我的资料**

- 输入：displayName、bio、avatarPath；username 是否允许修改需产品确认。
- 写入：只能更新 `auth.uid()` 对应 Profile。

### 7.2 地图与附近事件

**地图视窗事件**

- 输入：bbox、categories[]、q、limit。
- 读取：PostGIS bbox RPC；只含公开有效事件。
- 返回：轻量 Marker DTO；最多 500 条。

**附近 500 米事件**

- 输入：latitude、longitude、radiusMeters（默认 500）、categories[]、limit、cursor/稳定续页键。
- 读取：`ST_DWithin` 过滤、`ST_Distance` 排序。
- 返回：Marker DTO + `distanceMeters`，按 distance、id 稳定排序。

### 7.3 Event 写入与详情

**创建 Event**

- 输入：title、description、category、longitude、latitude、addressLabel、startAt、endAt、imagePaths[]。
- 服务端补充：creatorId 必须来自 Session，不接受客户端指定。
- 事务：校验图片归属和数量，构造 PostGIS location，创建 Event 和 EventImage。
- 返回：完整 Event、Creator 摘要、按 sortOrder 排序的 Images。

**Event 详情**

- 输入：eventId；可选 viewer identity。
- 读取：Event、Creator 摘要、Images、Like/Comment 聚合计数；登录时读取 viewerLiked、viewerBookmarked、viewerFollowsCreator。
- 返回：经纬度由 location 提取；派生 `effectiveStatus = active | ended | expired | deleted`，不把该派生值回写数据库。

**更新 Event**

- 输入：允许变更的 title、description、category、location、addressLabel、startAt、endAt、imagePaths。
- 权限：仅创建者；ended/deleted 不可更新或重新激活。
- 约束：不能通过 PATCH 直接写 creatorId、status、createdAt、deletedAt。

**手动结束 Event**

- 输入：eventId。
- 原子写入：`status = ended`、`ended_at = now()`；重复调用返回当前 ended 状态。

**删除 Event**

- 输入：eventId。
- 原子写入：`deleted_at = now()`；仅创建者；重复删除保持幂等。

### 7.4 Like、Bookmark、Comment

**Like / Unlike**

- 输入：eventId；userId 来自 Session。
- 写入：联合主键关系；Like 为幂等插入，Unlike 为幂等删除。
- 返回：当前 viewerLiked；详情需要时返回聚合 likeCount。

**Bookmark / Unbookmark**

- 输入：eventId；userId 来自 Session。
- 写入：仅本人私有关系。
- 返回：viewerBookmarked；“我的收藏”按 `created_at DESC, event_id DESC` 游标分页。

**评论列表**

- 输入：eventId、cursor、limit。
- 读取：未软删除 Comment + User 摘要；按 `created_at DESC, id DESC`。

**创建评论**

- 输入：eventId、content；userId 来自 Session。
- 事务：确认 Event 可互动，创建 Comment；若评论者不是 Event 创建者，同时创建 `event_commented` Notification。
- 返回：Comment + User 摘要。

**删除评论**

- 输入：commentId。
- 写入：仅评论作者通过 `delete_comment` 设置 `deleted_at`；重复删除幂等。
- 授权：调用身份必须来自 `auth.uid()`；评论存在但调用者不是作者时抛出 `FORBIDDEN`，不存在时抛出 `COMMENT_NOT_FOUND`。

### 7.5 Follow 与关注动态

**Follow / Unfollow**

- 输入：targetUserId；followerId 来自 Session。
- 写入：联合主键关系；禁止 self-follow；Follow 成功时同事务创建 `followed` Notification。
- 返回：viewerIsFollowing 与必要的 followerCount 聚合值。

**关注动态**

- 输入：cursor、limit、可选 category。
- 读取：当前用户 following 关系连接被关注者的公开有效 Events。
- 排序：`events.created_at DESC, events.id DESC`。

### 7.6 我的内容与互动历史

- 我创建的：按 creatorId 查询；本人可区分 active、expired、ended、deleted。
- 我点赞的：EventLike → Event；已删除 Event 不向普通列表暴露。
- 我收藏的：EventBookmark → Event；仅本人可读。
- 我评论过的：如产品需要，Comment → Event，按最近互动时间分页；软删除评论是否展示由产品决定。

### 7.7 Notification

**通知列表**

- 输入：cursor、limit、可选 unreadOnly。
- 读取：仅 recipientId = Session User；连接 actor、event、comment 摘要。
- 返回：id、type、actor summary、context summary、readAt、createdAt。

**标记已读**

- 输入：notificationId，或 read-all 截止时间。
- 写入：仅 recipient 更新 `read_at`；使用 `COALESCE(read_at, now())` 保持幂等。

### 7.8 Upload 与图片数据

- 上传输入：文件；校验 JPEG/PNG/WebP、单文件大小和像素。
- 返回并入库：稳定 Object Path、width、height；可选 altText。
- Event 写入只接受属于当前用户、尚未绑定或允许复用的路径。
- 对外展示 URL 按 Bucket 策略生成；数据库永不保存会过期的签名 URL。

## 8. Migration、验证与验收

推荐顺序：

1. 启用 `postgis`、`citext`、`pgcrypto`。
2. 创建 enum 和 `profiles`，建立 Auth Profile 创建流程。
3. 创建 `events`、`event_images` 和 CHECK。
4. 创建 Comment、Like、Bookmark、Follow、Notification。
5. 创建 updated_at 触发器、通知事务函数和空间 RPC。
6. 创建普通、部分和 GiST 索引。
7. 为所有 public 表启用 RLS 并建立 policies。
8. 建立 Seed 和数据库集成测试。
9. 创建 `event-images` Bucket/RLS、私有限流表与事件图片所有权校验函数。

本地数据库验证使用 `supabase/seed.sql` 的确定性测试数据与 `supabase/tests/database/*.test.sql` 的 pgTAP 测试。标准命令：

```text
npm run db:reset
npm run test:db
npm run test:db:auth
npm exec supabase -- db lint --local --schema public --level warning
```

执行前必须安装并启动 Docker Desktop 或其他兼容 Docker API 的容器运行时。`db reset` 必须先按顺序应用全部 Migration，再执行 Seed；测试覆盖所有 exposed table 的 RLS 开关、anon/authenticated 行可见性、Notification 列权限、RPC EXECUTE allowlist，以及事件查询、创建、点赞、评论、关注和越权删除的完整数据库流程。Seed Auth 数据必须显式初始化 GoTrue 的 confirmation、recovery 和 email-change 字符串字段；业务实体和测试引用使用 RFC4122 v4 UUID，Auth 系统 `instance_id` 使用本地 GoTrue 要求的 RFC Nil UUID。上述验证已于 2026-07-18 在本地 Supabase 中通过，详细证据见 `Database Test Report.md`。

最低验收项：

- 全新实例可仅用 Migration + Seed 重建，不依赖 Dashboard 手工改表。
- 500 米边界内外、同距排序、分类过滤、过期/ended/deleted 排除均正确。
- `EXPLAIN ANALYZE` 证明 `ST_DWithin` 使用 GiST；bbox 最大跨度和 limit 生效。
- 重复 Like、Bookmark、Follow 不产生两条记录；self-follow 被数据库拒绝。
- 非创建者不能更新、结束或删除 Event；用户不能读取他人的 Bookmark/Notification。
- EventImage `(event_id, sort_order)` 不可重复；非法时间、空白内容和负尺寸被拒绝。
- 测试国际日期变更线、非法坐标、恰好 500 米、相同 createdAt/id 游标等边界。
- Service Role Key 未进入客户端 bundle 或仓库。

## 9. 关键决策摘要

- Event 是 Nearby 的核心：位置必须使用 PostGIS `geography(Point,4326)`，并走空间 RPC。
- `expired` 为派生状态，避免依赖 Cron 才能正确隐藏过期事件。
- 地图使用 bbox + 轻量 Marker；附近列表使用 radius + distance，两种查询各司其职。
- Prisma 描述关系模型，但不替代 SQL Migration 管理 PostGIS、RLS 和高级索引。
- 基础站内通知纳入 MVP，仅支持 Follow 与 Comment；Like 通知延期。
- 不存实时用户位置，不存明文密码，不存临时图片 URL，不维护重复经纬度字段。
