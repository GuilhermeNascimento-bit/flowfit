import { useRef, useState, type KeyboardEvent } from 'react'
import { NavLink, Outlet } from 'react-router'
import { useSessao, useUsuario } from '../features/auth/sessao'
import { MENU, NOME_PERFIL } from '../lib/perfil'
import { marcarNavegacao, ordem, trocarComCirculo } from '../lib/efeitos'
import { aplicarTema, lerTema, proximoTema, ROTULO_TEMA } from '../lib/tema'
import Marca from './Marca'

/**
 * Estrutura das telas logadas.
 * Com mais de um item no menu (gerente): barra lateral no desktop, menu recolhível no celular.
 * Com um item só (personal, recepção): só a barra do topo, que é o que cabe bem no celular.
 */
export default function Layout() {
  const usuario = useUsuario()
  const { sair } = useSessao()
  const [tema, setTema] = useState(lerTema)
  const [menuAberto, setMenuAberto] = useState(false)
  const botaoMenu = useRef<HTMLButtonElement>(null)
  const botaoTemaRef = useRef<HTMLButtonElement>(null)
  const itens = MENU[usuario.perfil]
  const comLateral = itens.length > 1
  // Personal usa só o celular: a tela é uma coluna de app mesmo num monitor.
  const classe = comLateral ? 'app com-lateral' : usuario.perfil === 'personal' ? 'app app-celular' : 'app'

  // O tema novo se abre num círculo a partir do botão.
  // O próximo tema é calculado na hora de aplicar (não no clique): com dois cliques rápidos,
  // o segundo ainda veria o tema antigo e repetiria a mesma troca.
  function trocarTema() {
    trocarComCirculo(botaoTemaRef.current, () => {
      const novo = proximoTema(lerTema())
      aplicarTema(novo)
      setTema(novo)
    })
  }

  // Esc fecha o menu do celular e devolve o foco ao botão que o abriu.
  function aoTeclar(e: KeyboardEvent) {
    if (e.key === 'Escape' && menuAberto) {
      setMenuAberto(false)
      botaoMenu.current?.focus()
    }
  }

  const botaoTema = (
    <button ref={botaoTemaRef} className="botao fantasma botao-icone" onClick={trocarTema} title={ROTULO_TEMA[tema]} aria-label={ROTULO_TEMA[tema]}>
      <IconeTema tema={tema} />
    </button>
  )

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
            {botaoTema}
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

function IconeTema({ tema }: { tema: ReturnType<typeof lerTema> }) {
  // Meia lua = automático, sol = claro, lua = escuro.
  if (tema === 'claro') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="12" cy="12" r="4.5" />
        <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" />
      </svg>
    )
  }
  if (tema === 'escuro') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
        <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />
      </svg>
    )
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M12 3.5a8.5 8.5 0 0 1 0 17Z" fill="currentColor" />
    </svg>
  )
}
