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
 * Ao recarregar (mesma chave), mantém os dados antigos na tela até chegarem os novos.
 * Ao trocar de chave (ex.: outro aluno), descarta os antigos na hora: nunca mostra
 * os dados de um aluno na ficha de outro.
 */
export function useCarregar<T>(carregar: () => Promise<T>, chave: string) {
  const [estado, setEstado] = useState<Estado<T> & { chave: string }>({ chave, carregando: true })
  const [versao, setVersao] = useState(0)

  useEffect(() => {
    let cancelado = false
    carregar().then(
      (dados) => !cancelado && setEstado({ chave, dados, carregando: false }),
      (e: unknown) => !cancelado && setEstado({ chave, erro: mensagemDeErro(e), carregando: false }),
    )
    return () => {
      cancelado = true
    }
    // `carregar` muda a cada render; quem decide quando recarregar é a `chave`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, versao])

  const recarregar = useCallback(() => setVersao((v) => v + 1), [])
  const atual: Estado<T> = estado.chave === chave ? estado : { carregando: true }
  return { dados: atual.dados, erro: atual.erro, carregando: atual.carregando, recarregar }
}
