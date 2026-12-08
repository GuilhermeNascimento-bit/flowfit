import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { mensagemDeErro } from '../../lib/erros'
import { supabase } from '../../lib/supabase'
import { SessaoContexto, type EstadoSessao, type Sessao } from './sessao'

/** Busca o cadastro do usuário logado. O RLS só devolve a linha se ele estiver ativo. */
async function carregarUsuario(id: string): Promise<EstadoSessao> {
  const { data, error } = await supabase
    .from('usuario')
    .select('id, nome, perfil, academia_id, academia(nome)')
    .eq('id', id)
    .maybeSingle()

  if (error) throw error
  if (!data) return { status: 'sem_acesso' }
  return {
    status: 'logado',
    usuario: {
      id: data.id,
      nome: data.nome,
      perfil: data.perfil,
      academiaId: data.academia_id,
      academiaNome: data.academia?.nome ?? '',
    },
  }
}

export function SessaoProvider({ children }: { children: ReactNode }) {
  // undefined = ainda não sabemos; null = sem sessão.
  const [authId, setAuthId] = useState<string | null | undefined>(undefined)
  // Resultado da última busca, marcado com o id buscado: se o id mudar, ele fica obsoleto.
  const [carregado, setCarregado] = useState<{ authId: string; versao: number; estado: EstadoSessao } | null>(null)
  const [versao, setVersao] = useState(0)

  // Só guardamos o id aqui: chamar o Supabase dentro deste callback pode travar o cliente.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_evento, sessao) => {
      setAuthId(sessao?.user.id ?? null)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!authId) return
    let cancelado = false
    carregarUsuario(authId)
      // Falha ao buscar (rede, servidor) é diferente de "cadastro desativado".
      .catch((e: unknown): EstadoSessao => ({ status: 'erro', mensagem: mensagemDeErro(e) }))
      .then((estado) => {
        if (!cancelado) setCarregado({ authId, versao, estado })
      })
    return () => {
      cancelado = true
    }
  }, [authId, versao])

  const estado = useMemo<EstadoSessao>(() => {
    if (authId === undefined) return { status: 'carregando' }
    if (authId === null) return { status: 'deslogado' }
    if (carregado?.authId === authId && carregado.versao === versao) return carregado.estado
    return { status: 'carregando' }
  }, [authId, carregado, versao])

  const tentarDeNovo = useCallback(() => setVersao((v) => v + 1), [])

  const entrar = useCallback(async (email: string, senha: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha })
    if (error) throw error
  }, [])

  const sair = useCallback(async () => {
    await supabase.auth.signOut()
  }, [])

  const valor = useMemo<Sessao>(() => ({ estado, entrar, sair, tentarDeNovo }), [estado, entrar, sair, tentarDeNovo])
  return <SessaoContexto.Provider value={valor}>{children}</SessaoContexto.Provider>
}
