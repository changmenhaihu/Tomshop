# TomShop

前后端分离 B2C 电商单体后端。

> **当前进度：阶段 0、1、2、3、4、5 已完成。** 阶段详情见 [docs/](docs/README.md)，接口清单见 [docs/api.md](docs/api.md)。

技术栈：Spring Boot 3.3.5 + MyBatis-Plus 3.5.9 + MySQL 8 + Redis + Sa-Token（双 JWT）
+ Caffeine/Redisson（多级缓存）+ RocketMQ（延迟消息）+ Netty（在线客服）。
按阶段增量交付，每个阶段结束时项目都能独立启动、独立验证。

---

## 一、技术栈

| 分类 | 选型 | 版本 | 引入阶段 |
|---|---|---|---|
| 语言 / 运行时 | Java（编译级别 `release=17`） | 17 | 0 |
| 框架 | Spring Boot | 3.3.5 | 0 |
| ORM | MyBatis-Plus | 3.5.9 | 0 |
| 数据库 | MySQL + HikariCP | 8.x | 0 |
| 缓存 | Redis（Lettuce）+ Caffeine + Redisson | 3.x / 3.1.8 / 3.34.1 | 0 / 4 / 4 |
| 安全 | Sa-Token + 双 JWT + BCrypt | 1.46.0 | 3 |
| 消息 | RocketMQ（rocketmq-spring-boot-starter） | 2.3.3 | 5 |
| 网络 | Netty | 4.1.x | 5 |
| 文档 | Knife4j（OpenAPI 3） | 4.5.0 + springdoc 2.6.0 | 0 |
| 代码工具 | Lombok / MapStruct / Commons / Jackson | — | 0 |

**依赖引入策略**：按阶段增量引入。阶段 0 不引入 Sa-Token / Redisson / RocketMQ / Netty ——
这些 starter 一进 POM 就会触发自动装配并尝试连接中间件，会让「项目可正常启动」
这条验收标准与中间件可用性耦合。

