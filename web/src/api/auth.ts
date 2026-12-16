import http from './request'
import type { LoginResult, RouteNode, UserInfo } from '@/types'

export interface RegisterDTO {
  username: string
  password: string
  nickname?: string
  phone?: string
  email?: string
}

export function login(username: string, password: string) {
  return http.post<LoginResult>('/auth/login', { username, password })
}

export function register(data: RegisterDTO) {
  return http.post<LoginResult>('/auth/register', data)
}

export function logout() {
  return http.post<void>('/auth/logout')
}

export function me() {
  return http.get<UserInfo>('/auth/me')
}

export function fetchRoutes() {
  return http.get<RouteNode[]>('/auth/routes')
}
