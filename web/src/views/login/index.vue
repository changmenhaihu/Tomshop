<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'

import { resetDynamicRoutes } from '@/router/dynamic'
import { useCartStore } from '@/stores/cart'
import { usePermissionStore } from '@/stores/permission'
import { useUserStore } from '@/stores/user'

const route = useRoute()
const router = useRouter()
const user = useUserStore()
const permission = usePermissionStore()
const cart = useCartStore()

const mode = ref<'login' | 'register'>(route.query.mode === 'register' ? 'register' : 'login')
const submitting = ref(false)
const loginFormRef = ref<FormInstance>()
const registerFormRef = ref<FormInstance>()

const loginForm = reactive({ username: '', password: '' })
const registerForm = reactive({ username: '', password: '', confirmPassword: '', nickname: '', phone: '', email: '' })

const loginRules: FormRules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
}

const registerRules: FormRules = {
  username: [
    { required: true, message: '请输入用户名', trigger: 'blur' },
    { pattern: /^[a-zA-Z0-9_]{4,32}$/, message: '4-32 位字母、数字或下划线', trigger: 'blur' },
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 8, max: 32, message: '密码长度 8-32 位', trigger: 'blur' },
  ],
  confirmPassword: [
    { required: true, message: '请再次输入密码', trigger: 'blur' },
    {
      validator: (_rule, value, callback) => {
        if (value !== registerForm.password) {
          callback(new Error('两次输入的密码不一致'))
        } else {
          callback()
        }
      },
      trigger: 'blur',
    },
  ],
  phone: [{ pattern: /^$|^1[3-9]\d{9}$/, message: '手机号格式不正确', trigger: 'blur' }],
  email: [{ type: 'email', message: '邮箱格式不正确', trigger: 'blur' }],
}

function afterLogin() {
  permission.reset()
  resetDynamicRoutes(router)
  cart.refresh()

  const redirect = route.query.redirect as string | undefined
  if (redirect && !redirect.startsWith('/login')) {
    router.replace(redirect)
    return
  }
  router.replace(user.isAdmin ? '/admin/dashboard' : '/')
}

async function handleLogin() {
  const valid = await loginFormRef.value?.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    await user.login(loginForm.username.trim(), loginForm.password)
    ElMessage.success('登录成功')
    afterLogin()
  } finally {
    submitting.value = false
  }
}

async function handleRegister() {
  const valid = await registerFormRef.value?.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    await user.register({
      username: registerForm.username.trim(),
      password: registerForm.password,
      nickname: registerForm.nickname.trim() || registerForm.username.trim(),
      phone: registerForm.phone || undefined,
      email: registerForm.email || undefined,
    })
    ElMessage.success('注册成功，已自动登录')
    afterLogin()
  } finally {
    submitting.value = false
  }
}

function fill(username: string, password: string) {
  mode.value = 'login'
  loginForm.username = username
  loginForm.password = password
}
</script>

<template>
  <div class="auth">
    <section class="auth-brand">
      <router-link to="/" class="brand-logo">
        <span class="logo-word">TOMSHOP</span>
        <span class="logo-sub">数码商城</span>
      </router-link>

      <div class="brand-copy">
        <h1>把喜欢的，<br />认真挑一遍。</h1>
        <p>手机、电脑、音频与智能家居，25 件在售商品、48 个规格，来自官方渠道，福建仓当日发出。</p>
      </div>

      <dl class="brand-stats">
        <div>
          <dt>48</dt>
          <dd>在售规格</dd>
        </div>
        <div>
          <dt>7 天</dt>
          <dd>无理由退换</dd>
        </div>
        <div>
          <dt>16:00</dt>
          <dd>当日发货截止</dd>
        </div>
      </dl>

      <a class="brand-back" @click="router.push('/')">← 先逛逛商城</a>
      <img class="brand-art" src="/img/products/iphone-15-pro.webp" alt="" />
    </section>

    <section class="auth-form">
      <div class="form-inner">
        <div class="form-head">
          <h2>{{ mode === 'login' ? '账号登录' : '注册新账号' }}</h2>
          <span class="muted">{{ mode === 'login' ? '登录后可同步购物车与订单' : '注册即视为同意用户协议' }}</span>
        </div>

        <div class="form-tabs">
          <a :class="{ active: mode === 'login' }" @click="mode = 'login'">登录</a>
          <a :class="{ active: mode === 'register' }" @click="mode = 'register'">注册</a>
        </div>

        <el-form
          v-if="mode === 'login'"
          ref="loginFormRef"
          :model="loginForm"
          :rules="loginRules"
          label-position="top"
          @keyup.enter="handleLogin"
        >
          <el-form-item label="用户名" prop="username">
            <el-input v-model="loginForm.username" placeholder="用户名 / 手机号" :prefix-icon="'User'" />
          </el-form-item>
          <el-form-item label="密码" prop="password">
            <el-input
              v-model="loginForm.password"
              type="password"
              show-password
              placeholder="请输入密码"
              :prefix-icon="'Lock'"
            />
          </el-form-item>
          <div class="form-extra">
            <el-checkbox>记住我</el-checkbox>
            <a class="muted">忘记密码？</a>
          </div>
          <el-button type="primary" class="submit" :loading="submitting" @click="handleLogin">登录</el-button>
        </el-form>

        <el-form
          v-else
          ref="registerFormRef"
          :model="registerForm"
          :rules="registerRules"
          label-position="top"
          @keyup.enter="handleRegister"
        >
          <el-form-item label="用户名" prop="username">
            <el-input v-model="registerForm.username" placeholder="4-32 位字母、数字或下划线" />
          </el-form-item>
          <div class="form-pair">
            <el-form-item label="密码" prop="password">
              <el-input v-model="registerForm.password" type="password" show-password placeholder="8-32 位" />
            </el-form-item>
            <el-form-item label="确认密码" prop="confirmPassword">
              <el-input v-model="registerForm.confirmPassword" type="password" show-password placeholder="再次输入" />
            </el-form-item>
          </div>
          <el-form-item label="昵称" prop="nickname">
            <el-input v-model="registerForm.nickname" placeholder="不填则使用用户名" maxlength="32" />
          </el-form-item>
          <div class="form-pair">
            <el-form-item label="手机号" prop="phone">
              <el-input v-model="registerForm.phone" placeholder="选填" maxlength="11" />
            </el-form-item>
            <el-form-item label="邮箱" prop="email">
              <el-input v-model="registerForm.email" placeholder="选填" maxlength="64" />
            </el-form-item>
          </div>
          <el-button type="primary" class="submit" :loading="submitting" @click="handleRegister">
            注册并登录
          </el-button>
        </el-form>

        <div class="demo">
          <span>演示账号</span>
          <button type="button" @click="fill('lihao', '123456')">普通用户 lihao / 123456</button>
          <button type="button" @click="fill('admin', 'admin123')">管理员 admin / admin123</button>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.auth {
  min-height: 100vh;
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
  background: #fff;
}

