import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { mensagemDeErro } from '../../lib/erros'
import { useSessao } from './sessao'

// Contas do seed. Só aparecem com VITE_MODO_DEMO=true (apresentação).
const CONTAS_DEMO = [
  { email: 'gerente@demo.local', rotulo: 'Gerente' },
  { email: 'recepcao@demo.local', rotulo: 'Recepção' },
  { email: 'ana@demo.local', rotulo: 'Personal (Ana)' },
  { email: 'bruno@demo.local', rotulo: 'Personal (Bruno)' },
]
const SENHA_DEMO = 'senha123'
const MODO_DEMO = import.meta.env.VITE_MODO_DEMO === 'true'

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
      navigate(destino, { replace: true })
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setEnviando(false)
    }
  }

  function aoEnviar(e: FormEvent) {
    e.preventDefault()
    void fazerLogin(email, senha)
  }

  return (
    <main className="tela-centro">
      <div className="cartao login">
        <h1 className="marca">Flowfit</h1>
        <p className="texto-suave">Gestão da equipe de personal trainers</p>

        <form onSubmit={aoEnviar} className="pilha">
          <label className="campo">
            <span>E-mail</span>
            <input type="email" autoComplete="email" required value={email}
              onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="campo">
            <span>Senha</span>
            <input type="password" autoComplete="current-password" required value={senha}
              onChange={(e) => setSenha(e.target.value)} />
          </label>
          {erro && <p className="erro" role="alert">{erro}</p>}
          <button className="botao primario" disabled={enviando}>
            {enviando ? 'Entrando…' : 'Entrar'}
          </button>
        </form>

        {MODO_DEMO && (
          <section className="demo">
            <p className="texto-suave">Versão de demonstração. Entrar como:</p>
            <div className="grade-botoes">
              {CONTAS_DEMO.map((c) => (
                <button key={c.email} type="button" className="botao secundario" disabled={enviando}
                  onClick={() => void fazerLogin(c.email, SENHA_DEMO)}>
                  {c.rotulo}
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  )
}
