<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance } from 'element-plus'

import {
  allPermissions,
  createRole,
  deleteRole,
  getRole,
  grantRole,
  menuTree,
  pageRoles,
  updateRole,
} from '@/api/system'
import Pagination from '@/components/Pagination.vue'
import type { SysMenu, SysPermission, SysRole, SysRoleSaveDTO } from '@/types'
import { dateTime } from '@/utils/format'

const loading = ref(false)
const roles = ref<SysRole[]>([])
const total = ref(0)
const menus = ref<SysMenu[]>([])
const permissions = ref<SysPermission[]>([])

const query = reactive({ pageNum: 1, pageSize: 10, keyword: '', status: undefined as number | undefined })

const dialogVisible = ref(false)
const submitting = ref(false)
const editingId = ref<number>()
const formRef = ref<FormInstance>()
const form = reactive<SysRoleSaveDTO>({ roleName: '', roleCode: '', description: '', status: 1 })

const dialogTitle = computed(() => (editingId.value ? '编辑角色' : '新增角色'))
const isBuiltIn = computed(() => form.roleCode === 'ADMIN' || form.roleCode === 'USER')

const grantVisible = ref(false)
const grantingRole = ref<SysRole>()
const menuTreeRef = ref()
const checkedPermIds = ref<number[]>([])
const savingGrant = ref(false)

const permissionGroups = computed(() => {
  const map = new Map<string, SysPermission[]>()
  permissions.value.forEach((item) => {
    const key = item.module || '未分组'
    if (!map.has(key)) map.set(key, [])
    map.get(key)!.push(item)
  })
  return [...map.entries()].map(([module, list]) => ({ module, list }))
})

async function load() {
  loading.value = true
  try {
    const result = await pageRoles({
      pageNum: query.pageNum,
      pageSize: query.pageSize,
      keyword: query.keyword.trim() || undefined,
      status: query.status,
    })
    roles.value = result.records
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
  query.status = undefined
  search()
}

function openCreate() {
  editingId.value = undefined
  Object.assign(form, { roleName: '', roleCode: '', description: '', status: 1 })
  dialogVisible.value = true
}

function openEdit(row: SysRole) {
  editingId.value = row.id
  Object.assign(form, {
    roleName: row.roleName,
    roleCode: row.roleCode,
    description: row.description ?? '',
    status: row.status,
  })
  dialogVisible.value = true
}

async function submit() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    if (editingId.value) {
      await updateRole(editingId.value, { ...form })
      ElMessage.success('角色已更新')
    } else {
      await createRole({ ...form })
      ElMessage.success('角色已创建')
    }
    dialogVisible.value = false
    await load()
  } finally {
    submitting.value = false
  }
}

async function remove(row: SysRole) {
  await ElMessageBox.confirm(`确定删除角色「${row.roleName}」吗？`, '删除角色', { type: 'warning' })
  await deleteRole(row.id)
  ElMessage.success('已删除')
  await load()
}

async function openGrant(row: SysRole) {
  grantingRole.value = row
  grantVisible.value = true

  if (menus.value.length === 0) {
    menus.value = await menuTree()
  }
  if (permissions.value.length === 0) {
    permissions.value = await allPermissions()
  }

  const detail = await getRole(row.id)
  checkedPermIds.value = detail.permIds ?? []

  await nextTick()
  menuTreeRef.value?.setCheckedKeys(detail.menuIds ?? [])
}

async function saveGrant() {
  if (!grantingRole.value) return
  savingGrant.value = true
  try {
    const checked = menuTreeRef.value?.getCheckedKeys() ?? []
    const halfChecked = menuTreeRef.value?.getHalfCheckedKeys() ?? []
    await grantRole(grantingRole.value.id, [...checked, ...halfChecked], checkedPermIds.value)
    ElMessage.success('授权已保存')
    grantVisible.value = false
  } finally {
    savingGrant.value = false
  }
}

onMounted(load)
</script>

