import type { RouteRecordRaw } from 'vue-router'

import AdminLayout from '@/layouts/AdminLayout.vue'
import FrontLayout from '@/layouts/FrontLayout.vue'

/**
 * 静态路由：不依赖权限的部分。
 *
 * 后台业务页面由 /auth/routes 动态注入（见 dynamic.ts），这里只保留
 * 登录页、前台商城、后台外壳与概览页、404 兜底。
 */
export const constantRoutes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/login/index.vue'),
    meta: { title: '登录', public: true },
  },
  {
    path: '/',
    component: FrontLayout,
    children: [
      {
        path: '',
        name: 'Home',
        component: () => import('@/views/front/home/index.vue'),
        meta: { title: '首页' },
      },
      {
        path: 'product/:id',
        name: 'ProductDetail',
        component: () => import('@/views/front/product/detail.vue'),
        meta: { title: '商品详情' },
      },
      {
        path: 'cart',
        name: 'Cart',
        component: () => import('@/views/front/cart/index.vue'),
        meta: { title: '购物车', requiresAuth: true },
      },
      {
        path: 'order/confirm',
        name: 'OrderConfirm',
        component: () => import('@/views/front/order/confirm.vue'),
        meta: { title: '确认订单', requiresAuth: true },
      },
      {
        path: 'orders',
        name: 'OrderList',
        component: () => import('@/views/front/order/list.vue'),
        meta: { title: '我的订单', requiresAuth: true },
      },
      {
        path: 'orders/:id',
        name: 'OrderDetail',
        component: () => import('@/views/front/order/detail.vue'),
        meta: { title: '订单详情', requiresAuth: true },
      },
      {
        path: 'addresses',
        name: 'Address',
        component: () => import('@/views/front/address/index.vue'),
        meta: { title: '收货地址', requiresAuth: true },
      },
      {
        path: 'chat',
        name: 'CustomerChat',
        component: () => import('@/views/front/chat/index.vue'),
        meta: { title: '在线客服', requiresAuth: true },
      },
    ],
  },
  {
    path: '/admin',
    name: 'AdminRoot',
    component: AdminLayout,
    redirect: '/admin/dashboard',
    meta: { requiresAuth: true, admin: true },
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('@/views/dashboard/index.vue'),
        meta: { title: '概览', icon: 'Odometer' },
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('@/views/error/404.vue'),
    meta: { title: '页面不存在', public: true },
  },
]
