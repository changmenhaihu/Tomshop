# TomShop Web

TomShop 电商系统的 **Vue 3 前端**（前后端分离），对接同级目录下的后端工程
`../Tomshop`（Spring Boot，HTTP 8080 / 客服 WebSocket 8090）。

> 前端不做任何真正的鉴权判断：按钮隐藏只是体验优化，**权限校验一律以后端为准**。

---

## 一、技术栈

| 分类 | 选型 | 版本 |
|---|---|---|
| 构建 | Vite | 6.0 |
| 框架 | Vue 3（`<script setup>`）+ TypeScript | 3.5 |
| UI | Element Plus + @element-plus/icons-vue | 2.9 / 2.3 |
| 状态 | Pinia | 2.3 |
| 路由 | Vue Router | 4.5 |
| 请求 | Axios | 1.7 |

---

## 二、启动

```bash
# 1. 先启动后端（8080 + 8090），见 ../Tomshop/README.md
# 2. 安装依赖（仅首次）
npm install

# 3. 开发模式（默认 http://localhost:5173）
npm run dev

# 类型检查 / 生产构建 / 本地预览
npm run type-check
npm run build
npm run preview
```

开发环境通过 Vite 代理转发，**不需要配置 CORS**：

| 前端路径 | 代理目标 | 说明 |
|---|---|---|
| `/api` | `http://127.0.0.1:8080` | 后端统一前缀 `/api/v1` |
| `/ws` | `ws://127.0.0.1:8090`（`ws: true`） | 在线客服 WebSocket |

生产环境变量在 `.env.production` 中配置（`VITE_API_BASE`、`VITE_WS_URL`），
部署时由 Nginx 反向代理 `/api` 与 `/ws` 到后端即可。

**演示账号**（均来自 `../Tomshop/src/main/resources/db/data.sql`，仅供本地开发）：

| 账号 | 密码 | 说明 |
|---|---|---|
| `admin` | `admin123` | 超级管理员，拥有全部菜单与权限点 |
| `lihao` | `123456` | 普通用户，预置 2 个收货地址、4 条购物车、5 个不同状态的订单、1 条进行中客服会话 |
| `chenyu` / `wangzhe` / `zhaomin` / `sunqi` | `123456` | 普通用户，用于撑起后台订单列表与客服队列 |

登录页底部有两个「一键填充」按钮，点一下就把上面的账号密码填进表单，不用手敲。

---

## 三、目录结构

```
tomshop-web/
├── index.html
├── public/img/products/    25 个 SPU 的商品图（主图 + 细节特写，WebP）
├── vite.config.ts          alias @ / 端口 5173 / 代理
├── tsconfig.json  env.d.ts
├── .env.development  .env.production
└── src/
    ├── main.ts             Element Plus(zhCn) + 全量图标 + Pinia + Router + v-perm
    ├── api/                request.ts（拦截器 / 令牌刷新排队）+ 各业务模块
    ├── stores/             user（登录态 / 权限）、permission（动态路由）、cart（角标）
    ├── router/
    │   ├── routes.ts       静态路由（前台、登录、后台壳、404）
    │   ├── dynamic.ts      后端菜单 → import.meta.glob 组件 → addRoute
    │   └── guard.ts        登录守卫 + 动态路由加载
    ├── directives/         v-perm（无权限则移除节点）
    ├── layouts/            FrontLayout（商城）、AdminLayout（后台）
    ├── components/         Pagination、ProductCard（前台商品卡）、AdminMenuItem、AddressDialog
    ├── composables/        useChatSocket（心跳 / 指数退避重连）
    ├── utils/              auth、format、icons
    ├── types/              全部接口数据类型
    └── views/
        ├── login/
        ├── front/          首页 / 商品详情 / 购物车 / 确认订单 / 订单列表·详情 / 地址 / 客服
        ├── dashboard/
        ├── product/        spu / category
        ├── order/list/     全站订单 + 详情 + 发货
        ├── chat/list/      客服工作台
        ├── system/         user / role / menu / permission
        └── error/          404 / missing（后端菜单指向的组件不存在时兜底）
```

