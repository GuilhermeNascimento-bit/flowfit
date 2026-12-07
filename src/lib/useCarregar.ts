import { useCallback, useEffect, useState } from 'react'
import { mensagemDeErro } from './erros'

interface Estado<T> {
  dados?: T
  erro?: string
  carregando: boolean
}

/**
 * Carrega dados assíncronos e expõe { dados, erro, carregando, recarregar }.
 * `chave` identifica o que carregar: quando muda, carrega de novo.
 * Ao recarregar, mantém os dados antigos na tela até chegarem os novos.
 */
export function useCarregar<T>(carregar: () => Promise<T>, chave: string) {
  const [estado, setEstado] = useState<Estado<T>>({ carregando: true })
  const [versao, setVersao] = useState(0)

  useEffect(() => {
    let cancelado = false
    carregar().then(
      (dados) => !cancelado && setEstado({ dados, carregando: false }),
      (e: unknown) => !cancelado && setEstado({ erro: mensagemDeErro(e), carregando: false }),
    )
    return () => {
      cancelado = true
    }
    // `carregar` muda a cada render; quem decide quando recarregar é a `chave`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, versao])

  const recarregar = useCallback(() => setVersao((v) => v + 1), [])
  return { ...estado, recarregar }
}
