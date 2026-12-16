import { onBeforeUnmount, ref } from 'vue'

import type { ChatFrame } from '@/types'
import { getToken } from '@/utils/auth'

const HEARTBEAT_INTERVAL = 30_000

/**
 * 客服 WebSocket 客户端。
 *
 * 三个不变量（与后端一致）：
 * 1. 连接时令牌放在 query 里 —— 浏览器 WebSocket 无法自定义请求头；
 * 2. 心跳每 30s 一次，服务端 300s 空闲才断开，留足重试空间；
 * 3. 断线自动重连（指数退避，上限 30s），手动关闭不重连。
 *
 * 消息按 `message.id` 去重：重连后补拉历史与实时推送可能拿到同一条。
 */
export function useChatSocket(options: {
  onFrame: (frame: ChatFrame) => void
  onStatusChange?: (connected: boolean) => void
}) {
  const connected = ref(false)
  const reconnecting = ref(false)

  let socket: WebSocket | null = null
  let heartbeatTimer: number | undefined
  let reconnectTimer: number | undefined
  let retries = 0
  let manualClose = false

  function wsUrl(): string {
    const path = import.meta.env.VITE_WS_URL || '/ws/chat'
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws'
    return `${protocol}://${window.location.host}${path}?token=${encodeURIComponent(getToken())}`
  }

  function startHeartbeat() {
    stopHeartbeat()
    heartbeatTimer = window.setInterval(() => send({ type: 'PING' }), HEARTBEAT_INTERVAL)
  }

  function stopHeartbeat() {
    if (heartbeatTimer) {
      window.clearInterval(heartbeatTimer)
      heartbeatTimer = undefined
    }
  }

  function scheduleReconnect() {
    reconnecting.value = true
    const delay = Math.min(30_000, 1_000 * 2 ** Math.min(retries, 5))
    retries += 1
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = undefined
      connect()
    }, delay)
  }

  function connect() {
    if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
      return
    }
    manualClose = false
    socket = new WebSocket(wsUrl())

    socket.onopen = () => {
      connected.value = true
      reconnecting.value = false
      retries = 0
      options.onStatusChange?.(true)
      startHeartbeat()
    }

    socket.onmessage = (event) => {
      let frame: ChatFrame
      try {
        frame = JSON.parse(event.data)
      } catch {
        return
      }
      if (frame.type === 'PONG') return
      options.onFrame(frame)
    }

    socket.onclose = () => {
      connected.value = false
      options.onStatusChange?.(false)
      stopHeartbeat()
      if (!manualClose) {
        scheduleReconnect()
      }
    }

    socket.onerror = () => {
      socket?.close()
    }
  }

  function disconnect() {
    manualClose = true
    stopHeartbeat()
    if (reconnectTimer) {
      window.clearTimeout(reconnectTimer)
      reconnectTimer = undefined
    }
    socket?.close()
    socket = null
    connected.value = false
    reconnecting.value = false
  }

  function send(frame: ChatFrame): boolean {
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(frame))
      return true
    }
    return false
  }

  function sendChat(content: string, clientMsgId: string, conversationId?: number | string): boolean {
    return send({ type: 'CHAT', content, clientMsgId, conversationId })
  }

  function sendRead(conversationId: number | string) {
    send({ type: 'READ', conversationId })
  }

  onBeforeUnmount(disconnect)

  return { connected, reconnecting, connect, disconnect, send, sendChat, sendRead }
}