<template>
  <div>
    <el-card shadow="never" class="filter-card">
      <div class="toolbar">
        <el-input
          v-model="query.keyword"
          placeholder="角色名称 / 编码"
          clearable
          style="width: 220px"
          @keyup.enter="search"
          @clear="search"
        />
        <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
          <el-option label="启用" :value="1" />
          <el-option label="禁用" :value="0" />
        </el-select>
        <el-button type="primary" :icon="'Search'" @click="search">查询</el-button>
        <el-button :icon="'Refresh'" @click="resetQuery">重置</el-button>
        <div class="spacer" />
        <el-button v-perm="'system:role:save'" type="primary" :icon="'Plus'" @click="openCreate">新增角色</el-button>
      </div>
    </el-card>

    <el-card shadow="never">
      <el-table v-loading="loading" :data="roles" style="width: 100%">
        <el-table-column prop="roleName" label="角色名称" min-width="150" />
        <el-table-column prop="roleCode" label="角色编码" min-width="140">
          <template #default="{ row }">
            <el-tag :type="row.roleCode === 'ADMIN' ? 'danger' : 'info'" size="small">{{ row.roleCode }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="description" label="描述" min-width="200">
          <template #default="{ row }">{{ row.description || '-' }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'info'" size="small">
              {{ row.status === 1 ? '启用' : '禁用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" width="170">
          <template #default="{ row }">{{ dateTime(row.createTime) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button v-perm="'system:role:save'" text type="primary" size="small" @click="openEdit(row as SysRole)">
              编辑
            </el-button>
            <el-button v-perm="'system:role:save'" text type="primary" size="small" @click="openGrant(row as SysRole)">
              授权
            </el-button>
            <el-button
              v-if="row.roleCode !== 'ADMIN' && row.roleCode !== 'USER'"
              v-perm="'system:role:save'"
              text
              type="danger"
              size="small"
              @click="remove(row as SysRole)"
            >
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <Pagination v-model:page="query.pageNum" v-model:size="query.pageSize" :total="total" @change="load" />
    </el-card>

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="520px">
      <el-form ref="formRef" :model="form" label-width="90px">
        <el-form-item
          label="角色名称"
          prop="roleName"
          :rules="[{ required: true, message: '请输入角色名称', trigger: 'blur' }]"
        >
          <el-input v-model="form.roleName" maxlength="32" />
        </el-form-item>
        <el-form-item
          label="角色编码"
          prop="roleCode"
          :rules="[
            { required: true, message: '请输入角色编码', trigger: 'blur' },
            { pattern: /^[A-Z][A-Z0-9_]{1,31}$/, message: '2-32 位大写字母、数字或下划线', trigger: 'blur' },
          ]"
        >
          <el-input v-model="form.roleCode" :disabled="isBuiltIn" maxlength="32" placeholder="如：ORDER_MANAGER" />
          <div v-if="isBuiltIn" class="form-tip">内置角色编码不可修改</div>
        </el-form-item>
        <el-form-item label="描述">
          <el-input v-model="form.description" type="textarea" :rows="2" maxlength="255" />
        </el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="form.status">
            <el-radio :value="1">启用</el-radio>
            <el-radio :value="0">禁用</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submit">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="grantVisible" :title="`角色授权 - ${grantingRole?.roleName ?? ''}`" width="820px" top="5vh">
      <div class="grant-body">
        <div class="grant-column">
          <h4>菜单权限</h4>
          <div class="tree-box">
            <el-tree
              ref="menuTreeRef"
              :data="menus"
              node-key="id"
              show-checkbox
              default-expand-all
              :props="{ label: 'name', children: 'children' }"
            />
          </div>
        </div>

        <div class="grant-column">
          <h4>接口权限点</h4>
          <el-scrollbar class="tree-box">
            <div v-for="group in permissionGroups" :key="group.module" class="perm-group">
              <div class="perm-title">{{ group.module }}</div>
              <el-checkbox-group v-model="checkedPermIds">
                <el-checkbox v-for="item in group.list" :key="item.id" :value="item.id" class="perm-item">
                  {{ item.name }}
                  <span class="muted perm-code">{{ item.perms }}</span>
                </el-checkbox>
              </el-checkbox-group>
            </div>
          </el-scrollbar>
        </div>
      </div>

      <template #footer>
        <el-button @click="grantVisible = false">取消</el-button>
        <el-button type="primary" :loading="savingGrant" @click="saveGrant">保存授权</el-button>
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

.grant-body {
  display: flex;
  gap: 18px;
}

.grant-column {
  flex: 1;
  min-width: 0;
}

.grant-column h4 {
  margin: 0 0 10px;
}

.tree-box {
  height: 380px;
  overflow-y: auto;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  padding: 10px 12px;
}

.perm-group {
  margin-bottom: 14px;
}

.perm-title {
  font-weight: 600;
  margin-bottom: 6px;
  color: var(--text-main);
}

.perm-item {
  display: flex;
  margin-right: 0;
}

.perm-code {
  margin-left: 6px;
  font-size: 12px;
}
</style>
