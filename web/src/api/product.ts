import http from './request'
import type { PageQuery, PageResult, Spu, SpuDetail, SpuSaveDTO } from '@/types'

export interface SpuQuery extends PageQuery {
  categoryId?: number
  keyword?: string
  minPrice?: number
  maxPrice?: number
  status?: number
}

export function pageSpu(params: SpuQuery) {
  return http.get<PageResult<Spu>>('/products', params as Record<string, unknown>)
}

export function getSpu(id: number) {
  return http.get<SpuDetail>(`/products/${id}`)
}

export function createSpu(data: SpuSaveDTO) {
  return http.post<number>('/products', data)
}

export function updateSpu(id: number, data: SpuSaveDTO) {
  return http.put<void>(`/products/${id}`, data)
}

export function updateSpuStatus(id: number, status: number) {
  return http.put<void>(`/products/${id}/status`, { status })
}

export function deleteSpu(id: number) {
  return http.delete<void>(`/products/${id}`)
}
