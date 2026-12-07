import { useState } from 'react'
import { NavLink, Outlet } from 'react-router'
import { useSessao, useUsuario } from '../features/auth/sessao'
import { MENU, NOME_PERFIL } from '../lib/perfil'
import { aplicarTema, lerTema, proximoTema, ROTULO_TEMA } from '../lib/tema'

export default function Layout() {
  const usuario = useUsuario()
  const { sair } = useSessao()
  const [tema, setTema] = useState(lerTema)

  function trocarTema() {
    const novo = proximoTema(tema)
    aplicarTema(novo)
    setTema(novo)
  }

  return (
    <div className="app">
      <header className="cabecalho">
        <div className="cabecalho-topo">
          <div>
            <span className="marca">Flowfit</span>
            <span className="texto-suave"> · {usuario.academiaNome}</span>
          </div>
          <div className="cabecalho-acoes">
            <span className="texto-suave quem">
              {usuario.nome} · {NOME_PERFIL[usuario.perfil]}
            </span>
            <button className="botao fantasma" onClick={trocarTema} title={ROTULO_TEMA[tema]} aria-label={ROTULO_TEMA[tema]}>
              {tema === 'escuro' ? '☾' : tema === 'claro' ? '☀' : '◐'}
            </button>
            <button className="botao fantasma" onClick={() => void sair()}>Sair</button>
          </div>
        </div>
        {MENU[usuario.perfil].length > 1 && (
          <nav className="nav" aria-label="Principal">
            {MENU[usuario.perfil].map((item) => (
              <NavLink key={item.rota} to={item.rota}>{item.rotulo}</NavLink>
            ))}
          </nav>
        )}
      </header>
      <main className="conteudo">
        <Outlet />
      </main>
    </div>
  )
}
