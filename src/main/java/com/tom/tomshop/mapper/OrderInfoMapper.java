package com.tom.tomshop.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.tom.tomshop.entity.OrderInfo;
import com.tom.tomshop.vo.OrderDetailVO;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 订单主表 Mapper。
 *
 * <p>一对多关联查询（collection 示例）见 {@code resources/mapper/OrderInfoMapper.xml}。
 *
 * @author Tom
 */
public interface OrderInfoMapper extends BaseMapper<OrderInfo> {

    /**
     * 查询订单详情及其明细列表（collection 示例）。
     *
     * @param orderId 订单 ID
     * @return 含明细列表的订单详情，未命中返回 null
     */
    OrderDetailVO selectOrderDetail(@Param("orderId") Long orderId);

    /**
     * 查询超时未支付的订单 ID（兜底扫描用）。
     *
     * <p>只取 ID 而不是整行：关单是逐单在独立事务里完成的，多带列没有意义，
     * 反而让一次扫描的全表访问量随列数放大。查询走
     * {@code idx_status_create_time (status, create_time)}，不会扫表。
     *
     * @param status   订单状态（传待支付）
     * @param deadline 截止时间，{@code create_time < deadline} 视为超时
     * @param limit    单批最大条数
     * @return 超时订单 ID 列表，按创建时间升序（先到期的先关）
     */
    List<Long> selectTimeoutOrderIds(@Param("status") Integer status,
                                     @Param("deadline") LocalDateTime deadline,
                                     @Param("limit") int limit);
}
