# Nearby Stable API Contract

> 状态：**Stable / Locked for Frontend v1**  
> Contract Version：`1.2.0`  
> Base Path：`/api/v1`  
> Owner：Backend Owner  
> 最后核对：2026-07-18  
> 数据库依据：[Database Design.md](./Database%20Design.md)  
> TypeScript DTO：[src/types/api-contract.ts](../src/types/api-contract.ts)

本文档是 Nearby 前后端之间唯一有效的 HTTP 协议。Frontend Agent 必须只使用本文列出的 Stable v1 接口、字段和枚举，不得根据数据库字段、旧草稿或 UI 文案自行推断接口。

### 变更记录

- `1.2.0`：新增稳定评论删除接口；评论作者可软删除，非作者固定返回 `403 FORBIDDEN`。
- `1.1.0`：事件详情补充作者、图片、关注状态和聚合计数；加入事件图片上传、固定速率限制与严格评论游标校验。
- `1.0.1`：补齐共享请求 DTO；确保事件部分更新时间与原事件时间冲突时返回 `400 EVENT_TIME_INVALID`。
- `1.0.0`：首次锁定 Stable v1。

## 1. 稳定性规则

- Stable v1 只允许向响应对象增加可选字段；不得删除字段、修改字段类型、重命名字段或改变既有语义。
- 破坏性变更必须发布 `/api/v2` 或提升 Contract Major Version。
- API 和 JSON 字段统一使用 `camelCase`；数据库的 `snake_case` 不得暴露给前端。
- 前端不得直接访问业务表或调用未列入本文的 PostgreSQL RPC。
- 本文“未纳入 Stable v1”中的能力不可由前端调用，即使数据库中已经存在相关表。

## 2. 通用协议

### 2.1 请求

- 协议：HTTPS；本地开发可使用 HTTP。
- Content-Type：有 JSON Body 时使用 `application/json`。
- Session：Supabase SSR HttpOnly Cookie。
- 浏览器请求必须携带 Cookie：`credentials: "include"`。
- 时间：ISO 8601 UTC 字符串，例如 `2026-07-18T10:00:00Z`。
- ID：UUID 字符串。
- 坐标对象：`{ longitude, latitude }`，经度始终在前。
- 空字符串不会被当作 `null`；可空字段必须显式发送 `null`。

### 2.2 成功响应

除 204 外，所有成功响应均使用：

```ts
interface ApiSuccess<T> {
  data: T;
  error: null;
  meta: {
    requestId: string;
    nextCursor?: string | null;
  };
}
```

示例：

```json
{
  "data": { "viewerLiked": true },
  "error": null,
  "meta": { "requestId": "req_550e8400-e29b-41d4-a716-446655440000" }
}
```

### 2.3 错误响应

```ts
interface ApiFailure {
  data: null;
  error: {
    code: ApiErrorCode;
    message: string;
    fieldErrors?: Record<string, string[]>;
  };
  meta: { requestId: string };
}
```

前端业务分支只依赖 `error.code`，不得依赖可本地化的 `message` 文本。

### 2.4 204 响应

HTTP 204 没有 JSON Body，不包含响应 envelope。前端不得对其调用 `response.json()`。

### 2.5 HTTP 状态码

| Status | 固定语义 |
|---:|---|
| 200 | 查询、更新、幂等关系写入成功 |
| 201 | 资源创建成功 |
| 204 | 删除、取消关系或登出成功，无 Body |
| 400 | 请求格式、字段、坐标或业务输入无效 |
| 401 | 未登录、Cookie 缺失或 Session 无效 |
| 403 | 已登录但不是资源所有者 |
| 404 | 资源不存在、已删除或不可见 |
| 409 | 唯一性或生命周期状态冲突 |
| 413 | 上传文件超过 5MB |
| 415 | 上传文件类型不受支持 |
| 429 | 请求超过接口速率限制 |
| 500 | 未预期服务端错误 |

## 3. 公共类型

