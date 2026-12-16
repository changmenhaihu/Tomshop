import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

import { fetchRoutes } from '@/api/auth'
import type { RouteNode } from '@/types'

/**
 * 动态路由（菜单）状态。
 *
 * 后端 /auth/routes 只返回当前账号有权访问的菜单，因此「菜单可见性」
 * 与「接口权限」同源，不会出现「菜单点进去 403」的割裂。
 */
export const usePermissionStore = defineStore('permission', () => {
  const routes = ref<RouteNode[]>([])
  const loaded = ref(false)

  /** 侧边栏只展示非隐藏菜单 */
  const menuRoutes = computed(() => routes.value.filter((route) => !route.meta?.hidden))

  async function loadRoutes() {
    routes.value = await fetchRoutes()
    loaded.value = true
    return routes.value
  }

  function reset() {
    routes.value = []
    loaded.value = false
  }

  return { routes, loaded, menuRoutes, loadRoutes, reset }
})
