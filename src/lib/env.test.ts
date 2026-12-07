import { describe, expect, it } from 'vitest'
import { lerConfigSupabase } from './env'

describe('lerConfigSupabase', () => {
  it('devolve url e chave quando as duas existem', () => {
    const config = lerConfigSupabase({
      VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
      VITE_SUPABASE_ANON_KEY: 'chave',
    })
    expect(config).toEqual({ url: 'http://127.0.0.1:54321', anonKey: 'chave' })
  })

  it('lista todas as variáveis que faltam', () => {
    expect(() => lerConfigSupabase({})).toThrow(
      'Variáveis ausentes: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY',
    )
  })

  it('trata string em branco como ausente', () => {
    expect(() =>
      lerConfigSupabase({ VITE_SUPABASE_URL: 'http://x', VITE_SUPABASE_ANON_KEY: '  ' }),
    ).toThrow('VITE_SUPABASE_ANON_KEY')
  })

  it('rejeita url malformada', () => {
    expect(() =>
      lerConfigSupabase({ VITE_SUPABASE_URL: 'nao-e-url', VITE_SUPABASE_ANON_KEY: 'chave' }),
    ).toThrow('VITE_SUPABASE_URL inválida')
  })
})
