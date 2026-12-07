import { describe, expect, it } from 'vitest'
import { MENSAGEM_PADRAO, MENSAGEM_SEM_CONEXAO, mensagemDeErro } from './erros'

describe('mensagemDeErro', () => {
  it('traduz códigos das RPCs', () => {
    expect(mensagemDeErro({ message: 'sem_permissao', code: '42501' })).toBe('Você não tem permissão para fazer isso.')
    expect(mensagemDeErro(new Error('treino_ja_justificado'))).toBe('Este treino já tem justificativa.')
  })

  it('traduz erro de login do Supabase Auth', () => {
    expect(mensagemDeErro({ message: 'Invalid login credentials' })).toBe('E-mail ou senha incorretos.')
  })

  it('reconhece falta de conexão', () => {
    expect(mensagemDeErro(new TypeError('Failed to fetch'))).toBe(MENSAGEM_SEM_CONEXAO)
  })

  it('nunca mostra detalhe técnico desconhecido', () => {
    expect(mensagemDeErro({ message: 'duplicate key value violates unique constraint "x"' })).toBe(MENSAGEM_PADRAO)
    expect(mensagemDeErro(null)).toBe(MENSAGEM_PADRAO)
    expect(mensagemDeErro(42)).toBe(MENSAGEM_PADRAO)
  })
})
