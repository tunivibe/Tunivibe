import { z } from 'zod'

/** An e-mail address: trimmed and lower-cased, so it always matches the stored one. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'Une adresse e-mail fait au plus 254 caractères.')
  .pipe(z.email('Indique une adresse e-mail valide, par exemple nom@exemple.com.'))

/** A password: 12 to 256 characters, kept exactly as typed (spaces included). */
export const passwordSchema = z
  .string()
  .min(12, 'Utilise au moins 12 caractères.')
  .max(256, 'Utilise au plus 256 caractères.')

export const signInSchema = z.object({
  email: emailSchema,
  // At sign-in any non-empty password is checked against the stored one
  password: z.string().min(1).max(256),
})

export const passwordLinkRequestSchema = z.object({
  email: emailSchema,
})

export const setPasswordSchema = z.object({
  token: z.string().min(1).max(512),
  password: passwordSchema,
})

export type SignInInput = z.infer<typeof signInSchema>
export type PasswordLinkRequest = z.infer<typeof passwordLinkRequestSchema>
export type SetPasswordInput = z.infer<typeof setPasswordSchema>
