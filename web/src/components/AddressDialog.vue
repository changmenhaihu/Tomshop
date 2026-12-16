<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'

import { createAddress, updateAddress } from '@/api/address'
import type { Address, AddressSaveDTO } from '@/types'

const props = defineProps<{
  modelValue: boolean
  address?: Address | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'saved', address: Address | undefined): void
}>()

const formRef = ref<FormInstance>()
const submitting = ref(false)

const form = reactive<AddressSaveDTO>({
  receiverName: '',
  receiverPhone: '',
  province: '',
  city: '',
  district: '',
  detailAddress: '',
  isDefault: 0,
})

const rules: FormRules = {
  receiverName: [{ required: true, message: '请输入收货人姓名', trigger: 'blur' }],
  receiverPhone: [
    { required: true, message: '请输入手机号', trigger: 'blur' },
    { pattern: /^1[3-9]\d{9}$/, message: '手机号格式不正确', trigger: 'blur' },
  ],
  province: [{ required: true, message: '请输入省份', trigger: 'blur' }],
  city: [{ required: true, message: '请输入城市', trigger: 'blur' }],
  district: [{ required: true, message: '请输入区县', trigger: 'blur' }],
  detailAddress: [{ required: true, message: '请输入详细地址', trigger: 'blur' }],
}

watch(
  () => props.modelValue,
  (visible) => {
    if (!visible) return
    const source = props.address
    form.receiverName = source?.receiverName ?? ''
    form.receiverPhone = source?.receiverPhone ?? ''
    form.province = source?.province ?? ''
    form.city = source?.city ?? ''
    form.district = source?.district ?? ''
    form.detailAddress = source?.detailAddress ?? ''
    form.isDefault = source?.isDefault ?? 0
    formRef.value?.clearValidate()
  },
)

function close() {
  emit('update:modelValue', false)
}

async function submit() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    if (props.address) {
      await updateAddress(props.address.id, { ...form })
    } else {
      await createAddress({ ...form })
    }
    ElMessage.success('地址已保存')
    emit('saved', props.address)
    close()
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    :title="address ? '编辑收货地址' : '新增收货地址'"
    width="520px"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="86px">
      <el-form-item label="收货人" prop="receiverName">
        <el-input v-model="form.receiverName" maxlength="32" placeholder="请输入收货人姓名" />
      </el-form-item>
      <el-form-item label="手机号" prop="receiverPhone">
        <el-input v-model="form.receiverPhone" maxlength="11" placeholder="11 位手机号" />
      </el-form-item>
      <el-form-item label="省份" prop="province">
        <el-input v-model="form.province" maxlength="32" placeholder="如：广东省" />
      </el-form-item>
      <el-form-item label="城市" prop="city">
        <el-input v-model="form.city" maxlength="32" placeholder="如：深圳市" />
      </el-form-item>
      <el-form-item label="区县" prop="district">
        <el-input v-model="form.district" maxlength="32" placeholder="如：南山区" />
      </el-form-item>
      <el-form-item label="详细地址" prop="detailAddress">
        <el-input
          v-model="form.detailAddress"
          type="textarea"
          :rows="2"
          maxlength="128"
          show-word-limit
          placeholder="街道、门牌号等"
        />
      </el-form-item>
      <el-form-item label="默认地址">
        <el-switch v-model="form.isDefault" :active-value="1" :inactive-value="0" />
      </el-form-item>
    </el-form>

    <template #footer>
      <el-button @click="close">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="submit">保存</el-button>
    </template>
  </el-dialog>
</template>
