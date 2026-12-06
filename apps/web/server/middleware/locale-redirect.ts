/**
 * Every store page lives under /fr/ or /en/ (D-016). An address without a language,
 * such as a shared link to /notre-histoire, is sent to its French version, query included;
 * a language typed in capitals (/FR/homme) is sent to its lowercase address.
 */
const LANGUAGE_PREFIX = /^\/(fr|en)(?=\/|$)/i
const INTERNAL_PATH = /^\/(?:_nuxt|_i18n|api)(?:\/|$)|^\/__nuxt/
const HAS_FILE_EXTENSION = /\.[a-z0-9]+$/i

export default defineEventHandler((event) => {
  if (event.method !== 'GET' && event.method !== 'HEAD') return

  const { pathname, search } = getRequestURL(event)
  if (INTERNAL_PATH.test(pathname) || HAS_FILE_EXTENSION.test(pathname)) return

  const language = pathname.match(LANGUAGE_PREFIX)?.[1]
  if (language === undefined) {
    return sendRedirect(event, `/fr${pathname}${search}`, 302)
  }
  if (language !== language.toLowerCase()) {
    return sendRedirect(event, `/${language.toLowerCase()}${pathname.slice(language.length + 1)}${search}`, 302)
  }
})
