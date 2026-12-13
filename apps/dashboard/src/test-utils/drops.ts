import type { DropDetail, DropListItem, ProductListItem } from '@tunivibe/schemas'

/** Sample hoodies and drops for the tests of the drop pages. */

export const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
export const DROP_ID = uuid(900)

export const hoodieItem = (n: number, overrides: Partial<ProductListItem> = {}): ProductListItem => ({
  id: uuid(n), name: `Hoodie ${n}`, line: null, audience: 'unisex', priceMillimes: 89000, status: 'ready', photo: null,
  stock: [{ size: 'm', total: 5, state: 'ok' }], drop: null, ...overrides,
})

export const dropDetail = (overrides: Partial<DropDetail> = {}): DropDetail => ({
  id: DROP_ID, name: 'Drop 002', introFr: 'La nuit.', introEn: '', releaseAt: '2026-12-18T17:00:00.000Z', announced: false, version: 4, recentSaveIds: [],
  status: 'planned', outAt: null, hoodies: [hoodieItem(1), hoodieItem(2), hoodieItem(3, { status: 'draft' })], ...overrides,
})

export const dropItem = (overrides: Partial<DropListItem> = {}): DropListItem => ({
  id: uuid(901), name: 'Drop 001', introFr: '', releaseAt: '2026-12-01T17:00:00.000Z', outAt: '2026-12-01T17:00:00.000Z', announced: false,
  status: 'live', hoodies: 3, drafts: 0, piecesSold: 0, piecesLeft: 0, ...overrides,
})
