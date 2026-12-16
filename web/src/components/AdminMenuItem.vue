<script setup lang="ts">
import { computed } from 'vue'

import type { RouteNode } from '@/types'
import { resolveIcon } from '@/utils/icons'

const props = defineProps<{ route: RouteNode }>()

const fullPath = computed(() => `/admin${props.route.path.startsWith('/') ? props.route.path : `/${props.route.path}`}`)

const visibleChildren = computed(() => (props.route.children ?? []).filter((child) => !child.meta?.hidden))

const isDirectory = computed(() => visibleChildren.value.length > 0)
</script>

<template>
  <el-sub-menu v-if="isDirectory" :index="fullPath">
    <template #title>
      <el-icon><component :is="resolveIcon(route.meta?.icon)" /></el-icon>
      <span>{{ route.meta?.title }}</span>
    </template>
    <AdminMenuItem v-for="child in visibleChildren" :key="child.path" :route="child" />
  </el-sub-menu>

  <el-menu-item v-else :index="fullPath">
    <el-icon><component :is="resolveIcon(route.meta?.icon)" /></el-icon>
    <template #title>{{ route.meta?.title }}</template>
  </el-menu-item>
</template>
