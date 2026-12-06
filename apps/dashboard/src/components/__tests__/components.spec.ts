import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'
import { installDialog, pressEscape } from '@/test-utils/dialog'
import AppChoice from '../AppChoice.vue'
import AppField from '../AppField.vue'
import AppMessage from '../AppMessage.vue'
import AppSwitch from '../AppSwitch.vue'
import AppTextArea from '../AppTextArea.vue'
import ConfirmDialog from '../ConfirmDialog.vue'
import SidePanel from '../SidePanel.vue'

beforeAll(installDialog)

describe.each([
  ['AppField', AppField, 'input'],
  ['AppTextArea', AppTextArea, 'textarea'],
] as const)('%s', (_name, component, tag) => {
  it('links its label, its hint and its error', async () => {
    const field = mount(component, { props: { modelValue: 'Nuit', label: 'Nom', hint: 'Court.' } })
    const input = field.get(tag)
    expect((input.element as HTMLInputElement).value).toBe('Nuit')
    expect(field.get('label').attributes('for')).toBe(input.attributes('id'))
    const described = () => input.attributes('aria-describedby')!.split(' ').map((id) => field.get(`[id="${id}"]`).text())
    expect(described()).toEqual(['Court.'])
    expect(input.attributes('aria-invalid')).toBeUndefined()

    await field.setProps({ error: 'Indique un nom.' })
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(described()).toEqual(['Indique un nom.', 'Court.'])
  })

  it('gives back what is typed', async () => {
    const field = mount(component, { props: { modelValue: '', label: 'Nom' } })
    await field.get(tag).setValue('Été')
    expect(field.emitted('update:modelValue')).toEqual([['Été']])
  })
})

describe('AppChoice', () => {
  const options = [
    { value: 'men', label: 'Homme' },
    { value: 'women', label: 'Femme' },
  ]

  it('is a group of real radio buttons', async () => {
    const choice = mount(AppChoice, { props: { modelValue: 'men', legend: 'Pour', options } })
    expect(choice.get('legend').text()).toBe('Pour')
    const [men, women] = choice.findAll<HTMLInputElement>('input[type="radio"]')
    expect([men!.element.checked, women!.element.checked]).toEqual([true, false])
    await women!.setValue()
    expect(choice.emitted('update:modelValue')).toEqual([['women']])
  })

  it('returns a list when several can be chosen, and keeps showing what its parent holds', async () => {
    const choice = mount(AppChoice, { props: { modelValue: ['men'], legend: 'Tailles', options, multiple: true } })
    const [men, women] = choice.findAll<HTMLInputElement>('input[type="checkbox"]')
    await women!.setValue(true)
    await men!.setValue(false)
    expect(choice.emitted('update:modelValue')).toEqual([[['men', 'women']], [[]]])
    // The parent asked a question first and changed nothing yet
    expect([men!.element.checked, women!.element.checked]).toEqual([true, false])
  })

  it('links its error to the group', () => {
    const choice = mount(AppChoice, { props: { modelValue: [], legend: 'Tailles', options, multiple: true, error: 'Choisis au moins une taille.' } })
    const group = choice.get('fieldset')
    expect(choice.get(`[id="${group.attributes('aria-describedby')}"]`).text()).toBe('Choisis au moins une taille.')
    expect(choice.get('input').attributes('aria-invalid')).toBe('true')
  })
})

describe('AppSwitch', () => {
  it('turns on and off', async () => {
    const toggle = mount(AppSwitch, { props: { modelValue: false, label: 'Ce hoodie porte une phrase' } })
    const button = toggle.get('button[role="switch"]')
    expect(button.attributes('aria-checked')).toBe('false')
    expect(button.attributes('type')).toBe('button')
    await button.trigger('click')
    expect(toggle.emitted('update:modelValue')).toEqual([[true]])
    await toggle.setProps({ modelValue: true })
    expect(button.attributes('aria-checked')).toBe('true')
    expect(button.text()).toBe('Ce hoodie porte une phrase')
  })
})

describe('AppMessage', () => {
  it.each([
    ['success', 'status'],
    ['warning', 'status'],
    ['info', 'status'],
    ['error', 'alert'],
  ] as const)('announces a %s as %s, in its colour and in words', (kind, role) => {
    const message = mount(AppMessage, { props: { kind }, slots: { default: 'Modifications enregistrées.' } })
    expect(message.attributes('role')).toBe(role)
    expect(message.classes()).toContain(`message--${kind}`)
    expect(message.text()).toBe('Modifications enregistrées.')
  })
})

describe('ConfirmDialog', () => {
  const props = { open: false, title: 'Supprimer Nuit ?', text: "C'est définitif.", confirm: 'Supprimer' }

  it('asks, then says what was chosen', async () => {
    const dialog = mount(ConfirmDialog, { props, attachTo: document.body })
    const element = dialog.get('dialog').element as HTMLDialogElement
    expect(element.open).toBe(false)
    await dialog.setProps({ open: true })
    expect(element.open).toBe(true)
    expect(dialog.text()).toContain('Supprimer Nuit ?')
    expect(dialog.get(`[id="${dialog.get('dialog').attributes('aria-labelledby')}"]`).text()).toBe('Supprimer Nuit ?')

    const [cancel, confirm] = dialog.findAll('button')
    expect([cancel!.text(), confirm!.text()]).toEqual(['Annuler', 'Supprimer'])
    await confirm!.trigger('click')
    await cancel!.trigger('click')
    pressEscape(element)
    expect([dialog.emitted('confirm')!.length, dialog.emitted('cancel')!.length]).toEqual([1, 2])
    await dialog.setProps({ open: false })
    expect(element.open).toBe(false)
    dialog.unmount()
  })

  it('opens at once when it starts open', () => {
    const dialog = mount(ConfirmDialog, { props: { ...props, open: true }, attachTo: document.body })
    expect((dialog.get('dialog').element as HTMLDialogElement).open).toBe(true)
    dialog.unmount()
  })
})

describe('SidePanel', () => {
  it('shows its content while open, and closes with its button or Escape', async () => {
    const panel = mount(SidePanel, { props: { open: true, title: 'Couleurs' }, slots: { default: '<p>Noir</p>' }, attachTo: document.body })
    expect(panel.get('h2').text()).toBe('Couleurs')
    expect(panel.text()).toContain('Noir')
    await panel.get('button[aria-label="Fermer"]').trigger('click')
    pressEscape(panel.get('dialog').element)
    expect(panel.emitted('close')).toHaveLength(2)
    await panel.setProps({ open: false })
    // Its content goes away, so a panel opened again starts fresh
    expect(panel.text()).not.toContain('Noir')
    panel.unmount()
  })
})
