<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'

import { pageConversations } from '@/api/chat'
import { pageAllOrders } from '@/api/order'
import { pageSpu } from '@/api/product'
import { pageUsers } from '@/api/system'
import { useUserStore } from '@/stores/user'
import type { Order } from '@/types'
import { money, orderStatusType, dateTime } from '@/utils/format'

const router = useRouter()
const user = useUserStore()

const stats = reactive({
  products: 0,
  orders: 0,
  ongoingChats: 0,
  users: 0,
})

const recentOrders = ref<Order[]>([])
const loading = ref(false)

async function safe<T>(task: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await task()
  } catch {
    return fallback
  }
}

onMounted(async () => {
  loading.value = true
  try {
    const [products, orders, chats, users] = await Promise.all([
      safe(() => pageSpu({ pageNum: 1, pageSize: 1 }), { total: 0 } as any),
      safe(() => pageAllOrders({ pageNum: 1, pageSize: 5 }), { total: 0, records: [] } as any),
      safe(() => pageConversations({ pageNum: 1, pageSize: 1, status: 0 }), { total: 0 } as any),
      safe(() => pageUsers({ pageNum: 1, pageSize: 1 }), { total: 0 } as any),
    ])
    stats.products = products.total
    stats.orders = orders.total
    stats.ongoingChats = chats.total
    stats.users = users.total
    recentOrders.value = orders.records
  } finally {
    loading.value = false
  }
})

const cards = [
  { key: 'products', label: '在售商品', icon: 'ShoppingCart', color: '#409eff', path: '/admin/product/spu' },
  { key: 'orders', label: '订单总数', icon: 'Tickets', color: '#67c23a', path: '/admin/order/list' },
  { key: 'ongoingChats', label: '进行中会话', icon: 'ChatDotRound', color: '#e6a23c', path: '/admin/chat/list' },
  { key: 'users', label: '系统用户', icon: 'User', color: '#f56c6c', path: '/admin/system/user' },
]
</script>

<template>
  <div v-loading="loading" class="dashboard">
    <el-card shadow="never" class="welcome">
      <div class="flex-between">
        <div>
          <h2>你好，{{ user.displayName }}</h2>
          <p class="muted">今天是 {{ dateTime(new Date().toISOString()) }}，欢迎回到 TomShop 管理后台。</p>
        </div>
        <el-button type="primary" plain @click="router.push('/')">前往前台商城</el-button>
      </div>
    </el-card>

    <div class="stat-grid">
      <el-card
        v-for="card in cards"
        :key="card.key"
        shadow="hover"
        class="stat-card"
        @click="router.push(card.path)"
      >
        <div class="stat-inner">
          <div class="stat-icon" :style="{ background: `${card.color}1a`, color: card.color }">
            <el-icon :size="26"><component :is="card.icon" /></el-icon>
          </div>
          <div>
            <div class="stat-value">{{ (stats as any)[card.key] }}</div>
            <div class="muted">{{ card.label }}</div>
          </div>
        </div>
      </el-card>
    </div>

    <el-card shadow="never" class="recent">
      <template #header>
        <div class="flex-between">
          <span>最近订单</span>
          <el-button text type="primary" @click="router.push('/admin/order/list')">查看全部</el-button>
        </div>
      </template>

      <el-table :data="recentOrders" style="width: 100%">
        <el-table-column prop="orderNo" label="订单号" min-width="190" />
        <el-table-column prop="receiverName" label="收货人" width="110" />
        <el-table-column label="金额" width="120">
          <template #default="{ row }">
            <span class="price">{{ money(row.payAmount) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="110">
          <template #default="{ row }">
            <el-tag :type="orderStatusType(row.status)" size="small">{{ row.statusDesc }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="下单时间" width="170">
          <template #default="{ row }">{{ dateTime(row.createTime) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="100">
          <template #default="{ row }">
            <el-button text type="primary" size="small" @click="router.push('/admin/order/list')">
              去处理
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="recentOrders.length === 0" description="暂无订单" :image-size="70" />
    </el-card>
  </div>
</template>

<style scoped>
.welcome {
  border-radius: 10px;
  margin-bottom: 18px;
}

.welcome h2 {
  margin: 0 0 6px;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 16px;
  margin-bottom: 18px;
}

.stat-card {
  border-radius: 10px;
  cursor: pointer;
}

.stat-inner {
  display: flex;
  align-items: center;
  gap: 16px;
}

.stat-icon {
  width: 52px;
  height: 52px;
  border-radius: 12px;
  display: grid;
  place-items: center;
}

.stat-value {
  font-size: 26px;
  font-weight: 700;
  line-height: 1.2;
}

.recent {
  border-radius: 10px;
}
</style>
