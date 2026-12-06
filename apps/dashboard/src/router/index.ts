import { createRouter, createWebHistory, type Router, type RouterHistory } from 'vue-router'
import { sections } from '@/layout/sections'

declare module 'vue-router' {
  interface RouteMeta {
    /** The section's name, shown as the page title and in the browser tab. */
    title?: string
  }
}

export function createAppRouter(history: RouterHistory): Router {
  const router = createRouter({
    history,
    routes: [
      { path: '/', redirect: '/commandes' },
      ...sections.map((section) => ({
        path: section.path,
        name: section.name,
        component: () => import('@/views/EmptySection.vue'),
        meta: { title: section.label },
      })),
      { path: '/:pathMatch(.*)*', redirect: '/commandes' },
    ],
  })

  router.afterEach((to) => {
    document.title = to.meta.title ? `${to.meta.title} · TUNIVIBE Admin` : 'TUNIVIBE Admin'
  })

  return router
}

export default createAppRouter(createWebHistory(import.meta.env.BASE_URL))
