import type { SettingsDto, SettingsInput } from '@tunivibe/schemas'
import { apiFetch, SAVE_TIMEOUT_MS, withTimeout } from './api'

/** Réglages (features/orders.md, "The owner: Réglages"): read and saved at once. */
const url = '/admin/settings'

export const getSettings = (): Promise<SettingsDto> => withTimeout(SAVE_TIMEOUT_MS, (signal) => apiFetch(url, { signal }))
export const saveSettings = (body: SettingsInput): Promise<SettingsDto> =>
  withTimeout(SAVE_TIMEOUT_MS, (signal) => apiFetch(url, { method: 'PUT', body: JSON.stringify(body), signal }))
