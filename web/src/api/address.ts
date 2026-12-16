import http from './request'
import type { Address, AddressSaveDTO } from '@/types'

export function listAddresses() {
  return http.get<Address[]>('/addresses')
}

export function getAddress(id: number) {
  return http.get<Address>(`/addresses/${id}`)
}

export function createAddress(data: AddressSaveDTO) {
  return http.post<Address>('/addresses', data)
}

export function updateAddress(id: number, data: AddressSaveDTO) {
  return http.put<void>(`/addresses/${id}`, data)
}

export function deleteAddress(id: number) {
  return http.delete<void>(`/addresses/${id}`)
}

export function setDefaultAddress(id: number) {
  return http.put<void>(`/addresses/${id}/default`)
}
