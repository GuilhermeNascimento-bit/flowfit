import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { NavLink } from 'react-router'
import Icone, { type NomeIcone } from './Icone'
import Logo from './Logo'
import type { ItemNav } from './itemNav'
import { useEmBreve } from './emBreveContexto'

/**
 * Menu lateral grafite do PC (referência: recepcao-desktop; também o do gerente).
 * Lista rola sozinha quando há muitos itens; o rodapé fica sempre embaixo.
 */
interface Props {
  itens: ItemNav[]
  rodape: { titulo: string; subtitulo?: string }
  /** Acima do rodapé (ex.: <BotaoLateral icone="sair">Sair</BotaoLateral>). */
  extra?: ReactNode
}

export default function MenuLateral({ itens, rodape, extra }: Props) {
  const avisar = useEmBreve()
  return (
    <aside className="p-lateral p-escuro">
      <div className="p-lateral-topo">
        <Logo tamanho={36} sobreEscuro />
      </div>
      <nav className="p-lateral-lista" aria-label="Principal">
        {itens.map((item) =>
          item.para && !item.emBreve ? (
            <NavLink key={item.rotulo} to={item.para} end={item.exato} className="p-lateral-item">
              <Icone nome={item.icone} tamanho={20} />
              {item.rotulo}
            </NavLink>
          ) : (
            <BotaoLateral
              key={item.rotulo}
              icone={item.icone}
              aria-disabled={item.emBreve || undefined}
              onClick={() => (item.emBreve ? avisar(item.rotulo) : item.aoTocar?.())}
            >
              {item.rotulo}
            </BotaoLateral>
          ),
        )}
      </nav>
      <div className="p-lateral-pe">
        {extra}
        <div className="p-lateral-rodape">
          <span className="p-lateral-rodape-titulo">{rodape.titulo}</span>
          {rodape.subtitulo && <span className="p-lateral-rodape-sub">{rodape.subtitulo}</span>}
        </div>
      </div>
    </aside>
  )
}

/** Botão com o mesmo visual de um item inativo da lateral (ex.: Sair). */
export function BotaoLateral({ icone, children, className, type = 'button', ...resto }: ButtonHTMLAttributes<HTMLButtonElement> & { icone: NomeIcone }) {
  return (
    <button {...resto} type={type} className={['p-lateral-item', className].filter(Boolean).join(' ')}>
      <Icone nome={icone} tamanho={20} />
      {children}
    </button>
  )
}
