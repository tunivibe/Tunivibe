/**
 * Every store page lives under /fr/ or /en/ (D-016). An address without a language,
 * such as a shared link to /notre-histoire, is sent to its French version, query included.
 */
const LANGUAGE_PREFIX = /^\/(fr|en)(\/|$)/
const INTERNAL_PREFIXES = ['/_nuxt', '/__nuxt', '/_i18n', '/api']
const HAS_FILE_EXTENSION = /\.[a-z0-9]+$/i

export default defineEventHandler((event) => {
  if (event.method !== 'GET' && event.method !== 'HEAD') return

  const { pathname, search } = getRequestURL(event)
  if (LANGUAGE_PREFIX.test(pathname)) return
  if (INTERNAL_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return
  if (HAS_FILE_EXTENSION.test(pathname)) return

  return sendRedirect(event, `/fr${pathname}${search}`, 302)
})
