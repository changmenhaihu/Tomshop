<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'

import { createMenu, deleteMenu, menuTree, updateMenu } from '@/api/system'
import type { SysMenu, SysMenuSaveDTO } from '@/types'

const loading = ref(false)
const menus = ref<SysMenu[]>([])

const dialogVisible = ref(false)
const submitting = ref(false)
const editingId = ref<number>()
const form = reactive<SysMenuSaveDTO>({
  parentId: 0,
  name: '',
  menuType: 1,
  path: '',
  component: '',
  icon: '',
  sort: 0,
  visible: 0,
  status: 1,
})

const dialogTitle = computed(() => (editingId.value ? '编辑菜单' : '新增菜单'))

/** 父节点只能是目录（menuType=1）；顶级用 id=0 的虚拟节点 */
const parentOptions = computed(() => {
  const filterDirectories = (nodes: SysMenu[]): SysMenu[] =>
    nodes
      .filter((node) => node.menuType === 1)
      .map((node) => ({ ...node, children: filterDirectories(node.children ?? []) }))
      .filter((node) => node.id !== editingId.value)
  return [{ id: 0, name: '顶级菜单', menuType: 1, children: filterDirectories(menus.value) } as SysMenu]
})

async function load() {
  loading.value = true
  try {
    menus.value = await menuTree()
  } finally {
    loading.value = false
  }
}

function openCreate(parent?: SysMenu) {
  editingId.value = undefined
  Object.assign(form, {
    parentId: parent?.id ?? 0,
    name: '',
    menuType: parent ? 2 : 1,
    path: '',
    component: '',
    icon: '',
    sort: 0,
    visible: 0,
    status: 1,
  })
  dialogVisible.value = true
}

function openEdit(row: SysMenu) {
  editingId.value = row.id
  Object.assign(form, {
    parentId: row.parentId,
    name: row.name,
    menuType: row.menuType,
    path: row.path,
    component: row.component ?? '',
    icon: row.icon ?? '',
    sort: row.sort,
    visible: row.visible,
    status: row.status,
  })
  dialogVisible.value = true
}

async function submit() {
  if (!form.name.trim() || !form.path.trim()) {
    ElMessage.warning('菜单名称与路由路径不能为空')
    return
  }
  submitting.value = true
  try {
    const payload: SysMenuSaveDTO = {
      ...form,
      name: form.name.trim(),
      path: form.path.trim(),
      component: form.menuType === 1 ? 'Layout' : form.component?.trim() || '',
    }
    if (editingId.value) {
      await updateMenu(editingId.value, payload)
      ElMessage.success('菜单已更新')
    } else {
      await createMenu(payload)
      ElMessage.success('菜单已创建')
    }
    dialogVisible.value = false
    await load()
  } finally {
    submitting.value = false
  }
}

async function remove(row: SysMenu) {
  await ElMessageBox.confirm(`确定删除菜单「${row.name}」吗？`, '删除菜单', { type: 'warning' })
  await deleteMenu(row.id)
  ElMessage.success('已删除')
  await load()
}

onMounted(load)
</script>

<template>
  <div>
    <el-card shadow="never" class="head-card">
      <div class="flex-between">
        <span class="muted">
          目录（type=1）component 固定为 Layout；菜单（type=2）填相对 src/views 的路径，如 system/user/index。
        </span>
        <el-button v-perm="'system:menu:save'" type="primary" :icon="'Plus'" @click="openCreate()">
          新增菜单
        </el-button>
      </div>
    </el-card>

    <el-card shadow="never">
      <el-table
        v-loading="loading"
        :data="menus"
        row-key="id"
        default-expand-all
        :tree-props="{ children: 'children' }"
        style="width: 100%"
      >
        <el-table-column prop="name" label="菜单名称" min-width="180" />
        <el-table-column label="类型" width="90">
          <template #default="{ row }">
            <el-tag :type="row.menuType === 1 ? 'warning' : 'primary'" size="small">
              {{ row.menuType === 1 ? '目录' : '菜单' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="path" label="路由路径" min-width="150" />
        <el-table-column prop="component" label="组件" min-width="180">
          <template #default="{ row }">{{ row.component || '-' }}</template>
        </el-table-column>
        <el-table-column prop="icon" label="图标" width="100">
          <template #default="{ row }">{{ row.icon || '-' }}</template>
        </el-table-column>
        <el-table-column prop="sort" label="排序" width="70" />
        <el-table-column label="显示" width="90">
          <template #default="{ row }">
            <el-tag :type="row.visible === 0 ? 'success' : 'info'" size="small">
              {{ row.visible === 0 ? '显示' : '隐藏' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'info'" size="small">
              {{ row.status === 1 ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="210" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="row.menuType === 1"
              v-perm="'system:menu:save'"
              text
              type="primary"
              size="small"
              @click="openCreate(row as SysMenu)"
            >
              添加子菜单
            </el-button>
            <el-button v-perm="'system:menu:save'" text size="small" @click="openEdit(row as SysMenu)">编辑</el-button>
            <el-button v-perm="'system:menu:save'" text type="danger" size="small" @click="remove(row as SysMenu)">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="600px">
      <el-form label-width="100px">
        <el-form-item label="父菜单">
          <el-tree-select
            v-model="form.parentId"
            :data="parentOptions"
            :props="{ label: 'name', children: 'children' }"
            node-key="id"
            check-strictly
            default-expand-all
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="菜单类型">
          <el-radio-group v-model="form.menuType">
            <el-radio :value="1">目录</el-radio>
            <el-radio :value="2">菜单</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="菜单名称" required>
          <el-input v-model="form.name" maxlength="32" />
        </el-form-item>
        <el-form-item label="路由路径" required>
          <el-input v-model="form.path" maxlength="128" placeholder="如 /system/user" />
        </el-form-item>
        <el-form-item v-if="form.menuType === 2" label="组件路径">
          <el-input v-model="form.component" maxlength="128" placeholder="如 system/user/index" />
        </el-form-item>
        <el-form-item v-else label="组件">
          <el-input model-value="Layout" disabled />
        </el-form-item>
        <el-form-item label="图标">
          <el-input v-model="form.icon" maxlength="64" placeholder="Element Plus 图标短名，如 user" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="form.sort" :min="0" />
        </el-form-item>
        <el-form-item label="显示">
          <el-radio-group v-model="form.visible">
            <el-radio :value="0">显示</el-radio>
            <el-radio :value="1">隐藏</el-radio>
          </el-radio-group>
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
.head-card {
  margin-bottom: 16px;
}
</style>
