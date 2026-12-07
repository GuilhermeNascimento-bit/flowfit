import { describe, expect, it } from 'vitest'
import { lerCsvCatraca, normalizarDataHora } from './csv'

describe('normalizarDataHora', () => {
  it.each([
    ['2026-12-01 08:30', '2026-12-01T08:30'],
    ['2026-12-01T08:30:00-03:00', '2026-12-01T08:30:00-03:00'],
    ['01/12/2026 08:30', '2026-12-01T08:30:00'],
    ['01/12/2026 08:30:15', '2026-12-01T08:30:15'],
  ])('%s => %s', (entrada, saida) => expect(normalizarDataHora(entrada)).toBe(saida))

  it.each(['31/02/2026 08:00', '2026-13-01 08:00', 'ontem', '01/12/2026', ''])('rejeita %j', (v) => {
    expect(normalizarDataHora(v)).toBeNull()
  })
})

describe('lerCsvCatraca', () => {
  it('lê vírgula, colunas em qualquer ordem e ignora linhas vazias', () => {
    const r = lerCsvCatraca('data_hora,codigo_aluno\n2026-12-01 08:00,1001\n\n01/12/2026 09:00,1002\n')
    expect(r.linhas).toEqual([
      { codigo_aluno: '1001', data_hora: '2026-12-01T08:00' },
      { codigo_aluno: '1002', data_hora: '2026-12-01T09:00:00' },
    ])
    expect(r.ignoradas).toEqual([])
  })

  it('lê ponto e vírgula (Excel brasileiro), BOM e aspas', () => {
    const r = lerCsvCatraca('\uFEFFCodigo_Aluno;Data_Hora;Catraca\r\n"1001";01/12/2026 08:00;"Entrada; principal"\r\n')
    expect(r.linhas).toEqual([{ codigo_aluno: '1001', data_hora: '2026-12-01T08:00:00' }])
  })

  it('aponta a linha e o motivo do que não deu para ler', () => {
    const r = lerCsvCatraca('codigo_aluno,data_hora\n1001,amanhã\n,2026-12-01 08:00\n1002,2026-12-01 08:00')
    expect(r.linhas).toHaveLength(1)
    expect(r.ignoradas).toEqual([
      { linha: 2, motivo: 'data/hora inválida: "amanhã"' },
      { linha: 3, motivo: 'sem código do aluno' },
    ])
  })

  it('exige o cabeçalho', () => {
    expect(() => lerCsvCatraca('1001,2026-12-01 08:00')).toThrow('codigo_aluno e data_hora')
  })
})
