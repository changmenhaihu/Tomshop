<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'

import { closeConversation, conversationMessages, pageConversations } from '@/api/chat'
import { useChatSocket } from '@/composables/useChatSocket'
import type { ChatConversation, ChatFrame, ChatMessage } from '@/types'
import { dateTime } from '@/utils/format'

const loadingList = ref(false)
const conversations = ref<ChatConversation[]>([])
const total = ref(0)
const query = reactive({ pageNum: 1, pageSize: 50, status: 0 as number | undefined, userId: undefined as number | undefined })

const selected = ref<ChatConversation>()
const messages = ref<ChatMessage[]>([])
const systemNotices = ref<Array<{ key: number; content: string }>>([])
const loadingMessages = ref(false)
const input = ref('')
const sending = ref(false)
const connected = ref(false)
const reconnecting = ref(false)
const messageBox = ref<HTMLElement>()

let clientSeq = 0

const closed = computed(() => selected.value?.status === 1)

const { connect, sendChat, sendRead } = useChatSocket({
  onFrame: handleFrame,
  onStatusChange: (value) => {
    connected.value = value
    if (value && selected.value && !closed.value) {
      sendRead(selected.value.id)
    }
  },
})

function scrollToBottom() {
  nextTick(() => {
    if (messageBox.value) {
      messageBox.value.scrollTop = messageBox.value.scrollHeight
    }
  })
}

/**
 * 后端 Long 统一序列化为字符串，WS 帧里的 conversationId 与 REST 返回的 id
 * 必须按字符串比较，否则 `"123" === 123` 永远为 false。
 */
function toId(value: unknown): string {
  return value == null ? '' : String(value)
}

function updateConversationPreview(conversationId: string, message?: ChatMessage) {
  const target = conversations.value.find((item) => toId(item.id) === conversationId)
  if (!target || !message) return
  target.lastMessage = message.content
  target.lastMessageTime = message.createTime
  if (toId(selected.value?.id) !== conversationId) {
    target.agentUnread = (target.agentUnread ?? 0) + 1
  }
}

function appendMessage(message?: ChatMessage) {
  if (!message) return
  if (messages.value.some((item) => item.id && item.id === message.id)) return
  const pendingIndex = messages.value.findIndex(
    (item) => item.id === 0 && item.clientMsgId && item.clientMsgId === message.clientMsgId,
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
      updateConversationPreview(toId(frame.message?.conversationId ?? frame.conversationId), frame.message)
      break
    case 'CHAT':
    case 'NOTIFY': {
      const conversationId = toId(frame.message?.conversationId ?? frame.conversationId)
      if (selected.value && conversationId === toId(selected.value.id)) {
        appendMessage(frame.message)
        if (frame.type === 'CHAT' && !closed.value) {
          sendRead(conversationId)
        }
      }
      updateConversationPreview(conversationId, frame.message)
      break
    }
    case 'SYSTEM':
      if (frame.content) {
        systemNotices.value.push({ key: Date.now() + Math.random(), content: frame.content })
        scrollToBottom()
      }
      break
    case 'ERROR':
      sending.value = false
      ElMessage.warning(frame.content || '消息发送失败')
      break
    default:
      break
  }
}

async function loadConversations(keepSelection = true) {
  loadingList.value = true
  try {
    const result = await pageConversations({
      pageNum: query.pageNum,
      pageSize: query.pageSize,
      status: query.status,
      userId: query.userId,
    })
    conversations.value = result.records
    total.value = result.total

    if (keepSelection && selected.value) {
      const fresh = conversations.value.find((item) => item.id === selected.value?.id)
      if (fresh) selected.value = fresh
    }
  } finally {
    loadingList.value = false
  }
}

async function selectConversation(conversation: ChatConversation) {
  selected.value = conversation
  systemNotices.value = []
  await loadMessages(conversation.id)
  conversation.agentUnread = 0
  if (!closed.value) {
    sendRead(conversation.id)
  }
}

async function loadMessages(conversationId: number) {
  loadingMessages.value = true
  try {
    messages.value = await conversationMessages(conversationId, undefined, 50)
    scrollToBottom()
  } finally {
    loadingMessages.value = false
  }
}

function send() {
  const content = input.value.trim()
  if (!content || !selected.value) return
  if (closed.value) {
    ElMessage.warning('会话已结束，无法继续发送')
    return
  }

  clientSeq += 1
  const clientMsgId = `a-${Date.now()}-${clientSeq}`
  const ok = sendChat(content, clientMsgId, selected.value.id)
  if (!ok) {
    ElMessage.error('WebSocket 未连接，正在重连，请稍后重试')
    connect()
    return
  }

  sending.value = true
  input.value = ''
  messages.value.push({
    id: 0,
    conversationId: selected.value.id,
    senderType: 2,
    senderTypeDesc: '客服',
    senderId: 0,
    content,
    contentType: 1,
    clientMsgId,
    readFlag: 0,
    createTime: new Date().toISOString(),
  })
  scrollToBottom()
}

async function closeCurrent() {
  if (!selected.value) return
  await ElMessageBox.confirm('结束后客户将无法继续发送消息，确定吗？', '结束会话', { type: 'warning' })
  await closeConversation(selected.value.id)
  ElMessage.success('会话已结束')
  await loadConversations()
}

