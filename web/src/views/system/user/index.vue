<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'

import {
  allRoles,
  createUser,
  deleteUser,
  pageUsers,
  resetUserPassword,
  updateUser,
  updateUserStatus,
} from '@/api/system'
import Pagination from '@/components/Pagination.vue'
import type { SysRole, SysUser, SysUserSaveDTO } from '@/types'
import { dateTime } from '@/utils/format'

const loading = ref(false)
const users = ref<SysUser[]>([])
const total = ref(0)
const roles = ref<SysRole[]>([])

const query = reactive({
  pageNum: 1,
  pageSize: 10,
  keyword: '',
  status: undefined as number | undefined,
  roleId: undefined as number | undefined,
})

const dialogVisible = ref(false)
const submitting = ref(false)
const editingId = ref<number>()
const formRef = ref<FormInstance>()
const form = reactive<SysUserSaveDTO>({
  username: '',
  password: '',
  nickname: '',
  phone: '',
  email: '',
  gender: 0,
  status: 1,
  roleIds: [],
})

const passwordDialogVisible = ref(false)
const passwordTarget = ref<SysUser>()
const resetPassword = ref('')
const passwordSubmitting = ref(false)

const dialogTitle = computed(() => (editingId.value ? '编辑用户' : '新增用户'))

const rules = computed<FormRules>(() => ({
  username:
    editingId.value != null
      ? []
      : [
          { required: true, message: '请输入用户名', trigger: 'blur' },
          { pattern: /^[a-zA-Z0-9_]{4,32}$/, message: '4-32 位字母、数字或下划线', trigger: 'blur' },
        ],
  password:
    editingId.value != null
      ? []
      : [
          { required: true, message: '请输入初始密码', trigger: 'blur' },
          { min: 8, max: 32, message: '密码长度 8-32 位', trigger: 'blur' },
        ],
  nickname: [{ required: true, message: '请输入昵称', trigger: 'blur' }],
  phone: [{ pattern: /^$|^1[3-9]\d{9}$/, message: '手机号格式不正确', trigger: 'blur' }],
  email: [{ type: 'email', message: '邮箱格式不正确', trigger: 'blur' }],
}))

async function load() {
  loading.value = true
  try {
    const result = await pageUsers({
      pageNum: query.pageNum,
      pageSize: query.pageSize,
      keyword: query.keyword.trim() || undefined,
      status: query.status,
      roleId: query.roleId,
    })
    users.value = result.records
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
  query.roleId = undefined
  search()
}

function openCreate() {
  editingId.value = undefined
  Object.assign(form, {
    username: '',
    password: '',
    nickname: '',
    phone: '',
    email: '',
    gender: 0,
    status: 1,
    roleIds: [],
  })
  dialogVisible.value = true
}

function openEdit(row: SysUser) {
  editingId.value = row.id
  Object.assign(form, {
    username: row.username,
    password: '',
    nickname: row.nickname,
    phone: row.phone ?? '',
    email: row.email ?? '',
    gender: row.gender ?? 0,
    status: row.status,
    roleIds: [...(row.roleIds ?? [])],
  })
  dialogVisible.value = true
}

async function submit() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    if (editingId.value) {
      await updateUser(editingId.value, { ...form, username: undefined, password: undefined })
      ElMessage.success('用户已更新')
    } else {
      await createUser({ ...form })
      ElMessage.success('用户已创建')
    }
    dialogVisible.value = false
    await load()
  } finally {
    submitting.value = false
  }
}

async function toggleStatus(row: SysUser, next: number) {
  try {
    await updateUserStatus(row.id, next)
    ElMessage.success(next === 1 ? '已启用' : '已禁用')
    row.status = next
  } catch {
    // 失败时保持原值（model-value 由 row.status 驱动，这里不需要额外回滚）
  }
}

function openResetPassword(row: SysUser) {
  passwordTarget.value = row
  resetPassword.value = ''
  passwordDialogVisible.value = true
}

async function confirmResetPassword() {
  if (!passwordTarget.value) return
  if (resetPassword.value.length < 8 || resetPassword.value.length > 32) {
    ElMessage.warning('密码长度必须为 8-32 位')
    return
  }
  passwordSubmitting.value = true
  try {
    await resetUserPassword(passwordTarget.value.id, resetPassword.value)
    ElMessage.success('密码已重置')
    passwordDialogVisible.value = false
  } finally {
    passwordSubmitting.value = false
  }
}

async function remove(row: SysUser) {
  await ElMessageBox.confirm(`确定删除用户「${row.username}」吗？`, '删除用户', { type: 'warning' })
  await deleteUser(row.id)
  ElMessage.success('已删除')
  await load()
}

