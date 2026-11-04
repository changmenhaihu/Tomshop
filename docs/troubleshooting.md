# 踩坑记录（跨阶段）

按「现象 → 根因 → 处理」记录，便于同类问题快速定位。

## 一、构建环境

### 1.1 `该文件具有错误的版本 69.0，应为 65.0`

- **现象**：`mvn test-compile` 报某个 `target/classes` 下的类「版本 69.0，应为 65.0」，
  同时主源码编译又提示 `Nothing to compile - all classes are up to date`。
- **根因**：`target/classes` 里残留了由 **JDK 25**（major 69）编译的 class 文件，
  而 Maven 的增量编译只比较时间戳，不会重新生成它们；JDK 21 的 javac 读不了更高版本的 class。
- **处理**：`mvn clean` 后重新编译。**不要**在报这类版本错误时反复改 POM。
- **预防**：执行构建前显式 `export JAVA_HOME="G:/develop/jdk"`（PATH 上的 `java` 是 JDK 18，
  IDE 内置 JRE 可能是更新的版本）。
- **注意**：IDE 开启自动构建时，会在两次 Maven 运行之间把 `target/classes`、`target/test-classes`
  用 IDE 自带的高版本 JDK 重写一遍。此时即使源码没变，下一次 `mvn test` 也会报版本 69.0。
  命令行验证请始终使用 `mvn clean test`，不要依赖增量编译。

### 1.2 MapStruct 的 `Unmapped target property` 警告

- 属于提示性警告，常用于发现 `children` 等需要手工组装的字段；确认无需映射即可忽略。

## 二、依赖与版本

### 2.1 MyBatis-Plus 3.5.9 拆包

自 3.5.9 起 jsqlparser 被移出核心包改为可选依赖：

| 类 | 所在包 |
|---|---|
| `PaginationInnerInterceptor`（分页） | `mybatis-plus-jsqlparser`（需显式引入） |
| `BlockAttackInnerInterceptor`（防全表更新） | `mybatis-plus-jsqlparser`（需显式引入） |
| `OptimisticLockerInnerInterceptor` | 核心包，仍然可用 |

- **症状**：编译期「找不到符号」，且**只报分页与防全表更新**，乐观锁正常 ——
  这个「报一半」的现象很容易被误判为依赖版本写错。
- **处理**：POM 已显式引入 `mybatis-plus-jsqlparser` 适配包。

### 2.2 Knife4j × Spring Boot 3.3

knife4j 4.5.0 传递的 springdoc 2.3.0 面向 Spring Boot 3.2。已在 POM 中显式提升到 2.6.0。
实测 `/doc.html`、`/v3/api-docs` 返回 200。

### 2.3 离线仓库导致的版本回退（阶段 4）

- **现象**：`mvn -o` 解析 Caffeine 3.1.8 / Redisson 3.34.1 / netty-resolver-dns 4.1.114 /
  rxjava 3.1.9 失败，联网报 `SSL peer shut down incorrectly`。
- **根因**：本机 `G:/maven-repo` 里只有部分版本，且当前无外网。
- **处理**：退到仓库中实际存在的版本 —— Caffeine 2.9.3、Redisson 3.31.0；
  POM 显式声明 `<netty.version>4.1.113.Final</netty.version>`，
  并把 Redisson 传递的 `rxjava` 排除后显式声明 3.1.8。
- **影响**：仅版本号差异，本项目用到的 API 一致；联网后删除这些覆盖即可。

### 2.4 Sa-Token 的 `sa-token-redis-jackson` 是空壳

- `sa-token-redis-jackson-1.46.0.jar` 只是聚合器，实际实现（`SaTokenDaoForRedisTemplate`）
  在 `sa-token-redis-template` 中，经 `AutoConfiguration.imports` 装配。
- 需要调整 DAO 时，继承 `SaTokenDaoForRedisTemplate` 并用 `@Primary` 抢占注入点即可。

### 2.5 RocketMQ 的 `name-server` 不能写成空字符串（阶段 5）

- **现象**：只引入 `rocketmq-spring-boot-starter` 后应用启动失败，消费者容器连一个空地址。
- **根因**：写成 `rocketmq.name-server: ${ROCKETMQ_NAME_SERVER:}` 时，**空字符串也算「属性已配置」**，
  `RocketMQAutoConfiguration` 不会跳过 Bean 创建，消费者容器拿着空地址去连。
  只有「属性完全不存在」才会走「all rocketmq beans creation are skipped」这条分支。
- **处理**：`application.yml` 里**不声明**该键，靠环境变量松散绑定
  （`ROCKETMQ_NAME_SERVER=127.0.0.1:9876` → `rocketmq.name-server`）在需要时启用。
  测试环境再显式设 `tomshop.mq.enabled=false`，不发延迟消息。

### 2.6 Netty `WebSocketServerProtocolHandler` 匹配不上带查询串的 URI（阶段 5）

