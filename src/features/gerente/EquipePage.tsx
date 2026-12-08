import { useMemo, useState } from 'react'
import Carregando from '../../components/Carregando'
import Etiqueta from '../../components/Etiqueta'
import EstadoErro from '../../components/EstadoErro'
import { mensagemDeErro } from '../../lib/erros'
import { NOME_PERFIL } from '../../lib/perfil'
import { useCarregar } from '../../lib/useCarregar'
import { carregarEquipeComCarga, indisponibilizarPersonal, marcarDisponivel, type MembroEquipe } from './dados'
import { cargaPorPersonal } from './painel'

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

interface Pergunta {
  personal: MembroEquipe
  alunos: number
}

export default function EquipePage() {
  const dados = useCarregar(carregarEquipeComCarga, 'equipe')
  const [pergunta, setPergunta] = useState<Pergunta | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [mensagem, setMensagem] = useState<string | null>(null)

  const carga = useMemo(() => (dados.dados ? cargaPorPersonal(dados.dados.alunos) : new Map()), [dados.dados])

  if (dados.erro) return <EstadoErro titulo="Não deu para carregar a equipe" mensagem={dados.erro} aoTentar={dados.recarregar} />
  if (!dados.dados) return <Carregando texto="Carregando equipe…" />

  const personais = dados.dados.equipe.filter((u) => u.perfil === 'personal')
  const outros = dados.dados.equipe.filter((u) => u.perfil !== 'personal')
  const disponiveis = personais.filter((u) => u.ativo && u.disponivel)

  async function executar(acao: () => Promise<string>) {
    setErro(null)
    setMensagem(null)
    setOcupado(true)
    try {
      setMensagem(await acao())
      setPergunta(null)
      dados.recarregar()
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setOcupado(false)
    }
  }

  function alternar(u: MembroEquipe) {
    const alunos = carga.get(u.id)?.alunos ?? 0
    if (u.disponivel && alunos > 0) {
      setPergunta({ personal: u, alunos }) // decisão do gerente: perguntar o que fazer com a carteira
      return
    }
    void executar(async () => {
      if (u.disponivel) {
        await indisponibilizarPersonal(u.id, false)
        return `${u.nome} não recebe mais alunos novos.`
      }
      await marcarDisponivel(u.id)
      return `${u.nome} voltou a receber alunos novos.`
    })
  }

  return (
    <div className="pilha">
      <h1>Equipe</h1>
      <p className="texto-suave">
        Personal indisponível não recebe alunos novos no cadastro. {disponiveis.length} de {personais.filter((u) => u.ativo).length} disponíveis agora.
      </p>

      {erro && <p className="erro" role="alert">{erro}</p>}
      {mensagem && <p className="sucesso-texto" role="status">{mensagem}</p>}

      {pergunta && (
        <div className="cartao pilha pergunta" role="dialog" aria-labelledby="titulo-pergunta">
          <h2 id="titulo-pergunta">{pergunta.personal.nome} tem {pergunta.alunos} {pergunta.alunos === 1 ? 'aluno' : 'alunos'}</h2>
          <p>Ao ficar indisponível, o que fazer com {pergunta.alunos === 1 ? 'esse aluno' : 'esses alunos'}?</p>
          <div className="acoes">
            <button className="botao secundario" disabled={ocupado} onClick={() => void executar(async () => {
              await indisponibilizarPersonal(pergunta.personal.id, false)
              return `${pergunta.personal.nome} ficou indisponível e manteve a carteira.`
            })}>
              Manter os alunos (ex.: férias curtas)
            </button>
            <button className="botao primario" disabled={ocupado || disponiveis.length <= 1} onClick={() => void executar(async () => {
              const n = await indisponibilizarPersonal(pergunta.personal.id, true)
              return `${n} ${n === 1 ? 'aluno redistribuído' : 'alunos redistribuídos'} entre a equipe disponível.`
            })}>
              Redistribuir entre os disponíveis
            </button>
            <button className="botao fantasma" disabled={ocupado} onClick={() => setPergunta(null)}>Cancelar</button>
          </div>
          {disponiveis.length <= 1 && <p className="texto-suave lista-detalhe">Não há outro personal disponível para receber os alunos.</p>}
        </div>
      )}

      <section className="pilha" aria-labelledby="titulo-personais">
        <h2 id="titulo-personais">Personais</h2>
        <ul className="cartao lista">
          {personais.map((u) => {
            const c = carga.get(u.id)
            return (
              <li key={u.id} className="linha-equipe">
                <div>
                  <strong>{u.nome}</strong>{' '}
                  {!u.ativo ? <Etiqueta tom="neutro">desativado</Etiqueta>
                    : u.disponivel ? <Etiqueta tom="sucesso">disponível</Etiqueta>
                    : <Etiqueta tom="alerta">indisponível</Etiqueta>}
                  <div className="texto-suave lista-detalhe">
                    {plural(c?.alunos ?? 0, 'aluno ativo', 'alunos ativos')}
                    {c && c.vencidos > 0 && <> · {c.vencidos} com treino vencido</>}
                    {c && c.anamnesesAtrasadas > 0 && <> · {plural(c.anamnesesAtrasadas, 'anamnese atrasada', 'anamneses atrasadas')}</>}
                  </div>
                </div>
                {u.ativo && (
                  <button className="botao secundario" disabled={ocupado || pergunta !== null} onClick={() => alternar(u)}>
                    {u.disponivel ? 'Marcar indisponível' : 'Marcar disponível'}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      </section>

      <section className="pilha" aria-labelledby="titulo-outros">
        <h2 id="titulo-outros">Gerência e recepção</h2>
        <ul className="cartao lista">
          {outros.map((u) => (
            <li key={u.id}>
              <strong>{u.nome}</strong> <span className="texto-suave">· {NOME_PERFIL[u.perfil]}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