onMounted(async () => {
  roles.value = await allRoles()
  await load()
})
</script>

<template>
  <div>
    <el-card shadow="never" class="filter-card">
      <div class="toolbar">
        <el-input
          v-model="query.keyword"
          placeholder="用户名 / 昵称 / 手机号"
          clearable
          style="width: 220px"
          @keyup.enter="search"
          @clear="search"
        />
        <el-select v-model="query.roleId" placeholder="全部角色" clearable style="width: 160px" @change="search">
          <el-option v-for="item in roles" :key="item.id" :label="item.roleName" :value="item.id" />
        </el-select>
        <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
          <el-option label="启用" :value="1" />
          <el-option label="禁用" :value="0" />
        </el-select>
        <el-button type="primary" :icon="'Search'" @click="search">查询</el-button>
        <el-button :icon="'Refresh'" @click="resetQuery">重置</el-button>
        <div class="spacer" />
        <el-button v-perm="'system:user:add'" type="primary" :icon="'Plus'" @click="openCreate">新增用户</el-button>
      </div>
    </el-card>

    <el-card shadow="never">
      <el-table v-loading="loading" :data="users" style="width: 100%">
        <el-table-column prop="username" label="用户名" min-width="140" />
        <el-table-column prop="nickname" label="昵称" min-width="130" />
        <el-table-column prop="phone" label="手机号" width="140">
          <template #default="{ row }">{{ row.phone || '-' }}</template>
        </el-table-column>
        <el-table-column label="角色" min-width="150">
          <template #default="{ row }">
            <el-tag v-for="name in row.roleNames" :key="name" size="small" class="role-tag">{{ name }}</el-tag>
            <span v-if="!row.roleNames?.length" class="muted">无</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-switch
              :model-value="row.status"
              :active-value="1"
              :inactive-value="0"
              :disabled="row.username === 'admin'"
              @change="(value) => toggleStatus(row as SysUser, Number(value))"
            />
          </template>
        </el-table-column>
        <el-table-column label="最后登录" width="170">
          <template #default="{ row }">{{ dateTime(row.lastLoginTime) }}</template>
        </el-table-column>
        <el-table-column label="创建时间" width="170">
          <template #default="{ row }">{{ dateTime(row.createTime) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button v-perm="'system:user:edit'" text type="primary" size="small" @click="openEdit(row as SysUser)">
              编辑
            </el-button>
            <el-button v-perm="'system:user:edit'" text size="small" @click="openResetPassword(row as SysUser)">
              重置密码
            </el-button>
            <el-button v-perm="'system:user:delete'" text type="danger" size="small" @click="remove(row as SysUser)">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <Pagination v-model:page="query.pageNum" v-model:size="query.pageSize" :total="total" @change="load" />
    </el-card>

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="560px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="用户名" prop="username">
          <el-input v-model="form.username" :disabled="editingId != null" placeholder="4-32 位字母、数字或下划线" />
        </el-form-item>
        <el-form-item v-if="editingId == null" label="初始密码" prop="password">
          <el-input v-model="form.password" type="password" show-password placeholder="8-32 位" />
        </el-form-item>
        <el-form-item label="昵称" prop="nickname">
          <el-input v-model="form.nickname" maxlength="32" />
        </el-form-item>
        <el-form-item label="手机号" prop="phone">
          <el-input v-model="form.phone" maxlength="11" placeholder="选填" />
        </el-form-item>
        <el-form-item label="邮箱" prop="email">
          <el-input v-model="form.email" maxlength="64" placeholder="选填" />
        </el-form-item>
        <el-form-item label="性别">
          <el-radio-group v-model="form.gender">
            <el-radio :value="0">保密</el-radio>
            <el-radio :value="1">男</el-radio>
            <el-radio :value="2">女</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="form.status">
            <el-radio :value="1">启用</el-radio>
            <el-radio :value="0">禁用</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="角色">
          <el-select v-model="form.roleIds" multiple placeholder="选择角色" style="width: 100%">
            <el-option v-for="item in roles" :key="item.id" :label="`${item.roleName}（${item.roleCode}）`" :value="item.id" />
          </el-select>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submit">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="passwordDialogVisible" title="重置密码" width="420px">
      <el-form label-width="80px">
        <el-form-item label="用户">
          <span>{{ passwordTarget?.username }}</span>
        </el-form-item>
        <el-form-item label="新密码">
          <el-input v-model="resetPassword" type="password" show-password placeholder="8-32 位" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="passwordDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="passwordSubmitting" @click="confirmResetPassword">确定</el-button>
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

.role-tag {
  margin-right: 4px;
}
</style>
