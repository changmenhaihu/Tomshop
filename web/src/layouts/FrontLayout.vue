<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { categoryTree } from '@/api/category'
import { resetDynamicRoutes } from '@/router/dynamic'
import { useCartStore } from '@/stores/cart'
import { usePermissionStore } from '@/stores/permission'
import { useUserStore } from '@/stores/user'
import type { Category } from '@/types'

const route = useRoute()
const router = useRouter()
const user = useUserStore()
const cart = useCartStore()
const permission = usePermissionStore()

const keyword = ref('')
const categories = ref<Category[]>([])

const hotWords = ['iPhone 15 Pro', 'MacBook Air', '机械键盘', '扫地机器人', '降噪耳机']

/** 导航取一级分类，点击后按「本分类 + 子孙分类」过滤 */
const navs = computed(() =>
  categories.value.map((item) => ({ label: item.name, path: `/?categoryId=${item.id}` })),
)

function isActive(path: string) {
  if (path === '/') return route.path === '/' && !route.query.categoryId
  if (path.startsWith('/?')) return route.path === '/' && `?${String(route.query.categoryId)}` === path.slice(1)
  return route.path.startsWith(path)
}

function submitSearch(word?: string) {
  const value = (word ?? keyword.value).trim()
  if (word) keyword.value = word
  router.push({ path: '/', query: value ? { keyword: value } : {} })
}

async function handleCommand(command: string) {
  if (command === 'logout') {
    await user.logout()
    permission.reset()
    resetDynamicRoutes(router)
    cart.reset()
    router.push('/')
    return
  }
  router.push(command)
}

watch(
  () => route.query.keyword,
  (value) => {
    if (typeof value === 'string') keyword.value = value
  },
  { immediate: true },
)

onMounted(async () => {
  if (user.isLoggedIn) cart.refresh()
  try {
    categories.value = await categoryTree()
  } catch {
    categories.value = []
  }
})
</script>

