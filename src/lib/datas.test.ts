import { describe, expect, it } from 'vitest'
import { descreverVencimento, diasAte, formatarData, formatarDataHora } from './datas'

describe('formatação no fuso de São Paulo', () => {
  it('mostra a data local, não a UTC', () => {
    // 02:00 UTC do dia 8 ainda é dia 7 em São Paulo (UTC-3).
    expect(formatarData('2026-12-08T02:00:00Z')).toBe('07/12/2026')
    expect(formatarDataHora('2026-12-08T02:00:00Z')).toBe('07/12/2026 23:00')
  })
})

describe('diasAte', () => {
  const agora = new Date('2026-12-07T15:00:00Z') // 12:00 em SP

  it('conta dias de calendário, não blocos de 24h', () => {
    expect(diasAte('2026-12-08T02:00:00Z', agora)).toBe(0) // 23:00 do mesmo dia em SP
    expect(diasAte('2026-12-08T03:00:00Z', agora)).toBe(1) // 00:00 do dia seguinte
    expect(diasAte('2026-12-01T15:00:00Z', agora)).toBe(-6)
  })
})

describe('descreverVencimento', () => {
  const agora = new Date('2026-12-07T15:00:00Z')

  it.each([
    ['2026-12-07T20:00:00Z', 'vence hoje'],
    ['2026-12-07T10:00:00Z', 'venceu hoje'],
    ['2026-12-08T15:00:00Z', 'vence amanhã'],
    ['2026-12-10T15:00:00Z', 'vence em 3 dias'],
    ['2026-12-06T15:00:00Z', 'venceu ontem'],
    ['2026-12-02T15:00:00Z', 'venceu há 5 dias'],
  ])('%s => %s', (vence, texto) => {
    expect(descreverVencimento(vence, agora)).toBe(texto)
  })
})
