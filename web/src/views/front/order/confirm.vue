<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

import { listAddresses } from '@/api/address'
import { previewOrder, submitOrder } from '@/api/order'
import { getSpu } from '@/api/product'
import AddressDialog from '@/components/AddressDialog.vue'
import type { Address, OrderItem, OrderPreview } from '@/types'
import { money } from '@/utils/format'

const route = useRoute()
const router = useRouter()

const source = computed<1 | 2>(() => (route.query.source === '2' ? 2 : 1))

const loading = ref(false)
const submitting = ref(false)
const addresses = ref<Address[]>([])
const selectedAddressId = ref<number>()
const preview = ref<OrderPreview>()
const payType = ref(1)
const remark = ref('')
const addressDialogVisible = ref(false)

const selectedAddress = computed(() => addresses.value.find((item) => item.id === selectedAddressId.value))

/** 与后端 OrderConstants 一致：满 99 包邮，否则 12 元。购物车来源以 preview 接口为准 */
const FREE_FREIGHT_THRESHOLD = 99
const FLAT_FREIGHT = 12

async function loadAddresses(preferDefault = true) {
  addresses.value = await listAddresses()
  const current = addresses.value.find((item) => item.id === selectedAddressId.value)
  if (current) return
  const preferred = preferDefault
    ? addresses.value.find((item) => item.isDefault === 1) || addresses.value[0]
    : addresses.value[0]
  selectedAddressId.value = preferred?.id
}

async function loadPreview() {
  if (!selectedAddressId.value) {
    preview.value = undefined
    return
  }

  loading.value = true
  try {
    if (source.value === 1) {
      preview.value = await previewOrder(selectedAddressId.value)
      return
    }

    // 立即购买：后端 preview 仅支持「购物车已勾选条目」，这里按同一口径本地计算
    const spuId = Number(route.query.spuId)
    // 后端 Long 序列化为字符串，SKU 匹配必须按字符串比较
    const skuId = route.query.skuId == null ? '' : String(route.query.skuId)
    const quantity = Math.max(Number(route.query.quantity) || 1, 1)
    if (!spuId || !skuId) {
      preview.value = undefined
      return
    }
    const spu = await getSpu(spuId)
    const sku = spu.skuList.find((item) => String(item.id) === skuId)
    if (!sku) {
      preview.value = undefined
      return
    }
    const totalAmount = Number(sku.price) * quantity
    const freightAmount = totalAmount >= FREE_FREIGHT_THRESHOLD ? 0 : FLAT_FREIGHT
    const item: OrderItem = {
      id: 0,
      orderId: 0,
      orderNo: '',
      spuId: spu.id,
      skuId: sku.id,
      spuName: spu.name,
      skuName: sku.skuName,
      skuSpec: sku.spec,
      productImage: sku.image || spu.mainImage,
      price: Number(sku.price),
      quantity,
      totalAmount,
    }
    preview.value = {
      items: [item],
      receiverName: selectedAddress.value?.receiverName || '',
      receiverPhone: selectedAddress.value?.receiverPhone || '',
      receiverAddress: selectedAddress.value?.fullAddress || '',
      totalAmount,
      freightAmount,
      discountAmount: 0,
      payAmount: totalAmount + freightAmount,
      totalQuantity: quantity,
    }
  } finally {
    loading.value = false
  }
}

watch(selectedAddressId, () => {
  loadPreview()
})

async function handleAddressSaved() {
  await loadAddresses(false)
  // 新地址如果被设为默认，直接选中它
  const newest = addresses.value.find((item) => item.isDefault === 1)
  if (newest) selectedAddressId.value = newest.id
  await loadPreview()
}

async function submit() {
  if (!selectedAddressId.value) {
    ElMessage.warning('请先选择收货地址')
    return
  }
  if (!preview.value || preview.value.items.length === 0) {
    ElMessage.warning('没有可结算的商品')
    return
  }

  submitting.value = true
  try {
    const order = await submitOrder({
      source: source.value,
      addressId: selectedAddressId.value,
      skuId: source.value === 2 ? Number(route.query.skuId) : undefined,
      quantity: source.value === 2 ? Number(route.query.quantity) : undefined,
      payType: payType.value,
      remark: remark.value || undefined,
    })
    ElMessage.success('下单成功，请在 30 分钟内完成支付')
    router.replace(`/orders/${order.id}`)
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  await loadAddresses()
  await loadPreview()
})
</script>

