# 接口总览

- 统一前缀：`/api/v1`
- 统一响应：`Result<T>`，`code = 200` 为成功；401/403 同时体现在 HTTP 状态码上
- 鉴权：`Authorization: Bearer <accessToken>`
- 在线文档：`GET /doc.html`（Knife4j）

图例：🔓 匿名可访问　🔐 需登录　🛡 需登录 + 指定权限点

## 认证

| 方法 | 路径 | 权限 | 说明 |
|---|---|---|---|
| POST | `/auth/login` | 🔓 | 登录，返回 access（2h）+ refresh（7d）双令牌 |
| POST | `/auth/register` | 🔓 | 自助注册，自动绑定 `USER` 角色并返回令牌 |
| POST | `/auth/refresh` | 🔓 | 用 refresh token 换新令牌，旧的立即失效 |
| POST | `/auth/logout` | 🔐 | 销毁当前会话并吊销该用户全部 refresh token |
| GET | `/auth/me` | 🔐 | 当前用户信息 + 角色 + 权限点 |
| GET | `/auth/routes` | 🔐 | 当前用户的动态路由树 |

## 健康检查

| 方法 | 路径 | 权限 | 说明 |
|---|---|---|---|
| GET | `/health` | 🔓 | 业务探活（应用信息 + MySQL/Redis 实时状态） |

## 分类

| 方法 | 路径 | 权限 | 说明 |
|---|---|---|---|
| GET | `/categories/tree` | 🔓 | 分类树 |
| GET | `/categories` | 🔓 | 分页列表 |
| GET | `/categories/{id}` | 🔓 | 详情 |
| POST | `/categories` | 🛡 `product:category:save` | 新增 |
| PUT | `/categories/{id}` | 🛡 `product:category:save` | 更新 |
| DELETE | `/categories/{id}` | 🛡 `product:category:save` | 逻辑删除 |

## 商品

| 方法 | 路径 | 权限 | 说明 |
|---|---|---|---|
| GET | `/products` | 🔓 | 分页（分类含子孙、关键字、价格区间、排序白名单） |
| GET | `/products/{id}` | 🔓 | 详情（含 SKU 列表） |
| POST | `/products` | 🛡 `product:spu:save` | 新增（至少一个 SKU，展示价取 SKU 最低价） |
| PUT | `/products/{id}` | 🛡 `product:spu:save` | 更新（SKU 差异同步） |
| PUT | `/products/{id}/status` | 🛡 `product:spu:status` | 上下架 |
| DELETE | `/products/{id}` | 🛡 `product:spu:save` | 逻辑删除（SKU 一并删除） |

## 购物车

| 方法 | 路径 | 权限 | 说明 |
|---|---|---|---|
| GET | `/cart` | 🔐 | 购物车（含失效标记与勾选合计） |
| POST | `/cart` | 🔐 | 加购（同 SKU 累加） |
| PUT | `/cart/items/{itemId}` | 🔐 | 改量（绝对值） |
| DELETE | `/cart/items?itemIds=` | 🔐 | 批量删除 |
| PUT | `/cart/selected` | 🔐 | 勾选 / 全选（`itemIds` 为空表示全量） |

## 订单

| 方法 | 路径 | 权限 | 说明 |
|---|---|---|---|
| POST | `/orders` | 🔐 | 提交订单（`source` 1 购物车 / 2 立即购买） |
| GET | `/orders/preview?addressId=` | 🔐 | 下单前预览（运费与应付金额，只读） |
| GET | `/orders` | 🔐 | 我的订单分页 |
| GET | `/orders/{id}` | 🔐 | 详情（含明细快照与 `canPay/canCancel/canDeliver/canFinish`） |
| POST | `/orders/{id}/pay` | 🔐 | 支付（`payType` 1 支付宝 / 2 微信 / 3 银行卡；重复支付幂等；已关闭/已取消返回 4002） |
| PUT | `/orders/{id}/cancel` | 🔐 | 取消（回滚库存） |
| PUT | `/orders/{id}/finish` | 🔐 | 确认收货 |
| PUT | `/orders/{id}/deliver` | 🛡 `order:info:deliver` | 发货（管理端） |

> 超过 30 分钟未支付的订单由**延迟消息 + 兜底扫描**自动关闭（状态 60），并回补库存；
> 详见 [phase-5-message-chat.md](phase-5-message-chat.md#三支付与超时关单)。

## 在线客服（REST）

| 方法 | 路径 | 权限 | 说明 |
|---|---|---|---|
| POST | `/chat/conversations` | 🔐 | 打开我的会话（有进行中的直接返回，可重复调用） |
| GET | `/chat/conversations/my/messages?conversationId=&beforeId=&size=` | 🔐 | 我的会话历史（主键游标向前翻页，返回正序） |
| GET | `/chat/conversations` | 🛡 `chat:session:query` | 会话列表（管理端，按最后活跃时间倒序） |
| GET | `/chat/conversations/{id}/messages` | 🛡 `chat:session:query` | 任意会话历史（管理端） |
| PUT | `/chat/conversations/{id}/close` | 🛡 `chat:session:handle` | 结束会话（幂等，写一条系统消息） |

## 在线客服（WebSocket）

- 地址：`ws://<host>:8090/ws/chat?token=<accessToken>`（非浏览器客户端也可用 `Authorization: Bearer`）
- 独立端口，与业务 HTTP（8080）隔离
- 握手阶段鉴权：令牌非法或已登出 → HTTP **401**，连接不会建立
- 帧结构（上下行同一个 JSON，靠 `type` 区分）：

```jsonc
// 客户端发送
{"type":"CHAT","content":"在吗？","clientMsgId":"c-1"}                  // 用户：conversationId 可省略
{"type":"CHAT","conversationId":"123","content":"在的","clientMsgId":"a-1"} // 客服：必填
{"type":"PING"}                                                          // 心跳（服务端 300s 空闲断开）
{"type":"READ","conversationId":"123"}                                   // 已读回执

// 服务端下发
{"type":"ACK","messageId":"...","clientMsgId":"c-1","message":{...}}     // 发送回执
{"type":"CHAT","conversationId":"123","message":{...}}                   // 收到对方消息
{"type":"NOTIFY","conversationId":"123","message":{...},"content":"有新的客户咨询"}
{"type":"SYSTEM","content":"客服已就绪，请描述您的问题"}
{"type":"ERROR","content":"客服会话已结束，无法继续发送"}
{"type":"PONG"}
```

业务错误只回 `ERROR` 帧，**不断开连接**；对方不在线时消息照常落库并回 `ACK`，
离线消息由下次连接后的历史接口补齐。
