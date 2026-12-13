import type { CheckoutField } from '@tunivibe/schemas'

export type CheckoutValues = Record<CheckoutField, string>

const FORM = 'tunivibe-checkout'
const EMPTY: CheckoutValues = { email: '', phone: '', firstName: '', lastName: '', address: '', city: '', governorate: '', postalCode: '' }

// The browser may refuse its storage: the fields then last as long as the page
function read(): Partial<CheckoutValues> {
  try {
    return JSON.parse(sessionStorage.getItem(FORM) ?? '{}') as Partial<CheckoutValues>
  } catch {
    return {}
  }
}
function write(values: CheckoutValues | null) {
  try {
    if (values) sessionStorage.setItem(FORM, JSON.stringify(values))
    else sessionStorage.removeItem(FORM)
  } catch {
    // kept in the page only
  }
}

/**
 * The checkout's fields (features/orders.md): kept in the tab's session storage so a reload keeps them,
 * never in the address bar; and the key of this try, drawn again whenever the form changes.
 */
export function useCheckoutForm() {
  const saved = read()
  const values = reactive<CheckoutValues>({ ...EMPTY })
  for (const field of Object.keys(EMPTY) as CheckoutField[]) if (typeof saved[field] === 'string') values[field] = saved[field]
  const key = ref(crypto.randomUUID())
  watch(
    values,
    () => {
      write({ ...values })
      key.value = crypto.randomUUID()
    },
    { deep: true },
  )
  return {
    values,
    key,
    /** A new try: after a refusal, the same order mustn't be answered again */
    renew: () => (key.value = crypto.randomUUID()),
    /** Placed: nothing of the customer stays in the tab */
    forget: () => write(null),
  }
}
