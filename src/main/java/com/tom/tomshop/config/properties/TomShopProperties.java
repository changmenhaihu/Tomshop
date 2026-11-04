package com.tom.tomshop.config.properties;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * TomShop 应用自定义配置，统一以 {@code tomshop.*} 为前缀。
 *
 * <p>原则：应用级可调项一律收敛到这里，禁止在代码中硬编码魔法值；
 * 连接串、密钥等敏感项走环境变量，见 {@code application-dev.yml}。
 *
 * @author Tom
 */
@Data
@Component
@ConfigurationProperties(prefix = "tomshop")
public class TomShopProperties {

    /** 应用版本号，健康检查接口对外暴露 */
    private String applicationVersion = "1.0.0-SNAPSHOT";

    /**
     * 跨域配置。
     *
     * <p>接口前缀不在此声明：{@code @RequestMapping} 需要编译期常量，唯一来源是
     * {@code CommonConstants.API_PREFIX}。配置项与常量双写会导致改了一处、另一处静默失效。
     */
    private Cors cors = new Cors();

    /** 认证配置，见 {@code application.yml} 的 {@code tomshop.auth} */
    private Auth auth = new Auth();

    /** 多级缓存配置，见 {@code application.yml} 的 {@code tomshop.cache} */
    private Cache cache = new Cache();

    /** 消息队列配置，见 {@code application.yml} 的 {@code tomshop.mq} */
    private Mq mq = new Mq();

    /** 在线客服 WebSocket 配置，见 {@code application.yml} 的 {@code tomshop.chat} */
    private Chat chat = new Chat();

    /**
     * 跨域配置。
     *
     * <p><b>注意</b>：{@link #allowedOrigins} 使用的是 Spring 的
     * {@code allowedOriginPatterns} 语义而非 {@code allowedOrigins}。原因是浏览器规范禁止
     * 「携带凭证的请求」与「通配符 *」同时成立，直接对 {@code allowedOrigins} 传 {@code *}
     * 且 {@link #allowCredentials} 为 true 会在运行时抛 IllegalArgumentException。
     * 生产环境必须把 allowedOrigins 收敛为真实域名列表。
     */
    @Data
    public static class Cors {

        /** 允许的来源，支持通配模式（如 https://*.tomshop.com） */
        private List<String> allowedOrigins = List.of("*");

        private List<String> allowedMethods =
                List.of("GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS", "HEAD");

        private List<String> allowedHeaders = List.of("*");

        /** 暴露给浏览器 JS 可读的响应头，阶段 3 起需要读取 Authorization 做 Token 续期 */
        private List<String> exposedHeaders = List.of("Authorization", "Content-Disposition");

        private boolean allowCredentials = true;

        /** 预检请求缓存时间（秒），减少 OPTIONS 请求量 */
        private long maxAge = 3600L;
    }

    /**
     * 认证（双令牌）配置。
     *
     * <p><b>access token 的有效期不在这里</b>：它由 {@code sa-token.timeout} 统一管理，
     * 因为 Sa-Token 会话、JWT 签名与续期逻辑都以该值为准。此处再放一份会形成两个事实来源，
     * 改一处另一处静默失效。响应体中的 {@code expiresIn} 直接取自
     * {@code StpUtil.getTokenTimeout()}，同样是运行时真值。
     */
    @Data
    public static class Auth {

        /** refresh token 有效期（秒），默认 7 天 */
        private long refreshTokenTimeout = 604800L;

        /** refresh token 在 Redis 中的键前缀；jti → userId，用于轮换与主动吊销 */
        private String refreshTokenPrefix = "tomshop:auth:refresh:";
    }

    /**
     * 多级缓存配置。
     *
     * <p>{@code key-prefix} 里带 {@code v1}：缓存格式一旦不兼容（字段语义变化），
     * 改前缀即可让整批旧数据自然失效，不需要去 Redis 里扫键删除。
     *
     * <p>{@code enabled=false} 时所有缓存读写直通，用于排障与压测基线对比。
     */
    @Data
    public static class Cache {

        /** 总开关。关闭后 {@code getOrLoad} 直接回源，不做任何缓存写入 */
        private boolean enabled = true;

        /** Redis 键前缀，同时也是缓存代际版本 */
        private String keyPrefix = "tomshop:cache:v1:";

        /** 跨实例失效广播频道 */
        private String invalidationChannel = "tomshop:cache:invalidate";

        /** L1 最大条目数，超出后 Caffeine 按 Window TinyLFU 淘汰 */
        private long localMaximumSize = 10_000L;