onMounted(async () => {
  connect()
  await loadConversations()
})
</script>

<template>
  <div class="chat-admin">
    <el-card shadow="never" class="list-card">
      <template #header>
        <div class="flex-between">
          <span>会话列表</span>
          <div class="head-actions">
            <el-tag :type="connected ? 'success' : reconnecting ? 'warning' : 'info'" size="small">
              {{ connected ? '在线' : reconnecting ? '重连中' : '离线' }}
            </el-tag>
            <el-button text :icon="'Refresh'" @click="loadConversations()">刷新</el-button>
          </div>
        </div>
      </template>

      <div class="filter">
        <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 120px" @change="loadConversations(false)">
          <el-option label="进行中" :value="0" />
          <el-option label="已结束" :value="1" />
        </el-select>
        <el-input-number
          v-model="query.userId"
          :min="1"
          :controls="false"
          placeholder="用户 ID"
          style="width: 110px"
        />
        <el-button :icon="'Search'" @click="loadConversations(false)">查询</el-button>
      </div>

      <el-scrollbar v-loading="loadingList" class="conv-scroll">
        <el-empty v-if="conversations.length === 0" description="暂无会话" :image-size="70" />
        <div
          v-for="item in conversations"
          :key="item.id"
          class="conv-item"
          :class="{ active: selected?.id === item.id }"
          @click="selectConversation(item)"
        >
          <div class="flex-between">
            <span class="conv-user">用户 #{{ item.userId }}</span>
            <el-tag :type="item.status === 0 ? 'success' : 'info'" size="small">
              {{ item.statusDesc }}
            </el-tag>
          </div>
          <div class="conv-preview text-ellipsis">{{ item.lastMessage || '暂无消息' }}</div>
          <div class="flex-between conv-foot">
            <span class="muted small">{{ dateTime(item.lastMessageTime || item.createTime) }}</span>
            <el-badge v-if="item.agentUnread > 0" :value="item.agentUnread" :max="99" />
          </div>
        </div>
      </el-scrollbar>
    </el-card>

    <el-card shadow="never" class="chat-card">
      <template #header>
        <div v-if="selected" class="flex-between">
          <div>
            <span class="conv-title">用户 #{{ selected.userId }} 的会话</span>
            <el-tag class="status-tag" size="small" :type="closed ? 'info' : 'success'">
              {{ selected.statusDesc }}
            </el-tag>
          </div>
          <el-button v-if="!closed" v-perm="'chat:session:handle'" type="danger" plain size="small" @click="closeCurrent">
            结束会话
          </el-button>
        </div>
        <span v-else class="conv-title">在线接待</span>
      </template>

      <template v-if="selected">
        <div ref="messageBox" v-loading="loadingMessages" class="chat-messages">
          <template v-for="item in messages" :key="item.id || item.clientMsgId">
            <div v-if="item.senderType === 3" class="chat-bubble system">{{ item.content }}</div>
            <div v-else class="bubble-wrap" :class="{ mine: item.senderType === 2 }">
              <div class="chat-bubble" :class="item.senderType === 2 ? 'mine' : 'other'">{{ item.content }}</div>
              <div class="chat-time">{{ dateTime(item.createTime) }}</div>
            </div>
          </template>
          <div v-for="notice in systemNotices" :key="notice.key" class="chat-bubble system">
            {{ notice.content }}
          </div>
        </div>

        <div class="chat-input">
          <el-input
            v-model="input"
            type="textarea"
            :rows="2"
            maxlength="2000"
            show-word-limit
            :disabled="closed"
            :placeholder="closed ? '会话已结束' : '输入回复，Enter 发送，Shift + Enter 换行'"
            @keydown.enter.exact.prevent="send"
          />
          <div class="send-row">
            <span class="muted tip">WebSocket 连接：{{ connected ? '已连接' : '未连接（自动重连中）' }}</span>
            <el-button type="primary" :loading="sending" :disabled="closed || !input.trim()" @click="send">
              发送
            </el-button>
          </div>
        </div>
      </template>

      <el-empty v-else description="从左侧选择一个会话开始接待" />
    </el-card>
  </div>
</template>

<style scoped>
.chat-admin {
  display: flex;
  gap: 16px;
  height: calc(100vh - 100px);
}

.list-card {
  width: 320px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
}

.list-card :deep(.el-card__body) {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: 12px;
}

.head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter {
  display: flex;
  gap: 6px;
  margin-bottom: 10px;
}

.conv-scroll {
  flex: 1;
}

.conv-item {
  padding: 10px 12px;
  border-radius: 8px;
  cursor: pointer;
  margin-bottom: 4px;
}

.conv-item:hover {
  background: #f5f7fa;
}

.conv-item.active {
  background: #ecf5ff;
}

.conv-user {
  font-weight: 600;
  font-size: 14px;
}

.conv-preview {
  margin: 6px 0;
  font-size: 13px;
  color: var(--text-secondary);
}

.conv-foot {
  font-size: 12px;
}

.small {
  font-size: 12px;
}

.chat-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.chat-card :deep(.el-card__body) {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: 0;
}

.conv-title {
  font-weight: 600;
}

.status-tag {
  margin-left: 10px;
}

.bubble-wrap {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.bubble-wrap.mine {
  align-items: flex-end;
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