```ts
type EventCategory =
  | "event"
  | "music"
  | "food"
  | "exhibition"
  | "traffic"
  | "other";

type EffectiveEventStatus = "active" | "ended" | "expired" | "deleted";

interface LocationDto {
  longitude: number;
  latitude: number;
}

interface ProfileDto {
  id: string;
  username: string;
  displayName: string;
  avatarPath: string | null;
  bio: string | null;
}

interface EventMarkerDto {
  id: string;
  title: string;
  category: EventCategory;
  longitude: number;
  latitude: number;
  startAt: string;
  endAt: string | null;
  thumbnailPath: string | null;
}

interface NearbyEventDto extends EventMarkerDto {
  distanceMeters: number;
}

interface EventWriteDto {
  id: string;
  creatorId: string;
  title: string;
  description: string;
  category: EventCategory;
  status: "active";
  location: LocationDto;
  addressLabel: string | null;
  startAt: string;
  endAt: string | null;
  imagePaths: string[];
}

interface EventDetailDto {
  id: string;
  creatorId: string;
  title: string;
  description: string;
  category: EventCategory;
  effectiveStatus: EffectiveEventStatus;
  location: LocationDto;
  addressLabel: string | null;
  startAt: string;
  endAt: string | null;
  likeCount: number;
  commentCount: number;
  viewerLiked: boolean;
  viewerIsFollowing: boolean;
  creator: {
    id: string;
    username: string;
    avatarPath: string | null;
  };
  images: Array<{
    id: string;
    storagePath: string;
    publicUrl: string;
    sortOrder: number;
    altText: string | null;
    width: number | null;
    height: number | null;
  }>;
}

interface EventImageUploadDto {
  storagePath: string;
  publicUrl: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  size: number;
}

interface CommentAuthorDto {
  id: string;
  username: string;
  displayName: string;
  avatarPath: string | null;
}

interface CommentListItemDto {
  id: string;
  content: string;
  createdAt: string;
  user: CommentAuthorDto | null; // 作者资料已停用时为 null
}

interface CreatedCommentDto {
  id: string;
  eventId: string;
  userId: string;
  content: string;
  createdAt: string;
}
```

## 4. Stable v1 Endpoint 总览

| Method | Path | Auth | Success |
|---|---|---|---|
| POST | `/auth/register` | Public | 201 |
| POST | `/auth/login` | Public | 200 |
| POST | `/auth/logout` | Cookie | 204 |
| GET | `/events` | Public | 200 |
| GET | `/events/nearby` | Public | 200 |
| POST | `/events` | Required | 201 |
| GET | `/events/:eventId` | Optional | 200 |
| PATCH | `/events/:eventId` | Owner | 200 |
| PUT | `/events/:eventId` | Owner | 200 |
| DELETE | `/events/:eventId` | Owner | 204 |
| POST | `/events/:eventId/end` | Owner | 200 |
| PUT | `/events/:eventId/like` | Required | 200 |
| POST | `/events/:eventId/like` | Required | 200 |
| DELETE | `/events/:eventId/like` | Required | 204 |
| GET | `/events/:eventId/comments` | Public | 200 |
| POST | `/events/:eventId/comments` | Required | 201 |
| DELETE | `/comments/:commentId` | Author | 204 |
| POST | `/uploads/event-image` | Required | 201 |
| PUT | `/users/:userId/follow` | Required | 200 |
| POST | `/users/:userId/follow` | Required | 200 |
| DELETE | `/users/:userId/follow` | Required | 204 |

前端新代码的首选方法是 `PATCH` 更新事件、`PUT` 点赞和 `PUT` 关注。`PUT /events/:eventId`、`POST like`、`POST follow` 是兼容入口，不应在新代码中优先使用。

## 5. Auth API

### 5.1 注册

`POST /api/v1/auth/register`

Request：

```ts
interface RegisterRequestDto {
  username: string; // trim 后 3–30；仅 A-Z、a-z、0-9、下划线
  email: string;    // 合法邮箱；服务端转小写
  password: string; // 8–72 字符
}
```

Response `201 ApiSuccess<RegisterResponseDto>`：

```ts
interface RegisterResponseDto {
  user: { id: string; email: string };
  session: { expiresAt: number } | null;
}
```

如果 Supabase 开启邮箱确认，`session` 为 `null`；前端应进入“检查邮箱”状态，而不是认为登录失败。

错误：`VALIDATION_ERROR`、`USERNAME_TAKEN`、`EMAIL_TAKEN`、`INTERNAL_ERROR`。

### 5.2 登录

`POST /api/v1/auth/login`

```ts
interface LoginRequestDto {
  email: string;
  password: string;
}
```

Response `200 ApiSuccess<LoginResponseDto>`：

```ts
interface LoginResponseDto {
  user: {
    id: string;
    email: string;
    profile: ProfileDto;
  };
  session: { expiresAt: number };
}
```

错误：`VALIDATION_ERROR`、`AUTH_REQUIRED`、`INTERNAL_ERROR`。邮箱或密码错误统一返回 `401 AUTH_REQUIRED`。

