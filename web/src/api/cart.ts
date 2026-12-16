import http from './request'
import type { Cart } from '@/types'

export function getCart() {
  return http.get<Cart>('/cart')
}

/** 返回加入后的该 SKU 条目数量 */
export function addToCart(skuId: number, quantity: number) {
  return http.post<number>('/cart', { skuId, quantity })
}

export function updateCartQuantity(itemId: number, quantity: number) {
  return http.put<void>(`/cart/items/${itemId}`, { quantity })
}

export function removeCartItems(itemIds: number[]) {
  return http.delete<void>('/cart/items', { itemIds: itemIds.join(',') })
}

/** itemIds 为空表示全选 / 全不选 */
export function selectCartItems(itemIds: number[], selected: boolean) {
  return http.put<void>('/cart/selected', { itemIds, selected })
}
