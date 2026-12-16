<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { categoryTree } from '@/api/category'
import { pageSpu } from '@/api/product'
import Pagination from '@/components/Pagination.vue'
import ProductCard from '@/components/ProductCard.vue'
import { useUserStore } from '@/stores/user'
import type { Category, Spu } from '@/types'

const route = useRoute()
const router = useRouter()
const user = useUserStore()

const categories = ref<Category[]>([])
const products = ref<Spu[]>([])
const total = ref(0)
const loading = ref(false)

const hotProducts = ref<Spu[]>([])
const floors = ref<{ category: Category; items: Spu[] }[]>([])

const carouselRef = ref()
const activeSlide = ref(0)

/** 处于筛选/搜索态时收起首屏与楼层，直接给结果，避免用户往下翻 */
const isFiltering = computed(
  () => Boolean(query.categoryId || query.keyword || query.minPrice || query.maxPrice),
)

function onSlideChange(index: number) {
  activeSlide.value = index
}

const query = reactive({
  categoryId: undefined as number | undefined,
  keyword: '',
  minPrice: undefined as number | undefined,
  maxPrice: undefined as number | undefined,
  sort: '',
  pageNum: 1,
  pageSize: 12,
})

const sortOptions = [
  { label: '综合排序', value: '' },
  { label: '销量优先', value: 'sales_desc' },
  { label: '价格从低到高', value: 'price_asc' },
  { label: '价格从高到低', value: 'price_desc' },
  { label: '最新上架', value: 'createTime_desc' },
]

const slides = [
  {
    kicker: 'Apple · 钛金属',
    title: 'iPhone 15 Pro',
    desc: '比上一代轻了 19 克，A17 Pro 带来硬件级光线追踪。',
    price: '¥6,999 起',
    image: '/img/products/iphone-15-pro.webp',
    id: 1001,
    theme: 'slide--ink',
  },
  {
    kicker: 'MacBook Air · M3',
    title: '安静地工作一整天',
    desc: '18 小时续航，1.24kg 无风扇机身，合上就走。',
    price: '¥7,999 起',
    image: '/img/products/macbook-air.webp',
    id: 1008,
    theme: 'slide--cool',
  },
  {
    kicker: 'Dyson · V12',
    title: '看得见的灰',
    desc: '激光探测照出细尘，压电传感器按灰尘量自动调节吸力。',
    price: '¥3,990',
    image: '/img/products/dyson-v12.webp',
    id: 1020,
    theme: 'slide--sand',
  },
]

const activeCategoryName = computed(() => {
  if (!query.categoryId) return ''
  for (const top of categories.value) {
    if (top.id === query.categoryId) return top.name
    const child = top.children?.find((item) => item.id === query.categoryId)
    if (child) return child.name
  }
  return ''
})

function buildParams(extra: Record<string, unknown> = {}) {
  const params: Record<string, unknown> = {
    pageNum: query.pageNum,
    pageSize: query.pageSize,
    ...extra,
  }
  if (query.categoryId) params.categoryId = query.categoryId
  if (query.keyword.trim()) params.keyword = query.keyword.trim()
  if (query.minPrice != null) params.minPrice = query.minPrice
  if (query.maxPrice != null) params.maxPrice = query.maxPrice
  if (query.sort) {
    const [field, direction] = query.sort.split('_')
    params.sortField = field
    params.asc = direction === 'asc'
  }
  return params
}

async function loadProducts() {
  loading.value = true
  try {
    const result = await pageSpu(buildParams())
    products.value = result.records
    total.value = result.total
  } finally {
    loading.value = false
  }
}

async function loadCategories() {
  categories.value = await categoryTree()
}

async function loadShowcase() {
  const [hot, ...rest] = await Promise.all([
    pageSpu({ pageNum: 1, pageSize: 5, sortField: 'sales', asc: false }),
    ...categories.value.map((category) =>
      pageSpu({ pageNum: 1, pageSize: 4, categoryId: category.id, sortField: 'sales', asc: false }),
    ),
  ])
  hotProducts.value = hot.records
  floors.value = categories.value
    .map((category, index) => ({ category, items: rest[index]?.records ?? [] }))
    .filter((floor) => floor.items.length > 0)
}

