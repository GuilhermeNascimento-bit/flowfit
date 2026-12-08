import { Navigate, Outlet, useLocation } from 'react-router'
import Carregando from '../../components/Carregando'
import { podeAcessar, ROTA_INICIAL } from '../../lib/perfil'
import { useSessao } from './sessao'

/** Exige login com cadastro ativo; manda cada perfil só para as rotas dele. */
export default function RotaProtegida() {
  const { estado, sair, tentarDeNovo } = useSessao()
  const location = useLocation()

  if (estado.status === 'carregando') {
    return <main className="tela-centro" aria-busy="true"><Carregando /></main>
  }

  if (estado.status === 'deslogado') {
    return <Navigate to="/login" replace state={{ de: location.pathname }} />
  }

  if (estado.status === 'erro') {
    return (
      <main className="tela-centro">
        <div className="cartao pilha" role="alert">
          <h1>Não conseguimos carregar seu acesso</h1>
          <p>{estado.mensagem}</p>
          <div className="acoes">
            <button className="botao primario" onClick={tentarDeNovo}>Tentar de novo</button>
            <button className="botao fantasma" onClick={() => void sair()}>Sair</button>
          </div>
        </div>
      </main>
    )
  }

  if (estado.status === 'sem_acesso') {
    return (
      <main className="tela-centro">
        <div className="cartao pilha">
          <h1>Acesso desativado</h1>
          <p>Seu usuário não está ativo nesta academia. Fale com o gerente.</p>
          <button className="botao secundario" onClick={() => void sair()}>Sair</button>
        </div>
      </main>
    )
  }

  const { perfil } = estado.usuario
  if (location.pathname === '/' || !podeAcessar(perfil, location.pathname)) {
    return <Navigate to={ROTA_INICIAL[perfil]} replace />
  }

  return <Outlet />
}
