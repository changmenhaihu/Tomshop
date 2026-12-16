<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'

import { myMessages, openConversation } from '@/api/chat'
import { useChatSocket } from '@/composables/useChatSocket'
import type { ChatConversation, ChatFrame, ChatMessage } from '@/types'
import { dateTime } from '@/utils/format'

const conversation = ref<ChatConversation>()
const messages = ref<ChatMessage[]>([])
const systemNotices = ref<Array<{ key: number; content: string }>>([])
const input = ref('')
const loading = ref(false)
const sending = ref(false)
const closed = ref(false)
const connected = ref(false)
const reconnecting = ref(false)
const messageBox = ref<HTMLElement>()

let clientSeq = 0

const { connect, sendChat, sendRead } = useChatSocket({
  onFrame: handleFrame,
  onStatusChange: (value) => {
    connected.value = value
    if (value && conversation.value) {
      sendRead(conversation.value.id)
    }
  },
})

function isClosedNotice(content: string) {
  return content.includes('结束') || content.includes('关闭')
}

function appendMessage(message?: ChatMessage) {
  if (!message) return
  if (messages.value.some((item) => item.id && item.id === message.id)) return
  const pendingIndex = messages.value.findIndex(
    (item) => item.clientMsgId && item.clientMsgId === message.clientMsgId && item.id === 0,
  )
  if (pendingIndex >= 0) {
    messages.value.splice(pendingIndex, 1, message)
  } else {
    messages.value.push(message)
  }
  scrollToBottom()
}

function handleFrame(frame: ChatFrame) {
  switch (frame.type) {
    case 'ACK':
      sending.value = false
      appendMessage(frame.message)
      break
    case 'CHAT':
    case 'NOTIFY':
      appendMessage(frame.message)
      break
    case 'SYSTEM':
      if (frame.content) {
        systemNotices.value.push({ key: Date.now() + Math.random(), content: frame.content })
        if (isClosedNotice(frame.content)) closed.value = true
        scrollToBottom()
      }
      break
    case 'ERROR':
      ElMessage.error(frame.content || '消息发送失败')
      if (frame.content && isClosedNotice(frame.content)) closed.value = true
      else sending.value = false
      break
    default:
      break
  }
}

function scrollToBottom() {
  nextTick(() => {
    if (messageBox.value) {
      messageBox.value.scrollTop = messageBox.value.scrollHeight
    }
  })
}

async function loadHistory(beforeId?: number) {
  if (!conversation.value) return
  loading.value = true
  try {
    const list = await myMessages(conversation.value.id, beforeId, 20)
    if (beforeId) {
      messages.value = [...list, ...messages.value]
    } else {
      messages.value = list
      scrollToBottom()
    }
  } finally {
    loading.value = false
  }
}

async function loadEarlier() {
  const first = messages.value.find((item) => item.id > 0)
  if (!first) return
  await loadHistory(first.id)
}

async function send() {
  const content = input.value.trim()
  if (!content) return
  if (closed.value) {
    ElMessage.warning('会话已结束，请刷新页面重新发起咨询')
    return
  }
  if (!conversation.value) return

  sending.value = true
  clientSeq += 1
  const clientMsgId = `u-${Date.now()}-${clientSeq}`
  const ok = sendChat(content, clientMsgId, conversation.value.id)
  if (!ok) {
    sending.value = false
    ElMessage.error('连接未就绪，正在重连，请稍后重试')
    connect()
    return
  }
  input.value = ''
  // 发送中占位：收到 ACK 后替换为服务端消息
  messages.value.push({
    id: 0,
    conversationId: conversation.value.id,
    senderType: 1,
    senderTypeDesc: '用户',
    senderId: 0,
    content,
    contentType: 1,
    clientMsgId,
    readFlag: 0,
    createTime: new Date().toISOString(),
  })
  scrollToBottom()
}

onMounted(async () => {
  loading.value = true
  try {
    conversation.value = await openConversation()
    closed.value = conversation.value.status === 1
    await loadHistory()
    connect()
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="page chat-page">
    <el-card shadow="never" class="chat-card">
      <template #header>
        <div class="flex-between">
          <div>
            <span class="title">在线客服</span>
            <el-tag v-if="conversation" size="small" class="status-tag" :type="closed ? 'info' : 'success'">
              {{ conversation.statusDesc }}
            </el-tag>
          </div>
          <div class="conn">
            <el-tag v-if="reconnecting" size="small" type="warning">连接中断，正在重连…</el-tag>
            <el-tag v-else :type="connected ? 'success' : 'info'" size="small">
              {{ connected ? '已连接' : '未连接' }}
            </el-tag>
          </div>
        </div>
      </template>

      <div ref="messageBox" v-loading="loading" class="chat-messages">
        <div class="history-tip">
          <el-button v-if="messages.some((item) => item.id > 0)" text size="small" @click="loadEarlier">
            查看更早消息
          </el-button>
        </div>

        <template v-for="item in messages" :key="item.id || item.clientMsgId">
          <div v-if="item.senderType === 3" class="chat-bubble system">{{ item.content }}</div>
          <div v-else class="bubble-wrap" :class="{ mine: item.senderType === 1 }">
            <div class="chat-bubble" :class="item.senderType === 1 ? 'mine' : 'other'">
              {{ item.content }}
            </div>
            <div class="chat-time">{{ dateTime(item.createTime) }}</div>
          </div>
        </template>

        <div v-for="notice in systemNotices" :key="notice.key" class="chat-bubble system">
          {{ notice.content }}
        </div>

        <el-empty
          v-if="!loading && messages.length === 0 && systemNotices.length === 0"
          description="有问题随时问，客服会尽快回复"
          :image-size="80"
        />
      </div>

      <div class="chat-input">
        <el-input
          v-model="input"
          type="textarea"
          :rows="2"
          maxlength="2000"
          show-word-limit
          :disabled="closed"
          placeholder="请输入消息，Enter 发送，Shift + Enter 换行"
          @keydown.enter.exact.prevent="send"
        />
        <div class="send-row">
          <span class="muted tip">超过 5 分钟无消息连接可能空闲断开，已自动重连</span>
          <el-button type="primary" :loading="sending" :disabled="closed || !input.trim()" @click="send">
            发送
          </el-button>
        </div>
      </div>
    </el-card>
  </div>
</template>

<style scoped>
.chat-page {
  display: flex;
  justify-content: center;
}

.chat-card {
  width: 780px;
  border-radius: 4px;
  display: flex;
  flex-direction: column;
  height: calc(100vh - 220px);
  min-height: 520px;
}

.chat-card :deep(.el-card__body) {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: 0;
}

.title {
  font-size: 16px;
  font-weight: 600;
}

.status-tag {
  margin-left: 10px;
}

.history-tip {
  text-align: center;
  margin-bottom: 8px;
}

.bubble-wrap {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.bubble-wrap.mine {
  align-items: flex-end;
}

.chat-bubble {
  max-width: 70%;
}

.chat-time {
  margin: 2px 4px 10px;
}

.send-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
}

.tip {
  font-size: 12px;
}
</style>