function search() {
  query.pageNum = 1
  syncRoute()
}

/** 把筛选条件写回地址栏：刷新、分享、前进后退都能还原 */
function syncRoute() {
  const next: Record<string, string> = {}
  if (query.categoryId) next.categoryId = String(query.categoryId)
  if (query.keyword.trim()) next.keyword = query.keyword.trim()

  const current: Record<string, string> = {}
  if (route.query.categoryId) current.categoryId = String(route.query.categoryId)
  if (typeof route.query.keyword === 'string' && route.query.keyword) current.keyword = route.query.keyword

  // 地址栏没变化时 watch 不会触发，这里直接拉一次数据
  if (JSON.stringify(next) === JSON.stringify(current)) {
    loadProducts()
    return
  }
  router.replace({ path: '/', query: next })
}

function resetFilters() {
  query.categoryId = undefined
  query.keyword = ''
  query.minPrice = undefined
  query.maxPrice = undefined
  query.sort = ''
  query.pageNum = 1
  syncRoute()
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function handleCategory(node: Category) {
  query.categoryId = node.id
  query.pageNum = 1
  syncRoute()
  window.scrollTo({ top: 460, behavior: 'smooth' })
}

function handlePageChange() {
  loadProducts()
}

function openProduct(spu: Spu) {
  router.push(`/product/${spu.id}`)
}

/** 首页的筛选条件跟着地址栏走（顶部导航的分类链接也走这条路） */
watch(
  () => [route.query.categoryId, route.query.keyword],
  ([categoryId, keyword]) => {
    query.categoryId = categoryId ? Number(categoryId) : undefined
    query.keyword = typeof keyword === 'string' ? keyword : ''
    query.pageNum = 1
    loadProducts()
  },
)

onMounted(async () => {
  query.categoryId = route.query.categoryId ? Number(route.query.categoryId) : undefined
  query.keyword = typeof route.query.keyword === 'string' ? route.query.keyword : ''
  await loadCategories()
  loadProducts()
  loadShowcase()
})
</script>

<template>
  <div class="home">
    <!-- 首屏：分类 + 轮播 + 侧栏（仅在浏览态出现） -->
    <div v-show="!isFiltering" class="tn-wrap showcase">
      <aside class="rail">
        <h3 class="rail-title">商品分类</h3>
        <ul class="rail-list">
          <li v-for="top in categories" :key="top.id" class="rail-item">
            <a class="rail-top" @click="handleCategory(top)">{{ top.name }}</a>
            <div class="rail-children">
              <a
                v-for="child in top.children"
                :key="child.id"
                :class="{ active: query.categoryId === child.id }"
                @click="handleCategory(child)"
              >
                {{ child.name }}
              </a>
            </div>
          </li>
        </ul>
      </aside>

      <div class="slides">
        <el-carousel
          ref="carouselRef"
          height="398px"
          :interval="5200"
          arrow="hover"
          indicator-position="none"
          @change="onSlideChange"
        >
          <el-carousel-item v-for="slide in slides" :key="slide.id">
            <div class="slide" :class="slide.theme" @click="router.push(`/product/${slide.id}`)">
              <div class="slide-text">
                <span class="slide-kicker">{{ slide.kicker }}</span>
                <h2>{{ slide.title }}</h2>
                <p>{{ slide.desc }}</p>
                <span class="slide-price">{{ slide.price }}</span>
                <span class="slide-cta">查看详情 →</span>
              </div>
              <img class="slide-img" :src="slide.image" :alt="slide.title" />
              <span class="slide-index">{{ String(activeSlide + 1).padStart(2, '0') }} / {{ String(slides.length).padStart(2, '0') }}</span>
            </div>
          </el-carousel-item>
        </el-carousel>
      </div>

      <aside class="side">
        <div class="side-card side-user">
          <template v-if="user.isLoggedIn">
            <div class="side-hello">你好，{{ user.displayName }}</div>
            <p class="side-sub">今天想添置点什么？</p>
            <div class="side-links">
              <a @click="router.push('/orders')">我的订单</a>
              <a @click="router.push('/cart')">购物车</a>
              <a @click="router.push('/addresses')">收货地址</a>
            </div>
          </template>
          <template v-else>
            <div class="side-hello">Hi，欢迎来到 TomShop</div>
            <p class="side-sub">登录后可同步购物车与订单</p>
            <div class="side-actions">
              <el-button size="small" type="primary" @click="router.push('/login')">登录</el-button>
              <el-button size="small" @click="router.push({ path: '/login', query: { mode: 'register' } })">
                注册
              </el-button>
            </div>
          </template>
        </div>

        <div class="side-card side-promo">
          <span class="promo-tag">新人专享</span>
          <h4>首单立减 30 元</h4>
          <p>注册即领，可与店铺满减叠加使用</p>
          <ul>
            <li>满 3000 减 200</li>
            <li>满 8000 减 600</li>
            <li>部分机型支持 6 期免息</li>
          </ul>
        </div>

        <div class="side-note">
          <span class="dot"></span>
          16:00 前付款，当日从福州仓发出
        </div>
      </aside>
    </div>

    <!-- 热销榜 -->
    <section v-if="hotProducts.length && !isFiltering" class="tn-wrap tn-section">
      <div class="tn-section-head">
        <div class="tn-section-title">
          本周热销
          <small>按下单量排序，每日 10:00 更新</small>
        </div>
        <a class="tn-more" @click="resetFilters">查看全部 →</a>
      </div>
      <div class="grid grid-5">
        <ProductCard v-for="item in hotProducts" :key="item.id" :spu="item" @select="openProduct" />
      </div>
    </section>

    <!-- 分类楼层 -->
    <section
      v-for="floor in isFiltering ? [] : floors"
      :key="floor.category.id"
      class="tn-wrap tn-section"
    >
      <div class="tn-section-head">
        <div class="tn-section-title">
          {{ floor.category.name }}
          <small>
            {{ floor.category.children?.map((item) => item.name).join(' · ') }}
          </small>
        </div>
        <a class="tn-more" @click="handleCategory(floor.category)">查看全部 →</a>
      </div>
      <div class="grid grid-4">
        <ProductCard v-for="item in floor.items" :key="item.id" :spu="item" @select="openProduct" />
      </div>
    </section>

    <!-- 商品列表 -->
    <section class="tn-wrap tn-section listing">
      <div v-if="isFiltering" class="listing-crumb">
        <a @click="router.push('/')">首页</a>
        <span class="sep">/</span>
        <span class="now">{{ activeCategoryName || (query.keyword ? `搜索“${query.keyword}”` : '全部商品') }}</span>
        <a class="clearing" @click="resetFilters">查看全部商品 →</a>
      </div>

      <div class="tn-section-head">
        <div class="tn-section-title">
          {{ activeCategoryName || (query.keyword ? `“${query.keyword}” 的搜索结果` : '全部商品') }}
          <small>共 {{ total }} 件</small>
        </div>
        <div class="sort-row">
          <a
            v-for="item in sortOptions"
            :key="item.value"
            :class="{ active: query.sort === item.value }"
            @click="((query.sort = item.value), search())"
          >
            {{ item.label }}
          </a>
        </div>
      </div>

      <div class="filter-bar">
        <div class="filter-item">
          <span class="filter-label">价格</span>
          <el-input-number v-model="query.minPrice" :min="0" :controls="false" placeholder="最低" />
          <span class="filter-dash">—</span>
          <el-input-number v-model="query.maxPrice" :min="0" :controls="false" placeholder="最高" />
          <el-button text @click="search">确定</el-button>
        </div>
        <div class="filter-item filter-grow">
          <span class="filter-label">关键词</span>
          <el-input
            v-model="query.keyword"
            placeholder="商品名称、品牌或型号"
            clearable
            @keyup.enter="search"
            @clear="search"
          />
          <el-button @click="search">筛选</el-button>
          <el-button text @click="resetFilters">重置条件</el-button>
        </div>
      </div>

      <div v-loading="loading" class="grid grid-4 listing-grid">
        <ProductCard v-for="item in products" :key="item.id" :spu="item" @select="openProduct" />
      </div>

      <el-empty
        v-if="!loading && products.length === 0"
        description="没有找到符合条件的商品，换个关键词试试"
      >
        <el-button @click="resetFilters">查看全部商品</el-button>
      </el-empty>

      <Pagination
        v-if="total > 0"
        v-model:page="query.pageNum"
        v-model:size="query.pageSize"
        :total="total"
        :sizes="[12, 24, 48]"
        @change="handlePageChange"
      />
    </section>
  </div>
</template>

<style scoped>
/* ---------- 首屏 ---------- */
.showcase {
  display: grid;
  grid-template-columns: 212px minmax(0, 1fr) 236px;
  gap: 16px;
  padding-top: 16px;
  align-items: stretch;
}

.rail {
  background: #fff;
  border: 1px solid var(--tn-line);
  border-radius: var(--tn-radius);
  padding: 14px 0 10px;
}

.rail-title {
  padding: 0 16px 10px;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.5px;
  border-bottom: 1px solid var(--tn-line-soft);
  margin-bottom: 6px;
}

.rail-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.rail-item {
  padding: 9px 16px 10px;
  border-bottom: 1px dashed var(--tn-line-soft);
}

.rail-item:last-child {
  border-bottom: 0;
}

.rail-top {
  display: block;
  font-size: 14px;
  font-weight: 500;
  color: var(--tn-ink);
  cursor: pointer;
  margin-bottom: 5px;
}

.rail-top:hover {
  color: var(--tn-accent);
}

.rail-children {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
}

.rail-children a {
  font-size: 12px;
  color: var(--tn-ink-3);
  cursor: pointer;
}

.rail-children a:hover,
.rail-children a.active {
  color: var(--tn-accent);
}

.slides {
  min-width: 0;
  position: relative;
}

.slides :deep(.el-carousel) {
  border-radius: var(--tn-radius);
  overflow: hidden;
}

.slides :deep(.el-carousel__arrow) {
  background: rgba(255, 255, 255, 0.72);
  color: var(--tn-ink);
  border: 1px solid rgba(26, 28, 32, 0.08);
}

.slides :deep(.el-carousel__arrow:hover) {
  background: #fff;
}

.slide {
  position: relative;
  display: flex;
  align-items: center;
  height: 398px;
  padding: 0 44px;
  cursor: pointer;
  overflow: hidden;
}

.slide-index {
  position: absolute;
  right: 20px;
  bottom: 16px;
  font-size: 11px;
  letter-spacing: 1px;
  opacity: 0.5;
  font-variant-numeric: tabular-nums;
}

.slide--ink {
  background: linear-gradient(120deg, #1d2024 0%, #2c3036 58%, #3a3f45 100%);
  color: #f5f3ef;
}

.slide--cool {
  background: linear-gradient(120deg, #e9edf0 0%, #dbe3e8 60%, #cbd7de 100%);
  color: #1c2a30;
}

.slide--sand {
  background: linear-gradient(120deg, #f0e9dd 0%, #e7ddcd 60%, #d9cdb9 100%);
  color: #3b3128;
}

.slide-text {
  position: relative;
  z-index: 2;
  max-width: 54%;
}

.slide-kicker {
  font-size: 12px;
  letter-spacing: 2px;
  text-transform: uppercase;
  opacity: 0.7;
}

.slide h2 {
  margin: 12px 0 10px;
  font-size: 34px;
  line-height: 1.2;
  font-weight: 700;
  letter-spacing: -0.6px;
}

.slide p {
  max-width: 320px;
  font-size: 13px;
  line-height: 1.7;
  opacity: 0.78;
}

.slide-price {
  display: block;
  margin-top: 20px;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.2px;
}

.slide-cta {
  display: inline-block;
  margin-top: 14px;
  padding-bottom: 3px;
  border-bottom: 1px solid currentColor;
  font-size: 13px;
  opacity: 0.9;
}

.slide-img {
  position: absolute;
  right: 0;
  bottom: -2%;
  width: 50%;
  max-height: 98%;
  object-fit: contain;
  /* 商品图自带浅灰底，darken 只保留比底色更深的像素，灰底自动“消失” */
  mix-blend-mode: darken;
  filter: saturate(1.03) contrast(1.03);
}

.slide--ink .slide-img {
  /* 深色页不能再用 darken，改用 multiply 并提亮，让机身浮在暗底上 */
  mix-blend-mode: multiply;
  filter: brightness(1.8) saturate(1.15);
  opacity: 0.95;
}

.side {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
}

.side-card {
  background: #fff;
  border: 1px solid var(--tn-line);
  border-radius: var(--tn-radius);
  padding: 16px;
}

.side-promo {
  display: flex;
  flex-direction: column;
  flex: 1;
}

.side-promo .promo-tag {
  align-self: flex-start;
}

.side-user {
  text-align: center;
}

.side-hello {
  font-size: 14px;
  font-weight: 500;
}

.side-sub {
  margin-top: 6px;
  font-size: 12px;
  color: var(--tn-ink-3);
}

.side-actions {
  display: flex;
  gap: 8px;
  justify-content: center;
  margin-top: 14px;
}

.side-links {
  display: flex;
  justify-content: center;
  gap: 14px;
  margin-top: 12px;
  font-size: 12px;
  color: var(--tn-ink-2);
}

.side-links a {
  cursor: pointer;
}

.side-links a:hover {
  color: var(--tn-accent);
}

.side-promo {
  flex: 1;
  position: relative;
  background: linear-gradient(180deg, #fdfbf7 0%, #f7f2e9 100%);
}

.promo-tag {
  display: inline-block;
  padding: 1px 6px;
  font-size: 11px;
  color: #fff;
  background: var(--tn-accent);
  border-radius: 2px;
}

.side-promo h4 {
  margin: 10px 0 6px;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: -0.2px;
}

.side-promo p {
  font-size: 12px;
  color: var(--tn-ink-3);
  line-height: 1.6;
}

.side-promo ul {
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
  font-size: 12px;
  color: var(--tn-ink-2);
}

.side-promo li {
  padding: 5px 0;
  border-top: 1px dashed #e3dbcd;
}

.side-note {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  color: var(--tn-ink-3);
  padding: 0 2px;
}

.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #4f8a6c;
}

/* ---------- 网格 ---------- */
.grid {
  display: grid;
  gap: 14px;
}

.grid-5 {
  grid-template-columns: repeat(5, minmax(0, 1fr));
}

.grid-4 {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.listing-grid {
  min-height: 200px;
}

/* 筛选态顶部面包屑 */
.listing-crumb {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
  font-size: 12px;
  color: var(--tn-ink-3);
}

.listing-crumb a {
  cursor: pointer;
  color: var(--tn-ink-2);
}

.listing-crumb a:hover {
  color: var(--tn-accent);
}

.listing-crumb .now {
  color: var(--tn-ink);
}

.listing-crumb .clearing {
  margin-left: auto;
}

/* ---------- 排序与筛选 ---------- */
.sort-row {
  display: flex;
  gap: 16px;
  font-size: 13px;
  color: var(--tn-ink-2);
}

.sort-row a {
  cursor: pointer;
  padding-bottom: 2px;
  border-bottom: 1px solid transparent;
}

.sort-row a:hover {
  color: var(--tn-accent);
}

.sort-row a.active {
  color: var(--tn-accent);
  border-bottom-color: var(--tn-accent);
}

.filter-bar {
  display: flex;
  align-items: center;
  gap: 28px;
  flex-wrap: wrap;
  padding: 12px 14px;
  margin-bottom: 14px;
  background: #fff;
  border: 1px solid var(--tn-line);
  border-radius: var(--tn-radius);
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter-grow {
  flex: 1;
  min-width: 280px;
}

.filter-grow :deep(.el-input) {
  max-width: 300px;
}

.filter-label {
  font-size: 13px;
  color: var(--tn-ink-3);
  white-space: nowrap;
}

.filter-item :deep(.el-input-number) {
  width: 88px;
}

.filter-dash {
  color: var(--tn-ink-3);
}

/* ---------- 响应式 ---------- */
@media (max-width: 1180px) {
  .showcase {
    grid-template-columns: 200px minmax(0, 1fr);
  }

  .side {
    display: none;
  }
}

@media (max-width: 900px) {
  .showcase {
    grid-template-columns: 1fr;
  }

  .rail {
    display: none;
  }

  .slide {
    padding: 0 24px;
  }

  .slide h2 {
    font-size: 26px;
  }

  .slide-img {
    width: 42%;
    opacity: 0.85;
  }

  .grid-4,
  .grid-5 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
