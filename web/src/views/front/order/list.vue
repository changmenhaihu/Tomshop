<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'

import { cancelOrder, finishOrder, pageOrders, payOrder } from '@/api/order'
import Pagination from '@/components/Pagination.vue'
import type { Order } from '@/types'
import { dateTime, money, orderStatusText, orderStatusType, payTypeText } from '@/utils/format'

const router = useRouter()

const tabs = [
  { label: '全部', value: undefined },
  { label: '待支付', value: 10 },
  { label: '已支付', value: 20 },
  { label: '已发货', value: 30 },
  { label: '已完成', value: 40 },
  { label: '已取消', value: 50 },
  { label: '已关闭', value: 60 },
]

const loading = ref(false)
const orders = ref<Order[]>([])
const total = ref(0)
const activeStatus = ref<number | undefined>(undefined)
const orderNo = ref('')

const query = reactive({ pageNum: 1, pageSize: 5 })

const payDialogVisible = ref(false)
const payingOrderId = ref<number>()
const payType = ref(1)
const acting = ref(false)

async function load() {
  loading.value = true
  try {
    const result = await pageOrders({
      pageNum: query.pageNum,
      pageSize: query.pageSize,
      status: activeStatus.value,
      orderNo: orderNo.value.trim() || undefined,
    })
    orders.value = result.records
    total.value = result.total
  } finally {
    loading.value = false
  }
}

function changeTab(value: number | undefined) {
  activeStatus.value = value
  query.pageNum = 1
  load()
}

function search() {
  query.pageNum = 1
  load()
}

function openPay(order: Order) {
  payingOrderId.value = order.id
  payType.value = order.payType || 1
  payDialogVisible.value = true
}

async function confirmPay() {
  if (!payingOrderId.value) return
  acting.value = true
  try {
    await payOrder(payingOrderId.value, payType.value)
    ElMessage.success('支付成功（模拟）')
    payDialogVisible.value = false
    await load()
  } finally {
    acting.value = false
  }
}

async function cancel(order: Order) {
  await ElMessageBox.confirm(`确定取消订单 ${order.orderNo} 吗？取消后库存将回补。`, '取消订单', {
    type: 'warning',
  })
  await cancelOrder(order.id)
  ElMessage.success('订单已取消')
  await load()
}

async function finish(order: Order) {
  await ElMessageBox.confirm('确认已经收到商品了吗？', '确认收货', { type: 'warning' })
  await finishOrder(order.id)
  ElMessage.success('已确认收货')
  await load()
}

onMounted(load)
</script>

<template>
  <div class="page">
    <div class="flex-between head">
      <h2 class="page-title" style="margin: 0">我的订单</h2>
      <div class="search">
        <el-input v-model="orderNo" placeholder="订单号" clearable style="width: 220px" @keyup.enter="search" />
        <el-button :icon="'Search'" @click="search">查询</el-button>
      </div>
    </div>

    <el-card shadow="never" class="list-card">
      <el-tabs :model-value="String(activeStatus ?? 'all')" @tab-change="changeTab(tabs.find((t) => String(t.value ?? 'all') === String($event))?.value)">
        <el-tab-pane
          v-for="tab in tabs"
          :key="String(tab.value ?? 'all')"
          :label="tab.label"
          :name="String(tab.value ?? 'all')"
        />
      </el-tabs>

      <div v-loading="loading">
        <el-empty v-if="!loading && orders.length === 0" description="暂无订单">
          <el-button type="primary" @click="router.push('/')">去购物</el-button>
        </el-empty>

        <div v-for="order in orders" :key="order.id" class="order-card">
          <div class="order-head">
            <div class="muted">
              订单号：{{ order.orderNo }}
              <span class="time">{{ dateTime(order.createTime) }}</span>
            </div>
            <el-tag :type="orderStatusType(order.status)">{{ order.statusDesc || orderStatusText(order.status) }}</el-tag>
          </div>

          <div class="order-body" @click="router.push(`/orders/${order.id}`)">
            <div class="thumbs">
              <el-image
                v-for="item in order.items.slice(0, 4)"
                :key="item.id"
                :src="item.productImage"
                fit="cover"
                class="thumb"
              >
                <template #error>
                  <div class="thumb-fallback"><el-icon><Picture /></el-icon></div>
                </template>
              </el-image>
              <span v-if="order.items.length > 4" class="muted more">+{{ order.items.length - 4 }}</span>
            </div>

            <div class="summary">
              <div class="names text-ellipsis">
                {{ order.items.map((item) => item.spuName).join('、') }}
              </div>
              <div class="muted">共 {{ order.totalQuantity }} 件 · {{ payTypeText(order.payType) }}</div>
            </div>

            <div class="amount">
              <div class="price">{{ money(order.payAmount) }}</div>
              <div class="muted">含运费 ¥{{ money(order.freightAmount) }}</div>
            </div>
          </div>

          <div class="order-actions">
            <el-button size="small" @click="router.push(`/orders/${order.id}`)">查看详情</el-button>
            <el-button v-if="order.canPay" size="small" type="danger" @click="openPay(order)">立即支付</el-button>
            <el-button v-if="order.canCancel" size="small" @click="cancel(order)">取消订单</el-button>
            <el-button v-if="order.canFinish" size="small" type="primary" @click="finish(order)">确认收货</el-button>
            <el-button v-if="order.status === 10 || order.status === 20" size="small" text type="primary" @click="router.push('/chat')">
              联系客服
            </el-button>
          </div>
        </div>
      </div>

      <Pagination
        v-model:page="query.pageNum"
        v-model:size="query.pageSize"
        :total="total"
        :sizes="[5, 10, 20]"
        @change="load"
      />
    </el-card>

    <el-dialog v-model="payDialogVisible" title="模拟支付" width="420px">
      <p class="muted">本项目不接入真实支付渠道，点击「确认支付」即视为支付成功。</p>
      <el-radio-group v-model="payType" class="pay-types">
        <el-radio :value="1">支付宝</el-radio>
        <el-radio :value="2">微信</el-radio>
        <el-radio :value="3">银行卡</el-radio>
      </el-radio-group>
      <template #footer>
        <el-button @click="payDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="acting" @click="confirmPay">确认支付</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.head {
  margin-bottom: 16px;
}

.search {
  display: flex;
  gap: 8px;
}

.list-card {
  border-radius: 4px;
}

.order-card {
  border: 1px solid #ebeef5;
  border-radius: 4px;
  padding: 14px 16px;
  margin-bottom: 14px;
}

.order-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  padding-bottom: 10px;
  border-bottom: 1px solid #f2f3f5;
}

.time {
  margin-left: 14px;
}

.order-body {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 14px 0;
  cursor: pointer;
}

.thumbs {
  display: flex;
  gap: 8px;
  align-items: center;
}

.thumb {
  width: 62px;
  height: 62px;
  border-radius: 3px;
  background: #f5f3ef;
}

.thumb-fallback {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  color: #c0c4cc;
}

.summary {
  flex: 1;
  min-width: 0;
}

.names {
  margin-bottom: 6px;
}

.amount {
  text-align: right;
  min-width: 120px;
}

.amount .price {
  font-size: 20px;
}

.order-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid #f2f3f5;
}

.pay-types {
  margin-top: 16px;
}
</style>