<template>
  <div class="shop">
    <!-- 顶部工具条 -->
    <div class="topbar">
      <div class="tn-wrap topbar-inner">
        <span class="topbar-note">福建仓发货 · 单笔满 99 元顺丰包邮</span>
        <div class="topbar-links">
          <template v-if="user.isLoggedIn">
            <router-link to="/orders">我的订单</router-link>
            <router-link to="/addresses">收货地址</router-link>
          </template>
          <router-link to="/chat">客服中心</router-link>
          <span class="topbar-split"></span>
          <template v-if="user.isLoggedIn">
            <span>你好，{{ user.displayName }}</span>
            <a v-if="user.isAdmin" @click="router.push('/admin/dashboard')">后台管理</a>
            <a @click="handleCommand('logout')">退出</a>
          </template>
          <template v-else>
            <router-link :to="{ path: '/login' }">登录</router-link>
            <router-link :to="{ path: '/login', query: { mode: 'register' } }">免费注册</router-link>
          </template>
        </div>
      </div>
    </div>

    <!-- 头部：Logo + 搜索 + 购物车 -->
    <div class="head">
      <div class="tn-wrap head-inner">
        <router-link to="/" class="logo">
          <span class="logo-word">TOMSHOP</span>
          <span class="logo-sub">数码商城</span>
        </router-link>

        <div class="search-zone">
          <form class="search-box" @submit.prevent="submitSearch()">
            <el-icon class="search-icon"><Search /></el-icon>
            <input v-model="keyword" type="text" placeholder="搜索商品名称、品牌或型号" />
            <button type="submit">搜索</button>
          </form>
          <div class="hot-words">
            <span>热搜</span>
            <a v-for="word in hotWords" :key="word" @click.prevent="submitSearch(word)">{{ word }}</a>
          </div>
        </div>

        <button class="cart-btn" type="button" @click="router.push('/cart')">
          <el-icon><ShoppingCart /></el-icon>
          <span>购物车</span>
          <em v-if="cart.totalQuantity > 0">{{ cart.totalQuantity > 99 ? '99+' : cart.totalQuantity }}</em>
        </button>
      </div>
    </div>

    <!-- 分类导航 -->
    <nav class="nav">
      <div class="tn-wrap nav-inner">
        <router-link to="/" class="nav-all" :class="{ active: isActive('/') }">
          <el-icon><Menu /></el-icon>
          全部商品
        </router-link>
        <router-link
          v-for="nav in navs"
          :key="nav.path"
          :to="nav.path"
          class="nav-item"
          :class="{ active: isActive(nav.path) }"
        >
          {{ nav.label }}
        </router-link>
        <router-link to="/chat" class="nav-item" :class="{ active: isActive('/chat') }">在线客服</router-link>
        <span class="nav-spacer"></span>
        <span class="nav-promise">官方自营 · 全国联保 · 七天无理由</span>
      </div>
    </nav>

    <main class="main">
      <router-view />
    </main>

    <footer class="foot">
      <div class="tn-wrap">
        <ul class="promise">
          <li>
            <strong>正品保障</strong>
            <span>官方渠道供货，支持专柜验货</span>
          </li>
          <li>
            <strong>极速发货</strong>
            <span>16:00 前付款当日发出，顺丰配送</span>
          </li>
          <li>
            <strong>七天无理由</strong>
            <span>签收 7 天内可退换，运费险覆盖</span>
          </li>
          <li>
            <strong>全国联保</strong>
            <span>凭订单号即可享受品牌售后</span>
          </li>
        </ul>

        <div class="foot-links">
          <dl>
            <dt>购物指南</dt>
            <dd>购物流程</dd>
            <dd>会员介绍</dd>
            <dd>常见问题</dd>
          </dl>
          <dl>
            <dt>配送方式</dt>
            <dd>上门自提</dd>
            <dd>配送服务查询</dd>
            <dd>运费说明</dd>
          </dl>
          <dl>
            <dt>支付方式</dt>
            <dd>在线支付</dd>
            <dd>分期付款</dd>
            <dd>发票制度</dd>
          </dl>
          <dl>
            <dt>售后服务</dt>
            <dd>退换货政策</dd>
            <dd>退款说明</dd>
            <dd>联系客服</dd>
          </dl>
          <div class="foot-contact">
            <span>客服热线</span>
            <strong>400-800-1234</strong>
            <span>周一至周日 9:00 - 21:00</span>
          </div>
        </div>

        <div class="foot-bottom">
          <span>© 2026 TomShop</span>
          <span>本站为 Spring Boot 3 + Vue 3 前后端分离教学演示项目，商品信息与支付流程均为模拟</span>
        </div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.shop {
  min-height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--tn-bg);
}

/* ---------- 顶部工具条 ---------- */
.topbar {
  height: 32px;
  background: #efece6;
  border-bottom: 1px solid #e7e3dc;
  font-size: 12px;
  color: var(--tn-ink-2);
}

.topbar-inner {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.topbar-note {
  letter-spacing: 0.2px;
}

.topbar-links {
  display: flex;
  align-items: center;
  gap: 14px;
}

.topbar-links a {
  cursor: pointer;
  color: var(--tn-ink-2);
  transition: color 0.15s;
}

.topbar-links a:hover {
  color: var(--tn-accent);
}

.topbar-split {
  width: 1px;
  height: 11px;
  background: #d8d3ca;
}

/* ---------- 头部 ---------- */
.head {
  background: #fff;
  border-bottom: 1px solid var(--tn-line-soft);
}

.head-inner {
  height: 92px;
  display: flex;
  align-items: center;
  gap: 40px;
}

.logo {
  display: flex;
  flex-direction: column;
  gap: 1px;
  flex-shrink: 0;
}

.logo-word {
  font-size: 24px;
  font-weight: 800;
  letter-spacing: 1.5px;
  color: var(--tn-brand);
  line-height: 1.1;
}

.logo-sub {
  font-size: 11px;
  letter-spacing: 5px;
  color: var(--tn-ink-3);
}

.search-zone {
  flex: 1;
  max-width: 560px;
}

.search-box {
  display: flex;
  align-items: center;
  height: 40px;
  border: 1.5px solid var(--tn-ink);
  border-radius: 3px;
  overflow: hidden;
  background: #fff;
}

.search-icon {
  margin: 0 8px 0 12px;
  color: var(--tn-ink-3);
  font-size: 15px;
}

.search-box input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: 0;
  outline: none;
  font-size: 13px;
  color: var(--tn-ink);
  background: transparent;
}

