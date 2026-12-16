<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

import { addToCart } from '@/api/cart'
import { getSpu, pageSpu } from '@/api/product'
import ProductCard from '@/components/ProductCard.vue'
import { useCartStore } from '@/stores/cart'
import { useUserStore } from '@/stores/user'
import type { Spu, SpuDetail } from '@/types'
import { money } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const user = useUserStore()
const cart = useCartStore()

const loading = ref(false)
const detail = ref<SpuDetail>()
const related = ref<Spu[]>([])
const selectedSkuId = ref<number>()
const quantity = ref(1)
const adding = ref(false)
const activeImage = ref(0)
const activeTab = ref('detail')

const selectedSku = computed(() => detail.value?.skuList.find((sku) => sku.id === selectedSkuId.value))

const gallery = computed(() => {
  if (!detail.value) return []
  const list: string[] = []
  if (detail.value.mainImage) list.push(detail.value.mainImage)
  if (detail.value.images) {
    try {
      const parsed = JSON.parse(detail.value.images.replace(/'/g, '"'))
      if (Array.isArray(parsed)) {
        parsed.forEach((url) => typeof url === 'string' && list.push(url))
      }
    } catch {
      // 非 JSON 时按逗号分隔兜底
      detail.value.images.split(',').forEach((url) => url.trim() && list.push(url.trim()))
    }
  }
  return [...new Set(list)]
})

const maxQuantity = computed(() => Math.max(selectedSku.value?.stock ?? 1, 1))

/** 规格明细：{"颜色":"原色钛金属","容量":"256GB"} -> 表格行 */
const specRows = computed(() => {
  const raw = selectedSku.value?.spec
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw.replace(/'/g, '"')) as Record<string, string>
    return Object.entries(parsed)
  } catch {
    return []
  }
})

const totalStock = computed(() => (detail.value?.skuList ?? []).reduce((sum, sku) => sum + sku.stock, 0))

async function load() {
  loading.value = true
  activeImage.value = 0
  activeTab.value = 'detail'
  try {
    detail.value = await getSpu(Number(route.params.id))
    const firstAvailable =
      detail.value.skuList.find((sku) => sku.status === 1 && sku.stock > 0) || detail.value.skuList[0]
    selectedSkuId.value = firstAvailable?.id
    quantity.value = 1
    loadRelated(detail.value)
  } finally {
    loading.value = false
  }
}

/** 同分类下挑 4 件做「看了又看」，不足则用同价位商品补位 */
async function loadRelated(current: SpuDetail) {
  try {
    const page = await pageSpu({ categoryId: current.categoryId, pageNum: 1, pageSize: 8, status: 1 })
    related.value = page.records.filter((item) => item.id !== current.id).slice(0, 4)
  } catch {
    related.value = []
  }
}

function goProduct(id: number) {
  if (id === detail.value?.id) return
  router.push(`/product/${id}`)
}

function requireLogin(): boolean {
  if (user.isLoggedIn) return true
  router.push({ path: '/login', query: { redirect: route.fullPath } })
  return false
}

async function handleAddCart() {
  if (!requireLogin()) return
  const sku = selectedSku.value
  if (!sku) {
    ElMessage.warning('请先选择规格')
    return
  }
  if (sku.stock < quantity.value) {
    ElMessage.warning('库存不足，请调整数量')
    return
  }
  adding.value = true
  try {
    await addToCart(sku.id, quantity.value)
    ElMessage.success('已加入购物车')
    cart.refresh()
  } finally {
    adding.value = false
  }
}

function buyNow() {
  if (!requireLogin()) return
  const sku = selectedSku.value
  if (!sku) {
    ElMessage.warning('请先选择规格')
    return
  }
  router.push({
    path: '/order/confirm',
    query: {
      source: '2',
      spuId: String(detail.value?.id),
      skuId: String(sku.id),
      quantity: String(quantity.value),
    },
  })
}

watch(() => route.params.id, load)

onMounted(load)
</script>

<template>
  <div class="detail-page tn-wrap">
    <el-breadcrumb class="crumb" separator="/">
      <el-breadcrumb-item :to="{ path: '/' }">首页</el-breadcrumb-item>
      <el-breadcrumb-item :to="{ path: '/', query: { categoryId: detail?.categoryId } }">
        {{ detail?.categoryName || '全部商品' }}
      </el-breadcrumb-item>
      <el-breadcrumb-item>{{ detail?.name || '商品详情' }}</el-breadcrumb-item>
    </el-breadcrumb>

    <div v-loading="loading" class="main-card">
      <template v-if="detail">
        <div class="detail-top">
          <div class="gallery">
            <div class="main-image">
              <el-image :src="gallery[activeImage]" fit="cover">
                <template #error>
                  <div class="image-fallback"><el-icon><Picture /></el-icon></div>
                </template>
              </el-image>
            </div>
            <div class="thumbs">
              <button
                v-for="(url, index) in gallery"
                :key="url"
                type="button"
                class="thumb"
                :class="{ active: activeImage === index }"
                @mouseenter="activeImage = index"
                @click="activeImage = index"
              >
                <img :src="url" :alt="`${detail.name} 图 ${index + 1}`" />
              </button>
            </div>
          </div>

          <div class="buy-panel">
            <h1>{{ detail.name }}</h1>
            <p class="subtitle">{{ detail.subtitle }}</p>

            <div class="price-band">
              <div class="price-band-main">
                <span class="price price-lg">{{ money(selectedSku?.price ?? detail.price) }}</span>
                <span class="price-note">含税价 · 单笔满 99 元包邮</span>
              </div>
              <div class="price-band-side">
                <span>累计成交</span>
                <strong>{{ detail.sales }}</strong>
                <span>件</span>
              </div>
            </div>

            <div class="promo-row">
              <span class="promo-label">优惠</span>
              <div class="promo-list">
                <span class="promo-item">满 3000 减 200</span>
                <span class="promo-item">满 8000 减 600</span>
                <span class="promo-item promo-item--plain">部分机型 6 期免息</span>
              </div>
            </div>

            <div class="service-row">
              <span class="promo-label">服务</span>
              <div class="service-list">
                <span>福建仓发货</span>
                <span>16:00 前付款当日发出</span>
                <span>七天无理由退货</span>
                <span>全国联保</span>
              </div>
            </div>

            <div class="spec-block">
              <span class="promo-label">规格</span>
              <div class="sku-list">
                <button
                  v-for="sku in detail.skuList"
                  :key="sku.id"
                  type="button"
                  class="sku"
                  :class="{ active: selectedSkuId === sku.id, disabled: sku.status !== 1 || sku.stock <= 0 }"
                  :disabled="sku.status !== 1 || sku.stock <= 0"
                  @click="selectedSkuId = sku.id"
                >
                  {{ sku.skuName }}
                </button>
              </div>
            </div>

            <div class="qty-block">
              <span class="promo-label">数量</span>
              <el-input-number v-model="quantity" :min="1" :max="maxQuantity" />
              <span class="stock-note">
                库存 {{ selectedSku?.stock ?? 0 }} 件
                <template v-if="totalStock > 0">· 全规格共 {{ totalStock }} 件</template>
              </span>
            </div>

            <div class="actions">
              <el-button class="btn-cart" size="large" :loading="adding" @click="handleAddCart">加入购物车</el-button>
              <el-button class="btn-buy" size="large" @click="buyNow">立即购买</el-button>
              <a class="chat-link" @click="router.push('/chat')">联系客服</a>
            </div>

            <div class="meta-row">
              <span>商品编号 {{ detail.id }}</span>
              <span>由 TomShop 自营发货</span>
            </div>

            <el-alert
              v-if="detail.status !== 1"
              class="off-alert"
              title="该商品已下架，暂时无法购买"
              type="warning"
              :closable="false"
              show-icon
            />
          </div>
        </div>

        <div class="tabs">
          <div class="tab-head">
            <a :class="{ active: activeTab === 'detail' }" @click="activeTab = 'detail'">商品详情</a>
            <a :class="{ active: activeTab === 'spec' }" @click="activeTab = 'spec'">规格参数</a>
            <a :class="{ active: activeTab === 'service' }" @click="activeTab = 'service'">售后保障</a>
          </div>

          <div v-show="activeTab === 'detail'" class="tab-body">
            <!-- detail 是后台编辑的富文本；演示项目直接渲染，生产环境需先做 HTML 清洗 -->
            <div v-if="detail.detail" class="pd-html" v-html="detail.detail" />
            <p v-else class="muted">商家暂未填写图文详情。</p>
          </div>

          <div v-show="activeTab === 'spec'" class="tab-body">
            <table class="pd-table spec-table">
              <tbody>
                <tr>
                  <th>商品名称</th>
                  <td>{{ detail.name }}</td>
                </tr>
                <tr>
                  <th>商品分类</th>
                  <td>{{ detail.categoryName || '-' }}</td>
                </tr>
                <tr v-for="[key, value] in specRows" :key="key">
                  <th>{{ key }}</th>
                  <td>{{ value }}</td>
                </tr>
                <tr>
                  <th>可选规格</th>
                  <td>{{ detail.skuList.map((sku) => sku.skuName).join(' / ') }}</td>
                </tr>
                <tr>
                  <th>累计销量</th>
                  <td>{{ detail.sales }} 件</td>
                </tr>
              </tbody>
            </table>
            <p class="form-tip">参数由商品资料自动生成，个别型号以实物为准。</p>
          </div>

          <div v-show="activeTab === 'service'" class="tab-body service-text">
            <h3>退换货政策</h3>
            <p>签收后 7 天内，商品与包装保持完好、不影响二次销售的情况下可申请无理由退货；15 天内出现非人为质量问题可换新。</p>
            <h3>保修说明</h3>
            <p>本店所售商品均为官方渠道行货，享受品牌全国联保。保修期内凭订单号联系客服即可预约检测，无需提供纸质发票。</p>
            <h3>发票</h3>
            <p>默认开具电子普通发票，下单备注抬头与税号即可；企业采购可联系客服开具增值税专用发票。</p>
            <h3>配送</h3>
            <p>福建仓 16:00 前付款当日发出，默认顺丰；偏远地区可能需要 3-5 天，具体以物流信息为准。</p>
          </div>
        </div>
        <div v-if="related.length" class="related">
          <div class="related-head">
            <h3>看了又看</h3>
            <span>同分类下其他 {{ related.length }} 件在售商品</span>
          </div>
          <div class="related-grid">
            <ProductCard v-for="item in related" :key="item.id" :spu="item" @select="goProduct(item.id)" />
          </div>
        </div>
      </template>

      <el-empty v-else-if="!loading" description="商品不存在或已下架">
        <el-button type="primary" @click="router.push('/')">返回首页</el-button>
      </el-empty>
    </div>
  </div>
</template>

<style scoped>
.detail-page {
  padding-top: 18px;
  padding-bottom: 56px;
}

.crumb {
  margin-bottom: 14px;
  font-size: 12px;
}

.main-card {
  background: #fff;
  border: 1px solid var(--tn-line);
  border-radius: var(--tn-radius);
  padding: 26px 26px 34px;
  min-height: 320px;
}

.detail-top {
  display: flex;
  gap: 40px;
}

/* ---------- 图集 ---------- */
.gallery {
  width: 420px;
  flex-shrink: 0;
}

.main-image {
  width: 100%;
  aspect-ratio: 1 / 1;
  border: 1px solid var(--tn-line-soft);
  background: #f5f3ef;
}

.main-image :deep(.el-image) {
  width: 100%;
  height: 100%;
}

.image-fallback {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  font-size: 52px;
  color: #c9c6c0;
}

.thumbs {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}

.thumb {
  width: 66px;
  height: 66px;
  padding: 0;
  border: 1px solid var(--tn-line);
  background: #fff;
  cursor: pointer;
  overflow: hidden;
  transition: border-color 0.15s;
}

.thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.thumb:hover,
.thumb.active {
  border-color: var(--tn-brand);
}

/* ---------- 右侧购买区 ---------- */
.buy-panel {
  flex: 1;
  min-width: 0;
}

.buy-panel h1 {
  font-size: 22px;
  line-height: 1.45;
  font-weight: 600;
  letter-spacing: -0.3px;
}

.subtitle {
  margin-top: 8px;
  font-size: 13px;
  color: var(--tn-ink-2);
  line-height: 1.6;
}

.price-band {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  margin: 18px 0 0;
  padding: 16px 18px;
  background: linear-gradient(90deg, #fbf1ee 0%, #fdf9f6 70%, #fff 100%);
  border-left: 3px solid var(--tn-accent);
}

.price-band-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.price-note {
  font-size: 12px;
  color: #a5817a;
}

.price-band-side {
  display: flex;
  align-items: baseline;
  gap: 4px;
  font-size: 12px;
  color: var(--tn-ink-3);
}

.price-band-side strong {
  font-size: 16px;
  font-weight: 600;
  color: var(--tn-ink);
}

.promo-row,
.service-row,
.spec-block,
.qty-block {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  margin-top: 16px;
}

.promo-label {
  flex-shrink: 0;
  width: 32px;
  padding-top: 2px;
  font-size: 12px;
  color: var(--tn-ink-3);
}

.promo-list,
.service-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.promo-item {
  padding: 1px 7px;
  font-size: 12px;
  line-height: 18px;
  color: var(--tn-accent);
  border: 1px solid #ecc4ba;
  border-radius: 2px;
  background: #fdf6f4;
}

.promo-item--plain {
  color: var(--tn-ink-2);
  border-color: var(--tn-line);
  background: #fff;
}

.service-list {
  gap: 6px 16px;
  font-size: 12px;
  color: var(--tn-ink-2);
  line-height: 18px;
}

.service-list span::before {
  content: '·';
  margin-right: 6px;
  color: #9bb3a6;
}

.sku-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.sku {
  min-width: 92px;
  padding: 7px 12px;
  border: 1px solid var(--tn-line);
  border-radius: 2px;
  background: #fff;
  font-size: 12px;
  color: var(--tn-ink);
  cursor: pointer;
  text-align: left;
  transition: border-color 0.15s, color 0.15s;
}

.sku:hover:not(.disabled) {
  border-color: var(--tn-ink-2);
}

.sku.active {
  border-color: var(--tn-accent);
  color: var(--tn-accent);
  box-shadow: inset 0 0 0 1px var(--tn-accent);
}

.sku.disabled {
  color: #c3c6cb;
  background: #fafafa;
  cursor: not-allowed;
  text-decoration: line-through;
}

.stock-note {
  padding-top: 8px;
  font-size: 12px;
  color: var(--tn-ink-3);
}

.actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 26px;
}

.btn-cart {
  width: 150px;
  background: #fff;
  border-color: var(--tn-brand);
  color: var(--tn-brand);
}

.btn-cart:hover {
  background: var(--tn-brand-soft);
  border-color: var(--tn-brand);
  color: var(--tn-brand);
}

.btn-buy {
  width: 150px;
  background: var(--tn-accent);
  border-color: var(--tn-accent);
  color: #fff;
}

.btn-buy:hover {
  background: var(--tn-accent-dark);
  border-color: var(--tn-accent-dark);
  color: #fff;
}

.chat-link {
  font-size: 12px;
  color: var(--tn-ink-3);
  cursor: pointer;
  border-bottom: 1px dashed var(--tn-line);
  padding-bottom: 2px;
}

.chat-link:hover {
  color: var(--tn-accent);
}

.meta-row {
  display: flex;
  gap: 20px;
  margin-top: 20px;
  padding-top: 14px;
  border-top: 1px dashed var(--tn-line-soft);
  font-size: 12px;
  color: #a2a7ad;
}

.off-alert {
  margin-top: 16px;
  width: fit-content;
}

/* ---------- 详情标签页 ---------- */
.tabs {
  margin-top: 34px;
}

.tab-head {
  display: flex;
  gap: 30px;
  border-bottom: 1px solid var(--tn-line);
}

.tab-head a {
  position: relative;
  padding: 11px 0 12px;
  font-size: 14px;
  color: var(--tn-ink-2);
  cursor: pointer;
}

.tab-head a.active {
  color: var(--tn-ink);
  font-weight: 600;
}

.tab-head a.active::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 2px;
  background: var(--tn-accent);
}

.tab-body {
  padding: 26px 0 4px;
  max-width: 900px;
}

.service-text h3 {
  margin: 20px 0 8px;
  font-size: 15px;
  font-weight: 600;
}

.service-text h3:first-child {
  margin-top: 0;
}

.service-text p {
  font-size: 13px;
  line-height: 1.9;
  color: var(--tn-ink-2);
}

.spec-table {
  max-width: 760px;
}

/* ---------- 看了又看 ---------- */
.related {
  margin-top: 34px;
  padding-top: 22px;
  border-top: 1px solid var(--tn-line);
}

.related-head {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 16px;
}

.related-head h3 {
  font-size: 17px;
  font-weight: 600;
  letter-spacing: -0.2px;
}

.related-head span {
  font-size: 12px;
  color: var(--tn-ink-3);
}

.related-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 18px;
}

@media (max-width: 980px) {
  .detail-top {
    flex-direction: column;
    gap: 24px;
  }

  .gallery {
    width: 100%;
  }

  .main-card {
    padding: 18px;
  }

  .actions {
    flex-wrap: wrap;
  }

  .related-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
