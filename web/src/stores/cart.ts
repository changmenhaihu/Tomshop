import { ref } from 'vue'
import { defineStore } from 'pinia'

import { getCart } from '@/api/cart'

/** 购物车角标：只暴露「总件数」，完整数据由购物车页自己拉取。 */
export const useCartStore = defineStore('cart', () => {
  const totalQuantity = ref(0)

  async function refresh() {
    try {
      const cart = await getCart()
      totalQuantity.value = cart.totalQuantity ?? 0
    } catch {
      totalQuantity.value = 0
    }
  }

  function reset() {
    totalQuantity.value = 0
  }

  return { totalQuantity, refresh, reset }
})