### 5.3 登出

`POST /api/v1/auth/logout`

无 Request Body。成功返回 204，无 Body。

## 6. Event Read API

### 6.1 地图视窗事件

`GET /api/v1/events`

Query：

| Name | Required | Contract |
|---|---:|---|
| `bbox` | Yes | `minLng,minLat,maxLng,maxLat`；各边界合法；经纬跨度均不得超过 10 度 |
| `categories` | No | 逗号分隔的 `EventCategory` |
| `q` | No | trim 后 1–50 字符 |
| `limit` | No | 整数 1–500，默认 200 |

Response：`200 ApiSuccess<EventMarkerDto[]>`。

结果是 Marker 数组，不是 GeoJSON。只返回 `active` 且未过期、未删除的事件，按 `startAt ASC, id ASC` 排序。

示例：

```http
GET /api/v1/events?bbox=121.40,31.18,121.55,31.30&categories=music,food&limit=200
```

### 6.2 附近事件

`GET /api/v1/events/nearby`

| Name | Required | Contract |
|---|---:|---|
| `latitude` | Yes | 数字，-90 至 90 |
| `longitude` | Yes | 数字，-180 至 180 |
| `radius` | No | 米，50–50000，默认 500 |
| `categories` | No | 逗号分隔的 `EventCategory` |
| `limit` | No | 整数 1–100，默认 50 |

Response：`200 ApiSuccess<NearbyEventDto[]>`。

只返回 `active` 且未过期、未删除的事件，按 `distanceMeters ASC, id ASC` 排序。`distanceMeters` 是 PostGIS 计算的米数；前端可格式化显示，但不得用它重新判断是否在半径内。

### 6.3 事件详情

`GET /api/v1/events/:eventId`

- `eventId` 必须是 UUID。
- Session 可选；匿名访问时 `viewerLiked` 与 `viewerIsFollowing` 固定为 `false`。
- 普通用户可查看未删除的 active、ended 和 expired 事件。
- 已删除事件只允许创建者通过有效 Session 查看。

Response：`200 ApiSuccess<EventDetailDto>`。

响应中的 `creator` 可直接展示作者用户名和头像路径；`images` 按 `sortOrder ASC, id ASC` 排列并包含可直接用于 `<img>` 的 `publicUrl`；`likeCount` 和 `commentCount` 只统计当前有效记录。

`effectiveStatus` 是服务端派生字段：固定结束时间到达后为 `expired`，数据库不会写入 `expired` 状态。

错误：`VALIDATION_ERROR`、`EVENT_NOT_FOUND`、`INTERNAL_ERROR`。

## 7. Event Write API

### 7.1 创建事件

`POST /api/v1/events`

需要登录。服务端忽略任何客户端提供的 `creatorId`。

```ts
interface CreateEventRequestDto {
  title: string;             // trim 后 1–100
  description: string;       // trim 后 1–2000，纯文本
  category: EventCategory;
  location: LocationDto;
  addressLabel?: string | null; // 最多 200
  startAt: string;           // ISO 8601，必须包含时区
  endAt?: string | null;     // null 表示开放式事件；非 null 时必须晚于 startAt
  imagePaths?: string[];     // 默认 []；Stable v1 最多 1 个已授权 Storage Object Path
}
```

Response：`201 ApiSuccess<EventWriteDto>`。

错误：`VALIDATION_ERROR`、`AUTH_REQUIRED`、`FORBIDDEN`、`EVENT_TIME_INVALID`、`LOCATION_INVALID`、`RATE_LIMITED`、`INTERNAL_ERROR`。

### 7.2 更新事件

首选：`PATCH /api/v1/events/:eventId`  
兼容：`PUT /api/v1/events/:eventId`

两个方法在 Stable v1 中语义相同，都是部分更新。需要创建者 Session，至少提供一个字段：

```ts
type UpdateEventRequestDto = Partial<CreateEventRequestDto>;
```

不得发送 `id`、`creatorId`、`status`、`effectiveStatus`、`createdAt` 或 `deletedAt`。已 ended、expired 或 deleted 的事件不可编辑。

Response：`200 ApiSuccess<EventWriteDto>`。

错误：`VALIDATION_ERROR`、`AUTH_REQUIRED`、`FORBIDDEN`、`EVENT_NOT_FOUND`、`EVENT_NOT_ACTIVE`、`INTERNAL_ERROR`。

### 7.5 上传事件图片

`POST /api/v1/uploads/event-image`

需要登录。请求使用 `multipart/form-data`，文件字段名固定为 `file`；不要手工设置 multipart boundary。