.search-box input::placeholder {
  color: #b0b4ba;
}

.search-box button {
  width: 92px;
  height: 100%;
  border: 0;
  background: var(--tn-brand);
  color: #fff;
  font-size: 14px;
  letter-spacing: 2px;
  cursor: pointer;
  transition: background 0.15s;
}

.search-box button:hover {
  background: #0d211c;
}

.hot-words {
  display: flex;
  gap: 12px;
  margin-top: 7px;
  font-size: 12px;
  color: var(--tn-ink-3);
  white-space: nowrap;
  overflow: hidden;
}

.hot-words a {
  cursor: pointer;
  transition: color 0.15s;
}

.hot-words a:hover {
  color: var(--tn-accent);
}

.cart-btn {
  position: relative;
  display: flex;
  align-items: center;
  gap: 7px;
  height: 40px;
  padding: 0 18px;
  margin-left: auto;
  border: 1px solid var(--tn-line);
  border-radius: 3px;
  background: #fff;
  color: var(--tn-ink);
  font-size: 13px;
  cursor: pointer;
  transition: border-color 0.15s, color 0.15s;
}

.cart-btn:hover {
  border-color: var(--tn-accent);
  color: var(--tn-accent);
}

.cart-btn em {
  position: absolute;
  top: -8px;
  right: -8px;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  border-radius: 9px;
  background: var(--tn-accent);
  color: #fff;
  font-size: 11px;
  font-style: normal;
  line-height: 18px;
  text-align: center;
}

/* ---------- 导航 ---------- */
.nav {
  background: #fff;
  border-bottom: 2px solid var(--tn-brand);
}

.nav-inner {
  height: 44px;
  display: flex;
  align-items: center;
  gap: 26px;
}

.nav-all {
  display: flex;
  align-items: center;
  gap: 7px;
  align-self: stretch;
  margin-left: -16px;
  padding: 0 22px 0 16px;
  background: var(--tn-brand);
  color: #fff;
  font-size: 14px;
  letter-spacing: 0.5px;
}

.nav-item {
  position: relative;
  font-size: 15px;
  color: var(--tn-ink);
  transition: color 0.15s;
}

.nav-item:hover,
.nav-item.active {
  color: var(--tn-accent);
}

.nav-spacer {
  flex: 1;
}

.nav-promise {
  font-size: 12px;
  color: var(--tn-ink-3);
}

/* ---------- 主体 ---------- */
.main {
  flex: 1;
}

/* ---------- 页脚 ---------- */
.foot {
  margin-top: 40px;
  background: #fff;
  border-top: 1px solid var(--tn-line);
  padding: 32px 0 22px;
}

.promise {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin: 0 0 30px;
  padding: 0 0 26px;
  list-style: none;
  border-bottom: 1px solid var(--tn-line-soft);
}

.promise li {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding-left: 14px;
  border-left: 2px solid var(--tn-line);
}

.promise strong {
  font-size: 15px;
  font-weight: 600;
  color: var(--tn-ink);
}

.promise span {
  font-size: 12px;
  color: var(--tn-ink-3);
}

.foot-links {
  display: flex;
  gap: 56px;
  padding-bottom: 26px;
}

.foot-links dl {
  margin: 0;
}

.foot-links dt {
  margin-bottom: 10px;
  font-size: 13px;
  font-weight: 600;
  color: var(--tn-ink);
}

.foot-links dd {
  margin: 0 0 7px;
  font-size: 12px;
  color: var(--tn-ink-3);
}

.foot-contact {
  margin-left: auto;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
  font-size: 12px;
  color: var(--tn-ink-3);
}

.foot-contact strong {
  font-size: 22px;
  font-weight: 600;
  letter-spacing: 0.5px;
  color: var(--tn-ink);
}

.foot-bottom {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--tn-line-soft);
  font-size: 12px;
  color: #9aa0a7;
}

@media (max-width: 1080px) {
  .head-inner {
    gap: 20px;
  }

  .hot-words,
  .nav-promise {
    display: none;
  }

  .foot-links {
    flex-wrap: wrap;
    gap: 32px;
  }

  .foot-contact {
    align-items: flex-start;
    margin-left: 0;
  }
}
</style>
