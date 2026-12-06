import type { SetPasswordInput, SignInInput } from '@tunivibe/schemas'
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { apiFetch } from '@/lib/api'

export interface TeamMember {
  id: string
  name: string
  email: string
}

/** Who is signed in to the dashboard. */
export const useSessionStore = defineStore('session', () => {
  const member = ref<TeamMember | null>(null)
  let loading: Promise<void> | null = null

  /** Asks the API once who is signed in (renewing the sign-in if needed). */
  function load(): Promise<void> {
    if (member.value) return Promise.resolve()
    loading ??= apiFetch<TeamMember>('/auth/me')
      .then((found) => {
        member.value = found
      })
      .catch(() => {
        member.value = null
      })
    return loading
  }

  async function signIn(input: SignInInput): Promise<void> {
    member.value = await apiFetch<TeamMember>('/auth/sign-in', { method: 'POST', body: JSON.stringify(input) })
  }

  async function setPassword(input: SetPasswordInput): Promise<void> {
    member.value = await apiFetch<TeamMember>('/auth/password', { method: 'POST', body: JSON.stringify(input) })
  }

  /** The API says the sign-in has ended: forget the member without asking it anything. */
  function forget(): void {
    member.value = null
    loading = null
  }

  async function signOut(): Promise<void> {
    try {
      await apiFetch('/auth/sign-out', { method: 'POST' })
    } finally {
      member.value = null
      loading = null
    }
  }

  return { member, load, signIn, setPassword, forget, signOut }
})
