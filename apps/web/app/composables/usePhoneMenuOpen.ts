/** Whether the phone menu is open, shared with the layout so it can keep the keyboard out of the page behind. */
export const usePhoneMenuOpen = () => useState<boolean>('phone-menu-open', () => false)
