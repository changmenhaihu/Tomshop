import type { Router } from 'vue-router'

import { usePermissionStore } from '@/stores/permission'
import { useUserStore } from '@/stores/user'
import { registerDynamicRoutes } from './dynamic'

/**
 * 全局前置守卫。
 *
 * 首次进入（含刷新页面）时：拉取 /auth/me 与 /auth/routes，注册动态路由后
 * 以 `replace` 重新导航一次 —— 不这样做，第一次访问深层链接会先命中 404。
 */
export function setupRouterGuard(router: Router) {
  router.beforeEach(async (to) => {
    const user = useUserStore()
    const permission = usePermissionStore()

    const title = to.meta?.title as string | undefined
    document.title = title ? `${title} - TomShop` : 'TomShop 商城'

    if (to.meta.public) {
      if (to.path === '/login' && user.isLoggedIn) {
        return user.isAdmin ? '/admin/dashboard' : '/'
      }
      return true
    }

    if (!user.isLoggedIn) {
      if (to.meta.requiresAuth || to.path.startsWith('/admin')) {
        return { path: '/login', query: { redirect: to.fullPath } }
      }
      return true
    }

    if (!permission.loaded) {
      try {
        if (!user.info) {
          await user.fetchMe()
        }
        const routes = await permission.loadRoutes()
        registerDynamicRoutes(router, routes)
        // 没有任何后台菜单的账号（如普通买家）不应进入 /admin，直接回商城
        if (to.path.startsWith('/admin') && routes.length === 0) {
          return { path: '/' }
        }
        // 动态路由已注册，重新匹配当前地址
        return { path: to.fullPath, replace: true }
      } catch {
        user.reset()
        permission.reset()
        return { path: '/login', query: { redirect: to.fullPath } }
      }
    }

    if (to.path.startsWith('/admin') && permission.routes.length === 0) {
      return { path: '/' }
    }

    return true
  })
}
