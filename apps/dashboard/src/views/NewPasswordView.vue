<script setup lang="ts">
import { setPasswordSchema } from '@tunivibe/schemas'
import { TvButton } from '@tunivibe/ui'
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { ApiError } from '@/lib/api'
import { useSessionStore } from '@/stores/session'

const route = useRoute()
const router = useRouter()
const session = useSessionStore()

const token = computed(() => (typeof route.query.jeton === 'string' ? route.query.jeton : ''))
const password = ref('')
const passwordError = ref('')
const alert = ref('')
const expired = ref(false)
const busy = ref(false)

async function save() {
  alert.value = ''
  passwordError.value = ''
  const parsed = setPasswordSchema.safeParse({ token: token.value, password: password.value })
  if (!parsed.success) {
    const tokenMissing = parsed.error.issues.some((issue) => issue.path[0] === 'token')
    if (tokenMissing) expired.value = true
    else passwordError.value = parsed.error.issues[0]?.message ?? ''
    return
  }

  busy.value = true
  try {
    await session.setPassword(parsed.data)
    await router.push('/commandes')
  } catch (error) {
    if (error instanceof ApiError && error.status === 410) expired.value = true
    else alert.value = "Le mot de passe n'a pas pu être enregistré. Réessaie dans un instant."
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div v-if="expired || !token" class="auth-form">
    <h1>Ce lien a expiré ou a déjà servi.</h1>
    <RouterLink class="auth-form__link" to="/mot-de-passe-oublie">Demander un nouveau lien</RouterLink>
  </div>

  <form v-else class="auth-form" novalidate @submit.prevent="save">
    <h1>Choisis ton mot de passe</h1>

    <p v-if="alert" class="auth-form__alert" role="alert">{{ alert }}</p>

    <div class="auth-field">
      <label for="new-password">Nouveau mot de passe</label>
      <input
        id="new-password"
        v-model="password"
        type="password"
        autocomplete="new-password"
        :aria-invalid="passwordError ? 'true' : undefined"
        aria-describedby="new-password-hint"
      />
      <p id="new-password-hint" :class="passwordError ? 'auth-field__error' : 'auth-field__hint'">
        {{ passwordError || 'Au moins 12 caractères.' }}
      </p>
    </div>

    <TvButton type="submit" size="md" class="auth-form__submit" :disabled="busy">Enregistrer et me connecter</TvButton>
  </form>
</template>
