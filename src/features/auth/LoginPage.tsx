import { lazy, Suspense, useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import Anel from '../../components/Anel'
import type { Tom } from '../../components/Etiqueta'
import Carregando from '../../components/Carregando'
import Marca from '../../components/Marca'
import { ordem } from '../../lib/efeitos'
import { mensagemDeErro } from '../../lib/erros'
import { useSessao } from './sessao'

// Contas do seed só com VITE_MODO_DEMO=true (apresentação). A flag é trocada no build:
// sem ela, o import some e a senha demo não vai para o bundle de produção.
const ContasDemo = import.meta.env.VITE_MODO_DEMO === 'true' ? lazy(() => import('./ContasDemo')) : null

// O que o Flowfit garante, nos mesmos anéis que o personal e o gerente veem no dia a dia.
const GARANTIAS: { titulo: string; texto: string; tom: Tom; fracao: number; centro: string }[] = [
  { titulo: 'Anamnese no prazo', texto: 'Todo aluno novo chega com personal definido e 7 dias para a avaliação.', tom: 'sucesso', fracao: 0.3, centro: '7d' },
  { titulo: 'Treino nunca vence calado', texto: 'Personal, aluno e gerente são avisados antes do fim do ciclo.', tom: 'alerta', fracao: 0.93, centro: '58' },
  { titulo: 'Justificativa conferida', texto: '"Não encontrei o aluno" é cruzado com as entradas da catraca.', tom: 'perigo', fracao: 1, centro: '!' },
]

export default function LoginPage() {
  const { estado, entrar } = useSessao()
  const navigate = useNavigate()
  const location = useLocation()
  const destino = (location.state as { de?: string } | null)?.de ?? '/'

  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  if (estado.status === 'logado') return <Navigate to={destino} replace />

  async function fazerLogin(emailLogin: string, senhaLogin: string) {
    setErro(null)
    setEnviando(true)
    try {
      await entrar(emailLogin, senhaLogin)
      navigate(destino, { replace: true, viewTransition: true })
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setEnviando(false)
    }
  }

  function aoEnviar(e: FormEvent) {
    e.preventDefault()
    // Validação própria (sem a bolha nativa do navegador).
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErro('Informe um e-mail válido.')
    if (!senha) return setErro('Informe a senha.')
    void fazerLogin(email, senha)
  }

  return (
    <main className="tela-login">
      <section className="login-vitrine" aria-label="Sobre o Flowfit">
        <div style={ordem(0)}><Marca tamanho={40} /></div>
        <p className="vitrine-titulo" style={ordem(1)}>
          <span>A venda é só o começo.</span> <span>O cuidado com o aluno é o que faz ele ficar.</span>
        </p>
        <p className="vitrine-texto" style={ordem(2)}>
          O controle da equipe de personal trainers da academia, ao lado do sistema de matrícula.
        </p>
        <ul className="vitrine-garantias">
          {GARANTIAS.map((g, i) => (
            <li key={g.titulo} style={ordem(3 + i)}>
              <Anel fracao={g.fracao} tom={g.tom} tamanho={72} espessura={7}>{g.centro}</Anel>
              <div>
                <strong>{g.titulo}</strong>
                <span>{g.texto}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <div className="login">
        <h1 style={ordem(1)}>Entrar</h1>
        <p className="texto-suave login-sub" style={ordem(1)}>Use o e-mail cadastrado pela gerência da academia.</p>

        <form onSubmit={aoEnviar} noValidate className="pilha" style={ordem(2)}>
          <label className="campo">
            <span>E-mail</span>
            <input type="email" autoComplete="email" value={email} aria-invalid={erro === 'Informe um e-mail válido.'}
              onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="campo">
            <span>Senha</span>
            <input type="password" autoComplete="current-password" value={senha}
              onChange={(e) => setSenha(e.target.value)} />
          </label>
          {erro && <p className="erro" role="alert">{erro}</p>}
          <button className="botao primario" disabled={enviando}>
            {enviando ? <Carregando texto="Entrando…" compacto /> : 'Entrar'}
          </button>
        </form>

        {ContasDemo && (
          <Suspense fallback={null}>
            <ContasDemo desabilitado={enviando} entrarCom={(e, s) => void fazerLogin(e, s)} />
          </Suspense>
        )}
      </div>
    </main>
  )
}
