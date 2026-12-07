// Formato do treino (base provisória: a academia ainda vai definir os campos finais).
// O banco guarda jsonb; aqui é o único lugar que conhece a forma.

export interface Exercicio {
  nome: string
  series: string
  repeticoes: string
  carga: string
  descanso: string
  observacao: string
}

export interface Divisao {
  nome: string // "A", "B", "C"...
  exercicios: Exercicio[]
}

export interface ConteudoTreino {
  divisoes: Divisao[]
  observacoes: string
}

export const exercicioVazio = (): Exercicio => ({
  nome: '', series: '3', repeticoes: '12', carga: '', descanso: '60s', observacao: '',
})

export const treinoVazio = (): ConteudoTreino => ({
  divisoes: [{ nome: 'A', exercicios: [exercicioVazio()] }],
  observacoes: '',
})

const texto = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')

function lerExercicio(e: unknown): Exercicio {
  const o = (e && typeof e === 'object' ? e : {}) as Record<string, unknown>
  return {
    nome: texto(o.nome),
    series: texto(o.series),
    repeticoes: texto(o.repeticoes),
    carga: texto(o.carga),
    descanso: texto(o.descanso),
    observacao: texto(o.observacao),
  }
}

/** Lê o jsonb do banco com tolerância: aceita o formato antigo `{ exercicios: [...] }` (uma divisão só). */
export function lerTreino(json: unknown): ConteudoTreino {
  const o = (json && typeof json === 'object' && !Array.isArray(json) ? json : {}) as Record<string, unknown>
  if (Array.isArray(o.divisoes)) {
    return {
      divisoes: o.divisoes.map((d, i) => {
        const div = (d && typeof d === 'object' ? d : {}) as Record<string, unknown>
        return {
          nome: texto(div.nome) || letraDivisao(i),
          exercicios: Array.isArray(div.exercicios) ? div.exercicios.map(lerExercicio) : [],
        }
      }),
      observacoes: texto(o.observacoes),
    }
  }
  if (Array.isArray(o.exercicios)) {
    return { divisoes: [{ nome: 'A', exercicios: o.exercicios.map(lerExercicio) }], observacoes: texto(o.observacoes) }
  }
  return { divisoes: [], observacoes: '' }
}

export const letraDivisao = (i: number) => String.fromCharCode(65 + i)

/** Limpa para salvar: tira exercícios sem nome e divisões vazias, apara espaços. */
export function limparTreino(t: ConteudoTreino): ConteudoTreino {
  return {
    divisoes: t.divisoes
      .map((d) => ({
        nome: d.nome.trim(),
        exercicios: d.exercicios
          .filter((e) => e.nome.trim())
          .map((e) => ({
            nome: e.nome.trim(),
            series: e.series.trim(),
            repeticoes: e.repeticoes.trim(),
            carga: e.carga.trim(),
            descanso: e.descanso.trim(),
            observacao: e.observacao.trim(),
          })),
      }))
      .filter((d) => d.exercicios.length > 0),
    observacoes: t.observacoes.trim(),
  }
}

export function validarTreino(t: ConteudoTreino): string | null {
  const limpo = limparTreino(t)
  if (limpo.divisoes.length === 0) return 'Adicione ao menos um exercício.'
  const nomes = limpo.divisoes.map((d) => d.nome.toUpperCase())
  if (nomes.some((n) => !n)) return 'Dê um nome para cada divisão (ex.: A, B, C).'
  if (new Set(nomes).size !== nomes.length) return 'Há divisões com o mesmo nome.'
  return null
}

export const totalExercicios = (t: ConteudoTreino) => t.divisoes.reduce((n, d) => n + d.exercicios.length, 0)

/** "3 x 12 · 20kg · 60s" */
export function resumoExercicio(e: Exercicio) {
  const partes = [[e.series, e.repeticoes].filter(Boolean).join(' x '), e.carga, e.descanso]
  return partes.filter(Boolean).join(' · ')
}
