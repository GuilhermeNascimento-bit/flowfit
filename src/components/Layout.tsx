import { useRef, useState } from 'react'
import { Outlet } from 'react-router'
import { useSessao, useUsuario } from '../features/auth/sessao'
import { usePapelVisual } from '../lib/papel'
import { NOME_PERFIL } from '../lib/perfil'
import FolhaMenu from './FolhaMenu'
import { NAVEGACAO } from './navegacao'
import { BotaoLateral, MenuLateral, NavInferior } from './pulso'

/**
 * Estrutura das telas logadas (referência: docs/flowfit-referencia).
 * PC: menu lateral grafite (recepção e gerente). Celular: barra de navegação inferior.
 * Personal é app de celular: mesmo no PC fica a coluna estreita com a barra inferior.
 */
export default function Layout() {
  const usuario = useUsuario()
  const { sair } = useSessao()
  const [folhaAberta, setFolhaAberta] = useState(false)
  const origemFolha = useRef<HTMLElement | null>(null)
  usePapelVisual(usuario.perfil) // cor de destaque do perfil logado

  const nav = NAVEGACAO[usuario.perfil]
  const comLateral = nav.lateral !== null

  const abrirFolha = () => {
    origemFolha.current = document.activeElement as HTMLElement | null
    setFolhaAberta(true)
  }
  const fecharFolha = () => {
    setFolhaAberta(false)
    // O fundo deixa de ser inerte só depois da renderização: devolve o foco no quadro seguinte.
    requestAnimationFrame(() => origemFolha.current?.focus())
  }
  const itensCelular = nav.celular.map((item) => (item.para || item.emBreve ? item : { ...item, aoTocar: abrirFolha }))

  return (
    <div className={comLateral ? 'p-app p-app-com-lateral' : 'p-app p-app-celular'}>
      <a className="pular" href="#conteudo">Pular para o conteúdo</a>
      {nav.lateral && (
        <div className="p-app-lateral" inert={folhaAberta}>
          <MenuLateral
            itens={nav.lateral}
            rodape={{ titulo: NOME_PERFIL[usuario.perfil], subtitulo: usuario.academiaNome }}
            extra={<BotaoLateral icone="sair" onClick={() => void sair()}>Sair</BotaoLateral>}
          />
        </div>
      )}
      <main id="conteudo" className="p-app-conteudo" tabIndex={-1} inert={folhaAberta}>
        <Outlet />
      </main>
      <div className="p-app-nav" inert={folhaAberta}>
        <NavInferior itens={itensCelular} />
      </div>
      {folhaAberta && (
        <FolhaMenu usuario={usuario} itens={nav.folha} aoFechar={fecharFolha} aoSair={() => void sair()} />
      )}
    </div>
  )
}
