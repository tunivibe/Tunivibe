import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { useSessionStore, type TeamMember } from '@/stores/session'

export const testMember: TeamMember = { id: 'm1', name: 'Sadek Omrane', email: 'sadek@example.tn' }

/** A Pinia with a signed-in team member, for tests of pages behind the sign-in guard. */
export function signedInPinia(member: TeamMember = testMember): Pinia {
  const pinia = createPinia()
  setActivePinia(pinia)
  useSessionStore().$patch({ member })
  return pinia
}

/** A Pinia where nobody is signed in and the API says so. */
export function signedOutPinia(): Pinia {
  const pinia = createPinia()
  setActivePinia(pinia)
  return pinia
}
