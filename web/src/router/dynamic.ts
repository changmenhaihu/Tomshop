import type { RouteRecordRaw, Router } from 'vue-router'

import type { RouteNode } from '@/types'

const viewModules = import.meta.glob('../views/**/*.vue')

const MissingView = () => import('@/views/error/missing.vue')

let dynamicNames: string[] = []

/**
 * 后端给的 component 是「相对 src/views 的路径」，如 `system/user/index`。
 * 用 import.meta.glob 建立静态映射，避免运行时用字符串拼 import() 导致打包遗漏。
 */
function resolveView(component?: string) {
  if (!component) return MissingView
  const key = `../views/${component}.vue`
  return viewModules[key] || MissingView
}

function withAdminPrefix(path: string): string {
  if (!path) return '/admin'
  return `/admin${path.startsWith('/') ? path : `/${path}`}`
}

/**
 * 只注册叶子页面，目录节点在此被「拍平」。
 *
 * 原因：后端的目录 component 是 Layout，如果为它再挂一个 AdminLayout，
 * 侧边栏会在路由嵌套里渲染两层。后台外壳只应有一层，目录仅用于菜单分组。
 */
function collectLeaves(nodes: RouteNode[], records: RouteRecordRaw[]) {
  nodes.forEach((node) => {
    const isDirectory = node.component === 'Layout' || (node.children?.length ?? 0) > 0
    if (isDirectory) {
      collectLeaves(node.children ?? [], records)
      return
    }
    records.push({
      path: withAdminPrefix(node.path),
      name: node.name,
      component: resolveView(node.component),
      meta: {
        title: node.meta?.title,
        icon: node.meta?.icon,
        hidden: node.meta?.hidden,
      },
    })
  })
}

export function registerDynamicRoutes(router: Router, nodes: RouteNode[]) {
  const records: RouteRecordRaw[] = []
  collectLeaves(nodes, records)

  records.forEach((record) => {
    router.addRoute('AdminRoot', record)
    if (typeof record.name === 'string') {
      dynamicNames.push(record.name)
    }
  })
}

export function resetDynamicRoutes(router: Router) {
  dynamicNames.forEach((name) => {
    if (router.hasRoute(name)) {
      router.removeRoute(name)
    }
  })
  dynamicNames = []
}
