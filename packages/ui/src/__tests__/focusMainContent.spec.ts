import { afterEach, describe, expect, it } from 'vitest'
import { focusMainContent } from '../index'

describe('focusMainContent', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('moves the focus to the page content, which starts with its title', () => {
    document.body.innerHTML = '<main><h1>Notre histoire</h1></main>'
    focusMainContent()
    const main = document.querySelector('main')!
    expect(document.activeElement).toBe(main)
    expect(main.getAttribute('tabindex')).toBe('-1')
  })

  it('does nothing on a page without content', () => {
    expect(() => focusMainContent()).not.toThrow()
  })
})
