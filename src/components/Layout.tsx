import { useRef, useState, type KeyboardEvent } from 'react'
import { NavLink, Outlet } from 'react-router'
import { useSessao, useUsuario } from '../features/auth/sessao'
import { MENU, NOME_PERFIL } from '../lib/perfil'
import { marcarNavegacao, ordem } from '../lib/efeitos'
import { usePapelVisual } from '../lib/papel'
import Marca from './Marca'

/**
 * Estrutura das telas logadas.
 * Com mais de um item no menu (gerente): barra lateral no desktop, menu recolhível no celular.
 * Com um item só (personal, recepção): só a barra do topo, que é o que cabe bem no celular.
 */
export default function Layout() {
  const usuario = useUsuario()
  const { sair } = useSessao()
  const [menuAberto, setMenuAberto] = useState(false)
  const botaoMenu = useRef<HTMLButtonElement>(null)
  const itens = MENU[usuario.perfil]
  const comLateral = itens.length > 1
  // Personal usa só o celular: a tela é uma coluna de app mesmo num monitor.
  // Família Pulso: a cor de destaque é a do perfil logado.
  usePapelVisual(usuario.perfil)
  const classe = comLateral ? 'app com-lateral' : usuario.perfil === 'personal' ? 'app app-celular' : 'app'

  // Esc fecha o menu do celular e devolve o foco ao botão que o abriu.
  function aoTeclar(e: KeyboardEvent) {
    if (e.key === 'Escape' && menuAberto) {
      setMenuAberto(false)
      botaoMenu.current?.focus()
    }
  }

  return (
    <div className={classe}>
      <a className="pular" href="#conteudo">Pular para o conteúdo</a>
      <header className="topo" onKeyDown={aoTeclar}>
        <div className="topo-marca">
          <Marca />
          <span className="topo-academia">{usuario.academiaNome}</span>
        </div>

        {comLateral && (
          <button ref={botaoMenu} className="botao fantasma topo-menu" aria-expanded={menuAberto} aria-controls="menu-principal"
            onClick={() => setMenuAberto((v) => !v)}>
            {menuAberto ? 'Fechar' : 'Menu'}
          </button>
        )}

        {comLateral && (
          <nav id="menu-principal" className={menuAberto ? 'menu aberto' : 'menu'} aria-label="Principal">
            {itens.map((item, i) => (
              <NavLink key={item.rota} to={item.rota} viewTransition style={ordem(i)}
                onClick={() => { setMenuAberto(false); marcarNavegacao('lado') }}>
                {({ isActive }) => (
                  <>
                    {/* Só o destaque desliza entre os itens; o texto fica parado (receita "sliding indicator"). */}
                    {isActive && <span className="menu-indicador" aria-hidden="true" />}
                    <span className="menu-rotulo">{item.rotulo}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        )}

        <div className={menuAberto ? 'topo-usuario aberto' : 'topo-usuario'}>
          <span className="quem">
            <span className="quem-nome">{usuario.nome}</span>
            <span className="quem-perfil">{NOME_PERFIL[usuario.perfil]}</span>
          </span>
          <span className="topo-acoes">
            <button className="botao fantasma" onClick={() => void sair()}>Sair</button>
          </span>
        </div>
      </header>
      <main id="conteudo" className="conteudo" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  )
}

