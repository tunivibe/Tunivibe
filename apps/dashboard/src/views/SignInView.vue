<script setup lang="ts">
import { signInSchema } from '@tunivibe/schemas'
import { TvButton } from '@tunivibe/ui'
import { ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { ApiError } from '@/lib/api'
import { safeNext } from '@/router'
import { useSessionStore } from '@/stores/session'

const route = useRoute()
const router = useRouter()
const session = useSessionStore()

const email = ref('')
const password = ref('')
const alert = ref('')
const emailError = ref('')
const busy = ref(false)

async function submit() {
  alert.value = ''
  emailError.value = ''
  const parsed = signInSchema.safeParse({ email: email.value, password: password.value })
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      if (issue.path[0] === 'email') emailError.value = issue.message
      else alert.value = 'Indique ton mot de passe.'
    }
    return
  }

  busy.value = true
  try {
    await session.signIn(parsed.data)
    await router.push(safeNext(route.query.suite))
  } catch (error) {
    if (error instanceof ApiError && error.status === 423) {
      const minutes = (error.body as { minutesLeft?: number } | undefined)?.minutesLeft ?? 15
      alert.value = `Trop d'essais. Réessaie dans ${minutes} minutes.`
    } else if (error instanceof ApiError && error.status === 401) {
      alert.value =
        "Connexion impossible. L'adresse e-mail ou le mot de passe n'est pas bon. Vérifie les deux, ou réinitialise ton mot de passe."
    } else {
      alert.value = 'Connexion impossible pour le moment. Réessaie dans un instant.'
    }
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <form class="auth-form" novalidate @submit.prevent="submit">
    <div>
      <h1>Connexion à l'admin</h1>
      <p class="auth-form__lead">Réservé à l'équipe TUNIVIBE.</p>
    </div>

    <p v-if="alert" class="auth-form__alert" role="alert">{{ alert }}</p>

    <div class="auth-field">
      <label for="sign-in-email">Adresse e-mail</label>
      <input
        id="sign-in-email"
        v-model="email"
        type="email"
        autocomplete="username"
        :aria-invalid="emailError ? 'true' : undefined"
        :aria-describedby="emailError ? 'sign-in-email-error' : undefined"
      />
      <p v-if="emailError" id="sign-in-email-error" class="auth-field__error">{{ emailError }}</p>
    </div>

    <div class="auth-field">
      <label for="sign-in-password">Mot de passe</label>
      <input id="sign-in-password" v-model="password" type="password" autocomplete="current-password" />
    </div>

    <TvButton type="submit" size="md" class="auth-form__submit" :disabled="busy">Se connecter</TvButton>
    <RouterLink class="auth-form__link" to="/mot-de-passe-oublie">Mot de passe oublié ?</RouterLink>
  </form>
</template>
