<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'

import { cancelOrder, finishOrder, getOrder, payOrder } from '@/api/order'
import type { Order } from '@/types'
import { dateTime, money, orderStatusText, orderStatusType, payTypeText } from '@/utils/format'

const route = useRoute()
const router = useRouter()

const loading = ref(false)
const order = ref<Order>()
const acting = ref(false)
const payDialogVisible = ref(false)
const payType = ref(1)

const timeline = computed(() => {
  if (!order.value) return []
  const items = [
    { label: '创建订单', time: order.value.createTime },
    { label: '完成支付', time: order.value.payTime },
    { label: '商家发货', time: order.value.deliveryTime },
    { label: '确认收货', time: order.value.finishTime },
    { label: '订单取消', time: order.value.cancelTime },
    { label: '超时关闭', time: order.value.closeTime },
  ]
  return items.filter((item) => item.time)
})

async function load() {
  loading.value = true
  try {
    order.value = await getOrder(Number(route.params.id))
    payType.value = order.value.payType || 1
  } finally {
    loading.value = false
  }
}

function openPay() {
  payDialogVisible.value = true
}

async function confirmPay() {
  if (!order.value) return
  acting.value = true
  try {
    await payOrder(order.value.id, payType.value)
    ElMessage.success('支付成功（模拟）')
    payDialogVisible.value = false
    await load()
  } finally {
    acting.value = false
  }
}

async function cancel() {
  if (!order.value) return
  await ElMessageBox.confirm('取消后库存会回补，确定要取消吗？', '取消订单', { type: 'warning' })
  await cancelOrder(order.value.id)
  ElMessage.success('订单已取消')
  await load()
}

async function finish() {
  if (!order.value) return
  await ElMessageBox.confirm('确认已经收到商品了吗？', '确认收货', { type: 'warning' })
  await finishOrder(order.value.id)
  ElMessage.success('已确认收货')
  await load()
}

onMounted(load)
</script>

<template>
  <div v-loading="loading" class="page">
    <el-breadcrumb class="crumb" separator="/">
      <el-breadcrumb-item :to="{ path: '/orders' }">我的订单</el-breadcrumb-item>
      <el-breadcrumb-item>订单详情</el-breadcrumb-item>
    </el-breadcrumb>

    <template v-if="order">
      <el-card shadow="never" class="section status-card">
        <div class="flex-between">
          <div>
            <h2 class="status-text">{{ order.statusDesc || orderStatusText(order.status) }}</h2>
            <p class="muted order-no">订单号：{{ order.orderNo }} · {{ dateTime(order.createTime) }} 下单</p>
          </div>
          <el-tag :type="orderStatusType(order.status)" size="large">{{ orderStatusText(order.status) }}</el-tag>
        </div>

        <div class="actions">
          <el-button v-if="order.canPay" type="danger" @click="openPay">立即支付</el-button>
          <el-button v-if="order.canCancel" @click="cancel">取消订单</el-button>
          <el-button v-if="order.canFinish" type="primary" @click="finish">确认收货</el-button>
          <el-button @click="router.push('/chat')">联系客服</el-button>
          <el-button text type="primary" @click="router.push('/orders')">返回列表</el-button>
        </div>
      </el-card>

      <el-card shadow="never" class="section">
        <template #header>收货信息</template>
        <div class="receiver">
          <span class="receiver-name">{{ order.receiverName }}</span>
          <span class="muted">{{ order.receiverPhone }}</span>
        </div>
        <div class="muted">{{ order.receiverAddress }}</div>
        <div v-if="order.remark" class="remark">备注：{{ order.remark }}</div>
      </el-card>

      <el-card shadow="never" class="section">
        <template #header>商品明细</template>
        <div v-for="item in order.items" :key="item.id" class="item-row">
          <el-image :src="item.productImage" fit="cover" class="thumb">
            <template #error>
              <div class="thumb-fallback"><el-icon><Picture /></el-icon></div>
            </template>
          </el-image>
          <div class="item-info">
            <div>{{ item.spuName }}</div>
            <div class="muted">{{ item.skuName }} <span v-if="item.skuSpec">/ {{ item.skuSpec }}</span></div>
          </div>
          <span class="muted">¥{{ money(item.price) }} × {{ item.quantity }}</span>
          <span class="price">{{ money(item.totalAmount) }}</span>
        </div>

        <el-divider />

        <div class="amounts">
          <div><span class="muted">商品总额</span><span>¥{{ money(order.totalAmount) }}</span></div>
          <div><span class="muted">运费</span><span>¥{{ money(order.freightAmount) }}</span></div>
          <div><span class="muted">优惠</span><span>- ¥{{ money(order.discountAmount) }}</span></div>
          <div><span class="muted">支付方式</span><span>{{ payTypeText(order.payType) }}</span></div>
          <div class="payable">
            <span>实付金额</span>
            <span class="price">{{ money(order.payAmount) }}</span>
          </div>
        </div>
      </el-card>

      <el-card shadow="never" class="section">
        <template #header>订单进度</template>
        <el-timeline>
          <el-timeline-item
            v-for="item in timeline"
            :key="item.label"
            :timestamp="dateTime(item.time)"
            placement="top"
          >
            {{ item.label }}
          </el-timeline-item>
        </el-timeline>
        <el-empty v-if="timeline.length === 0" description="暂无进度" :image-size="60" />
      </el-card>
    </template>

    <el-empty v-else-if="!loading" description="订单不存在">
      <el-button type="primary" @click="router.push('/orders')">返回订单列表</el-button>
    </el-empty>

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
.crumb {
  margin-bottom: 16px;
}

.section {
  margin-bottom: 16px;
  border-radius: 4px;
}

.status-card {
  border-left: 4px solid var(--brand);
}

.status-text {
  margin: 0 0 8px;
  font-size: 22px;
}

.order-no {
  margin: 0;
  font-size: 13px;
}

.actions {
  display: flex;
  gap: 10px;
  margin-top: 18px;
  justify-content: flex-end;
}

.receiver {
  display: flex;
  gap: 14px;
  margin-bottom: 6px;
}

.receiver-name {
  font-weight: 600;
}

.remark {
  margin-top: 10px;
  font-size: 13px;
  color: var(--text-secondary);
}

.item-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 0;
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

.item-info {
  flex: 1;
  min-width: 0;
}

.amounts {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}

.amounts > div {
  display: flex;
  width: 260px;
  justify-content: space-between;
}

.payable {
  font-size: 16px;
  font-weight: 600;
  padding-top: 8px;
  border-top: 1px dashed #ebeef5;
}

.payable .price {
  font-size: 24px;
}

.pay-types {
  margin-top: 16px;
}
</style>