<template>
  <div class="page">
    <h2 class="page-title">确认订单</h2>

    <el-card shadow="never" class="section">
      <template #header>
        <div class="flex-between">
          <span>收货地址</span>
          <el-button type="primary" text @click="addressDialogVisible = true">+ 新增地址</el-button>
        </div>
      </template>

      <el-empty v-if="addresses.length === 0" description="还没有收货地址，请先添加" :image-size="70">
        <el-button type="primary" @click="addressDialogVisible = true">新增地址</el-button>
      </el-empty>

      <div v-else class="address-list">
        <div
          v-for="item in addresses"
          :key="item.id"
          class="address-card"
          :class="{ active: item.id === selectedAddressId }"
          @click="selectedAddressId = item.id"
        >
          <div class="flex-between">
            <span class="receiver">{{ item.receiverName }}　{{ item.receiverPhone }}</span>
            <el-tag v-if="item.isDefault === 1" size="small" type="danger">默认</el-tag>
          </div>
          <div class="muted address-text">{{ item.fullAddress }}</div>
        </div>
      </div>
    </el-card>

    <el-card v-loading="loading" shadow="never" class="section">
      <template #header>商品清单</template>

      <el-empty v-if="!loading && !preview" description="没有可结算的商品">
        <el-button type="primary" @click="router.push('/cart')">返回购物车</el-button>
      </el-empty>

      <template v-else-if="preview">
        <div v-for="item in preview.items" :key="item.skuId" class="item-row">
          <el-image :src="item.productImage" fit="cover" class="thumb">
            <template #error>
              <div class="thumb-fallback"><el-icon><Picture /></el-icon></div>
            </template>
          </el-image>
          <div class="item-info">
            <div>{{ item.spuName }}</div>
            <div class="muted">{{ item.skuName }}</div>
          </div>
          <span class="muted">x{{ item.quantity }}</span>
          <span class="price">{{ money(item.totalAmount) }}</span>
        </div>

        <el-divider />

        <div class="amounts">
          <div><span class="muted">商品总额</span><span>¥{{ money(preview.totalAmount) }}</span></div>
          <div><span class="muted">运费</span><span>¥{{ money(preview.freightAmount) }}</span></div>
          <div><span class="muted">优惠</span><span>- ¥{{ money(preview.discountAmount) }}</span></div>
          <div class="payable">
            <span>应付金额</span>
            <span class="price">{{ money(preview.payAmount) }}</span>
          </div>
        </div>
      </template>
    </el-card>

    <el-card shadow="never" class="section">
      <template #header>支付方式与备注</template>
      <el-form label-width="90px">
        <el-form-item label="支付方式">
          <el-radio-group v-model="payType">
            <el-radio :value="1">支付宝</el-radio>
            <el-radio :value="2">微信</el-radio>
            <el-radio :value="3">银行卡</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="订单备注">
          <el-input v-model="remark" type="textarea" :rows="2" maxlength="200" show-word-limit placeholder="选填" />
        </el-form-item>
      </el-form>
    </el-card>

    <div class="submit-bar">
      <div class="muted">共 {{ preview?.totalQuantity ?? 0 }} 件，应付</div>
      <span class="price total">{{ money(preview?.payAmount) }}</span>
      <el-button type="danger" size="large" :loading="submitting" :disabled="!preview" @click="submit">
        提交订单
      </el-button>
    </div>

    <AddressDialog v-model="addressDialogVisible" @saved="handleAddressSaved" />
  </div>
</template>

<style scoped>
.section {
  margin-bottom: 16px;
  border-radius: 4px;
}

.address-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px;
}

.address-card {
  border: 1px solid #ebeef5;
  border-radius: 3px;
  padding: 12px 14px;
  cursor: pointer;
  transition: border-color 0.15s ease;
}

.address-card:hover {
  border-color: #c6e2ff;
}

.address-card.active {
  border-color: var(--brand);
  background: #f1f4f2;
}

.receiver {
  font-weight: 600;
}

.address-text {
  margin-top: 8px;
  font-size: 13px;
  line-height: 1.5;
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

.submit-bar {
  position: sticky;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 16px;
  padding: 14px 20px;
  background: #fff;
  border-radius: 4px;
  box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.06);
}

.total {
  font-size: 26px;
}
</style>
