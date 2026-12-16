import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'
import 'element-plus/dist/index.css'

import App from './App.vue'
import { setupDirectives } from './directives/permission'
import router from './router'
import pinia from './stores'
import './styles/index.css'

const app = createApp(App)

// 图标全量注册：菜单图标来自数据库配置的字符串，无法在编译期静态确定
Object.entries(ElementPlusIconsVue).forEach(([name, component]) => {
  app.component(name, component)
})

app.use(pinia)
app.use(router)
app.use(ElementPlus, { locale: zhCn })
setupDirectives(app)

app.mount('#app')
