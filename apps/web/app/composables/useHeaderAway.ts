/**
 * Whether the header has stepped aside: on the way down, past the top of the page, and
 * never while the phone menu is open (features/home.md, "The header"). It comes back as
 * soon as the page goes up, or when something in it gets the keyboard's focus (in CSS).
 */
export function useHeaderAway() {
  const away = useState<boolean>('header-away', () => false)
  const menuOpen = usePhoneMenuOpen()
  if (import.meta.server) return away

  let last = 0
  const onScroll = () => {
    const y = window.scrollY
    if (menuOpen.value) {
      away.value = false
      last = y
      return
    }
    if (Math.abs(y - last) <= 6) return
    away.value = y > last && y > 80
    last = y
  }
  onMounted(() => {
    last = window.scrollY
    window.addEventListener('scroll', onScroll, { passive: true })
  })
  onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))
  watch(menuOpen, (open) => {
    if (open) away.value = false
  })
  return away
}
