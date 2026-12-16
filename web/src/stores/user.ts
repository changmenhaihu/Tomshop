import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

import { login as loginApi, logout as logoutApi, me, register as registerApi } from '@/api/auth'
import type { LoginResult, UserInfo } from '@/types'
import { clearTokens, getRefreshToken, getToken, setTokens } from '@/utils/auth'
import type { RegisterDTO } from '@/api/auth'

/**
 * 登录用户状态。
 *
 * 令牌同时存在 localStorage（刷新后可恢复）与 store（响应式展示）。
 * permissions 来自后端 /auth/me 或登录响应，仅用于「控制按钮显示」；
 * 真正的访问控制由后端注解完成 —— 前端隐藏按钮只是体验优化，不能当作安全边界。
 */
export const useUserStore = defineStore('user', () => {
  const accessToken = ref(getToken())
  const refreshToken = ref(getRefreshToken())
  const info = ref<UserInfo | null>(null)

  const isLoggedIn = computed(() => Boolean(accessToken.value))
  const permissions = computed(() => info.value?.permissions ?? [])
  const roles = computed(() => info.value?.roles ?? [])
  const isAdmin = computed(() => roles.value.includes('ADMIN'))
  const displayName = computed(() => info.value?.nickname || info.value?.username || '')

  function applyLogin(result: LoginResult) {
    setTokens(result.accessToken, result.refreshToken)
    accessToken.value = result.accessToken
    refreshToken.value = result.refreshToken
    info.value = result.user
  }

  async function login(username: string, password: string) {
    const result = await loginApi(username, password)
    applyLogin(result)
    return result
  }

  async function register(data: RegisterDTO) {
    const result = await registerApi(data)
    applyLogin(result)
    return result
  }

  async function fetchMe() {
    info.value = await me()
    return info.value
  }

  function hasPerm(perm: string): boolean {
    return permissions.value.includes(perm)
  }

  function hasAnyPerm(perms: string[]): boolean {
    return perms.some((perm) => permissions.value.includes(perm))
  }

  function reset() {
    clearTokens()
    accessToken.value = ''
    refreshToken.value = ''
    info.value = null
  }

  async function logout() {
    try {
      await logoutApi()
    } catch {
      // 令牌可能已过期，本地状态照样要清
    } finally {
      reset()
    }
  }

  return {
    accessToken,
    refreshToken,
    info,
    isLoggedIn,
    permissions,
    roles,
    isAdmin,
    displayName,
    login,
    register,
    fetchMe,
    hasPerm,
    hasAnyPerm,
    reset,
    logout,
  }
})
