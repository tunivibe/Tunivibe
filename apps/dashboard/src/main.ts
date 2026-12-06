import '@tunivibe/ui/fonts.css'
import '@tunivibe/ui/tokens.css'
import '@tunivibe/ui/dashboard.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'

const app = createApp(App)

app.use(createPinia())
app.use(router)

app.mount('#app')
