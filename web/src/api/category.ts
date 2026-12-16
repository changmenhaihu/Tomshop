import http from './request'
import type { Category, CategorySaveDTO, PageQuery, PageResult } from '@/types'

export interface CategoryQuery extends PageQuery {
  parentId?: number
  status?: number
  name?: string
}

export function categoryTree() {
  return http.get<Category[]>('/categories/tree')
}

export function pageCategory(params: CategoryQuery) {
  return http.get<PageResult<Category>>('/categories', params as Record<string, unknown>)
}

export function getCategory(id: number) {
  return http.get<Category>(`/categories/${id}`)
}

export function createCategory(data: CategorySaveDTO) {
  return http.post<number>('/categories', data)
}

export function updateCategory(id: number, data: CategorySaveDTO) {
  return http.put<void>(`/categories/${id}`, data)
}

export function deleteCategory(id: number) {
  return http.delete<void>(`/categories/${id}`)
}