- **现象**：客服 WebSocket 握手一直无响应，客户端等到超时（服务端没有任何异常日志）；
  用非法令牌连接却能正常收到 401 —— 说明请求确实到达了鉴权处理器。
- **根因**：`WebSocketServerProtocolHandler(String path, ...)` 默认 `checkStartsWith=false`，
  比对的是**原始请求 URI**。握手请求是 `/ws/chat?token=<jwt>`，与配置的 `/ws/chat` 永不相等，
  于是 Netty 既不握手也不报错，只是把请求继续往后传，最后无人应答。
- **处理**：改用 `WebSocketServerProtocolConfig` 并开启 `checkStartsWith(true)` ——
  前缀匹配后还要求下一个字符是 `/` 或 `?`，因此 `/ws/chatX` 不会误命中。
- **排查技巧**：握手超时先看服务端有没有 `HandshakeComplete` 相关日志；
  若鉴权日志出现、握手日志没有，基本就是路径匹配问题。

### 2.7 Simple 模式下 Token-Session 是懒创建的（阶段 5）

- **现象**：`StpUtil.getStpLogic().getTokenSessionByToken(token, false)` 在刚登录后返回 `null`，
  拿它当「会话是否失效」的判据会把所有合法连接拒绝掉。
- **根因**：`StpLogicJwtForSimple` 只把令牌签成 JWT，登录态仍由服务端维护；
  Token-Session 只有被显式访问（`isCreate=true`）才创建。
- **处理**：用 `StpUtil.getLoginIdByToken(token)` 判断 —— 它读的是 Redis 里的
  `satoken:login:token:<token> → loginId` 映射，登出/踢下线时映射被删除，返回值立刻变为 `null`，
  这正是「令牌是否仍然有效」的正解。

## 三、中间件

### 3.1 Redis 5 不支持 `KEEPTTL`，登录返回 5000

- **现象**：密码正确却返回 `code: 5000 系统繁忙`，日志里有
  `RedisCommandExecutionException: ERR syntax error`。
- **根因**：`SaTokenDaoForRedisTemplate.setStringAndKeepTTL` 使用 `SET ... KEEPTTL`，
  该语法是 **Redis 6.0** 才引入的；本机是 Redis 5.0.14（Windows 版长期停在 5.x）。
- **处理**：`RedisCompatibleSaTokenDao` 改为「先 `TTL` 再 `SET EX`」，注册为 `@Primary SaTokenDao`。
  语义等价（读改写非原子，但会话值本就是后写覆盖前写，TTL 只会略微提前）。
- **升级路径**：Redis 升到 6.0+ 后，删除 `SaTokenRedisConfig` 与 `RedisCompatibleSaTokenDao` 即可。

### 3.2 JDBC `characterEncoding=utf8mb4` 非法

- MySQL Connector/J 的 `characterEncoding` 只认 **Java 字符集名**，应写 `UTF-8`
  （Connector/J 8.x 会自动映射到 utf8mb4）；写 `utf8mb4` 会抛
  `Unsupported character encoding 'utf8mb4'`，进而 `CannotGetJdbcConnectionException`。
- `utf8mb4` 是 mysql 客户端/服务器端的叫法，不是 JDBC 参数合法值。

### 3.3 测试中 Netty 端口冲突

- **现象**：跑全量测试时，第二个测试类的 Spring 上下文启动失败，报端口 8090 已被占用。
- **根因**：`@AutoConfigureMockMvc` 与不带 MockMvc 的测试会创建**不同的** Spring 上下文，
  每个上下文都会启动一个 `ChatServer`；`ChatServer` 监听 `ApplicationReadyEvent`，
  不会随第一个上下文结束而释放端口。
- **处理**：`src/test/resources/application.properties` 设 `tomshop.chat.port=0`（系统分配），
  测试从 `ChatServer#getBoundPort()` 读真实端口。

## 四、数据

### 4.1 对已有库执行了 `schema.sql`

`schema.sql` / `data.sql` 以 `DROP TABLE` 开头，是全量重建脚本。已有真实数据的库执行它们会清空业务数据。
已有库一律使用 `db/migration/` 下的增量脚本。

### 4.2 逻辑删除行占用唯一键

`@TableLogic` 只影响 MyBatis-Plus 生成的条件；`uk_user_sku(user_id, sku_id)` 不含 `deleted`，
被逻辑删除的购物车条目仍占用唯一键。加购必须用 `INSERT ... ON DUPLICATE KEY UPDATE`，
不能「先查后插」。详见 [phase-2-business.md](phase-2-business.md#34-加购的-upsert为什么不能先查后插)。

## 五、安全

### 5.1 JWT 密钥默认值

`sa-token.jwt-secret-key` 的默认值仅供开发。生产必须通过环境变量 `SA_JWT_SECRET` 覆盖；
密钥短于 32 字节时 HS256 签名会直接报错。

### 5.2 种子管理员密码

`admin / admin123` 仅用于开发环境联调，上线前必须修改（或删除该账号）。
