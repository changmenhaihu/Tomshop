import http from './request'
import type { Order, OrderPreview, OrderSubmitDTO, PageQuery, PageResult } from '@/types'

export interface OrderQuery extends PageQuery {
  status?: number
  orderNo?: string
  userId?: number
}

export function submitOrder(data: OrderSubmitDTO) {
  return http.post<Order>('/orders', data)
}

export function previewOrder(addressId: number) {
  return http.get<OrderPreview>('/orders/preview', { addressId })
}

export function pageOrders(params: OrderQuery) {
  return http.get<PageResult<Order>>('/orders', params as Record<string, unknown>)
}

export function getOrder(id: number) {
  return http.get<Order>(`/orders/${id}`)
}

export function payOrder(id: number, payType: number) {
  return http.post<void>(`/orders/${id}/pay`, { payType })
}

export function cancelOrder(id: number) {
  return http.put<void>(`/orders/${id}/cancel`)
}

export function finishOrder(id: number) {
  return http.put<void>(`/orders/${id}/finish`)
}

export function deliverOrder(id: number) {
  return http.put<void>(`/orders/${id}/deliver`)
}

// ==================== 管理端 ====================

export function pageAllOrders(params: OrderQuery) {
  return http.get<PageResult<Order>>('/orders/admin', params as Record<string, unknown>)
}

export function getAnyOrder(id: number) {
  return http.get<Order>(`/orders/admin/${id}`)
}