**安全框架**：原计划的 Shiro 已弃用，改用 Sa-Token（选型理由见
[phase-3-auth.md](docs/phase-3-auth.md#一为什么是-sa-token)）。Spring Boot 3 必须用
`sa-token-spring-boot3-starter`。

---

## 二、环境要求

| 项 | 要求 | 本机实况 |
|---|---|---|
| JDK | 17+ | `G:/develop/jdk`（Temurin 21.0.11）；PATH 上的 `java` 是 JDK 18，构建时须显式指定 `JAVA_HOME` |
| Maven | 3.8+ | `G:/develop/apache-maven-3.9.16`，本地仓库 `G:/maven-repo` |
| MySQL | 8.0+ | 已建库 `tomshop`（8.0.44），root 密码走 `MYSQL_PASSWORD` 环境变量（`application-dev.yml` 带开发默认值） |
| Redis | 5.0+ | 默认 `localhost:6379`，无密码（Redis 5 的兼容处理见 [troubleshooting.md](docs/troubleshooting.md#31-redis-5-不支持-keepttl登录返回-5000)） |

### 2.1 初始化数据库（仅全新环境执行一次）

```bash
MYSQL="C:/Program Files/MySQL/MySQL Server 8.0/bin/mysql.exe"
# 建库 + 建表（16 张）
"$MYSQL" -h 127.0.0.1 -u root -p --default-character-set=utf8mb4 < src/main/resources/db/schema.sql
# 初始化数据（角色 / 菜单 / 权限 / 分类 / 商品 / 演示用户与订单）
"$MYSQL" -h 127.0.0.1 -u root -p --default-character-set=utf8mb4 tomshop < src/main/resources/db/data.sql
```

本机没装 mysql 命令行客户端时，用同目录下的 Python 脚本导入（依赖 `pymysql`、`sqlparse`）：

```bash
python scripts/seed_data.py -p <MySQL密码>              # 真正落库
python scripts/seed_data.py -p <MySQL密码> --check-only # 只校验语法，跑完回滚
```

导入成功会打印 `SPU 25 / SKU 48 / 用户 6 / 订单 13`。

> ⚠️ `schema.sql` 以 `DROP TABLE` 开头，**只能用于全新环境**；已有数据的库走
> `db/migration/` 增量脚本，详见
> [phase-1-database.md](docs/phase-1-database.md#四迁移脚本规范)。
>
> `data.sql` 开头是按依赖顺序的 `DELETE`，**可以重复执行**（跑两遍数据不会翻倍），
> 但它会清空商品、订单、购物车、客服这几张业务表 —— 只想补商品数据时，先备份再执行。

### 2.2 构建与启动

```bash
# 显式指定 JDK 21，避免误用 PATH 上的 JDK 18
export JAVA_HOME="G:/develop/jdk"

mvn -q clean compile          # 编译
mvn -q test                   # 测试（80 个用例，需 MySQL + Redis 可用）
mvn spring-boot:run           # 启动（dev 环境）
```

启动后：

| 地址 | 说明 |
|---|---|
| `http://localhost:8080/api/v1/health` | 业务探活（应用信息 + MySQL/Redis 实时状态） |
| `http://localhost:8080/actuator/health` | Actuator 标准探活，供容器探针使用 |
| `http://localhost:8080/doc.html` | Knife4j 接口文档 |
| `ws://localhost:8090/ws/chat?token=<accessToken>` | 在线客服 WebSocket（独立端口，可用 `CHAT_WS_PORT` 覆盖） |

**登录账号（仅开发环境）**：

| 账号 | 密码 | 角色 / 预置数据 |
|---|---|---|
| `admin` | `admin123` | 超级管理员，拥有全部菜单与权限点 |
| `lihao` | `123456` | 普通用户，2 个收货地址、4 条购物车、5 个不同状态的订单、1 条进行中客服会话 |
| `chenyu` / `wangzhe` / `zhaomin` / `sunqi` | `123456` | 普通用户，为后台订单列表与客服队列提供样本 |

> 上线前必须删除这些账号或改密。

```bash
# 登录 → 拿令牌 → 访问受保护接口
curl -s -X POST http://localhost:8080/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'
curl -s http://localhost:8080/api/v1/auth/me -H "Authorization: Bearer <accessToken>"
```

### 2.3 RocketMQ（可选，用于订单超时延迟关单）

不装也能跑：未配置 `rocketmq.name-server` 时所有 MQ Bean 不创建，30 分钟关单由
`OrderTimeoutScheduler` 每分钟兜底扫描完成。要演示延迟消息，用 `deploy/` 里的 compose 起来：

```bash
cd deploy
docker compose up -d          # NameServer 9876 / Broker 10911 / 控制台 8180
docker logs -f tomshop-rmqbroker   # 等到 “boot success ... name server is rmqnamesrv:9876”
```

然后带两个环境变量启动后端：

| 变量 | 值 | 作用 |
|---|---|---|
| `ROCKETMQ_NAME_SERVER` | `127.0.0.1:9876` | 启用生产者与消费者 |
| `ROCKETMQ_PRODUCER_GROUP` | 默认 `tomshop-order-timeout-producer` | 不配也行，`application.yml` 有默认值 |

```powershell
$env:ROCKETMQ_NAME_SERVER="127.0.0.1:9876"
mvn spring-boot:run
```

下单后日志会打印 `[超时消息] 发送成功 orderNo=…, delayLevel=15`（level 15 = 30 分钟），
到点由 `ConsumeMessageThread_tomshop-order-timeout-consumer_1` 触发关单。
想快速验证可以把 `TOMSHOP_MQ_TIMEOUT_MINUTES` 设成 `1`，一分钟就能看到订单变 `60 已关闭`。

### 2.4 前端（Vue 3）

前端工程两份等价来源：仓库内 `web/`（随仓库分发），或本地同级目录 `../tomshop-web`
（脚本默认使用后者，若不存在会自动回退到 `web/`）。独立安装与启动：

```bash
cd web             # 或 ../tomshop-web
npm install
npm run dev        # http://localhost:5173，/api 与 /ws 已代理到后端
```

技术栈为 Vite 6 + Vue 3.5 + TypeScript + Element Plus + Pinia + Vue Router，
覆盖商城端（商品 / 购物车 / 下单 / 订单 / 地址 / 在线客服）与管理端
（商品 / 分类 / 订单 / 客服工作台 / 用户 / 角色 / 菜单 / 权限点）。
菜单由后端 `/auth/routes` 驱动，按钮权限通过 `v-perm` 指令按权限点显隐。
详见 [web/README.md](web/README.md)。

### 2.5 一键启停脚本

`start-dev.bat` / `stop-dev.bat`（双击即可，也可在 cmd 里带参数运行）按依赖顺序拉起
后端与前端，每一步都等到端口或健康检查通过才继续，日志落在 `logs\`。

```bat
start-dev.bat                       :: 后端 8080 + 前端 5173
start-dev.bat -WithMq               :: 额外拉起 RocketMQ（9876 / 10911 / 8180）
start-dev.bat -NoFrontend           :: 只起后端
start-dev.bat -WithMq -MqTimeoutMinutes 1   :: 1 分钟超时关单，便于演示

stop-dev.bat                        :: 停后端 + 前端 + RocketMQ
stop-dev.bat -KeepMq                :: 保留 MQ 容器（下次启动更快）
```

脚本会自动探测 JDK 与 Maven（本机为 `G:\projects\develop\jdk`、
`G:\projects\develop\apache-maven-3.9.16\bin\mvn.cmd`，找不到时再试 `JAVA_HOME` 与
`mvn` 命令）；MySQL 与 Redis 视为常驻服务，只检查端口不启动。

几个它替你做掉的判断：

- **8090 被占**：客服 WebSocket 绑不上时 Spring Boot 会直接退出，脚本先探测一次；
  被占（例如 Clash 系代理的 8090 混合端口）就以 `TOMSHOP_CHAT_ENABLED=false` 启动，
  商城功能不受影响，只有在线客服不可用，并在结尾明确提示。
- **后端起不来**：健康检查与进程存活双判，进程退出会立刻报错并指向日志，不会干等 4 分钟。
- **Docker 没开**：`-WithMq` 会先 `docker info` 探引擎，未启动时直接给结论。

> 改这两个 `.bat` 时请保持 **CRLF 换行 + UTF-8 无 BOM**。只有 LF 换行的批处理会被
> cmd 解析错位，表现为莫名其妙的 `'xxx' is not recognized`。

---

## 三、项目结构

```
Tomshop/
├── pom.xml
├── README.md
├── docs/                    分阶段设计文档 + 接口清单 + 踩坑记录
└── src/main/
    ├── java/com/tom/tomshop/
    │   ├── TomShopApplication.java      启动类（@MapperScan）
    │   ├── common/
    │   │   ├── base/         BaseEntity（审计字段+逻辑删除+乐观锁）、PageQuery
    │   │   ├── constant/     CommonConstants（全局）、AuthConstants / CartConstants / OrderConstants
    │   │   ├── context/      UserContext（当前用户 ThreadLocal，取值来源为 Sa-Token）
    │   │   ├── enums/        业务枚举（订单状态机在 OrderStatusEnum 内闭合）
    │   │   └── result/       Result、ResultCode、PageResult
    │   ├── config/
    │   │   ├── properties/   TomShopProperties（tomshop.* 配置绑定）
    │   │   ├── CorsConfig / JacksonConfig / Knife4jConfig
    │   │   ├── MybatisPlusConfig / MybatisMetaObjectHandler
    │   │   ├── RedisConfig       RedisTemplate 序列化
    │   │   ├── SaTokenConfig     登录校验 + 放行清单 + JWT 模式
    │   │   ├── SaTokenRedisConfig   Redis 5 兼容的会话存储（@Primary）
    │   │   ├── PasswordEncoderConfig  BCrypt
    │   │   ├── UserContextInterceptor 登录态 → UserContext（每个请求前后清理）
    │   │   └── WebMvcConfig      拦截器顺序：SaInterceptor(0) → UserContext(100)
    │   ├── security/
    │   │   ├── StpInterfaceImpl      权限/角色数据源（对接 sys_* 表）
    │   │   ├── RefreshTokenManager   refresh token 签发、一次性消费、批量吊销
    │   │   └── RedisCompatibleSaTokenDao
    │   ├── controller/   → service/ → mapper/
    │   │     认证 AuthController / 商品 SpuController / 分类 CategoryController
    │   │     购物车 CartController / 订单 OrderController / 客服 ChatController / 健康 HealthController
    │   ├── mq/           订单超时：Producer / Consumer / 兜底扫描 Scheduler / 延迟级别映射
    │   ├── chat/         在线客服（Netty）：ChatServer、握手鉴权、WebSocket 处理器、连接注册表
    │   ├── cache/        多级缓存（阶段 4）：MultiLevelCache、CacheKeys、缓存策略
    │   ├── dto/  vo/  convert/   MapStruct 转换器
    │   ├── exception/    BusinessException、GlobalExceptionHandler
    │   └── utils/        JsonUtils、PageUtils、OrderNoGenerator
    └── resources/
        ├── application.yml + application-dev.yml
        ├── logback-spring.xml
        ├── mapper/     自定义 ResultMap XML
        └── db/
            ├── schema.sql    建库 + 16 张表（DROP TABLE 重建，仅新环境用）
            ├── data.sql      种子数据：5 大类 11 子类 / 25 SPU 48 SKU / 6 用户 / 13 订单（DELETE 后可重复执行）
            └── migration/    增量迁移脚本（已有数据的库用这个）
```

**分层纪律**（全项目强制）：

1. `Controller` 只做「接参 → 校验 → 转发 → 包装返回值」。不注入 Mapper、不写业务分支、不加事务注解。
2. 业务逻辑全部在 `Service`，`ServiceImpl` 不出现 `HttpServletRequest`、`Result` 等 Web 类型。
3. 对外只返回 `VO`，绝不返回 `Entity` —— 后者会泄露表结构、逻辑删除标记与乐观锁版本号。
4. `Entity ↔ DTO ↔ VO` 的转换一律由 MapStruct 转换器承担，禁止手写逐字段 `set`。
5. Service 方法**显式接收 `userId`**，不在内部读 ThreadLocal：后者在异步线程、定时任务里会拿到 null。

---

## 四、编码约定

| 约束 | 说明 |
|---|---|
| 常量唯一来源 | 全局常量放 `CommonConstants`，模块常量放同包独立常量类。禁止在多处重复定义同一语义的值 |
| 禁止魔法值 | 状态、类型、标记一律用枚举或常量 |
| 排序字段 | `PageQuery.sortField` 拼入 `ORDER BY` 前**必须**经 `resolveSortField(白名单...)` 校验 |
| 敏感配置 | 密码、密钥走环境变量（`${ENV:default}`），不硬编码 |
| 日志 | 用 `@Slf4j`，占位符 `{}` 而非字符串拼接；异常日志带 uri + method |
| 参数校验 | Controller 入参一律 `@Validated` / `@Valid` |
| 日期格式 | 统一走 `CommonConstants` 中的 pattern 常量，禁止各处硬编码 |
| ID 与计数 | ID 一律包装类型 `Long`（序列化为字符串），计数一律基本类型 `long` |
| 响应与异常 | 统一 `Result<T>`；401/403 同时映射 HTTP 状态，其余业务码 HTTP 保持 200 |

---

## 五、开发进度

| 阶段 | 内容 | 状态 | 文档 |
|---|---|---|---|
| **0** | 项目初始化与基础骨架 | ✅ 已完成 | [phase-0-init.md](docs/phase-0-init.md) |
| **1** | 数据库设计与基础实体层 | ✅ 已完成 | [phase-1-database.md](docs/phase-1-database.md) |
| — | 重构：菜单 / 权限解耦 + `perm_id` 列名统一 | ✅ 已完成 | [phase-1-database.md](docs/phase-1-database.md#五阶段-1-后重构菜单与权限解耦2026-10-13) |
| **2** | 核心业务模块（商品 / 购物车 / 订单） | ✅ 已完成 | [phase-2-business.md](docs/phase-2-business.md) |
| **3** | 权限安全体系（Sa-Token + Redis + 双 JWT + 动态路由） | ✅ 已完成 | [phase-3-auth.md](docs/phase-3-auth.md) |
| **4** | 多级缓存与性能优化 | ✅ 已完成 | [phase-4-cache.md](docs/phase-4-cache.md) |
| **5** | 并发、消息与在线客服 | ✅ 已完成 | [phase-5-message-chat.md](docs/phase-5-message-chat.md) |
| — | 前后端分离：Vue 3 前端 + 地址 / 系统管理 / 管理端订单接口 | ✅ 已完成 | [tomshop-web/README.md](../tomshop-web/README.md) |
| 6 | 效率提升、文档与收尾 | ⏳ | — |

### 阶段 4 交付摘要

- **多级缓存**：Caffeine(L1) → Redis(L2) → MySQL，覆盖分类树、分类父子映射、商品详情；
- **三防**：空值缓存防穿透、Redisson 锁双击穿、TTL ±10% 抖动防雪崩；
- **一致性**：事务提交后删除 + 500ms 延迟二次删除 + pub/sub 清理各实例 L1；
- **索引**：6 条复合索引覆盖高频「过滤 + 排序」，EXPLAIN 验证无 filesort；
- **测试**：`CacheIntegrationTest` 7 个用例；全项目 51 个用例通过。

### 阶段 5 交付摘要

- **支付**：`POST /orders/{id}/pay`，条件更新保证「支付与超时关单只有一方成功」，重复支付幂等；
- **超时关单**：下单后 30 分钟的 RocketMQ 延迟消息（事务提交后发送）+ 每分钟兜底扫描，
  两者共用同一个幂等关单方法（状态 10 → 60，库存只回补一次）；
- **在线客服**：Netty WebSocket（独立端口 8090）与 REST 共用 `ChatService`；
  握手前鉴权（401）、`client_msg_id` 幂等、会话认领、已读与未读数、断线重连拉历史；
- **数据库**：`order_info.close_time` + 1 条索引，新增 `chat_conversation` / `chat_message`，
  菜单「客服管理」与权限点 `chat:session:query` / `chat:session:handle`；
- **测试**：`OrderLifecycleIntegrationTest` 8 个 + `ChatIntegrationTest` 5 个；全项目 80 个用例通过。

### 阶段 3 交付摘要

- **认证**：登录 / 注册 / 刷新 / 登出 / 当前用户 / 动态路由 6 个接口；
- **双令牌**：access token 2 小时（JWT + Redis 会话，可登出），refresh token 7 天（一次性轮换，复用即拒绝）；
- **权限**：`StpInterface` 对接 `sys_role_permission` / `sys_role_menu`，商品、分类写接口与订单发货已挂权限点；
- **路由**：`GET /auth/routes` 返回 vue-router 结构的路由树（目录 → `Layout` + `redirect`，路由名 PascalCase）；
- **匿名边界**：仅放行商品 / 分类的 **GET**，同路径写操作仍需登录 + 权限；
- **测试**：`AuthIntegrationTest` 15 个用例；全项目 44 个用例通过。

### 技术风险（已部分验证）

- **RocketMQ × Spring Boot 3**：已实测 `rocketmq-spring-boot-starter 2.3.3`。
  该版本 jar 同时包含 `spring.factories` 与 Boot 3 的 `AutoConfiguration.imports`，
  在 Spring Boot 3.3.5 下自动装配可被识别；未配置 `rocketmq.name-server` 时
  所有 RocketMQ Bean 跳过创建（启动日志有明确 warn），因此**引入依赖不会耦合中间件可用性**。
- **延迟消息的可靠性**：延迟消息只当触发器，正确性由「数据库状态 + 条件更新 + 兜底扫描」保证；
  本机没有 broker，因此阶段 5 的测试覆盖的是关单逻辑本身与扫描兜底，消息收发需在有 broker
  的环境验证（`ROCKETMQ_NAME_SERVER=127.0.0.1:9876` 即可开启）。
- **Netty 4.1.113**：离线仓库只有此版本，POM 用 `<netty.version>` 对齐；
  客服服务端口独立（默认 8090），与业务 HTTP 互不影响。

---

## 六、文档导航

| 文档 | 内容 |
|---|---|
| [docs/README.md](docs/README.md) | 文档索引 |
| [docs/phase-0-init.md](docs/phase-0-init.md) | 阶段 0：骨架、统一响应、异常、配置、探活 |
| [docs/phase-1-database.md](docs/phase-1-database.md) | 阶段 1：库表设计、实体层、CRUD 切片、迁移规范、菜单/权限解耦 |
| [docs/phase-2-business.md](docs/phase-2-business.md) | 阶段 2：商品 / 购物车 / 订单、库存与 upsert、状态机 |
| [docs/phase-3-auth.md](docs/phase-3-auth.md) | 阶段 3：Sa-Token、双 JWT、权限点、动态路由、鉴权测试 |
| [docs/phase-4-cache.md](docs/phase-4-cache.md) | 阶段 4：多级缓存、三防、一致性、索引与 EXPLAIN |
| [docs/phase-5-message-chat.md](docs/phase-5-message-chat.md) | 阶段 5：支付与超时关单、RocketMQ、Netty 在线客服 |
| [docs/api.md](docs/api.md) | 接口总览 |
| [docs/troubleshooting.md](docs/troubleshooting.md) | 跨阶段踩坑记录 |
