<script setup lang="ts">
import { computed } from 'vue'

import type { Spu } from '@/types'
import { money } from '@/utils/format'

const props = defineProps<{ spu: Spu }>()

const emit = defineEmits<{ (e: 'select', spu: Spu): void }>()

const salesText = computed(() => {
  const sales = props.spu.sales ?? 0
  if (sales >= 10000) return `${(sales / 10000).toFixed(1)} 万人付款`
  if (sales > 0) return `${sales} 人付款`
  return '暂无成交'
})

const badge = computed(() => {
  const sales = props.spu.sales ?? 0
  if (sales >= 8000) return '热销'
  if (sales >= 3000) return '人气'
  return ''
})
</script>

<template>
  <article class="pcard" @click="emit('select', spu)">
    <div class="pcard-media">
      <img :src="spu.mainImage" :alt="spu.name" loading="lazy" />
      <span v-if="badge" class="pcard-badge">{{ badge }}</span>
    </div>
    <div class="pcard-body">
      <h4 class="pcard-name">{{ spu.name }}</h4>
      <p class="pcard-desc">{{ spu.subtitle || '官方自营 · 全国联保' }}</p>
      <div class="pcard-meta">
        <span class="price">{{ money(spu.price) }}</span>
        <span class="pcard-sales">{{ salesText }}</span>
      </div>
    </div>
  </article>
</template>

<style scoped>
.pcard {
  display: flex;
  flex-direction: column;
  background: #fff;
  border: 1px solid var(--tn-line);
  border-radius: var(--tn-radius);
  cursor: pointer;
  overflow: hidden;
  transition: border-color 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease;
}

.pcard:hover {
  transform: translateY(-2px);
  border-color: #d6d1c8;
  box-shadow: 0 8px 22px rgba(26, 28, 32, 0.08);
}

.pcard-media {
  position: relative;
  aspect-ratio: 1 / 1;
  background: #f4f2ee;
  overflow: hidden;
}

.pcard-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.35s ease;
}

.pcard:hover .pcard-media img {
  transform: scale(1.03);
}

.pcard-badge {
  position: absolute;
  top: 10px;
  left: 10px;
  padding: 1px 7px;
  border-radius: 2px;
  background: rgba(22, 51, 43, 0.88);
  color: #fff;
  font-size: 11px;
  letter-spacing: 0.5px;
}

.pcard-body {
  padding: 12px 13px 14px;
}

.pcard-name {
  font-size: 14px;
  font-weight: 500;
  line-height: 1.45;
  color: var(--tn-ink);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 40px;
}

.pcard-desc {
  margin-top: 4px;
  font-size: 12px;
  color: var(--tn-ink-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pcard-meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-top: 10px;
  gap: 8px;
}

.pcard-meta .price {
  font-size: 17px;
  letter-spacing: -0.2px;
}

.pcard-sales {
  font-size: 11px;
  color: #a2a7ad;
  white-space: nowrap;
}
</style>
