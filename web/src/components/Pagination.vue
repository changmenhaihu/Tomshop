<script setup lang="ts">
withDefaults(
  defineProps<{
    total: number
    page: number
    size: number
    sizes?: number[]
  }>(),
  { sizes: () => [10, 20, 50] },
)

const emit = defineEmits<{
  (e: 'update:page', value: number): void
  (e: 'update:size', value: number): void
  (e: 'change'): void
}>()

function handlePage(value: number) {
  emit('update:page', value)
  emit('change')
}

function handleSize(value: number) {
  emit('update:size', value)
  emit('update:page', 1)
  emit('change')
}
</script>

<template>
  <div class="pagination">
    <el-pagination
      background
      layout="total, sizes, prev, pager, next, jumper"
      :total="total"
      :current-page="page"
      :page-size="size"
      :page-sizes="sizes"
      @current-change="handlePage"
      @size-change="handleSize"
    />
  </div>
</template>

<style scoped>
.pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
