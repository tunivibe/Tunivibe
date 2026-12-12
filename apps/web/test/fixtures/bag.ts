import type { StoreBag, StoreBagLine, StoreBagLineShown } from '@tunivibe/schemas'
import { photo } from './home'

export const NOW = '2026-12-12T20:00:00.000Z'
export const inMinutes = (minutes: number, seconds = 0) => new Date(Date.parse(NOW) + minutes * 60_000 + seconds * 1000).toISOString()

/** A line of a hoodie on sale, held by default. */
export const bagLine = (fields: Partial<StoreBagLineShown> = {}): StoreBagLineShown => ({
  id: '11111111-1111-4111-8111-111111111111',
  quantity: 1,
  state: 'held',
  slug: 'hoodie-nuit',
  name: 'Hoodie Nuit',
  line: 'Ma phrase à moi',
  colour: { key: 'noir', nameFr: 'Noir', nameEn: 'Black' },
  size: 'm',
  priceMillimes: 99_000,
  photo: photo('nuit'),
  holdable: true,
  max: 3,
  ...fields,
})

/** A bag of these lines, held until `heldUntil` (14:32 from now by default). */
export const storeBag = (lines: StoreBagLine[] = [bagLine()], fields: Partial<StoreBag> = {}): StoreBag => {
  const count = lines.reduce((sum, line) => sum + line.quantity, 0)
  const subtotal = lines.reduce((sum, line) => (line.state === 'held' || line.state === 'notHeld' ? sum + line.priceMillimes * line.quantity : sum), 0)
  return { now: NOW, heldUntil: lines.some((line) => line.state === 'held') ? inMinutes(14, 32) : null, lines, count, subtotalMillimes: subtotal, ...fields }
}
