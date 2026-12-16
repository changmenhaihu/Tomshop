<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance } from 'element-plus'

import { categoryTree } from '@/api/category'
import { createSpu, deleteSpu, getSpu, pageSpu, updateSpu, updateSpuStatus } from '@/api/product'
import Pagination from '@/components/Pagination.vue'
import type { Category, SkuSaveDTO, Spu, SpuSaveDTO } from '@/types'
import { dateTime, money } from '@/utils/format'

const loading = ref(false)
const products = ref<Spu[]>([])
const total = ref(0)
const categories = ref<Category[]>([])

const query = reactive({
  pageNum: 1,
  pageSize: 10,
  keyword: '',
  categoryId: undefined as number | undefined,
  status: undefined as number | undefined,
})

const dialogVisible = ref(false)
const submitting = ref(false)
const formRef = ref<FormInstance>()
const editingId = ref<number>()
const form = ref<SpuSaveDTO>(emptyForm())

const dialogTitle = computed(() => (editingId.value ? '编辑商品' : '新增商品'))

function emptySku(): SkuSaveDTO {
  return { skuName: '', spec: '', price: 0, stock: 0, image: '', status: 1 }
}

function emptyForm(): SpuSaveDTO {
  return {
    categoryId: 0,
    name: '',
    subtitle: '',
    mainImage: '',
    images: '',
    detail: '',
    status: 1,
    skuList: [emptySku()],
  }
}

function flattenCategories(nodes: Category[], level = 0): Array<Category & { depth: number }> {
  return nodes.flatMap((node) => [
    { ...node, depth: level },
    ...flattenCategories(node.children ?? [], level + 1),
  ])
}

const categoryOptions = computed(() => flattenCategories(categories.value))

async function loadCategories() {
  categories.value = await categoryTree()
}

