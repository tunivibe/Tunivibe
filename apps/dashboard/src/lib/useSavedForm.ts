import { computed, nextTick, onBeforeMount, onBeforeUnmount, onMounted, ref, shallowRef, watch, type Ref } from 'vue'
import { useRoute, useRouter, type RouteLocationNormalized } from 'vue-router'
import { useSessionStore } from '@/stores/session'
import { ApiError } from './api'
import { newId } from './newId'
import { guardUnsavedWork } from './unsavedWork'

/**
 * A page that edits one record and saves it whole, as hoodies and drops do: opening it,
 * its messages, saving, a save whose answer was lost, and asking before its work is lost.
 * The rules are in features/hoodies.md, "Saving, precisely".
 */

export interface SavedRecord {
  id: string
  version: number
  /** The last saves, to recognise one whose answer was lost */
  recentSaveIds: string[]
}

export interface Question {
  title: string
  text?: string
  confirm: string
  act: () => void | Promise<void>
}

/** The messages next to "Enregistrer" that every such page has. */
export type CommonNotice = 'success' | 'incomplete' | 'changed' | 'refused' | 'failed' | 'notDeleted'

export interface SavedFormOptions<Form extends { id: string }, Detail extends SavedRecord, Conflict extends { reason: string }, Own extends string> {
  /** The address of the list, and the names of the routes that create and edit */
  routes: { list: string; create: string; edit: string }
  newForm(id: string): Form
  formOf(detail: Detail): Form
  isChanged(form: Form, base: Detail | null): boolean
  /** The messages of the fields, by field */
  errorsOf(form: Form, base: Detail | null): Record<string, string>
  /** The form and its base after a save, with whatever was typed since it was sent */
  afterSave(form: Form, sent: Form, detail: Detail, before: Detail | null): { form: Form; base: Detail }
  /** The record's version once this save is applied */
  versionAfter(form: Form, base: Detail | null): number
  get(id: string): Promise<Detail>
  /** Creates the record when there is no base, and updates it otherwise */
  send(form: Form, base: Detail | null, saveId: string): Promise<Detail>
  remove(id: string): Promise<void>
  conflictOf(error: unknown): Conflict | null
  /** The refusals only this page knows, all but `changed`. Returns its message, or null when it says it another way. */
  explain(conflict: Conflict): Own | CommonNotice | null | Promise<Own | CommonNotice | null>
  /**
   * The saved record may show that the changes typed since it was sent no longer mean the same.
   * Returns the message that says so: they stay in the page, and the person looks at them before saving them.
   */
  lookAgain?(before: Detail | null, saved: Detail): Own | CommonNotice | null
  /** What to ask before sending, if anything. Its answer saves again. */
  askFirst?(): Question | null
  /** Something is still on its way: wait before saving or leaving */
  isBusy?(): boolean
  /** The page forgets its own messages too */
  onForget?(): void
}

