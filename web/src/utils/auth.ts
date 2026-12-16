/**
 * 令牌存取。
 *
 * 放在 localStorage 而不是内存：刷新页面后仍要保持登录态。
 * 这也意味着要接受 XSS 的风险 —— 所有渲染必须走 Vue 的插值（自动转义），
 * 禁止在项目里使用 v-html 渲染用户输入。
 */

const ACCESS_TOKEN_KEY = 'tomshop_access_token'
const REFRESH_TOKEN_KEY = 'tomshop_refresh_token'

export function getToken(): string {
  return localStorage.getItem(ACCESS_TOKEN_KEY) || ''
}

export function getRefreshToken(): string {
  return localStorage.getItem(REFRESH_TOKEN_KEY) || ''
}

export function setTokens(accessToken: string, refreshToken: string): void {
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken)
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
}

export function clearTokens(): void {
  localStorage.removeItem(ACCESS_TOKEN_KEY)
  localStorage.removeItem(REFRESH_TOKEN_KEY)
}
