<script setup lang="ts">
import { useRouter } from 'vue-router'

const router = useRouter()
</script>

<template>
  <div class="not-found">
    <h1>404</h1>
    <p class="muted">页面不存在，或当前账号没有访问该页面的权限。</p>
    <div class="actions">
      <el-button type="primary" @click="router.push('/')">返回商城首页</el-button>
      <el-button @click="router.back()">返回上一页</el-button>
    </div>
  </div>
</template>

<style scoped>
.not-found {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: #fff;
}

.not-found h1 {
  margin: 0;
  font-size: 86px;
  color: var(--brand);
  letter-spacing: 4px;
}

.actions {
  margin-top: 18px;
  display: flex;
  gap: 10px;
}
</style>
