import type { PhotoDto } from '@tunivibe/schemas'
import { computed, ref } from 'vue'
import { ApiError } from './api'
import { photoError, uploadPhoto } from './hoodies'

const MAX_BYTES = 15 * 1024 * 1024

export interface PhotoUpload {
  key: number
  colourId: string
  /** What went wrong; empty while the photo is waiting or being sent */
  error: string
}

/** Sends photos one after the other, so they arrive in the order they were chosen. */
export function usePhotoUploads(add: (colourId: string, photo: PhotoDto) => void) {
  const uploads = ref<PhotoUpload[]>([])
  const sending = computed(() => uploads.value.some((upload) => !upload.error))
  const cancels = new Map<number, AbortController>()
  let lastKey = 0
  let turn: Promise<void> = Promise.resolve()

  /** Forgets a refused photo, or cancels one that is waiting or being sent. */
  const dismiss = (key: number) => {
    uploads.value = uploads.value.filter((upload) => upload.key !== key)
    cancels.get(key)?.abort()
  }
  const fail = (key: number, message: string) => {
    const upload = uploads.value.find((one) => one.key === key)
    if (upload) upload.error = message
  }

  async function sendOne(key: number, colourId: string, file: File) {
    // Cancelled while it was waiting, or its colour was removed
    if (!uploads.value.some((upload) => upload.key === key)) return
    const cancel = new AbortController()
    cancels.set(key, cancel)
    try {
      // Refused here rather than after a long sending
      if (file.size > MAX_BYTES) throw new ApiError(413, { reason: 'tooLarge' })
      const photo = await uploadPhoto(file, cancel.signal)
      if (!uploads.value.some((upload) => upload.key === key)) return
      uploads.value = uploads.value.filter((upload) => upload.key !== key)
      add(colourId, photo)
    } catch (error) {
      fail(key, `${file.name} : ${photoError(error)}`)
    } finally {
      cancels.delete(key)
    }
  }

  function send(colourId: string, files: File[], room: number) {
    uploads.value = uploads.value.filter((upload) => upload.colourId !== colourId || !upload.error)
    for (const file of files.slice(0, room)) {
      const key = ++lastKey
      uploads.value.push({ key, colourId, error: '' })
      turn = turn.then(() => sendOne(key, colourId, file))
    }
    if (files.length > room) uploads.value.push({ key: ++lastKey, colourId, error: '8 photos au maximum par couleur.' })
  }

  /** The messages about refused files go away once the team has moved on. */
  const forgetRefused = () => {
    uploads.value = uploads.value.filter((upload) => !upload.error)
  }

  /** A removed colour takes its photos on the way with it. */
  const forget = (colourId: string) => {
    for (const upload of uploads.value.filter((one) => one.colourId === colourId)) dismiss(upload.key)
  }

  return { uploads, sending, send, dismiss, forget, forgetRefused }
}
