import { NavLink } from 'react-router'
import Icone from './Icone'
import type { ItemNav } from './itemNav'
import { useEmBreve } from './emBreveContexto'

/**
 * Barra de navegação inferior do celular (referência: aluno/personal/gerente).
 * Ativo = cor grafite (NavLink põe aria-current="page"); inativo = #5C5A57.
 */
export default function NavInferior({ itens }: { itens: ItemNav[] }) {
  const avisar = useEmBreve()
  return (
    <nav className="p-nav" aria-label="Navegação">
      {itens.map((item) => {
        const conteudo = (
          <>
            <Icone nome={item.icone} tamanho={22} className="p-nav-icone" />
            {item.rotulo}
          </>
        )
        if (item.para && !item.emBreve) {
          return (
            <NavLink key={item.rotulo} to={item.para} end={item.exato} className="p-nav-item">
              {conteudo}
            </NavLink>
          )
        }
        return (
          <button
            key={item.rotulo}
            type="button"
            className="p-nav-item"
            aria-disabled={item.emBreve || undefined}
            onClick={() => (item.emBreve ? avisar(item.rotulo) : item.aoTocar?.())}
          >
            {conteudo}
          </button>
        )
      })}
    </nav>
  )
}
