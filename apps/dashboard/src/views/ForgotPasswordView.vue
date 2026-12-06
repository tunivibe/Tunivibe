<script setup lang="ts">
import { passwordLinkRequestSchema } from '@tunivibe/schemas'
import { TvButton } from '@tunivibe/ui'
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import { apiFetch, ApiError } from '@/lib/api'

const email = ref('')
const sentTo = ref('')
const alert = ref('')
const emailError = ref('')
const busy = ref(false)

async function send() {
  alert.value = ''
  emailError.value = ''
  const parsed = passwordLinkRequestSchema.safeParse({ email: email.value })
  if (!parsed.success) {
    emailError.value = parsed.error.issues[0]?.message ?? ''
    return
  }

  busy.value = true
  try {
    await apiFetch('/auth/password-link', { method: 'POST', body: JSON.stringify(parsed.data) })
    // The answer is the same whether or not the address has an account
    sentTo.value = parsed.data.email
  } catch (error) {
    alert.value =
      error instanceof ApiError && error.status === 429
        ? 'Trop de demandes. Réessaie dans une minute.'
        : "Le lien n'a pas pu être envoyé. Réessaie dans un instant."
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div v-if="sentTo" class="auth-form">
    <h1>Vérifie tes e-mails.</h1>
    <p class="auth-form__lead">
      Si un compte utilise {{ sentTo }}, nous lui avons envoyé un lien pour choisir un nouveau mot de passe. Le lien
      fonctionne pendant 1 heure. Pense à regarder dans les indésirables.
    </p>
    <TvButton variant="secondary" size="md" class="auth-form__submit" :disabled="busy" @click="send">
      Renvoyer le lien
    </TvButton>
    <RouterLink class="auth-form__link" to="/connexion">Retour à la connexion</RouterLink>
  </div>

  <form v-else class="auth-form" novalidate @submit.prevent="send">
    <div>
      <h1>Mot de passe oublié</h1>
      <p class="auth-form__lead">Indique ton adresse e-mail. Nous t'envoyons un lien pour choisir un nouveau mot de passe.</p>
    </div>

    <p v-if="alert" class="auth-form__alert" role="alert">{{ alert }}</p>

    <div class="auth-field">
      <label for="forgot-email">Adresse e-mail</label>
      <input
        id="forgot-email"
        v-model="email"
        type="email"
        autocomplete="username"
        :aria-invalid="emailError ? 'true' : undefined"
        :aria-describedby="emailError ? 'forgot-email-error' : undefined"
      />
      <p v-if="emailError" id="forgot-email-error" class="auth-field__error">{{ emailError }}</p>
    </div>

    <TvButton type="submit" size="md" class="auth-form__submit" :disabled="busy">Envoyer le lien</TvButton>
    <RouterLink class="auth-form__link" to="/connexion">Retour à la connexion</RouterLink>
  </form>
</template>
