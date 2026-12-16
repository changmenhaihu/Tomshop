import http from './request'
import type { ChatConversation, ChatMessage, PageQuery, PageResult } from '@/types'

export function openConversation() {
  return http.post<ChatConversation>('/chat/conversations')
}

export function myMessages(conversationId: number, beforeId?: number, size = 20) {
  return http.get<ChatMessage[]>('/chat/conversations/my/messages', { conversationId, beforeId, size })
}

export interface ConversationQuery extends PageQuery {
  status?: number
  userId?: number
}

export function pageConversations(params: ConversationQuery) {
  return http.get<PageResult<ChatConversation>>('/chat/conversations', params as Record<string, unknown>)
}

export function conversationMessages(id: number, beforeId?: number, size = 20) {
  return http.get<ChatMessage[]>(`/chat/conversations/${id}/messages`, { beforeId, size })
}

export function closeConversation(id: number) {
  return http.put<void>(`/chat/conversations/${id}/close`)
}
