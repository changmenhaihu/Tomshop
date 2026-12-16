import http from './request'
import type {
  PageQuery,
  PageResult,
  SysMenu,
  SysMenuSaveDTO,
  SysPermission,
  SysPermissionSaveDTO,
  SysRole,
  SysRoleSaveDTO,
  SysUser,
  SysUserSaveDTO,
} from '@/types'

// ==================== 用户 ====================

export interface SysUserQuery extends PageQuery {
  keyword?: string
  status?: number
  roleId?: number
}

export function pageUsers(params: SysUserQuery) {
  return http.get<PageResult<SysUser>>('/system/users', params as Record<string, unknown>)
}

export function getUser(id: number) {
  return http.get<SysUser>(`/system/users/${id}`)
}

export function createUser(data: SysUserSaveDTO) {
  return http.post<number>('/system/users', data)
}

export function updateUser(id: number, data: SysUserSaveDTO) {
  return http.put<void>(`/system/users/${id}`, data)
}

export function updateUserStatus(id: number, status: number) {
  return http.put<void>(`/system/users/${id}/status`, { status })
}

export function resetUserPassword(id: number, password: string) {
  return http.put<void>(`/system/users/${id}/password`, { password })
}

export function assignUserRoles(id: number, roleIds: number[]) {
  return http.put<void>(`/system/users/${id}/roles`, roleIds)
}

export function deleteUser(id: number) {
  return http.delete<void>(`/system/users/${id}`)
}

// ==================== 角色 ====================

export function pageRoles(params: { keyword?: string; status?: number; pageNum?: number; pageSize?: number }) {
  return http.get<PageResult<SysRole>>('/system/roles', params as Record<string, unknown>)
}

export function allRoles() {
  return http.get<SysRole[]>('/system/roles/all')
}

export function getRole(id: number) {
  return http.get<SysRole>(`/system/roles/${id}`)
}

export function createRole(data: SysRoleSaveDTO) {
  return http.post<number>('/system/roles', data)
}

export function updateRole(id: number, data: SysRoleSaveDTO) {
  return http.put<void>(`/system/roles/${id}`, data)
}

export function deleteRole(id: number) {
  return http.delete<void>(`/system/roles/${id}`)
}

/** menuIds / permIds 传 null 表示不修改该项，传 [] 表示清空 */
export function grantRole(id: number, menuIds: number[] | null, permIds: number[] | null) {
  return http.put<void>(`/system/roles/${id}/grant`, { menuIds, permIds })
}

// ==================== 菜单 ====================

export function menuTree() {
  return http.get<SysMenu[]>('/system/menus/tree')
}

export function createMenu(data: SysMenuSaveDTO) {
  return http.post<number>('/system/menus', data)
}

export function updateMenu(id: number, data: SysMenuSaveDTO) {
  return http.put<void>(`/system/menus/${id}`, data)
}

export function deleteMenu(id: number) {
  return http.delete<void>(`/system/menus/${id}`)
}

// ==================== 权限点 ====================

export interface SysPermissionQuery extends PageQuery {
  keyword?: string
  module?: string
  status?: number
}

export function pagePermissions(params: SysPermissionQuery) {
  return http.get<PageResult<SysPermission>>('/system/permissions', params as Record<string, unknown>)
}

export function allPermissions() {
  return http.get<SysPermission[]>('/system/permissions/all')
}

export function createPermission(data: SysPermissionSaveDTO) {
  return http.post<number>('/system/permissions', data)
}

export function updatePermission(id: number, data: SysPermissionSaveDTO) {
  return http.put<void>(`/system/permissions/${id}`, data)
}

export function deletePermission(id: number) {
  return http.delete<void>(`/system/permissions/${id}`)
}
