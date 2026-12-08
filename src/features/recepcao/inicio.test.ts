import { describe, expect, it } from 'vitest'
import { buscarAlunos, cargaDisponiveis, filaRecepcao, type AlunoRecepcao } from './inicio'

const agora = new Date('2026-12-08T15:00:00Z')
const em = (dias: number) => new Date(agora.getTime() + dias * 86_400_000).toISOString()

let n = 0
function aluno(p: Partial<AlunoRecepcao>): AlunoRecepcao {
  n += 1
  return { id: `a${n}`, nome: `Aluno ${n}`, codigo: `C${n}`, telefone: null, personalId: 'p1', personalNome: 'P1',
    criadoEm: em(-100), ultimoAcesso: em(-1), ...p }
}

describe('filaRecepcao', () => {
  it('sem personal primeiro (mais antigo antes); depois sumidos 15+ dias (mais tempo antes)', () => {
    const semNovo = aluno({ personalId: null, criadoEm: em(-1) })
    const semVelho = aluno({ personalId: null, criadoEm: em(-5) })
    const sumido18 = aluno({ ultimoAcesso: em(-18) })
    const sumido30 = aluno({ ultimoAcesso: null, criadoEm: em(-30) })
    const frequente = aluno({ ultimoAcesso: em(-14) })
    const fila = filaRecepcao([semNovo, sumido18, frequente, semVelho, sumido30], agora)
    expect(fila.map((i) => i.aluno.id)).toEqual([semVelho.id, semNovo.id, sumido30.id, sumido18.id])
    expect(fila[2]).toMatchObject({ tipo: 'sumido', dias: 30 })
  })
})

describe('cargaDisponiveis', () => {
  it('conta alunos por personal e ordena do menos carregado', () => {
    const r = cargaDisponiveis(
      [{ personalId: 'p1' }, { personalId: 'p1' }, { personalId: 'p2' }, { personalId: null }],
      [{ id: 'p1', nome: 'Rafael' }, { id: 'p2', nome: 'Juliana' }, { id: 'p3', nome: 'Diego' }])
    expect(r).toEqual([
      { id: 'p3', nome: 'Diego', alunos: 0 },
      { id: 'p2', nome: 'Juliana', alunos: 1 },
      { id: 'p1', nome: 'Rafael', alunos: 2 },
    ])
  })
})

describe('buscarAlunos', () => {
  const lista = [
    aluno({ nome: 'Júlia Prado', codigo: 'EVO-77', telefone: '(11) 98888-1234' }),
    aluno({ nome: 'Marcos Freitas', codigo: 'EVO-12', telefone: null }),
  ]
  it('acha por nome sem acento, código e telefone', () => {
    expect(buscarAlunos(lista, 'julia').map((a) => a.nome)).toEqual(['Júlia Prado'])
    expect(buscarAlunos(lista, 'evo-12').map((a) => a.nome)).toEqual(['Marcos Freitas'])
    expect(buscarAlunos(lista, '98888').map((a) => a.nome)).toEqual(['Júlia Prado'])
    expect(buscarAlunos(lista, '  ')).toEqual([])
  })
})