- 支持 MIME：`image/jpeg`、`image/png`、`image/webp`。
- 单张最大 `5MB`（5 × 1024 × 1024 bytes），空文件拒绝。
- 服务端生成 `events/{currentUserId}/{uuid}.{ext}` 路径，客户端不能指定路径。
- 成功上传后，将响应的 `storagePath` 放进创建或更新事件的 `imagePaths`；Stable v1 仍限制每个事件最多 1 张图片。
- 事件写入会再次验证 Storage 对象真实存在且属于当前 Session 用户；其他用户的路径返回 `403 FORBIDDEN`。

Response：`201 ApiSuccess<EventImageUploadDto>`。

错误：`VALIDATION_ERROR`、`AUTH_REQUIRED`、`FILE_TOO_LARGE`、`FILE_TYPE_UNSUPPORTED`、`RATE_LIMITED`、`INTERNAL_ERROR`。

### 7.3 删除事件

`DELETE /api/v1/events/:eventId`

仅创建者可软删除。成功返回 204，无 Body。重复删除保持幂等并返回 204；其他用户不能利用响应判断已删除事件是否存在。

### 7.4 手动结束事件

`POST /api/v1/events/:eventId/end`

仅创建者可结束事件。无 Request Body。重复调用保持幂等。

Response：

```ts
interface EndEventDto {
  id: string;
  status: "ended";
  endedAt: string;
}
```

即 `200 ApiSuccess<EndEventDto>`。

## 8. Like API

### 8.1 点赞

首选：`PUT /api/v1/events/:eventId/like`  
兼容：`POST /api/v1/events/:eventId/like`

需要登录，无 Request Body，不接受 `userId`。重复点赞保持幂等。

Response：

```json
{
  "data": { "viewerLiked": true },
  "error": null,
  "meta": { "requestId": "req_..." }
}
```

ended、expired 或 deleted 事件不可新增点赞，返回 `EVENT_NOT_ACTIVE` 或 `EVENT_NOT_FOUND`。

### 8.2 取消点赞

`DELETE /api/v1/events/:eventId/like`

需要登录，无 Request Body。未点赞时调用仍成功。返回 204，无 Body。

## 9. Comment API

### 9.1 评论列表

`GET /api/v1/events/:eventId/comments`

| Name | Required | Contract |
|---|---:|---|
| `cursor` | No | 服务端返回的不透明字符串；前端不得解析或构造 |
| `limit` | No | 整数 1–50，默认 20 |

Response：`200 ApiSuccess<CommentListItemDto[]>`，并在 `meta.nextCursor` 返回下一页游标或 `null`。

排序固定为 `createdAt DESC, id DESC`。请求下一页时原样传入上一次响应的 `nextCursor`。
游标最大 512 字符，只接受服务端生成的 canonical Base64URL 值，内部包含 ISO 时间和 UUID 稳定续页键；格式错误、截断、篡改或超长游标统一返回 `400 VALIDATION_ERROR`。

### 9.2 创建评论

`POST /api/v1/events/:eventId/comments`

需要登录。

```json
{ "content": "这个活动需要提前报名吗？" }
```

`content` trim 后 1–500 字符。ended、expired 或 deleted 事件禁止新增评论。

Response：`201 ApiSuccess<CreatedCommentDto>`。评论列表响应使用独立的 `CommentListItemDto` 并包含 `user` 摘要。

### 9.3 删除评论

`DELETE /api/v1/comments/:commentId`

需要登录，无 Request Body。`commentId` 必须是 UUID。当前 Session 用户必须是评论作者；服务端不接受客户端提供的 `userId`。

- 作者删除：软删除评论，返回 `204`，无 Body；重复删除保持幂等并继续返回 `204`。
- 非作者删除：返回 `403 FORBIDDEN`。
- 评论不存在：返回 `404 COMMENT_NOT_FOUND`。
- 未登录：返回 `401 AUTH_REQUIRED`。

### 9.4 固定速率限制

| 接口 | 识别维度 | 限额 |
|---|---|---:|
| 注册 | Client IP | 5 次 / 15 分钟 |
| 登录 | Client IP | 10 次 / 15 分钟 |
| 创建事件 | 当前用户 | 10 次 / 1 小时 |
| 创建评论 | 当前用户 | 30 次 / 10 分钟 |
| 图片上传 | 当前用户 | 20 次 / 1 小时 |

超过限额统一返回 `429 RATE_LIMITED`。限流计数存储在 PostgreSQL 私有 schema，不接受客户端传入的用户 ID；窗口结束后自动允许新请求。