---

## 四、关键设计

### 4.1 登录态与令牌

- access token 存 `localStorage`（`tomshop_access_token`），refresh token 同理；
- 请求拦截器自动加 `Authorization: Bearer <token>`；
- **响应 401 自动刷新**：同一时刻多个请求 401 时只让第一个去刷新，其余排队等待，
  刷新成功后重放原请求；刷新失败清空令牌并跳转 `/login?redirect=<当前地址>`；
- 响应拦截器统一剥掉 `Result{code,message,data}` 外壳，`code !== 200` 视为失败并提示。

### 4.2 动态路由（后端驱动菜单）

1. 登录后守卫发现「已登录但菜单未加载」，依次请求 `/auth/me`、`/auth/routes`；
2. `routes` 是后端返回的树：目录 `component = Layout`，叶子是相对 `src/views` 的组件路径
   （如 `system/user/index`）；
3. `import.meta.glob('../views/**/*.vue')` 按路径找到组件，找不到时回退 `error/missing.vue`；
4. **目录节点被拍平**，只把叶子注册到 `AdminRoot` 下——路由本身已经挂在 `AdminLayout`
   里再嵌 `Layout` 会出现两层侧边栏；
5. 退出登录时 `resetDynamicRoutes()` 移除已注册路由，避免切换账号后残留旧菜单。

### 4.3 按钮级权限

```vue
<el-button v-perm="'system:user:add'">新增用户</el-button>
<el-button v-perm="['order:info:query', 'order:info:deliver']">…任一即可</el-button>
```

`v-perm` 读取 `userStore.permissions`，无权限直接移除 DOM 节点。
**它只影响展示**，接口仍由后端 `@SaCheckPermission` 校验。

### 4.4 在线客服

- 地址：`ws(s)://<host>/ws/chat?token=<accessToken>`（开发环境走 Vite 代理）；
- 30s 发送 `PING` 心跳；断线后指数退避重连（1s → 2s → … → 30s 封顶）；
- 发送消息先插入本地占位（`id = 0` + `clientMsgId`），收到 `ACK` 后按 `clientMsgId`
  原地替换为服务端消息，避免重复；
- 用户端 `SYSTEM` 帧提示「会话已结束」时禁用输入框；客服端同一套逻辑，另外支持结束会话。

### 4.5 金额与运费

- 金额以「分」为单位在后端流转，前端 `money()` 统一格式化为元；
- 运费规则与后端一致：满 **99** 免运费，否则 **12**；
  购物车来源直接用 `/orders/preview` 服务端计算结果，立即购买在前端本地按同一规则计算。

---

## 五、页面清单

| 端 | 页面 | 路由 | 主要操作 |
|---|---|---|---|
| 商城 | 首页 | `/` | 分类树筛选、关键字/价格/排序、分页、进入详情 |
| 商城 | 商品详情 | `/product/:id` | SKU 选择、加购、立即购买、联系客服 |
| 商城 | 购物车 | `/cart` | 勾选/全选、改量、删除、清理失效、去结算 |
| 商城 | 确认订单 | `/order/confirm` | 选地址/新增地址、支付方式、备注、提交 |
| 商城 | 我的订单 | `/orders` | 状态筛选、订单号搜索、支付、取消、确认收货 |
| 商城 | 订单详情 | `/orders/:id` | 明细、金额、时间线、支付/取消/收货/客服 |
| 商城 | 收货地址 | `/addresses` | 新增/编辑/删除/设为默认 |
| 商城 | 在线客服 | `/chat` | WebSocket 聊天、历史消息、断线重连 |
| 登录 | 登录 / 注册 | `/login` | 双 Tab，登录后按角色跳商城或后台 |
| 后台 | 概览 | `/admin/dashboard` | 商品/订单/会话/用户统计、最近订单 |
| 后台 | 商品管理 | `/admin/product/spu` | 筛选、新增/编辑（含多 SKU）、上下架、删除 |
| 后台 | 分类管理 | `/admin/product/category` | 树表格、新增子分类、编辑、删除 |
| 后台 | 订单管理 | `/admin/order/list` | 全站订单、订单号/用户/状态筛选、详情、发货 |
| 后台 | 客服工作台 | `/admin/chat/list` | 会话列表、未读数、实时聊天、结束会话 |
| 后台 | 用户管理 | `/admin/system/user` | 新增/编辑、状态开关、重置密码、删除 |
| 后台 | 角色管理 | `/admin/system/role` | 新增/编辑、菜单树 + 权限点授权、删除 |
| 后台 | 菜单管理 | `/admin/system/menu` | 树表格、新增目录/菜单、编辑、删除 |
| 后台 | 权限点管理 | `/admin/system/permission` | 筛选、新增/编辑（perms 格式校验）、删除 |

