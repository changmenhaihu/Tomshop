<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'

import { deliverOrder, getAnyOrder, pageAllOrders } from '@/api/order'
import Pagination from '@/components/Pagination.vue'
import type { Order } from '@/types'
import { dateTime, money, orderStatusType, payTypeText } from '@/utils/format'

const loading = ref(false)
const orders = ref<Order[]>([])
const total = ref(0)

const query = reactive({
  pageNum: 1,
  pageSize: 10,
  status: undefined as number | undefined,
  orderNo: '',
  userId: undefined as number | undefined,
})

const statusOptions = [
  { label: '待支付', value: 10 },
  { label: '已支付', value: 20 },
  { label: '已发货', value: 30 },
  { label: '已完成', value: 40 },
  { label: '已取消', value: 50 },
  { label: '已关闭', value: 60 },
]

const detailVisible = ref(false)
const detailLoading = ref(false)
const currentOrder = ref<Order>()
const delivering = ref(false)

async function load() {
  loading.value = true
  try {
    const result = await pageAllOrders({
      pageNum: query.pageNum,
      pageSize: query.pageSize,
      status: query.status,
      orderNo: query.orderNo.trim() || undefined,
      userId: query.userId,
    })
    orders.value = result.records
    total.value = result.total
  } finally {
    loading.value = false
  }
}

function search() {
  query.pageNum = 1
  load()
}

function resetQuery() {
  query.status = undefined
  query.orderNo = ''
  query.userId = undefined
  search()
}

async function openDetail(row: Order) {
  detailVisible.value = true
  detailLoading.value = true
  try {
    currentOrder.value = await getAnyOrder(row.id)
  } finally {
    detailLoading.value = false
  }
}

async function deliver(row: Order) {
  await ElMessageBox.confirm(`确认对订单 ${row.orderNo} 执行发货吗？`, '订单发货', { type: 'warning' })
  delivering.value = true
  try {
    await deliverOrder(row.id)
    ElMessage.success('发货成功')
    await load()
    if (currentOrder.value?.id === row.id) {
      currentOrder.value = await getAnyOrder(row.id)
    }
  } finally {
    delivering.value = false
  }
}

onMounted(load)
</script>

<template>
  <div>
    <el-card shadow="never" class="filter-card">
      <div class="toolbar">
        <el-input
          v-model="query.orderNo"
          placeholder="订单号"
          clearable
          style="width: 210px"
          @keyup.enter="search"
          @clear="search"
        />
        <el-input-number
          v-model="query.userId"
          :min="1"
          :controls="false"
          placeholder="用户 ID"
          style="width: 130px"
        />
        <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 140px" @change="search">
          <el-option v-for="item in statusOptions" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
        <el-button type="primary" :icon="'Search'" @click="search">查询</el-button>
        <el-button :icon="'Refresh'" @click="resetQuery">重置</el-button>
      </div>
    </el-card>

    <el-card shadow="never">
      <el-table v-loading="loading" :data="orders" style="width: 100%">
        <el-table-column prop="orderNo" label="订单号" min-width="190" />
        <el-table-column prop="userId" label="用户 ID" width="170" />
        <el-table-column label="收货人" width="150">
          <template #default="{ row }">
            <div>{{ row.receiverName }}</div>
            <div class="muted small">{{ row.receiverPhone }}</div>
          </template>
        </el-table-column>
        <el-table-column label="商品" min-width="220">
          <template #default="{ row }">
            <span class="text-ellipsis names">
              {{ row.items.map((item: any) => item.spuName).join('、') }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="金额" width="120">
          <template #default="{ row }"><span class="price">{{ money(row.payAmount) }}</span></template>
        </el-table-column>
        <el-table-column label="状态" width="110">
          <template #default="{ row }">
            <el-tag :type="orderStatusType(row.status)" size="small">{{ row.statusDesc }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="下单时间" width="170">
          <template #default="{ row }">{{ dateTime(row.createTime) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button text type="primary" size="small" @click="openDetail(row as Order)">详情</el-button>
            <el-button
              v-if="row.canDeliver"
              v-perm="'order:info:deliver'"
              text
              type="warning"
              size="small"
              @click="deliver(row as Order)"
            >
              发货
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <Pagination v-model:page="query.pageNum" v-model:size="query.pageSize" :total="total" @change="load" />
    </el-card>

    <el-dialog v-model="detailVisible" title="订单详情" width="760px" top="5vh">
      <div v-loading="detailLoading">
        <template v-if="currentOrder">
          <el-descriptions :column="2" border>
            <el-descriptions-item label="订单号">{{ currentOrder.orderNo }}</el-descriptions-item>
            <el-descriptions-item label="状态">
              <el-tag :type="orderStatusType(currentOrder.status)" size="small">{{ currentOrder.statusDesc }}</el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="用户 ID">{{ currentOrder.userId }}</el-descriptions-item>
            <el-descriptions-item label="支付方式">{{ payTypeText(currentOrder.payType) }}</el-descriptions-item>
            <el-descriptions-item label="收货人">
              {{ currentOrder.receiverName }} / {{ currentOrder.receiverPhone }}
            </el-descriptions-item>
            <el-descriptions-item label="下单时间">{{ dateTime(currentOrder.createTime) }}</el-descriptions-item>
            <el-descriptions-item label="收货地址" :span="2">{{ currentOrder.receiverAddress }}</el-descriptions-item>
            <el-descriptions-item label="备注" :span="2">{{ currentOrder.remark || '-' }}</el-descriptions-item>
            <el-descriptions-item label="支付时间">{{ dateTime(currentOrder.payTime) }}</el-descriptions-item>
            <el-descriptions-item label="发货时间">{{ dateTime(currentOrder.deliveryTime) }}</el-descriptions-item>
          </el-descriptions>

          <el-divider content-position="left">商品明细</el-divider>
          <el-table :data="currentOrder.items" size="small">
            <el-table-column label="商品" min-width="220">
              <template #default="{ row }">
                <div>{{ row.spuName }}</div>
                <div class="muted small">{{ row.skuName }}</div>
              </template>
            </el-table-column>
            <el-table-column label="单价" width="100">
              <template #default="{ row }">¥{{ money(row.price) }}</template>
            </el-table-column>
            <el-table-column prop="quantity" label="数量" width="80" />
            <el-table-column label="小计" width="110">
              <template #default="{ row }">¥{{ money(row.totalAmount) }}</template>
            </el-table-column>
          </el-table>

          <div class="amount-line">
            商品总额 ¥{{ money(currentOrder.totalAmount) }} ＋ 运费 ¥{{ money(currentOrder.freightAmount) }}
            ＝ 应付 <span class="price">{{ money(currentOrder.payAmount) }}</span>
          </div>
        </template>
      </div>

      <template #footer>
        <el-button @click="detailVisible = false">关闭</el-button>
        <el-button
          v-if="currentOrder?.canDeliver"
          v-perm="'order:info:deliver'"
          type="primary"
          :loading="delivering"
          @click="deliver(currentOrder)"
        >
          发货
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.filter-card {
  margin-bottom: 16px;
}

.toolbar {
  margin-bottom: 0;
}

.small {
  font-size: 12px;
}

.names {
  display: inline-block;
  max-width: 100%;
}

.amount-line {
  margin-top: 16px;
  text-align: right;
}

.amount-line .price {
  font-size: 22px;
}
</style>
