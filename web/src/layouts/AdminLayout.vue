<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import AdminMenuItem from '@/components/AdminMenuItem.vue'
import { usePermissionStore } from '@/stores/permission'
import { useUserStore } from '@/stores/user'
import { resetDynamicRoutes } from '@/router/dynamic'

const route = useRoute()
const router = useRouter()
const user = useUserStore()
const permission = usePermissionStore()

const collapsed = ref(false)
const currentTitle = computed(() => (route.meta?.title as string) || '后台管理')

async function handleCommand(command: string) {
  if (command === 'logout') {
    await user.logout()
    permission.reset()
    resetDynamicRoutes(router)
    router.push('/login')
    return
  }
  router.push(command)
}
</script>

<template>
  <div class="admin-shell">
    <aside class="aside" :class="{ collapsed }">
      <div class="brand" @click="router.push('/admin/dashboard')">
        <span class="brand-mark">T</span>
        <span v-show="!collapsed" class="brand-text">TomShop 后台</span>
      </div>

      <el-scrollbar class="menu-scroll">
        <el-menu
          router
          :default-active="route.path"
          :collapse="collapsed"
          :collapse-transition="false"
          background-color="#1f2d3d"
          text-color="#c0c4cc"
          active-text-color="#ffffff"
        >
          <el-menu-item index="/admin/dashboard">
            <el-icon><Odometer /></el-icon>
            <template #title>概览</template>
          </el-menu-item>
          <AdminMenuItem v-for="item in permission.menuRoutes" :key="item.path" :route="item" />
        </el-menu>
      </el-scrollbar>
    </aside>

    <section class="main">
      <header class="topbar">
        <div class="left">
          <el-icon class="collapse-btn" @click="collapsed = !collapsed">
            <Fold v-if="!collapsed" />
            <Expand v-else />
          </el-icon>
          <el-breadcrumb separator="/">
            <el-breadcrumb-item>后台管理</el-breadcrumb-item>
            <el-breadcrumb-item>{{ currentTitle }}</el-breadcrumb-item>
          </el-breadcrumb>
        </div>

        <el-dropdown trigger="click" @command="handleCommand">
          <span class="user-trigger">
            <el-avatar :size="30" :src="user.info?.avatar">
              {{ user.displayName.slice(0, 1).toUpperCase() }}
            </el-avatar>
            <span class="user-name">{{ user.displayName }}</span>
            <el-icon><ArrowDown /></el-icon>
          </span>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="/">返回商城</el-dropdown-item>
              <el-dropdown-item command="/orders">我的订单</el-dropdown-item>
              <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </header>

      <main class="content">
        <router-view />
      </main>
    </section>
  </div>
</template>

<style scoped>
.admin-shell {
  display: flex;
  height: 100vh;
  overflow: hidden;
}

.aside {
  width: 220px;
  background: #1f2d3d;
  display: flex;
  flex-direction: column;
  transition: width 0.2s ease;
  flex-shrink: 0;
}

.aside.collapsed {
  width: 64px;
}

.brand {
  height: 60px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 16px;
  cursor: pointer;
  flex-shrink: 0;
}

.brand-mark {
  width: 32px;
  height: 32px;
  border-radius: 9px;
  background: var(--brand);
  color: #fff;
  display: grid;
  place-items: center;
  font-weight: 700;
  flex-shrink: 0;
}

.brand-text {
  color: #fff;
  font-size: 16px;
  font-weight: 600;
  white-space: nowrap;
}

.menu-scroll {
  flex: 1;
}

.aside :deep(.el-menu) {
  border-right: none;
}

.main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.topbar {
  height: 60px;
  background: #fff;
  border-bottom: 1px solid #ebeef5;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  flex-shrink: 0;
}

.left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.collapse-btn {
  font-size: 19px;
  cursor: pointer;
  color: #606266;
}

.user-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.user-name {
  max-width: 120px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.content {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
}
</style>
