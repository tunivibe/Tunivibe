import type {
  Audience,
  ColourDto,
  ColourInput,
  CreateProductInput,
  PhotoDto,
  ProductDetail,
  ProductList,
  SaveConflict,
  ShownStatus,
  Size,
  UpdateProductInput,
} from '@tunivibe/schemas'
import { apiFetch, ApiError, withTimeout } from './api'

/** The hoodies, as the dashboard asks the API for them (features/hoodies.md). */

export const audienceLabels: Record<Audience, string> = { men: 'Homme', women: 'Femme', unisex: 'Mixte' }
export const statusLabels: Record<ShownStatus, string> = { live: 'En ligne', ready: 'Prêt', draft: 'Brouillon', soldOut: 'Épuisé' }
export const sizeLabel = (size: Size): string => size.toUpperCase()

export interface HoodieQuery {
  search?: string
  audience?: Audience
  status?: ShownStatus
  page?: number
}

const SAVE_TIMEOUT_MS = 30_000
/** 15 MB on a slow phone takes a while */
const PHOTO_TIMEOUT_MS = 180_000

const products = '/admin/products'
const colours = '/admin/colours'
const send = (method: 'POST' | 'PUT', body: unknown): RequestInit => ({ method, body: JSON.stringify(body) })

export function listHoodies(query: HoodieQuery): Promise<ProductList> {
  const params = new URLSearchParams(
    Object.entries(query).flatMap(([name, value]) => (value ? [[name, String(value)] as [string, string]] : [])),
  ).toString()
  return apiFetch(params ? `${products}?${params}` : products)
}

const inTime = (path: string, init?: RequestInit): Promise<ProductDetail> =>
  withTimeout(SAVE_TIMEOUT_MS, (signal) => apiFetch(path, { ...init, signal }))

export const getHoodie = (id: string): Promise<ProductDetail> => inTime(`${products}/${encodeURIComponent(id)}`)
export const createHoodie = (body: CreateProductInput): Promise<ProductDetail> => inTime(products, send('POST', body))
export const updateHoodie = (id: string, body: UpdateProductInput): Promise<ProductDetail> => inTime(`${products}/${id}`, send('PUT', body))
export const deleteHoodie = (id: string): Promise<void> => apiFetch(`${products}/${id}`, { method: 'DELETE' })

export const listColours = (): Promise<ColourDto[]> => apiFetch(colours)
export const saveColour = (input: ColourInput, id?: string): Promise<ColourDto> =>
  id ? apiFetch(`${colours}/${id}`, send('PUT', input)) : apiFetch(colours, send('POST', input))
export const deleteColour = (id: string): Promise<void> => apiFetch(`${colours}/${id}`, { method: 'DELETE' })

export function uploadPhoto(file: File, cancel?: AbortSignal): Promise<PhotoDto> {
  const body = new FormData()
  body.append('photo', file)
  return withTimeout(PHOTO_TIMEOUT_MS, (signal) => apiFetch('/admin/photos', { method: 'POST', body, signal }), cancel)
}

const reasonOf = (error: unknown): unknown =>
  error instanceof ApiError && typeof error.body === 'object' && error.body !== null && 'reason' in error.body ? error.body.reason : undefined

const photoMessages: Record<string, string> = {
  format: "Ce format n'est pas accepté. Envoie la photo en JPEG, PNG ou WebP.",
  tooLarge: 'Cette photo est trop lourde : 15 Mo et 50 mégapixels au maximum.',
  tooSmall: 'Cette photo est trop petite : il faut au moins 800 pixels de large.',
  broken: 'Cette photo est abîmée. Essaie avec une autre.',
}

/** Why a photo wasn't accepted, for the team. */
export function photoError(error: unknown): string {
  return photoMessages[String(reasonOf(error))] ?? "L'envoi a échoué. Vérifie ta connexion et réessaie."
}

/** Why a save was refused because something changed meanwhile, or null for any other failure. */
export function conflictOf(error: unknown): SaveConflict | null {
  return error instanceof ApiError && error.status === 409 && reasonOf(error) ? (error.body as SaveConflict) : null
}
