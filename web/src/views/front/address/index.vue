<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'

import { deleteAddress, listAddresses, setDefaultAddress } from '@/api/address'
import AddressDialog from '@/components/AddressDialog.vue'
import type { Address } from '@/types'

const loading = ref(false)
const addresses = ref<Address[]>([])
const dialogVisible = ref(false)
const editing = ref<Address | null>(null)

async function load() {
  loading.value = true
  try {
    addresses.value = await listAddresses()
  } finally {
    loading.value = false
  }
}

function openCreate() {
  editing.value = null
  dialogVisible.value = true
}

function openEdit(address: Address) {
  editing.value = address
  dialogVisible.value = true
}

async function setDefault(address: Address) {
  await setDefaultAddress(address.id)
  ElMessage.success('已设为默认地址')
  await load()
}

async function remove(address: Address) {
  await ElMessageBox.confirm(`确定删除「${address.receiverName}」的收货地址吗？`, '删除地址', { type: 'warning' })
  await deleteAddress(address.id)
  ElMessage.success('已删除')
  await load()
}

onMounted(load)
</script>

<template>
  <div class="page">
    <div class="flex-between head">
      <h2 class="page-title" style="margin: 0">收货地址</h2>
      <el-button type="primary" :icon="'Plus'" @click="openCreate">新增地址</el-button>
    </div>

    <div v-loading="loading" class="address-grid">
      <el-empty v-if="!loading && addresses.length === 0" description="还没有收货地址" />

      <el-card v-for="item in addresses" :key="item.id" shadow="hover" class="address-card">
        <div class="flex-between">
          <div class="receiver">
            <span class="name">{{ item.receiverName }}</span>
            <span class="muted">{{ item.receiverPhone }}</span>
          </div>
          <el-tag v-if="item.isDefault === 1" type="danger" size="small">默认</el-tag>
        </div>

        <p class="address-text">{{ item.fullAddress }}</p>

        <div class="actions">
          <el-button v-if="item.isDefault !== 1" text type="primary" size="small" @click="setDefault(item)">
            设为默认
          </el-button>
          <el-button text size="small" @click="openEdit(item)">编辑</el-button>
          <el-button text type="danger" size="small" @click="remove(item)">删除</el-button>
        </div>
      </el-card>
    </div>

    <AddressDialog v-model="dialogVisible" :address="editing" @saved="load" />
  </div>
</template>

<style scoped>
.head {
  margin-bottom: 16px;
}

.address-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 16px;
  min-height: 160px;
}

.address-card {
  border-radius: 4px;
}

.receiver {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.name {
  font-size: 16px;
  font-weight: 600;
}

.address-text {
  min-height: 44px;
  margin: 14px 0;
  color: var(--text-main);
  line-height: 1.55;
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 4px;
  border-top: 1px solid #f2f3f5;
  padding-top: 8px;
}
</style>
