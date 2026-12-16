<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'

import { categoryTree, createCategory, deleteCategory, updateCategory } from '@/api/category'
import type { Category, CategorySaveDTO } from '@/types'
import { dateTime } from '@/utils/format'

const loading = ref(false)
const tree = ref<Category[]>([])

const dialogVisible = ref(false)
const submitting = ref(false)
const editingId = ref<number>()
const form = reactive<CategorySaveDTO>({
  parentId: 0,
  name: '',
  level: 1,
  sort: 0,
  icon: '',
  status: 1,
})

const dialogTitle = computed(() => (editingId.value ? '编辑分类' : '新增分类'))

const parentOptions = computed(() => [
  { id: 0, name: '顶级分类', level: 0, children: tree.value },
])

function findById(nodes: Category[], id: number): Category | undefined {
  for (const node of nodes) {
    if (node.id === id) return node
    const found = findById(node.children ?? [], id)
    if (found) return found
  }
  return undefined
}

async function load() {
  loading.value = true
  try {
    tree.value = await categoryTree()
  } finally {
    loading.value = false
  }
}

function openCreate(parent?: Category) {
  editingId.value = undefined
  form.parentId = parent?.id ?? 0
  form.name = ''
  form.level = parent ? parent.level + 1 : 1
  form.sort = 0
  form.icon = ''
  form.status = 1
  dialogVisible.value = true
}

function openEdit(row: Category) {
  editingId.value = row.id
  form.parentId = row.parentId
  form.name = row.name
  form.level = row.level
  form.sort = row.sort
  form.icon = row.icon ?? ''
  form.status = row.status
  dialogVisible.value = true
}

function handleParentChange(value: number) {
  const parent = findById(tree.value, value)
  form.level = parent ? parent.level + 1 : 1
}

async function submit() {
  if (!form.name.trim()) {
    ElMessage.warning('请输入分类名称')
    return
  }
  if (form.level > 3) {
    ElMessage.warning('分类最多三级')
    return
  }
  submitting.value = true
  try {
    const payload: CategorySaveDTO = { ...form, name: form.name.trim() }
    if (editingId.value) {
      await updateCategory(editingId.value, payload)
      ElMessage.success('分类已更新')
    } else {
      await createCategory(payload)
      ElMessage.success('分类已创建')
    }
    dialogVisible.value = false
    await load()
  } finally {
    submitting.value = false
  }
}

async function remove(row: Category) {
  const hasChildren = (row.children?.length ?? 0) > 0
  await ElMessageBox.confirm(
    hasChildren
      ? `「${row.name}」下还有子分类，删除后子分类将成为无归属数据，确定继续吗？`
      : `确定删除分类「${row.name}」吗？`,
    '删除分类',
    { type: 'warning' },
  )
  await deleteCategory(row.id)
  ElMessage.success('已删除')
  await load()
}

onMounted(load)
</script>

<template>
  <div>
    <el-card shadow="never" class="head-card">
      <div class="flex-between">
        <span class="muted">分类最多三级；删除父分类不会级联删除子分类，请先处理子节点。</span>
        <el-button v-perm="'product:category:save'" type="primary" :icon="'Plus'" @click="openCreate()">
          新增顶级分类
        </el-button>
      </div>
    </el-card>

    <el-card shadow="never">
      <el-table
        v-loading="loading"
        :data="tree"
        row-key="id"
        default-expand-all
        :tree-props="{ children: 'children' }"
        style="width: 100%"
      >
        <el-table-column prop="name" label="分类名称" min-width="220" />
        <el-table-column prop="id" label="ID" width="140" />
        <el-table-column prop="level" label="层级" width="80">
          <template #default="{ row }">{{ row.level }} 级</template>
        </el-table-column>
        <el-table-column prop="sort" label="排序" width="80" />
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
        <el-table-column label="操作" width="230" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="row.level < 3"
              v-perm="'product:category:save'"
              text
              type="primary"
              size="small"
              @click="openCreate(row as Category)"
            >
              添加子分类
            </el-button>
            <el-button v-perm="'product:category:save'" text size="small" @click="openEdit(row as Category)">编辑</el-button>
            <el-button v-perm="'product:category:save'" text type="danger" size="small" @click="remove(row as Category)">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="520px">
      <el-form label-width="90px">
        <el-form-item label="父分类">
          <el-tree-select
            v-model="form.parentId"
            :data="parentOptions"
            :props="{ label: 'name', children: 'children' }"
            node-key="id"
            check-strictly
            default-expand-all
            style="width: 100%"
            @change="handleParentChange"
          />
        </el-form-item>
        <el-form-item label="分类名称" required>
          <el-input v-model="form.name" maxlength="32" placeholder="如：手机数码" />
        </el-form-item>
        <el-form-item label="层级">
          <el-input :model-value="`${form.level} 级`" disabled />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="form.sort" :min="0" />
          <span class="form-tip" style="margin-left: 10px">值越小越靠前</span>
        </el-form-item>
        <el-form-item label="图标 URL">
          <el-input v-model="form.icon" maxlength="255" placeholder="选填" />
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
