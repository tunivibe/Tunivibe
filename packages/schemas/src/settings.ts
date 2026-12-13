import { z } from 'zod'
import { emailSchema } from './auth.js'
import { GOVERNORATES, governorateSchema, ORDER_LIMITS, phoneSchema } from './order.js'

/** Réglages (features/orders.md, "The owner: Réglages"): saved at once. Empty fields are null. */

const emptyToNull = (value: unknown) => (typeof value === 'string' && value.trim() === '' ? null : value)

const areaSchema = z
  .object({
    id: z.uuid().optional(),
    name: z.string().trim().min(1, 'Donne un nom à la zone.').max(60, 'Un nom de zone fait au plus 60 caractères.'),
    governorates: z.array(governorateSchema),
    daysFrom: z.number().int().min(1, 'Au moins 1 jour.').max(30, 'Au plus 30 jours.'),
    daysTo: z.number().int().min(1, 'Au moins 1 jour.').max(30, 'Au plus 30 jours.'),
    /** Empty: not deliverable yet */
    priceMillimes: z.number().int().min(0).nullable(),
  })
  .superRefine((area, context) => {
    if (area.daysTo < area.daysFrom) context.addIssue({ code: 'custom', path: ['daysTo'], message: 'Le délai finit après son début.' })
  })

const trackingUrlSchema = z.preprocess(
  emptyToNull,
  z
    .string()
    .trim()
    .refine((value) => {
      if (!value.startsWith('https://') || !value.includes('{numero}')) return false
      return URL.canParse(value.replaceAll('{numero}', '1'))
    }, 'Un lien de suivi commence par https:// et contient {numero}.')
    .nullable(),
)

const companySchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1, 'Donne le nom du transporteur.').max(60, 'Un nom fait au plus 60 caractères.'),
  trackingUrl: trackingUrlSchema,
  hidden: z.boolean(),
})

export const settingsSchema = z
  .object({
    contactEmail: z.preprocess(emptyToNull, emailSchema.nullable()),
    contactPhone: z.preprocess(emptyToNull, phoneSchema.nullable()),
    instagram: z.preprocess(
      (value) => (typeof value === 'string' ? value.trim().replace(/^@/, '') || null : value),
      z.string().regex(/^[A-Za-z0-9._]{1,30}$/, 'Un compte Instagram a des lettres, des chiffres, des points et des _.').nullable(),
    ),
    freeDeliveryFromMillimes: z.number().int().min(0).nullable(),
    returnDays: z
      .number()
      .int()
      .min(ORDER_LIMITS.minReturnDays, 'Au moins 10 jours ouvrés, comme la loi le demande.')
      .max(365, 'Au plus 365 jours.')
      .nullable(),
    areas: z.array(areaSchema),
    companies: z.array(companySchema),
  })
  .superRefine((settings, context) => {
    // A governorate belongs to one area at most
    const owner = new Map<string, string>()
    settings.areas.forEach((area, index) => {
      for (const key of area.governorates) {
        const taken = owner.get(key)
        if (taken !== undefined) {
          const name = GOVERNORATES.find((one) => one.key === key)!.nameFr
          context.addIssue({ code: 'custom', path: ['areas', index, 'governorates'], message: `${name} est déjà dans la zone « ${taken} ».` })
          return
        }
        owner.set(key, area.name)
      }
    })
  })

export type SettingsInput = z.input<typeof settingsSchema>
export type SettingsDto = z.output<typeof settingsSchema>
