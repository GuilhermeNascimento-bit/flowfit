import { createContext, useContext } from 'react'
import type { Perfil } from '../../lib/perfil'

export interface UsuarioAtual {
  id: string
  nome: string
  perfil: Perfil
  academiaId: string
  academiaNome: string
}

export type EstadoSessao =
  | { status: 'carregando' }
  | { status: 'deslogado' }
  /** Logou no Auth, mas não tem cadastro ativo em `usuario` (desativado ou removido). */
  | { status: 'sem_acesso' }
  /** Não deu para conferir o cadastro (rede, servidor fora). Não é falta de acesso. */
  | { status: 'erro'; mensagem: string }
  | { status: 'logado'; usuario: UsuarioAtual }

export interface Sessao {
  estado: EstadoSessao
  entrar(email: string, senha: string): Promise<void>
  sair(): Promise<void>
  tentarDeNovo(): void
}

export const SessaoContexto = createContext<Sessao | null>(null)

export function useSessao(): Sessao {
  const sessao = useContext(SessaoContexto)
  if (!sessao) throw new Error('useSessao precisa estar dentro de <SessaoProvider>')
  return sessao
}

/** Atalho para telas que só existem com alguém logado. */
export function useUsuario(): UsuarioAtual {
  const { estado } = useSessao()
  if (estado.status !== 'logado') throw new Error('useUsuario usado fora de rota protegida')
  return estado.usuario
}
