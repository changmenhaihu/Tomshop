<script setup lang="ts">
// 菜单里配置了 component，但前端项目里没有对应的 .vue 文件时的兜底页。
</script>

<template>
  <el-result icon="warning" title="页面组件缺失" sub-title="菜单配置的 component 路径在 src/views 下不存在，请联系管理员检查菜单配置。">
    <template #extra>
      <el-button type="primary" @click="$router.push('/admin/dashboard')">返回概览</el-button>
    </template>
  </el-result>
</template>