        /** 未显式指定策略时的 L1 默认 TTL（秒） */
        private long localTtlSeconds = 120L;

        /** 未显式指定策略时的 L2 默认 TTL（秒） */
        private long remoteTtlSeconds = 600L;

        /** 空值缓存 TTL（秒）。太长会让「刚创建的数据」被误判为不存在，因此取小值 */
        private long nullTtlSeconds = 60L;

        /** L2 TTL 随机抖动比例（0.1 表示 ±10%），用于打散过期时刻 */
        private double ttlJitterRatio = 0.1d;

        /** 事务提交后延迟二次删除的间隔（毫秒）；<=0 关闭 */
        private long delayedEvictMillis = 500L;

        /** 缓存回源抢锁的最长等待（秒） */
        private long lockWaitSeconds = 2L;

        /** 缓存回源锁的租期（秒），到期自动释放，防止进程崩溃留下死锁 */
        private long lockLeaseSeconds = 10L;

        /** Redisson 不可用/Redis 报错后的熔断时长（毫秒），期间跳过 L2 */
        private long remoteRetryBackoffMillis = 5000L;
    }

    /**
     * 消息队列配置（订单超时关单）。
     *
     * <p><b>与 broker 解耦是硬要求</b>：本地/测试环境没有 RocketMQ，应用必须照常启动、
     * 照常下单。因此生产者用 {@code ObjectProvider<RocketMQTemplate>} 软依赖，
     * 取不到就跳过发送；真正的兜底是 {@link #fallbackScanIntervalMs} 的定时扫描。
     * 两条路径都走同一个「条件更新 10→60」的幂等关单逻辑，谁先到谁生效。
     */
    @Data
    public static class Mq {

        /** 是否尝试发送延迟消息。关闭后只靠兜底扫描关单（测试环境用） */
        private boolean enabled = true;

        /** 订单超时关闭的延迟消息主题 */
        private String timeoutTopic = "tomshop-order-timeout";

        /** 超时消息消费组。同名应用多实例部署时会分摊消息，不会重复消费 */
        private String timeoutConsumerGroup = "tomshop-order-timeout-consumer";

        /** 订单支付超时时间（分钟），从下单时刻起算 */
        private int timeoutMinutes = 30;

        /**
         * RocketMQ 延迟级别（1-18）。{@code 0} 表示按 {@link #timeoutMinutes} 自动选取，
         * 且只会选「不早于超时时间」的级别 —— 宁可晚关，不能早关。
         */
        private int delayLevel = 0;

        /** 发送延迟消息的超时时间（毫秒）。发送失败只记日志，不影响下单事务 */
        private long sendTimeoutMillis = 3000L;

        /** 兜底扫描总开关。broker 不可用时靠它关单，生产环境不要关 */
        private boolean fallbackScanEnabled = true;

        /** 兜底扫描首次执行延迟（毫秒），避免启动瞬间与初始化抢资源 */
        private long fallbackScanInitialDelayMs = 60000L;

        /** 兜底扫描间隔（毫秒） */
        private long fallbackScanIntervalMs = 60000L;

        /** 单次扫描最多关闭的订单数，避免一次拉起过多事务 */
        private int fallbackScanBatchSize = 100;
    }

    /**
     * 在线客服 WebSocket 配置。
     *
     * <p><b>为什么用独立端口而不是挂在 8080 上</b>：Sa-Token 的登录校验是 Spring MVC 拦截器，
     * 只对 Tomcat 的 HTTP 请求生效；WebSocket 握手若走同一个容器，鉴权就得在握手阶段
     * 另写一套逻辑，两套规则很容易分叉。独立端口上由 Netty 统一处理握手、鉴权、心跳，
     * 职责边界清晰。代价是部署时要多暴露一个端口。
     *
     * <p>{@code port=0} 表示由操作系统分配空闲端口（测试环境用，避免并行上下文抢同一端口）。
     */
    @Data
    public static class Chat {

        /** 总开关。关闭后不启动 Netty，REST 的历史查询照常可用 */
        private boolean enabled = true;

        /** WebSocket 监听端口；0 = 随机端口 */
        private int port = 8090;

        /** 握手路径，客户端连 {@code ws://host:{port}{path}?token=xxx} */
        private String path = "/ws/chat";

        /** 空闲多久（秒）未收发任何帧就断开，客户端需定期发 PING */
        private int idleSeconds = 300;

        /** 握手 HTTP 请求的最大字节数（含请求头），防止超大请求打爆内存 */
        private int maxHttpContentLength = 8192;

        /** 单条 WebSocket 文本帧的最大长度 */
        private int maxFrameLength = 8192;
    }
}
