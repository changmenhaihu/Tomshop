import type { App, DirectiveBinding } from 'vue'

import { useUserStore } from '@/stores/user'

/**
 * v-perm 指令：无权限时直接移除元素。
 *
 * 用法：
 *   v-perm="'system:user:add'"
 *   v-perm="['system:user:edit', 'system:user:add']"  // 满足任一即可
 *
 * 提醒：这只是「不给用户点」的体验优化，真正的权限校验在后端注解上。
 */
function apply(el: HTMLElement, binding: DirectiveBinding) {
  const user = useUserStore()
  const value = binding.value
  const allowed = Array.isArray(value) ? user.hasAnyPerm(value) : user.hasPerm(String(value))
  if (!allowed) {
    el.parentNode?.removeChild(el)
  }
}

export function setupDirectives(app: App) {
  app.directive('perm', {
    mounted: apply,
  })
}
