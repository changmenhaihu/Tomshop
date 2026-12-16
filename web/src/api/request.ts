import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { ElMessage } from 'element-plus'

import { clearTokens, getRefreshToken, getToken, setTokens } from '@/utils/auth'

export interface Result<T = unknown> {
  code: number
  message: string
  data: T
  timestamp: number
}

interface RetryConfig extends InternalAxiosRequestConfig {
  _retry?: boolean
}

const BASE_URL = import.meta.env.VITE_API_BASE || '/api/v1'

const service = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
})

service.interceptors.request.use((config) => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// ==================== 令牌刷新（并发排队） ====================

let refreshing = false
let waiting: Array<(token: string | null) => void> = []

function notifyWaiting(token: string | null) {
  const callbacks = waiting
  waiting = []
  callbacks.forEach((callback) => callback(token))
}

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = getRefreshToken()
  if (!refreshToken) {
    return null
  }
  try {
    // 用裸 axios，避免刷新请求本身再次进入拦截器造成死循环
    const resp = await axios.post<Result<{ accessToken: string; refreshToken: string }>>(
      `${BASE_URL}/auth/refresh`,
      { refreshToken },
    )
    if (resp.data?.code === 200 && resp.data.data) {
      setTokens(resp.data.data.accessToken, resp.data.data.refreshToken)
      return resp.data.data.accessToken
    }
  } catch {
    // 刷新失败走统一登出
  }
  return null
}

function redirectToLogin() {
  clearTokens()
  if (window.location.pathname.startsWith('/login')) {
    return
  }
  const redirect = encodeURIComponent(window.location.pathname + window.location.search)
  window.location.href = `/login?redirect=${redirect}`
}

// ==================== 响应处理 ====================

service.interceptors.response.use(
  // 拦截器负责剥掉 Result 外壳，返回体已不是 AxiosResponse，这里放开类型
  (response): any => {
    const body = response.data as Result
    if (body && typeof body.code === 'number' && body.code !== 200) {
      ElMessage.error(body.message || '操作失败')
      return Promise.reject(new Error(body.message || `业务错误 ${body.code}`))
    }
    return body?.data ?? body
  },
  async (error: AxiosError<Result>) => {
    const status = error.response?.status
    const config = error.config as RetryConfig | undefined
    const url = config?.url || ''
    const isAuthEndpoint = url.includes('/auth/login') || url.includes('/auth/refresh')

    if (status === 401 && config && !config._retry && !isAuthEndpoint && getRefreshToken()) {
      // 同一时刻有多个请求 401 时，只让第一个去刷新，其余排队等结果
      if (refreshing) {
        return new Promise((resolve, reject) => {
          waiting.push((token) => {
            if (token) {
              config._retry = true
              config.headers.Authorization = `Bearer ${token}`
              resolve(service(config))
            } else {
              reject(error)
            }
          })
        })
      }

      refreshing = true
      const token = await refreshAccessToken()
      refreshing = false
      notifyWaiting(token)

      if (token) {
        config._retry = true
        config.headers.Authorization = `Bearer ${token}`
        return service(config)
      }
      redirectToLogin()
      return Promise.reject(error)
    }

    if (status === 401) {
      if (!isAuthEndpoint) {
        redirectToLogin()
      }
    } else if (status === 403) {
      ElMessage.error(error.response?.data?.message || '没有权限执行该操作')
    } else {
      ElMessage.error(error.response?.data?.message || error.message || '网络异常，请稍后重试')
    }
    return Promise.reject(error)
  },
)

/**
 * 类型化的请求封装。
 *
 * axios 的返回值类型签名是 `get<T = any, R = AxiosResponse<T>>`，
 * 这里把 R 直接写成业务数据类型，因为拦截器已经把 Result 外壳剥掉了。
 */
const http = {
  get<T>(url: string, params?: Record<string, unknown>): Promise<T> {
    return service.get(url, { params }) as unknown as Promise<T>
  },
  post<T>(url: string, data?: unknown): Promise<T> {
    return service.post(url, data) as unknown as Promise<T>
  },
  put<T>(url: string, data?: unknown): Promise<T> {
    return service.put(url, data) as unknown as Promise<T>
  },
  delete<T>(url: string, params?: Record<string, unknown>): Promise<T> {
    return service.delete(url, { params }) as unknown as Promise<T>
  },
}

export default http
