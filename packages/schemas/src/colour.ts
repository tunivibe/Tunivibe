import { z } from 'zod'

const colourName = z.string().trim().min(1, 'Indique un nom.').max(30, 'Un nom fait au plus 30 caractères.')

/** A colour of the list shared by all hoodies (features/hoodies.md). */
export const colourInputSchema = z.object({
  nameFr: colourName,
  nameEn: colourName,
  hex: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i, 'Choisis une couleur.')
    .toUpperCase(),
})

export type ColourInput = z.infer<typeof colourInputSchema>

export interface ColourRef {
  id: string
  nameFr: string
  nameEn: string
  /** `#RRGGBB` */
  hex: string
}

export interface ColourDto extends ColourRef {
  /** How many hoodies have this colour */
  usedBy: number
}