async function load() {
  loading.value = true
  try {
    const result = await pageSpu({
      pageNum: query.pageNum,
      pageSize: query.pageSize,
      keyword: query.keyword.trim() || undefined,
      categoryId: query.categoryId,
      status: query.status,
    })
    products.value = result.records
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
  query.categoryId = undefined
  query.status = undefined
  search()
}

function openCreate() {
  editingId.value = undefined
  form.value = emptyForm()
  dialogVisible.value = true
}

async function openEdit(row: Spu) {
  const detail = await getSpu(row.id)
  editingId.value = detail.id
  form.value = {
    categoryId: detail.categoryId,
    name: detail.name,
    subtitle: detail.subtitle ?? '',
    mainImage: detail.mainImage ?? '',
    images: detail.images ?? '',
    detail: detail.detail ?? '',
    status: detail.status,
    skuList: detail.skuList.map((sku) => ({
      id: sku.id,
      skuName: sku.skuName,
      spec: sku.spec ?? '',
      price: Number(sku.price),
      stock: sku.stock,
      image: sku.image ?? '',
      status: sku.status,
    })),
  }
  dialogVisible.value = true
}

function addSku() {
  form.value.skuList.push(emptySku())
}

function removeSku(index: number) {
  if (form.value.skuList.length <= 1) {
    ElMessage.warning('至少保留一个 SKU')
    return
  }
  form.value.skuList.splice(index, 1)
}

function validate(): boolean {
  if (!form.value.categoryId) {
    ElMessage.warning('请选择商品分类')
    return false
  }
  if (!form.value.name.trim()) {
    ElMessage.warning('请输入商品名称')
    return false
  }
  if (form.value.skuList.length === 0) {
    ElMessage.warning('至少添加一个 SKU')
    return false
  }
  for (const [index, sku] of form.value.skuList.entries()) {
    if (!sku.skuName.trim()) {
      ElMessage.warning(`第 ${index + 1} 个 SKU 名称不能为空`)
      return false
    }
    if (sku.price == null || sku.price <= 0) {
      ElMessage.warning(`第 ${index + 1} 个 SKU 价格必须大于 0`)
      return false
    }
    if (sku.stock == null || sku.stock < 0) {
      ElMessage.warning(`第 ${index + 1} 个 SKU 库存不能为负数`)
      return false
    }
  }
  return true
}

async function submit() {
  if (!validate()) return
  submitting.value = true
  try {
    const payload: SpuSaveDTO = {
      ...form.value,
      name: form.value.name.trim(),
      skuList: form.value.skuList.map((sku) => ({ ...sku, skuName: sku.skuName.trim() })),
    }
    if (editingId.value) {
      await updateSpu(editingId.value, payload)
      ElMessage.success('商品已更新')
    } else {
      await createSpu(payload)
      ElMessage.success('商品已创建')
    }
    dialogVisible.value = false
    await load()
  } finally {
    submitting.value = false
  }
}

async function toggleStatus(row: Spu) {
  const next = row.status === 1 ? 0 : 1
  await updateSpuStatus(row.id, next)
  ElMessage.success(next === 1 ? '已上架' : '已下架')
  await load()
}

async function remove(row: Spu) {
  await ElMessageBox.confirm(`确定删除商品「${row.name}」吗？其 SKU 将一并删除。`, '删除商品', {
    type: 'warning',
  })
  await deleteSpu(row.id)
  ElMessage.success('已删除')
  await load()
}

onMounted(async () => {
  await loadCategories()
  await load()
})
</script>

<template>
  <div>
    <el-card shadow="never" class="filter-card">
      <div class="toolbar">
        <el-input
          v-model="query.keyword"
          placeholder="商品名称"
          clearable
          style="width: 200px"
          @keyup.enter="search"
          @clear="search"
        />
        <el-select v-model="query.categoryId" placeholder="全部分类" clearable style="width: 180px" @change="search">
          <el-option
            v-for="item in categoryOptions"
            :key="item.id"
            :label="`${'　'.repeat(item.depth)}${item.name}`"
            :value="item.id"
          />
        </el-select>
        <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
          <el-option label="上架" :value="1" />
          <el-option label="下架" :value="0" />
        </el-select>
        <el-button type="primary" :icon="'Search'" @click="search">查询</el-button>
        <el-button :icon="'Refresh'" @click="resetQuery">重置</el-button>
        <div class="spacer" />
        <el-button v-perm="'product:spu:save'" type="primary" :icon="'Plus'" @click="openCreate">新增商品</el-button>
      </div>
    </el-card>

    <el-card shadow="never">
      <el-table v-loading="loading" :data="products" style="width: 100%">
        <el-table-column label="商品" min-width="260">
          <template #default="{ row }">
            <div class="product-cell">
              <el-image :src="row.mainImage" fit="cover" class="thumb">
                <template #error>
                  <div class="thumb-fallback"><el-icon><Picture /></el-icon></div>
                </template>
              </el-image>
              <div class="product-text">
                <div class="name">{{ row.name }}</div>
                <div class="muted text-ellipsis">{{ row.subtitle || '-' }}</div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="id" label="SPU ID" width="170" />
        <el-table-column label="展示价" width="110">
          <template #default="{ row }"><span class="price">{{ money(row.price) }}</span></template>
        </el-table-column>
        <el-table-column prop="sales" label="销量" width="90" />
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'info'" size="small">
              {{ row.status === 1 ? '上架' : '下架' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" width="170">
          <template #default="{ row }">{{ dateTime(row.createTime) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="210" fixed="right">
          <template #default="{ row }">
            <el-button v-perm="'product:spu:save'" text type="primary" size="small" @click="openEdit(row as Spu)">
              编辑
            </el-button>
            <el-button
              v-perm="'product:spu:status'"
              text
              :type="row.status === 1 ? 'warning' : 'success'"
              size="small"
              @click="toggleStatus(row as Spu)"
            >
              {{ row.status === 1 ? '下架' : '上架' }}
            </el-button>
            <el-button v-perm="'product:spu:save'" text type="danger" size="small" @click="remove(row as Spu)">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <Pagination v-model:page="query.pageNum" v-model:size="query.pageSize" :total="total" @change="load" />
    </el-card>

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="900px" top="6vh" destroy-on-close>
      <el-form ref="formRef" label-width="96px">
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="商品分类" required>
              <el-select v-model="form.categoryId" placeholder="请选择分类" style="width: 100%">
                <el-option
                  v-for="item in categoryOptions"
                  :key="item.id"
                  :label="`${'　'.repeat(item.depth)}${item.name}`"
                  :value="item.id"
                />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="状态">
              <el-radio-group v-model="form.status">
                <el-radio :value="1">上架</el-radio>
                <el-radio :value="0">下架</el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="商品名称" required>
          <el-input v-model="form.name" maxlength="128" placeholder="请输入商品名称" />
        </el-form-item>
        <el-form-item label="副标题">
          <el-input v-model="form.subtitle" maxlength="255" placeholder="一句话卖点" />
        </el-form-item>
        <el-form-item label="主图">
          <el-input v-model="form.mainImage" maxlength="255" placeholder="图片 URL" />
        </el-form-item>
        <el-form-item label="轮播图">
          <el-input
            v-model="form.images"
            type="textarea"
            :rows="2"
            maxlength="2048"
            placeholder='JSON 数组字符串，如 ["https://a.jpg","https://b.jpg"]'
          />
        </el-form-item>
        <el-form-item label="商品详情">
          <el-input v-model="form.detail" type="textarea" :rows="4" placeholder="支持 HTML" />
        </el-form-item>

        <el-divider content-position="left">SKU 列表（展示价取 SKU 最低价）</el-divider>

        <el-table :data="form.skuList" border size="small">
          <el-table-column label="SKU 名称" min-width="160">
            <template #default="{ row }">
              <el-input v-model="row.skuName" placeholder="如：曜石黑 / 128G" />
            </template>
          </el-table-column>
          <el-table-column label="规格(JSON)" min-width="180">
            <template #default="{ row }">
              <el-input v-model="row.spec" placeholder='{"颜色":"黑"}' />
            </template>
          </el-table-column>
          <el-table-column label="价格" width="130">
            <template #default="{ row }">
              <el-input-number v-model="row.price" :min="0.01" :precision="2" :controls="false" style="width: 100px" />
            </template>
          </el-table-column>
          <el-table-column label="库存" width="120">
            <template #default="{ row }">
              <el-input-number v-model="row.stock" :min="0" :precision="0" :controls="false" style="width: 90px" />
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }">
              <el-select v-model="row.status" style="width: 78px">
                <el-option label="上架" :value="1" />
                <el-option label="下架" :value="0" />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="70">
            <template #default="{ $index }">
              <el-button text type="danger" size="small" @click="removeSku($index)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>

        <el-button class="add-sku" text type="primary" :icon="'Plus'" @click="addSku">添加 SKU</el-button>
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

.product-cell {
  display: flex;
  align-items: center;
  gap: 12px;
}

.thumb {
  width: 48px;
  height: 48px;
  border-radius: 6px;
  background: #f5f7fa;
  flex-shrink: 0;
}

.thumb-fallback {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  color: #c0c4cc;
}

.product-text {
  min-width: 0;
}

.product-text .name {
  margin-bottom: 3px;
}

.add-sku {
  margin-top: 12px;
}
</style>
