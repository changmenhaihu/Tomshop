<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'

import { getCart, removeCartItems, selectCartItems, updateCartQuantity } from '@/api/cart'
import { useCartStore } from '@/stores/cart'
import type { Cart, CartItem } from '@/types'
import { money } from '@/utils/format'

const router = useRouter()
const cartStore = useCartStore()

const loading = ref(false)
const cart = ref<Cart>({
  items: [],
  itemCount: 0,
  totalQuantity: 0,
  selectedQuantity: 0,
  selectedAmount: 0,
  hasUnavailable: false,
})

const availableItems = computed(() => cart.value.items.filter((item) => item.available))
const allSelected = computed(
  () => availableItems.value.length > 0 && availableItems.value.every((item) => item.selected === 1),
)
const uncheckedCount = computed(() => availableItems.value.filter((item) => item.selected !== 1).length)
const canCheckout = computed(() => cart.value.selectedQuantity > 0)

async function load() {
  loading.value = true
  try {
    cart.value = await getCart()
    cartStore.totalQuantity = cart.value.totalQuantity
  } finally {
    loading.value = false
  }
}

async function toggleItem(item: CartItem, checked: boolean) {
  if (!item.available) return
  await selectCartItems([item.id], checked)
  await load()
}

async function toggleAll(checked: boolean) {
  await selectCartItems(
    availableItems.value.map((item) => item.id),
    checked,
  )
  await load()
}

async function changeQuantity(item: CartItem, value: number) {
  if (!value || value < 1) return
  await updateCartQuantity(item.id, value)
  await load()
}

async function removeItem(item: CartItem) {
  await ElMessageBox.confirm(`确定从购物车移除「${item.spuName}」吗？`, '移出购物车', { type: 'warning' })
  await removeCartItems([item.id])
  ElMessage.success('已移除')
  await load()
}

async function removeUnavailable() {
  const ids = cart.value.items.filter((item) => !item.available).map((item) => item.id)
  if (ids.length === 0) return
  await removeCartItems(ids)
  ElMessage.success('已清理失效商品')
  await load()
}

function checkout() {
  if (!canCheckout.value) {
    ElMessage.warning('请先勾选要结算的商品')
    return
  }
  router.push({ path: '/order/confirm', query: { source: '1' } })
}

onMounted(load)
</script>

<template>
  <div class="tn-wrap cart-page">
    <div class="cart-head">
      <div class="cart-title">
        <h2>购物车</h2>
        <span class="muted">共 {{ cart.itemCount }} 种商品</span>
      </div>
      <div class="cart-head-actions">
        <a v-if="cart.hasUnavailable" @click="removeUnavailable">清理失效商品</a>
        <span class="split"></span>
        <a @click="router.push('/')">继续购物</a>
      </div>
    </div>

    <div v-loading="loading" class="cart-body">
      <el-empty v-if="!loading && cart.items.length === 0" description="购物车还是空的，去挑几件吧">
        <el-button type="primary" @click="router.push('/')">去逛商城</el-button>
      </el-empty>

      <template v-else>
        <div class="cart-row cart-row--head">
          <div class="col-check">
            <el-checkbox :model-value="allSelected" @change="toggleAll(Boolean($event))">全选</el-checkbox>
          </div>
          <span class="col-product">商品信息</span>
          <span class="col-price">单价</span>
          <span class="col-qty">数量</span>
          <span class="col-subtotal">小计</span>
          <span class="col-action">操作</span>
        </div>

        <div v-for="item in cart.items" :key="item.id" class="cart-row" :class="{ 'cart-row--off': !item.available }">
          <div class="col-check">
            <el-checkbox
              :model-value="item.selected === 1"
              :disabled="!item.available"
              @change="toggleItem(item, Boolean($event))"
            />
          </div>

          <div class="col-product product">
            <div class="thumb" @click="router.push(`/product/${item.spuId}`)">
              <el-image :src="item.image" fit="cover">
                <template #error>
                  <div class="thumb-fallback"><el-icon><Picture /></el-icon></div>
                </template>
              </el-image>
            </div>
            <div class="product-info">
              <a class="name" @click="router.push(`/product/${item.spuId}`)">{{ item.spuName }}</a>
              <p class="spec">{{ item.skuName }}<span v-if="item.spec"> · {{ item.spec }}</span></p>
              <p v-if="!item.available" class="invalid">{{ item.unavailableReason || '商品已失效' }}</p>
              <p v-else class="stock-tip">库存 {{ item.stock }} 件 · 福建仓</p>
            </div>
          </div>

          <span class="col-price price">{{ money(item.price) }}</span>

          <div class="col-qty">
            <el-input-number
              :model-value="item.quantity"
              :min="1"
              :max="Math.max(item.stock, 1)"
              :disabled="!item.available"
              size="small"
              @change="changeQuantity(item, Number($event))"
            />
          </div>

          <span class="col-subtotal price subtotal">{{ money(item.subtotal) }}</span>

          <div class="col-action">
            <a @click="removeItem(item)">删除</a>
          </div>
        </div>

        <div class="cart-summary">
          <div class="summary-left">
            <el-checkbox :model-value="allSelected" @change="toggleAll(Boolean($event))">全选</el-checkbox>
            <a class="link" @click="removeUnavailable" v-if="cart.hasUnavailable">清理失效</a>
            <span class="muted">
              已选 <b>{{ cart.selectedQuantity }}</b> 件
              <template v-if="uncheckedCount > 0">，{{ uncheckedCount }} 件未勾选</template>
            </span>
          </div>
          <div class="summary-right">
            <div class="summary-amount">
              <span class="muted">商品合计</span>
              <span class="price total">{{ money(cart.selectedAmount) }}</span>
              <span class="muted freight">运费结算时计算</span>
            </div>
            <el-button type="primary" class="checkout" :disabled="!canCheckout" @click="checkout">
              去结算（{{ cart.selectedQuantity }}）
            </el-button>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.cart-page {
  padding-top: 22px;
  padding-bottom: 60px;
}

