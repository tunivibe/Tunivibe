import { formatPhone, formatPrice, parsePrice, settingsSchema, type Governorate, type SettingsDto, type SettingsInput } from '@tunivibe/schemas'
import { newId } from './newId'

/** The fields of Réglages as typed (features/orders.md, "The owner: Réglages"). */
export interface AreaForm {
  /** Keeps each area's fields in place while the list changes */
  key: string
  id?: string
  name: string
  governorates: Governorate[]
  daysFrom: string
  daysTo: string
  price: string
}

export interface CompanyForm {
  key: string
  id?: string
  name: string
  trackingUrl: string
  hidden: boolean
}

export interface SettingsForm {
  contactEmail: string
  contactPhone: string
  instagram: string
  freeDeliveryFrom: string
  returnDays: string
  areas: AreaForm[]
  companies: CompanyForm[]
}

const PRICE = 'Indique un prix en dinars, par exemple 8 ou 8,500.'
const DAYS = 'Indique un nombre de jours.'

const amount = (millimes: number | null) => (millimes === null ? '' : formatPrice(millimes).replace(' TND', ''))
/** An amount in dinars: empty is none, "0" is 0 (a delivery can cost nothing), otherwise as prices are read. */
function readAmount(text: string): number | null | undefined {
  const trimmed = text.trim()
  if (!trimmed) return null
  if (/^0+(?:[.,]0*)?$/.test(trimmed)) return 0
  return parsePrice(trimmed) ?? undefined
}
function readDays(text: string): number | null | undefined {
  const trimmed = text.trim()
  if (!trimmed) return null
  return /^\d{1,3}$/.test(trimmed) ? Number(trimmed) : undefined
}
const orNull = (text: string) => (text.trim() ? text.trim() : null)

export function newArea(): AreaForm {
  return { key: newId(), name: '', governorates: [], daysFrom: '', daysTo: '', price: '' }
}

export function newCompany(): CompanyForm {
  return { key: newId(), name: '', trackingUrl: '', hidden: false }
}

export function toForm(dto: SettingsDto): SettingsForm {
  return {
    contactEmail: dto.contactEmail ?? '',
    contactPhone: dto.contactPhone ? formatPhone(dto.contactPhone) : '',
    instagram: dto.instagram ?? '',
    freeDeliveryFrom: amount(dto.freeDeliveryFromMillimes),
    returnDays: dto.returnDays === null ? '' : String(dto.returnDays),
    areas: dto.areas.map((area) => ({
      key: area.id ?? newId(),
      ...(area.id ? { id: area.id } : {}),
      name: area.name,
      governorates: [...area.governorates],
      daysFrom: String(area.daysFrom),
      daysTo: String(area.daysTo),
      price: amount(area.priceMillimes),
    })),
    companies: dto.companies.map((company) => ({
      key: company.id ?? newId(),
      ...(company.id ? { id: company.id } : {}),
      name: company.name,
      trackingUrl: company.trackingUrl ?? '',
      hidden: company.hidden,
    })),
  }
}

/** The API's names of fields, as the page names them. */
const fieldOf = (path: string) => path.replace(/\.priceMillimes$/, '.price').replace(/^freeDeliveryFromMillimes$/, 'freeDeliveryFrom')

/** Réglages as the API wants them, or the message of each field that can't be sent. */
export function toDto(form: SettingsForm): { dto: SettingsInput } | { errors: Record<string, string> } {
  const errors: Record<string, string> = {}
  const freeFrom = readAmount(form.freeDeliveryFrom)
  if (freeFrom === undefined) errors.freeDeliveryFrom = PRICE
  const returnDays = readDays(form.returnDays)
  if (returnDays === undefined) errors.returnDays = DAYS
  const areas = form.areas.map((area, index) => {
    const price = readAmount(area.price)
    if (price === undefined) errors[`areas.${index}.price`] = PRICE
    const daysFrom = readDays(area.daysFrom)
    if (daysFrom === undefined || daysFrom === null) errors[`areas.${index}.daysFrom`] = DAYS
    const daysTo = readDays(area.daysTo)
    if (daysTo === undefined || daysTo === null) errors[`areas.${index}.daysTo`] = DAYS
    return { ...(area.id ? { id: area.id } : {}), name: area.name, governorates: area.governorates, daysFrom: daysFrom ?? 0, daysTo: daysTo ?? 0, priceMillimes: price ?? null }
  })
  if (Object.keys(errors).length) return { errors }

  const dto: SettingsInput = {
    contactEmail: orNull(form.contactEmail),
    contactPhone: orNull(form.contactPhone),
    instagram: orNull(form.instagram),
    freeDeliveryFromMillimes: freeFrom ?? null,
    returnDays: returnDays ?? null,
    areas,
    companies: form.companies.map((company) => ({
      ...(company.id ? { id: company.id } : {}),
      name: company.name,
      trackingUrl: orNull(company.trackingUrl),
      hidden: company.hidden,
    })),
  }
  const checked = settingsSchema.safeParse(dto)
  if (checked.success) return { dto }
  for (const issue of checked.error.issues) errors[fieldOf(issue.path.join('.'))] ??= issue.message
  return { errors }
}

/** The fields the API refused (400), as the page names them. */
export const errorsOfIssues = (issues: { path: string; message: string }[]): Record<string, string> =>
  Object.fromEntries(issues.map((issue) => [fieldOf(issue.path), issue.message]))