后台菜单由数据库驱动：在「菜单管理」中新增/调整后，重新登录即可看到变化。

---

## 六、演示数据与视觉

### 6.1 商品数据

`../Tomshop/src/main/resources/db/data.sql` 是一份可直接重复执行的种子数据（脚本开头
按依赖顺序 `DELETE`，跑第二遍不会翻倍）。内容是一套「数码商城」的目录：

- 5 个一级分类（手机通讯 / 电脑办公 / 音频穿戴 / 智能家居 / 影音娱乐）+ 11 个二级分类；
- 25 个 SPU、48 个 SKU，都是真实在售的品牌型号（iPhone 15 Pro、MacBook Air M3、
  AirPods Pro 2、Sony WH-1000XM5、戴森 V12……），价格、库存、销量按真实区间给；
- 每个 SPU 带一段 `<h3>` + `<table class="pd-table">` 结构的图文详情，
  详情页的「商品详情」Tab 就是渲染这段 HTML。

导入：

```bash
mysql -h 127.0.0.1 -P 3306 -u root -p tomshop < src/main/resources/db/data.sql
```

### 6.2 商品图

商品图在 `public/img/products/` 下，命名与 `data.sql` 里的 `main_image` 一一对应，
WebP 格式、900×900，25 个主图 + 25 张细节特写（`-detail.webp` 是主图中心裁切），
合计约 1 MB。因为库里只存相对路径 `/img/products/xxx.webp`，
换 CDN 时把图片传上去、改一遍路径即可，不用动代码。

### 6.3 视觉约定

设计令牌集中在 `src/styles/index.css` 的 `:root`，改这一个文件就能换肤：

| 令牌 | 值 | 用途 |
|---|---|---|
| `--tn-bg` | `#f6f5f2` | 暖灰纸面底色，比纯白柔一点 |
| `--tn-ink` | `#1a1c20` | 正文墨色 |
| `--tn-brand` | `#16332b` | 深墨绿，用于导航、页脚、搜索按钮 |
| `--tn-accent` | `#c8391f` | 铁锈红，价格、主按钮、选中态 |
| `--tn-radius` | `4px` | 全局圆角，收得比较紧，不做药丸按钮 |

同一份令牌同时覆盖了 Element Plus 的 `--el-color-primary` 系列，所以后台页面也会跟着变色。
商品卡片统一用 `src/components/ProductCard.vue`（白底 + 1px 边框、hover 微抬 + 按销量出
「热销 / 人气」角标），首页、楼层、「看了又看」都复用它。

---

## 七、约定

- 组件统一 `<script setup lang="ts">`，类型集中在 `src/types/index.ts`；
- 接口返回值经过响应拦截器后**已是业务数据本身**，不再重复解包 `data`；
- 表格 `#default="{ row }"` 的 `row` 被 Element Plus 推断为 `DefaultRow`，
  调用强类型函数时在模板中显式断言（`row as SysUser`）；
- 新增页面：在 `src/views/<模块>/<页面>/index.vue` 建组件，再在「菜单管理」里登记，
  后端 `/auth/routes` 会自动下发。