.cart-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 14px;
}

.cart-title {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.cart-title h2 {
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.3px;
}

.cart-title .muted {
  font-size: 12px;
}

.cart-head-actions {
  display: flex;
  align-items: center;
  gap: 14px;
  font-size: 12px;
  color: var(--tn-ink-2);
}

.cart-head-actions a {
  cursor: pointer;
}

.cart-head-actions a:hover {
  color: var(--tn-accent);
}

.split {
  width: 1px;
  height: 11px;
  background: var(--tn-line);
}

.cart-body {
  background: #fff;
  border: 1px solid var(--tn-line);
  border-radius: var(--tn-radius);
  overflow: hidden;
}

.cart-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 18px 20px;
  border-bottom: 1px solid var(--tn-line-soft);
  font-size: 13px;
}

.cart-row--head {
  padding: 12px 20px;
  background: #faf9f6;
  font-size: 12px;
  color: var(--tn-ink-3);
  border-bottom: 1px solid var(--tn-line);
}

.cart-row--off {
  background: #fbfaf8;
}

.col-check {
  width: 64px;
  flex-shrink: 0;
}

.col-product {
  flex: 1;
  min-width: 0;
}

.col-price,
.col-subtotal {
  width: 110px;
  text-align: center;
  flex-shrink: 0;
}

.col-qty {
  width: 130px;
  text-align: center;
  flex-shrink: 0;
}

.col-action {
  width: 56px;
  text-align: right;
  flex-shrink: 0;
  font-size: 12px;
  color: var(--tn-ink-3);
}

.col-action a {
  cursor: pointer;
}

.col-action a:hover {
  color: var(--tn-accent);
}

.product {
  display: flex;
  gap: 14px;
  align-items: center;
}

.thumb {
  width: 78px;
  height: 78px;
  border: 1px solid var(--tn-line-soft);
  background: #f5f3ef;
  border-radius: 2px;
  overflow: hidden;
  cursor: pointer;
  flex-shrink: 0;
}

.thumb :deep(.el-image) {
  width: 100%;
  height: 100%;
}

.thumb-fallback {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  color: #c9c6c0;
}

.product-info {
  min-width: 0;
}

.name {
  display: block;
  font-size: 14px;
  color: var(--tn-ink);
  line-height: 1.5;
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.name:hover {
  color: var(--tn-accent);
}

.spec {
  margin-top: 4px;
  font-size: 12px;
  color: var(--tn-ink-3);
}

.stock-tip {
  margin-top: 3px;
  font-size: 12px;
  color: #9aa0a7;
}

.invalid {
  margin-top: 4px;
  font-size: 12px;
  color: var(--tn-accent);
}

.subtotal {
  font-size: 15px;
}

.cart-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 16px 20px;
  background: #faf9f6;
}

.summary-left {
  display: flex;
  align-items: center;
  gap: 18px;
  font-size: 12px;
  color: var(--tn-ink-2);
}

.summary-left b {
  color: var(--tn-accent);
  font-weight: 600;
}

.summary-left .link {
  cursor: pointer;
}

.summary-left .link:hover {
  color: var(--tn-accent);
}

.summary-right {
  display: flex;
  align-items: center;
  gap: 24px;
}

.summary-amount {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 12px;
}

.summary-amount .total {
  font-size: 24px;
  letter-spacing: -0.5px;
}

.summary-amount .freight {
  font-size: 12px;
}

.checkout {
  width: 168px;
  height: 44px;
  font-size: 15px;
}

@media (max-width: 900px) {
  .col-price {
    display: none;
  }

  .cart-row {
    flex-wrap: wrap;
  }

  .cart-summary {
    flex-direction: column;
    align-items: stretch;
  }

  .summary-right {
    justify-content: space-between;
  }
}
</style>
