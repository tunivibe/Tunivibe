import { createRouter, createWebHistory, type Router, type RouterHistory } from 'vue-router'
import type { Component } from 'vue'
import { sections, type SectionName } from '@/layout/sections'
import { onSignedOut } from '@/lib/api'
import { useSessionStore } from '@/stores/session'

declare module 'vue-router' {
  interface RouteMeta {
    /** The page's name, shown as its title and in the browser tab. */
    title?: string
    /** The section it belongs to, marked in the menus. */
    section?: SectionName
    /** Open without signing in (the sign-in pages). */
    public?: boolean
  }
}

/** After signing in, go back only to a page of the dashboard, never to another site. */
export function safeNext(value: unknown): string {
  return typeof value === 'string' && /^\/(?![/\\])/.test(value) ? value : '/commandes'
}

/** The sections that have their page; the others are still empty. */
const views: Partial<Record<SectionName, () => Promise<Component>>> = {
  commandes: () => import('@/views/orders/OrdersView.vue'),
  hoodies: () => import('@/views/hoodies/HoodiesView.vue'),
  drops: () => import('@/views/drops/DropsView.vue'),
  reglages: () => import('@/views/settings/SettingsView.vue'),
}

export function createAppRouter(history: RouterHistory): Router {
  const router = createRouter({
    history,
    routes: [
      { path: '/', redirect: '/commandes' },
      ...sections.map((section) => ({
        path: section.path,
        name: section.name,
        component: views[section.name] ?? (() => import('@/views/EmptySection.vue')),
        meta: { title: section.label, section: section.name },
      })),
      {
        path: '/commandes/bons',
        name: 'bons',
        component: () => import('@/views/orders/SlipsView.vue'),
        meta: { title: 'Bons de livraison', section: 'commandes' },
      },
      {
        path: '/commandes/:number',
        name: 'commande',
        component: () => import('@/views/orders/OrderView.vue'),
        meta: { title: 'Commande', section: 'commandes' },
      },
      {
        path: '/hoodies/nouveau',
        name: 'hoodie-nouveau',
        component: () => import('@/views/hoodies/HoodieView.vue'),
        meta: { title: 'Nouveau hoodie', section: 'hoodies' },
      },
      {
        path: '/hoodies/:id',
        name: 'hoodie',
        component: () => import('@/views/hoodies/HoodieView.vue'),
        meta: { title: 'Hoodie', section: 'hoodies' },
      },
      {
        path: '/drops/nouveau',
        name: 'drop-nouveau',
        component: () => import('@/views/drops/DropView.vue'),
        meta: { title: 'Nouveau drop', section: 'drops' },
      },
      {
        path: '/drops/:id',
        name: 'drop',
        component: () => import('@/views/drops/DropView.vue'),
        meta: { title: 'Drop', section: 'drops' },
      },
      {
        path: '/connexion',
        name: 'connexion',
        component: () => import('@/views/SignInView.vue'),
        meta: { title: 'Connexion', public: true },
      },
      {
        path: '/mot-de-passe-oublie',
        name: 'mot-de-passe-oublie',
        component: () => import('@/views/ForgotPasswordView.vue'),
        meta: { title: 'Mot de passe oublié', public: true },
      },
      {
        path: '/nouveau-mot-de-passe',
        name: 'nouveau-mot-de-passe',
        component: () => import('@/views/NewPasswordView.vue'),
        meta: { title: 'Nouveau mot de passe', public: true },
      },
      { path: '/:pathMatch(.*)*', redirect: '/commandes' },
    ],
  })

  // Every page except the sign-in pages needs a signed-in team member
  router.beforeEach(async (to) => {
    if (to.meta.public) return true
    const session = useSessionStore()
    await session.load()
    return session.member ? true : { name: 'connexion', query: { suite: to.fullPath } }
  })

  // The sign-in ended while the dashboard was open: back to the sign-in page, then to this page
  onSignedOut(() => {
    const session = useSessionStore()
    if (!session.member) return // signing in, or the guard is already asking
    session.forget()
    const current = router.currentRoute.value
    if (!current.meta.public) void router.push({ name: 'connexion', query: { suite: current.fullPath } })
  })

  router.afterEach((to, _from, failure) => {
    // Refused: the page stays, and so does its name
    if (failure) return
    document.title = to.meta.title ? `${to.meta.title} · TUNIVIBE Admin` : 'TUNIVIBE Admin'
  })

  return router
}

export default createAppRouter(createWebHistory(import.meta.env.BASE_URL))
