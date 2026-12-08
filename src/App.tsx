import { createBrowserRouter, Link, RouterProvider } from 'react-router'
import Layout from './components/Layout'
import { EmBreveProvider } from './components/pulso'
import LoginPage from './features/auth/LoginPage'
import RotaProtegida from './features/auth/RotaProtegida'
import { SessaoProvider } from './features/auth/SessaoProvider'
import CadastroPage from './features/recepcao/CadastroPage'
import AlunoPage from './features/alunos/AlunoPage'
import AlunosPage from './features/alunos/AlunosPage'
import LinkAlunoPage from './features/aluno/LinkAlunoPage'
import BiometriaPage from './features/catraca/BiometriaPage'
import CatracaVirtualPage from './features/catraca/CatracaVirtualPage'
import AuditoriaPage from './features/gerente/AuditoriaPage'
import CatracaPage from './features/gerente/CatracaPage'
import EquipePage from './features/gerente/EquipePage'
import PainelPage from './features/gerente/PainelPage'
import RegrasPage from './features/gerente/RegrasPage'
import InicioPage from './features/inicio/InicioPage'

function NaoEncontrada() {
  return (
    <main className="tela-centro">
      <div className="cartao pilha">
        <h1>Página não encontrada</h1>
        <Link to="/">Voltar ao início</Link>
      </div>
    </main>
  )
}

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  // Link do aluno: público, sem login. Acesso só pelo token.
  { path: '/t/:token', element: <LinkAlunoPage /> },
  {
    path: '/',
    element: <RotaProtegida />,
    children: [
      {
        element: <Layout />,
        children: [
          { path: 'inicio', element: <InicioPage /> },
          { path: 'painel', element: <PainelPage /> },
          { path: 'equipe', element: <EquipePage /> },
          { path: 'catraca', element: <CatracaPage /> },
          { path: 'catraca-virtual', element: <CatracaVirtualPage /> },
          { path: 'biometria', element: <BiometriaPage /> },
          { path: 'auditoria', element: <AuditoriaPage /> },
          { path: 'regras', element: <RegrasPage /> },
          { path: 'alunos', element: <AlunosPage /> },
          { path: 'alunos/:id', element: <AlunoPage /> },
          { path: 'cadastro', element: <CadastroPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <NaoEncontrada /> },
])

export default function App() {
  return (
    <SessaoProvider>
      <EmBreveProvider>
        <RouterProvider router={router} />
      </EmBreveProvider>
    </SessaoProvider>
  )
}
