import { describe, expect, it } from 'vitest'
import { descreverQuando, descreverVencimento, diasAte, formatarData, formatarDataHora, formatarHora } from './datas'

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

describe('descreverQuando', () => {
  // 07/12 às 15:00 em São Paulo (18:00 UTC)
  const agora = new Date('2026-12-07T18:00:00Z')
  it('minutos e horas no mesmo dia', () => {
    expect(descreverQuando('2026-12-07T17:59:40Z', agora)).toBe('agora')
    expect(descreverQuando('2026-12-07T17:55:00Z', agora)).toBe('há 5 min')
    expect(descreverQuando('2026-12-07T14:30:00Z', agora)).toBe('há 3 h')
  })
  it('usa o dia de São Paulo, não o de UTC', () => {
    // 07/12 01:00 UTC = 06/12 22:00 em São Paulo: foi ontem, mesmo tendo só 17 h
    expect(descreverQuando('2026-12-07T01:00:00Z', agora)).toBe('ontem')
  })
  it('dias e depois a data', () => {
    expect(descreverQuando('2026-12-03T18:00:00Z', agora)).toBe('há 4 dias')
    expect(descreverQuando('2026-11-02T18:00:00Z', agora)).toBe('02/11')
  })
})

describe('formatarHora', () => {
  it('hora de São Paulo com segundos', () => {
    expect(formatarHora('2026-12-07T21:42:05Z')).toBe('18:42:05')
  })
})