export function useSavedForm<Form extends { id: string }, Detail extends SavedRecord, Conflict extends { reason: string }, Own extends string>(
  options: SavedFormOptions<Form, Detail, Conflict, Own>,
) {
  const { routes } = options
  const isBusy = () => options.isBusy?.() ?? false
  const route = useRoute()
  const router = useRouter()
  const session = useSessionStore()
  /** The page's element, given by SavedPage */
  const page = shallowRef<HTMLElement | null>(null)

  const state = ref<'loading' | 'ready' | 'gone' | 'failed'>('loading')
  /** The fields as typed, and the record as the API last gave it (null for a new one) */
  const form = ref(options.newForm(newId())) as Ref<Form>
  const base = ref(null) as Ref<Detail | null>
  const changed = computed(() => options.isChanged(form.value, base.value))
  const isNew = computed(() => base.value === null)

  // ——— Opening

  function start(detail: Detail | null) {
    base.value = detail
    form.value = detail ? options.formOf(detail) : options.newForm(newId())
    unanswered = null
    late = []
    forgetMessages()
    state.value = 'ready'
  }

  async function load() {
    const id = String(route.params.id)
    state.value = 'loading'
    try {
      const detail = await options.get(id)
      if (String(route.params.id) === id) start(detail)
    } catch (error) {
      state.value = error instanceof ApiError && (error.status === 404 || error.status === 400) ? 'gone' : 'failed'
    }
  }

  // ——— Messages

  const notice = ref(null) as Ref<CommonNotice | Own | null>
  /** After a first try, the messages follow what is typed */
  const tried = ref(false)
  const serverErrors = ref<Record<string, string>>({})
  const errors = computed<Record<string, string>>(() => ({ ...(tried.value ? options.errorsOf(form.value, base.value) : {}), ...serverErrors.value }))
  const shownNotice = computed(() => (notice.value === 'incomplete' && Object.keys(errors.value).length === 0 ? null : notice.value))

  function forgetMessages() {
    notice.value = null
    tried.value = false
    serverErrors.value = {}
    options.onForget?.()
  }

  watch(changed, (isNow) => {
    if (isNow && notice.value === 'success') notice.value = null
  })

  async function goToFirstError() {
    await nextTick()
    page.value?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid]')?.focus()
  }

  // ——— Saving

  interface Attempt {
    saveId: string
    sent: Form
    /** The record's version once this save is applied */
    version: number
  }
  const saving = ref(false)
  /** A save whose answer never came: it may have worked */
  let unanswered: Attempt | null = null
  /** Saves the API didn't know when the page checked; one may still arrive, very late */
  let late: Attempt[] = []

  async function save() {
    if (saving.value || isBusy()) return
    forgetMessages()
    saving.value = true
    try {
      // First, because what is saved decides what can still be wrong: a date that was saved may have passed since
      if (unanswered && !(await findOutWhatHappened(unanswered))) return
      if (base.value && !changed.value) {
        notice.value = 'success'
        return
      }
      tried.value = true
      if (Object.keys(errors.value).length > 0) {
        notice.value = 'incomplete'
        await goToFirstError()
        return
      }
      const asked = options.askFirst?.() ?? null
      if (asked) question.value = asked
      else await send()
    } finally {
      saving.value = false
    }
  }

  async function send() {
    const attempt: Attempt = {
      saveId: newId(),
      sent: JSON.parse(JSON.stringify(form.value)) as Form,
      version: options.versionAfter(form.value, base.value),
    }
    try {
      notice.value = accept(await options.send(form.value, base.value, attempt.saveId), attempt.sent) ?? 'success'
    } catch (error) {
      await explain(error, attempt)
    }
  }

  /** Goes on from the saved record, with whatever was typed since. Returns a message when that must be looked at again first. */
  function accept(detail: Detail, sent: Form): Own | CommonNotice | null {
    const isTyped = JSON.stringify(form.value) !== JSON.stringify(sent)
    const again = isTyped ? (options.lookAgain?.(base.value, detail) ?? null) : null
    const next = options.afterSave(form.value, sent, detail, base.value)
    form.value = next.form
    base.value = next.base
    unanswered = null
    late = []
    tried.value = false
    if (route.name === routes.create) void router.replace(`${routes.list}/${detail.id}`)
    return again
  }

  /** Before trying again: did the save without an answer work? True when there is something left to send. */
  async function findOutWhatHappened(attempt: Attempt): Promise<boolean> {
    try {
      const found = await options.get(form.value.id)
      const worked = found.recentSaveIds.includes(attempt.saveId)
      // It worked, then a colleague changed the record: going on would overwrite their version
      if (worked && found.version !== attempt.version) {
        notice.value = 'changed'
        return false
      }
      if (worked) notice.value = accept(found, attempt.sent)
      else late.push(attempt)
      unanswered = null
      return notice.value === null
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 404)) {
        notice.value = 'failed'
        return false
      }
      if (base.value) state.value = 'gone'
      late.push(attempt)
      unanswered = null
      return state.value === 'ready'
    }
  }

  /** The "change by someone else" may be our own first try, which arrived very late: then go on from it. */
  async function goOnFromLateSave(): Promise<boolean> {
    if (late.length === 0) return false
    const found = await options.get(form.value.id).catch(() => null)
    const own = found && late.find((attempt) => found.recentSaveIds.includes(attempt.saveId) && found.version === attempt.version)
    if (!own) return false
    const again = accept(found, own.sent)
    if (again) notice.value = again
    else if (changed.value) await send()
    else notice.value = 'success'
    return true
  }

  async function explain(error: unknown, attempt: Attempt) {
    const conflict = options.conflictOf(error)
    if (conflict?.reason === 'changed') {
      if (!(await goOnFromLateSave())) notice.value = 'changed'
    } else if (conflict) {
      notice.value = await options.explain(conflict)
      await goToFirstError()
    } else if (error instanceof ApiError && error.status === 404) {
      state.value = 'gone'
    } else if (error instanceof ApiError && error.status === 400) {
      serverErrors.value = messagesOf(error)
      notice.value = 'refused'
      await goToFirstError()
    } else if (!(error instanceof ApiError && error.status === 401)) {
      unanswered = attempt
      notice.value = 'failed'
    }
  }

  /** A new record whose first save worked without an answer has its own address by now. */
  async function reload() {
    if (route.name === routes.create) await router.replace(`${routes.list}/${form.value.id}`)
    else await load()
  }

  // ——— Asking first

  const question = ref<Question | null>(null)

  async function answer() {
    const { act } = question.value!
    question.value = null
    await act()
  }

  function askToDelete(title: string, text: string) {
    question.value = {
      title,
      text,
      confirm: 'Supprimer',
      act: async () => {
        try {
          await options.remove(form.value.id)
        } catch (error) {
          if (!(error instanceof ApiError && error.status === 404)) {
            const conflict = options.conflictOf(error)
            notice.value = (conflict && (await options.explain(conflict))) ?? 'notDeleted'
            return
          }
        }
        leaving = true
        await router.push(routes.list)
      },
    }
  }

  // ——— Leaving

  let leaving = false
  const mayLeave = () => leaving || state.value !== 'ready' || !session.member || (!changed.value && !isBusy())

  function askToLeave(proceed: () => Promise<unknown>) {
    question.value = {
      title: 'Quitter sans enregistrer ?',
      text: 'Tes changements seront perdus.',
      confirm: 'Quitter',
      act: async () => {
        leaving = true
        await proceed()
      },
    }
  }

  const stopAsking = router.beforeEach((to: RouteLocationNormalized) => {
    if (mayLeave() || to.path === route.path || to.path === `${routes.list}/${form.value.id}`) return true
    askToLeave(() => router.push(to.fullPath))
    return false
  })
  const stopGuarding = guardUnsavedWork((proceed) => {
    if (mayLeave()) return false
    askToLeave(proceed)
    return true
  })

  const onCloseTab = (event: BeforeUnloadEvent) => {
    if (!mayLeave()) event.preventDefault()
  }
  onMounted(() => window.addEventListener('beforeunload', onCloseTab))
  onBeforeUnmount(() => {
    stopAsking()
    stopGuarding()
    window.removeEventListener('beforeunload', onCloseTab)
  })

  // Once the page's own setup is done, because opening uses all of its options
  onBeforeMount(() => {
    watch(
      () => [route.name, route.params.id],
      () => {
        if (route.name === routes.create) start(null)
        // After creating a record the address becomes its own: everything is already here
        else if (route.name === routes.edit && (base.value === null || route.params.id !== base.value.id)) void load()
      },
      { immediate: true },
    )
  })

  return { page, state, form, base, changed, isNew, notice, shownNotice, errors, serverErrors, saving, save, load, reload, question, answer, askToDelete }
}

/** The messages of the fields the API didn't accept, although the page did: its clock may be wrong, for example. */
function messagesOf({ body }: ApiError): Record<string, string> {
  const issues = (body as { issues?: { path: string; message: string }[] } | undefined)?.issues ?? []
  return Object.fromEntries(issues.map(({ path, message }) => [path, message]))
}

/** What SavedPage needs of it. */
export type SavedForm = Pick<
  ReturnType<typeof useSavedForm<{ id: string }, SavedRecord, { reason: string }, string>>,
  'page' | 'state' | 'shownNotice' | 'saving' | 'save' | 'load' | 'reload' | 'question' | 'answer'
>
