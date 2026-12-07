import { describe, expect, it } from 'vitest'
import { linkWhatsApp } from './link'

describe('linkWhatsApp', () => {
  it('monta o link com DDI 55, primeiro nome e o link do treino', () => {
    const link = new URL(linkWhatsApp('11988887777', 'Joana Lima', 'https://app/t/abc'))
    expect(link.origin + link.pathname).toBe('https://wa.me/5511988887777')
    const texto = link.searchParams.get('text') ?? ''
    expect(texto).toContain('Olá, Joana!')
    expect(texto).toContain('https://app/t/abc')
  })
})