/* ---------- 左侧品牌区 ---------- */
.auth-brand {
  position: relative;
  display: flex;
  flex-direction: column;
  padding: 44px 56px;
  background: var(--tn-brand);
  color: #f2efe8;
  overflow: hidden;
}

.brand-logo {
  display: flex;
  flex-direction: column;
  gap: 2px;
  position: relative;
  z-index: 2;
}

.logo-word {
  font-size: 22px;
  font-weight: 800;
  letter-spacing: 2px;
}

.logo-sub {
  font-size: 11px;
  letter-spacing: 5px;
  color: rgba(242, 239, 232, 0.55);
}

.brand-copy {
  position: relative;
  z-index: 2;
  margin-top: auto;
  max-width: 420px;
}

.brand-copy h1 {
  font-size: 40px;
  line-height: 1.35;
  font-weight: 600;
  letter-spacing: -0.5px;
}

.brand-copy p {
  margin-top: 18px;
  font-size: 13px;
  line-height: 1.9;
  color: rgba(242, 239, 232, 0.72);
}

.brand-stats {
  position: relative;
  z-index: 2;
  display: flex;
  gap: 46px;
  margin: 40px 0 0;
  padding-top: 22px;
  border-top: 1px solid rgba(242, 239, 232, 0.16);
}

.brand-stats dt {
  font-size: 22px;
  font-weight: 600;
  letter-spacing: -0.4px;
}

.brand-stats dd {
  margin: 4px 0 0;
  font-size: 12px;
  color: rgba(242, 239, 232, 0.6);
}

.brand-back {
  position: relative;
  z-index: 2;
  margin-top: 30px;
  font-size: 12px;
  color: rgba(242, 239, 232, 0.7);
  cursor: pointer;
}

.brand-back:hover {
  color: #fff;
}

.brand-art {
  position: absolute;
  right: -14%;
  top: 3%;
  width: 104%;
  opacity: 0.9;
  /* 深绿底上用 multiply + 提亮：灰底融进背景，只留下机身 */
  mix-blend-mode: multiply;
  filter: brightness(2.05) contrast(0.9);
  pointer-events: none;
}

/* ---------- 右侧表单 ---------- */
.auth-form {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 48px 32px;
  background: #fffdfa;
}

.form-inner {
  width: 100%;
  max-width: 380px;
}

.form-head h2 {
  font-size: 24px;
  font-weight: 600;
  letter-spacing: -0.3px;
}

.form-head .muted {
  display: block;
  margin-top: 6px;
  font-size: 12px;
}

.form-tabs {
  display: flex;
  gap: 26px;
  margin: 26px 0 20px;
  border-bottom: 1px solid var(--tn-line);
}

.form-tabs a {
  position: relative;
  padding-bottom: 11px;
  font-size: 14px;
  color: var(--tn-ink-3);
  cursor: pointer;
}

.form-tabs a.active {
  color: var(--tn-ink);
  font-weight: 600;
}

.form-tabs a.active::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 2px;
  background: var(--tn-accent);
}

.form-extra {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: -4px 0 16px;
  font-size: 12px;
}

.form-extra a {
  cursor: pointer;
}

.submit {
  width: 100%;
  height: 42px;
  font-size: 15px;
  letter-spacing: 3px;
}

.form-pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.demo {
  margin-top: 22px;
  padding-top: 16px;
  border-top: 1px dashed var(--tn-line);
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
  color: var(--tn-ink-3);
}

.demo button {
  align-self: flex-start;
  padding: 5px 10px;
  border: 1px solid var(--tn-line);
  border-radius: 2px;
  background: #fff;
  color: var(--tn-ink-2);
  font-size: 12px;
  cursor: pointer;
  transition: color 0.15s, border-color 0.15s;
}

.demo button:hover {
  color: var(--tn-accent);
  border-color: #e3c4bc;
}

:deep(.el-form-item__label) {
  font-size: 12px;
  color: var(--tn-ink-2);
  padding-bottom: 4px;
}

@media (max-width: 900px) {
  .auth {
    grid-template-columns: 1fr;
  }

  .auth-brand {
    display: none;
  }
}
</style>
