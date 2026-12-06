import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api'
import { conflictOf, listHoodies, photoError, uploadPhoto } from '../hoodies'

describe('photoError', () => {
  it.each([
    [415, 'format', 'Ce format n’est pas accepté. Envoie la photo en JPEG, PNG ou WebP.'],
    [413, 'tooLarge', 'Cette photo est trop lourde : 15 Mo et 50 mégapixels au maximum.'],
    [400, 'tooSmall', 'Cette photo est trop petite : il faut au moins 800 pixels de large.'],
    [400, 'broken', 'Cette photo est abîmée. Essaie avec une autre.'],
  ])('explains a %i %s', (status, reason, message) => {
    expect(photoError(new ApiError(status, { reason })).replaceAll("'", '’')).toBe(message)
  })

  it('explains anything else as a failed sending', () => {
    for (const error of [new TypeError('Failed to fetch'), new ApiError(500, undefined), new ApiError(502, '<html>')]) {
      expect(photoError(error)).toBe("L'envoi a échoué. Vérifie ta connexion et réessaie.")
    }
  })
})

describe('conflictOf', () => {
  it('recognises why a save was refused', () => {
    expect(conflictOf(new ApiError(409, { reason: 'changed' }))).toEqual({ reason: 'changed' })
    expect(conflictOf(new ApiError(409, { reason: 'stock', current: [] }))).toEqual({ reason: 'stock', current: [] })
    expect(conflictOf(new ApiError(400, { reason: 'changed' }))).toBeNull()
    expect(conflictOf(new TypeError('x'))).toBeNull()
  })
})

describe('calls', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('asks for a list with only what was chosen, and sends a photo as a file', async () => {
    const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => new Response('{}', { status: 200 }))
    vi.stubGlobal('fetch', fetch)
    await listHoodies({ search: 'été & co', status: 'soldOut', page: 2 })
    expect(new URL(fetch.mock.calls[0]![0]).search).toBe('?search=%C3%A9t%C3%A9+%26+co&status=soldOut&page=2')
    const file = new File(['x'], 'a.jpg', { type: 'image/jpeg' })
    await uploadPhoto(file)
    const body = fetch.mock.calls[1]![1]!.body as FormData
    expect((body.get('photo') as File).name).toBe('a.jpg')
  })
})