## 10. Follow API

### 10.1 关注用户

首选：`PUT /api/v1/users/:userId/follow`  
兼容：`POST /api/v1/users/:userId/follow`

需要登录，无 Request Body。`userId` 是目标用户 UUID，不是 username。重复关注保持幂等。

Response：`200 ApiSuccess<{ viewerIsFollowing: true }>`。

不能关注自己，返回 `400 CANNOT_FOLLOW_SELF`；目标用户不存在返回 `404 USER_NOT_FOUND`。

### 10.2 取消关注

`DELETE /api/v1/users/:userId/follow`

需要登录，无 Request Body。未关注时调用仍成功。返回 204，无 Body。

## 11. 稳定错误码

```ts
type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "AUTH_REQUIRED"
  | "FORBIDDEN"
  | "EVENT_NOT_FOUND"
  | "EVENT_NOT_ACTIVE"
  | "EVENT_TIME_INVALID"
  | "LOCATION_INVALID"
  | "COMMENT_NOT_FOUND"
  | "USER_NOT_FOUND"
  | "USERNAME_TAKEN"
  | "EMAIL_TAKEN"
  | "CANNOT_FOLLOW_SELF"
  | "FILE_TOO_LARGE"
  | "FILE_TYPE_UNSUPPORTED"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR";
```

| Code | Frontend 行为建议 |
|---|---|
| `VALIDATION_ERROR` | 显示字段错误；优先使用 `fieldErrors` |
| `AUTH_REQUIRED` | 打开登录流程；登录表单中显示凭据错误 |
| `FORBIDDEN` | 禁用操作并提示无权限 |
| `EVENT_NOT_FOUND` | 显示事件不存在或已删除 |
| `EVENT_NOT_ACTIVE` | 刷新事件详情并禁用互动 |
| `EVENT_TIME_INVALID` | 定位到时间字段 |
| `LOCATION_INVALID` | 定位到地图/坐标字段 |
| `COMMENT_NOT_FOUND` | 从评论列表移除该项或提示评论已不存在 |
| `USER_NOT_FOUND` | 显示用户不存在 |
| `USERNAME_TAKEN` | 定位到 username 字段 |
| `EMAIL_TAKEN` | 定位到 email 字段 |
| `CANNOT_FOLLOW_SELF` | 不发送自关注请求；收到时显示轻提示 |
| `FILE_TOO_LARGE` | 提示图片不得超过 5MB，并保留表单其他字段 |
| `FILE_TYPE_UNSUPPORTED` | 提示仅支持 JPEG、PNG、WebP |
| `RATE_LIMITED` | 暂停重复提交并提示稍后重试 |
| `INTERNAL_ERROR` | 显示通用错误，并记录 `meta.requestId` |

前端必须为未知的未来错误码提供通用降级处理，不得穷举后无 default 分支。

## 12. Frontend 调用约束

- 同源调用统一使用 `/api/v1/...`，不要硬编码域名。
- 所有请求使用 `credentials: "include"`。
- 收到 204 时直接返回，不解析 JSON。
- 只从 `data` 读取业务数据；错误只从 `error` 读取。
- 地图移动时取消过期的 `/events` 请求，并在 300–500ms debounce 后发起新请求。
- `cursor` 完全不透明；不得 Base64 解码、修改或自行生成。
- 不得向任何关系接口发送 `userId`；当前用户始终来自 Session。
- 不得依赖数据库枚举的大写 Prisma 名称；HTTP 枚举始终为小写值。

## 13. 未纳入 Stable v1

以下路径不属于本合同，Frontend Agent 不得调用：

- `/events/:eventId/bookmark`
- `/users/:username`
- `/users/:username/events`
- `/me/*`
- `/feed/following`
- `/notifications/*`

这些能力仍属于产品或数据库规划，但只有在 Route Handler、验证、授权、测试和 Contract 版本一并交付后，才能加入 Stable API。

除已列入合同的 `/uploads/event-image` 外，其他上传路径仍不属于 Stable v1。

## 14. Contract 变更流程

任何变更必须同时完成：

1. 更新本文的 Contract Version 和变更说明。
2. 更新 `src/types/api-contract.ts`。
3. 更新 Route Handler、Zod Schema、Service/RPC。
4. 增加或更新自动化测试。
5. 通知 Frontend Owner，并说明是兼容变更还是破坏性变更。

在以上步骤全部完成前，提议中的字段或端点不属于协议。
