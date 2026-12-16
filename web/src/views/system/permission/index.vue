<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'

import {
  allPermissions,
  createPermission,
  deletePermission,
  pagePermissions,
  updatePermission,
} from '@/api/system'
import Pagination from '@/components/Pagination.vue'
import type { SysPermission, SysPermissionSaveDTO } from '@/types'
import { dateTime } from '@/utils/format'

const loading = ref(false)
const permissions = ref<SysPermission[]>([])
const total = ref(0)
const modules = ref<string[]>([])

const query = reactive({
  pageNum: 1,
  pageSize: 10,
  keyword: '',
  module: undefined as string | undefined,
  status: undefined as number | undefined,
})

const dialogVisible = ref(false)
const submitting = ref(false)
const editingId = ref<number>()
const form = reactive<SysPermissionSaveDTO>({
  name: '',
  perms: '',
  type: 2,
  module: '',
  description: '',
  status: 1,
})

const dialogTitle = computed(() => (editingId.value ? '编辑权限点' : '新增权限点'))

async function loadModules() {
  const all = await allPermissions()
  modules.value = [...new Set(all.map((item) => item.module).filter(Boolean) as string[])]
}

async function load() {
  loading.value = true
  try {
    const result = await pagePermissions({
      pageNum: query.pageNum,
      pageSize: query.pageSize,
      keyword: query.keyword.trim() || undefined,
      module: query.module,
      status: query.status,
    })
    permissions.value = result.records
    total.value = result.total
  } finally {
    loading.value = false
  }
}

function search() {
  query.pageNum = 1
  load()
}

function resetQuery() {
  query.keyword = ''
  query.module = undefined
  query.status = undefined
  search()
}

function openCreate() {
  editingId.value = undefined
  Object.assign(form, { name: '', perms: '', type: 2, module: '', description: '', status: 1 })
  dialogVisible.value = true
}

function openEdit(row: SysPermission) {
  editingId.value = row.id
  Object.assign(form, {
    name: row.name,
    perms: row.perms,
    type: row.type,
    module: row.module ?? '',
    description: row.description ?? '',
    status: row.status,
  })
  dialogVisible.value = true
}

async function submit() {
  if (!form.name.trim() || !form.perms.trim()) {
    ElMessage.warning('名称与权限标识不能为空')
    return
  }
  if (!/^[a-z][a-z0-9]*(:[a-z][a-z0-9]*){1,3}$/.test(form.perms.trim())) {
    ElMessage.warning('权限标识格式应为 module:resource:action，如 order:info:query')
    return
  }
  submitting.value = true
  try {
    const payload: SysPermissionSaveDTO = {
      ...form,
      name: form.name.trim(),
      perms: form.perms.trim(),
      module: form.module?.trim() || undefined,
    }
    if (editingId.value) {
      await updatePermission(editingId.value, payload)
      ElMessage.success('权限点已更新')
    } else {
      await createPermission(payload)
      ElMessage.success('权限点已创建')
    }
    dialogVisible.value = false
    await loadModules()
    await load()
  } finally {
    submitting.value = false
  }
}

async function remove(row: SysPermission) {
  await ElMessageBox.confirm(
    `确定删除权限点「${row.name}」（${row.perms}）吗？角色上的该授权会一并清理。`,
    '删除权限点',
    { type: 'warning' },
  )
  await deletePermission(row.id)
  ElMessage.success('已删除')
  await load()
}

onMounted(async () => {
  await loadModules()
  await load()
})
</script>

<template>
  <div>
    <el-card shadow="never" class="filter-card">
      <div class="toolbar">
        <el-input
          v-model="query.keyword"
          placeholder="名称 / 权限标识"
          clearable
          style="width: 220px"
          @keyup.enter="search"
          @clear="search"
        />
        <el-select v-model="query.module" placeholder="全部模块" clearable style="width: 160px" @change="search">
          <el-option v-for="item in modules" :key="item" :label="item" :value="item" />
        </el-select>
        <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
          <el-option label="启用" :value="1" />
          <el-option label="停用" :value="0" />
        </el-select>
        <el-button type="primary" :icon="'Search'" @click="search">查询</el-button>
        <el-button :icon="'Refresh'" @click="resetQuery">重置</el-button>
        <div class="spacer" />
        <el-button v-perm="'system:permission:save'" type="primary" :icon="'Plus'" @click="openCreate">
          新增权限点
        </el-button>
      </div>
    </el-card>

    <el-card shadow="never">
      <el-table v-loading="loading" :data="permissions" style="width: 100%">
        <el-table-column prop="id" label="ID" width="150" />
        <el-table-column prop="name" label="名称" min-width="140" />
        <el-table-column prop="perms" label="权限标识" min-width="200">
          <template #default="{ row }">
            <code class="perms">{{ row.perms }}</code>
          </template>
        </el-table-column>
        <el-table-column label="类型" width="90">
          <template #default="{ row }">
            <el-tag :type="row.type === 1 ? 'warning' : 'primary'" size="small">
              {{ row.type === 1 ? '菜单' : '接口' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="module" label="模块" width="130">
          <template #default="{ row }">{{ row.module || '-' }}</template>
        </el-table-column>
        <el-table-column prop="description" label="描述" min-width="180">
          <template #default="{ row }">{{ row.description || '-' }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'info'" size="small">
              {{ row.status === 1 ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" width="170">
          <template #default="{ row }">{{ dateTime(row.createTime) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button v-perm="'system:permission:save'" text type="primary" size="small" @click="openEdit(row as SysPermission)">
              编辑
            </el-button>
            <el-button v-perm="'system:permission:save'" text type="danger" size="small" @click="remove(row as SysPermission)">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <Pagination v-model:page="query.pageNum" v-model:size="query.pageSize" :total="total" @change="load" />
    </el-card>

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="560px">
      <el-form label-width="100px">
        <el-form-item label="权限名称" required>
          <el-input v-model="form.name" maxlength="32" placeholder="如：订单查询" />
        </el-form-item>
        <el-form-item label="权限标识" required>
          <el-input v-model="form.perms" maxlength="128" placeholder="module:resource:action，如 order:info:query" />
        </el-form-item>
        <el-form-item label="权限类型">
          <el-radio-group v-model="form.type">
            <el-radio :value="1">菜单</el-radio>
            <el-radio :value="2">接口</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="所属模块">
          <el-input v-model="form.module" maxlength="32" placeholder="如：订单管理" />
        </el-form-item>
        <el-form-item label="描述">
          <el-input v-model="form.description" type="textarea" :rows="2" maxlength="255" />
        </el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="form.status">
            <el-radio :value="1">启用</el-radio>
            <el-radio :value="0">停用</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.filter-card {
  margin-bottom: 16px;
}

.toolbar {
  margin-bottom: 0;
}

.spacer {
  flex: 1;
}

.perms {
  background: #f5f7fa;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 12px;
}
</style>
