import { Navigate, Outlet, useLocation } from 'react-router'
import Carregando from '../../components/Carregando'
import { podeAcessar, ROTA_INICIAL } from '../../lib/perfil'
import { useSessao } from './sessao'

/** Exige login com cadastro ativo; manda cada perfil só para as rotas dele. */
export default function RotaProtegida() {
  const { estado, sair } = useSessao()
  const location = useLocation()

  if (estado.status === 'carregando') {
    return <main className="tela-centro" aria-busy="true"><Carregando /></main>
  }

  if (estado.status === 'deslogado') {
    return <Navigate to="/login" replace state={{ de: location.pathname }} />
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
