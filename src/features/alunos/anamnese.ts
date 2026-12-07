// Campos da anamnese completa (base provisória: a academia vai definir os finais).
// Cada campo vira uma chave do jsonb `anamnese.dados`; a auditoria grava só esses nomes.

import { CONDICOES, EXPERIENCIAS, OBJETIVOS } from '../recepcao/formulario'

export interface CampoAnamnese {
  chave: string
  rotulo: string
  tipo: 'texto' | 'texto_longo' | 'sim_nao'
}

export const CAMPOS_ANAMNESE: CampoAnamnese[] = [
  { chave: 'pressao_arterial', rotulo: 'Pressão arterial', tipo: 'texto' },
  { chave: 'frequencia_cardiaca', rotulo: 'Frequência cardíaca em repouso (bpm)', tipo: 'texto' },
  { chave: 'peso_kg', rotulo: 'Peso (kg)', tipo: 'texto' },
  { chave: 'altura_cm', rotulo: 'Altura (cm)', tipo: 'texto' },
  { chave: 'historico_doencas', rotulo: 'Histórico de doenças', tipo: 'texto_longo' },
  { chave: 'cirurgias', rotulo: 'Cirurgias', tipo: 'texto_longo' },
  { chave: 'lesoes_limitacoes', rotulo: 'Lesões e limitações de movimento', tipo: 'texto_longo' },
  { chave: 'medicamentos', rotulo: 'Medicamentos', tipo: 'texto' },
  { chave: 'liberacao_medica', rotulo: 'Tem liberação médica para atividade física?', tipo: 'sim_nao' },
  { chave: 'frequencia_semanal', rotulo: 'Quantos dias por semana pretende treinar?', tipo: 'texto' },
  { chave: 'observacoes', rotulo: 'Observações do personal', tipo: 'texto_longo' },
]

export type DadosAnamnese = Record<string, string>

/** Converte o jsonb do banco para o formulário (tudo string). */
export function lerDadosAnamnese(json: unknown): DadosAnamnese {
  const o = (json && typeof json === 'object' && !Array.isArray(json) ? json : {}) as Record<string, unknown>
  const dados: DadosAnamnese = {}
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') dados[k] = String(v)
  }
  return dados
}

/** Só os campos preenchidos, aparados. */
export function limparDadosAnamnese(dados: DadosAnamnese): DadosAnamnese {
  return Object.fromEntries(
    Object.entries(dados).map(([k, v]) => [k, v.trim()] as const).filter(([, v]) => v !== ''),
  )
}

/** Texto amigável para exibir um valor da pré-anamnese (que pode ter listas). */
export function exibirValor(v: unknown): string {
  if (Array.isArray(v)) return v.map(exibirValor).join(', ')
  if (v === true) return 'sim'
  if (v === false) return 'não'
  if (v == null) return ''
  return String(v)
}

// Rótulos dos campos da pré-anamnese (vêm do formulário da recepção).
const ROTULOS_PRE: Record<string, { rotulo: string; valores?: Record<string, string> }> = {
  objetivo: { rotulo: 'Objetivo', valores: OBJETIVOS },
  experiencia: { rotulo: 'Experiência', valores: EXPERIENCIAS },
  condicoes: { rotulo: 'Condições de saúde', valores: CONDICOES },
  dores_lesoes: { rotulo: 'Dores ou lesões' },
  medicamentos: { rotulo: 'Medicamentos' },
  observacoes: { rotulo: 'Observações' },
}

const humanizar = (chave: string) => {
  const t = chave.replace(/_/g, ' ')
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** Pré-anamnese como lista de { rotulo, valor } legível. Chaves desconhecidas aparecem humanizadas. */
export function exibirPreAnamnese(json: unknown): { rotulo: string; valor: string }[] {
  const o = (json && typeof json === 'object' && !Array.isArray(json) ? json : {}) as Record<string, unknown>
  return Object.entries(o).map(([chave, v]) => {
    const def = ROTULOS_PRE[chave]
    const traduzir = (x: unknown) => (def?.valores && typeof x === 'string' ? def.valores[x] ?? x : x)
    const valor = Array.isArray(v) ? v.map(traduzir) : traduzir(v)
    return { rotulo: def?.rotulo ?? humanizar(chave), valor: exibirValor(valor) }
  })
}

/** Anamnese completa legível: campos conhecidos na ordem do formulário, depois os desconhecidos. */
export function exibirDadosAnamnese(dados: DadosAnamnese): { rotulo: string; valor: string }[] {
  const conhecidos = CAMPOS_ANAMNESE.filter((c) => dados[c.chave]).map((c) => ({ rotulo: c.rotulo, valor: dados[c.chave] ?? '' }))
  const chavesConhecidas = new Set(CAMPOS_ANAMNESE.map((c) => c.chave))
  const outros = Object.entries(dados)
    .filter(([k, v]) => !chavesConhecidas.has(k) && v)
    .map(([k, v]) => ({ rotulo: humanizar(k), valor: v }))
  return [...conhecidos, ...outros]
}
