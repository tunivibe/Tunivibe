import type { TvIconName } from '@tunivibe/ui'

export type SectionName = 'commandes' | 'hoodies' | 'drops' | 'reglages'

export interface Section {
  name: SectionName
  label: string
  path: string
  icon: TvIconName
}

/** The dashboard's Phase 1 sections, in menu order. Later phases add theirs here. */
export const sections: Section[] = [
  { name: 'commandes', label: 'Commandes', path: '/commandes', icon: 'orders' },
  { name: 'hoodies', label: 'Hoodies', path: '/hoodies', icon: 'hoodies' },
  { name: 'drops', label: 'Drops', path: '/drops', icon: 'drops' },
  { name: 'reglages', label: 'Réglages', path: '/reglages', icon: 'settings' },
]

/** The store's address, opened by "Voir la boutique". The build requires it (requireStoreUrl.ts). */
export const storeUrl = (): string | undefined => import.meta.env.VITE_STORE_URL
