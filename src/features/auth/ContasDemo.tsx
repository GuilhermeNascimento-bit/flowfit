import { ordem } from '../../lib/efeitos'

// Contas do seed (só existem no banco local). Este módulo só é carregado com
// VITE_MODO_DEMO=true: sem a flag, o build nem inclui este arquivo no bundle.
const CONTAS_DEMO = [
  { email: 'gerente@demo.local', rotulo: 'Gerente' },
  { email: 'recepcao@demo.local', rotulo: 'Recepção' },
  { email: 'ana@demo.local', rotulo: 'Personal (Ana)' },
  { email: 'bruno@demo.local', rotulo: 'Personal (Bruno)' },
]
const SENHA_DEMO = 'senha123'

interface Props {
  desabilitado: boolean
  entrarCom(email: string, senha: string): void
}

export default function ContasDemo({ desabilitado, entrarCom }: Props) {
  return (
    <section className="demo" aria-labelledby="titulo-demo" style={ordem(3)}>
      <h2 id="titulo-demo">Contas de demonstração</h2>
      <ul className="contas-demo">
        {CONTAS_DEMO.map((c, i) => (
          <li key={c.email} style={ordem(i)}>
            <button type="button" className="conta-demo" disabled={desabilitado}
              onClick={() => entrarCom(c.email, SENHA_DEMO)}>
              <span className="conta-demo-perfil">{c.rotulo}</span>
              <span className="conta-demo-email">{c.email}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="texto-suave">Senha de todas: <code>{SENHA_DEMO}</code></p>
    </section>
  )
}
