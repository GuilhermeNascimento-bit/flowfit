import { useEffect, useRef, type KeyboardEvent } from 'react'
import { NavLink } from 'react-router'
import type { UsuarioAtual } from '../features/auth/sessao'
import { NOME_PERFIL } from '../lib/perfil'
import { Avatar, Botao, Icone, type ItemNav } from './pulso'

/**
 * Folha do celular aberta por "Perfil" (personal, recepção) ou "Ajustes" (gerente).
 * Não existe na referência: segue o padrão dos cards (branco, borda #E4DFD7, raio 18).
 * Diálogo modal: Esc ou toque fora fecha; o foco fica preso dentro enquanto aberta.
 */
interface Props {
  usuario: UsuarioAtual
  itens: ItemNav[]
  aoFechar(): void
  aoSair(): void
}

export default function FolhaMenu({ usuario, itens, aoFechar, aoSair }: Props) {
  const painel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    painel.current?.querySelector<HTMLElement>('a, button')?.focus()
  }, [])

  function aoTeclar(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation()
      aoFechar()
      return
    }
    if (e.key !== 'Tab' || !painel.current) return
    const focaveis = [...painel.current.querySelectorAll<HTMLElement>('a, button')]
    const primeiro = focaveis[0]
    const ultimo = focaveis[focaveis.length - 1]
    if (e.shiftKey && document.activeElement === primeiro) {
      e.preventDefault()
      ultimo?.focus()
    } else if (!e.shiftKey && document.activeElement === ultimo) {
      e.preventDefault()
      primeiro?.focus()
    }
  }

  return (
    <div className="p-folha-fundo" onClick={aoFechar}>
      <div ref={painel} className="p-folha" role="dialog" aria-modal="true" aria-labelledby="folha-titulo"
        onClick={(e) => e.stopPropagation()} onKeyDown={aoTeclar}>
        <div className="p-folha-quem">
          <Avatar nome={usuario.nome} tom="accent" />
          <div className="p-folha-quem-texto">
            <span id="folha-titulo" className="p-titulo-lista">{usuario.nome}</span>
            <span className="p-item-detalhe">{NOME_PERFIL[usuario.perfil]} · {usuario.academiaNome}</span>
          </div>
        </div>
        {itens.length > 0 && (
          <nav className="p-folha-lista" aria-label="Mais opções">
            {itens.map((item) => item.para && (
              <NavLink key={item.rotulo} to={item.para} className="p-folha-item" onClick={aoFechar}>
                <Icone nome={item.icone} tamanho={20} />
                {item.rotulo}
              </NavLink>
            ))}
          </nav>
        )}
        <div className="p-folha-acoes">
          <Botao variante="secundario" tamanho="bloco-pc" icone="sair" onClick={aoSair}>Sair</Botao>
          <Botao variante="secundario" tamanho="bloco-pc" onClick={aoFechar}>Fechar</Botao>
        </div>
      </div>
    </div>
  )
}
