import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import Anel from '../../components/Anel'
import { formatarHora } from '../../lib/datas'
import { celebrar } from '../../lib/efeitos'
import { mensagemDeErro } from '../../lib/erros'
import { supabase } from '../../lib/supabase'
import { useCarregar } from '../../lib/useCarregar'
import Camera, { type EstadoCamera } from './Camera'
import { useRostoAoVivo } from './useRostoAoVivo'

/**
 * Fases da catraca, como numa de verdade:
 * aguardando → (rosto reconhecido) liberado, com prazo → entrou (girou a tempo) ou expirou (não passou).
 * Só "entrou" grava a entrada, com o horário da passagem.
 */
type Fase =
  | { tipo: 'aguardando' }
  | { tipo: 'liberado'; liberacaoId: string; nome: string; codigo: string; prazoMs: number; ate: number; ultimaEntrada: string | null }
  | { tipo: 'entrou'; nome: string; codigo: string; dataHora: string }
  | { tipo: 'expirou'; nome: string }
  | { tipo: 'ja_entrou'; nome: string; codigo: string; dataHora: string }
  | { tipo: 'negado' }

interface RespostaIdentificar {
  reconhecido: boolean
  /** Entrou há menos de 2 min: o banco não libera de novo. */
  ja_entrou?: boolean
  nome?: string
  codigo?: string
  liberacao_id?: string
  prazo_segundos?: number
  ultima_entrada?: string | null
}

interface RespostaPassagem {
  passou: boolean
  motivo?: 'expirada' | 'substituida' | 'ja_usada'
  data_hora?: string
}

interface Passagem {
  id: string
  aluno_nome: string
  codigo: string
  reconhecido_em: string
  passagem_em: string | null
  situacao: 'entrou' | 'nao_passou' | 'tentou_de_novo' | 'aguardando'
}

/** Intervalo mínimo entre consultas ao banco com um rosto na frente da câmera. */
const ESPERA_ENTRE_CONSULTAS = 1500
/** Quanto tempo "entrou", "não passou" e "não reconhecido" ficam na tela. */
const TEMPO_AVISO = 3500

async function carregarPassagens(): Promise<Passagem[]> {
  const { data, error } = await supabase.rpc('listar_passagens', { p_limite: 12 })
  if (error) throw error
  return data as Passagem[]
}

/**
 * Catraca virtual (gerente, notebook com webcam). Reconhecer só libera; a entrada é gravada
 * quando a pessoa passa (botão ou barra de espaço, no lugar do giro da catraca).
 */
export default function CatracaVirtualPage() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const painelRef = useRef<HTMLDivElement>(null)
  const [camera, setCamera] = useState<EstadoCamera>('abrindo')
  const [ligada, setLigada] = useState(true)
  const [fase, setFase] = useState<Fase>({ tipo: 'aguardando' })
  const [agora, setAgora] = useState(() => Date.now())
  const [erro, setErro] = useState<string | null>(null)
  const [passando, setPassando] = useState(false)
  const passandoRef = useRef(false)
  const passagens = useCarregar(carregarPassagens, 'passagens')

  // Lê rostos só quando a catraca está livre: com alguém liberado, espera a passagem.
  const livre = fase.tipo === 'aguardando' || fase.tipo === 'negado'
  const leitura = useRostoAoVivo(videoRef, ligada && camera === 'pronta' && livre)
  const ultimaConsulta = useRef(0)
  const consultando = useRef(false)
  const recarregarPassagens = passagens.recarregar

  // Rosto no quadro → pergunta ao banco quem é (no máximo a cada 1,5 s).
  useEffect(() => {
    if (!leitura || consultando.current) return
    const instante = Date.now()
    if (instante - ultimaConsulta.current < ESPERA_ENTRE_CONSULTAS) return
    ultimaConsulta.current = instante
    consultando.current = true
    Promise.resolve(supabase.rpc('identificar_face', { p_vetor: leitura.vetor }))
      .then(({ data, error }) => {
        if (error) throw error
        const r = data as unknown as RespostaIdentificar
        setErro(null)
        if (r.reconhecido && r.ja_entrou) {
          setFase({ tipo: 'ja_entrou', nome: r.nome ?? '', codigo: r.codigo ?? '', dataHora: r.ultima_entrada ?? '' })
          return
        }
        if (!r.reconhecido || !r.liberacao_id) {
          setFase({ tipo: 'negado' })
          return
        }
        const prazoMs = (r.prazo_segundos ?? 20) * 1000
        const inicio = Date.now()
        setAgora(inicio)
        setFase({
          tipo: 'liberado', liberacaoId: r.liberacao_id, nome: r.nome ?? '', codigo: r.codigo ?? '',
          prazoMs, ate: inicio + prazoMs, ultimaEntrada: r.ultima_entrada ?? null,
        })
        recarregarPassagens()
      })
      .catch((e: unknown) => setErro(mensagemDeErro(e)))
      .finally(() => { consultando.current = false })
  }, [leitura, recarregarPassagens])

  // Contagem regressiva da liberação. Acabou o prazo sem passar → "não passou".
  useEffect(() => {
    if (fase.tipo !== 'liberado') return
    const t = setInterval(() => {
      const instante = Date.now()
      setAgora(instante)
      if (instante >= fase.ate) {
        setFase({ tipo: 'expirou', nome: fase.nome })
        recarregarPassagens()
      }
    }, 200)
    return () => clearInterval(t)
  }, [fase, recarregarPassagens])

  // Avisos passageiros voltam sozinhos para "aguardando".
  useEffect(() => {
    if (fase.tipo !== 'entrou' && fase.tipo !== 'expirou' && fase.tipo !== 'negado' && fase.tipo !== 'ja_entrou') return
    const t = setTimeout(() => setFase({ tipo: 'aguardando' }), TEMPO_AVISO)
    return () => clearTimeout(t)
  }, [fase])

  const passar = useCallback(async () => {
    // Ref, não state: Espaço e clique no mesmo instante enxergariam o mesmo `passando` antigo.
    if (fase.tipo !== 'liberado' || passandoRef.current) return
    passandoRef.current = true
    setPassando(true)
    try {
      const { data, error } = await supabase.rpc('confirmar_passagem', { p_liberacao_id: fase.liberacaoId })
      if (error) throw error
      const r = data as unknown as RespostaPassagem
      if (r.passou && r.data_hora) {
        setFase({ tipo: 'entrou', nome: fase.nome, codigo: fase.codigo, dataHora: r.data_hora })
        const caixa = painelRef.current?.getBoundingClientRect()
        if (caixa) celebrar(caixa.left + caixa.width / 2, caixa.top + caixa.height / 2, 28)
      } else if (r.motivo === 'expirada') {
        setFase({ tipo: 'expirou', nome: fase.nome })
      } else {
        setFase({ tipo: 'aguardando' })
      }
      recarregarPassagens()
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      passandoRef.current = false
      setPassando(false)
    }
  }, [fase, recarregarPassagens])

  // Barra de espaço = girar a catraca (atalho para a apresentação).
  useEffect(() => {
    if (fase.tipo !== 'liberado') return
    function tecla(e: KeyboardEvent) {
      if (e.code !== 'Space' || e.repeat) return
      e.preventDefault()
      void passar()
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [fase.tipo, passar])

  const tom = fase.tipo === 'entrou' || fase.tipo === 'liberado' ? 'sucesso'
    : fase.tipo === 'negado' ? 'perigo' : fase.tipo === 'expirou' ? 'alerta' : 'neutro'
  const restante = fase.tipo === 'liberado' ? Math.max(0, fase.ate - agora) : 0

  return (
    <div className="pilha catraca-virtual">
      <div className="titulo-pagina">
        <h1>Catraca virtual</h1>
      </div>
      <p className="aviso-sensivel">
        Demonstração: reconhece rostos cadastrados em <Link to="/biometria">Biometria</Link> e libera a catraca por alguns
        segundos. A entrada só é gravada quando a pessoa passa. Não detecta rosto vivo (uma foto engana), então não serve
        como segurança de verdade.
      </p>

      <div className="catraca-grade">
        <div className="pilha">
          <Camera videoRef={videoRef} aoMudar={setCamera} moldura={leitura?.caixa ?? null}
            tom={tom === 'alerta' ? 'neutro' : tom} />
          <div className="acoes">
            <button type="button" className="botao secundario" onClick={() => setLigada((v) => !v)} disabled={camera !== 'pronta'}>
              {ligada ? 'Pausar leitura' : 'Retomar leitura'}
            </button>
            <span className="texto-suave" aria-live="polite">
              {camera !== 'pronta' ? '' : !ligada ? 'Leitura pausada.'
                : fase.tipo === 'liberado' ? 'Esperando a passagem…'
                : leitura ? 'Rosto no quadro…' : 'Aguardando alguém na frente da câmera.'}
            </span>
          </div>
        </div>

        <div className="pilha">
          <div ref={painelRef} className={`catraca-resultado ${tom}`} role="status" aria-live="assertive">
            <PainelFase fase={fase} ligada={ligada} restante={restante} passando={passando} aoPassar={() => void passar()} />
          </div>
          {erro && <p className="erro" role="alert">{erro}</p>}

          <section className="cartao pilha" aria-labelledby="titulo-entradas">
            <h2 id="titulo-entradas">Últimas tentativas</h2>
            {passagens.dados && passagens.dados.length === 0 && <p className="texto-suave">Nenhuma ainda.</p>}
            {passagens.dados && passagens.dados.length > 0 && (
              <ul className="lista passagens">
                {passagens.dados.map((p) => (
                  <li key={p.id} className="entrada">
                    <span>
                      {p.aluno_nome} <span className="texto-suave">· cód. {p.codigo}</span>
                      <span className={`etiqueta ${SITUACAO[p.situacao].tom}`}>{SITUACAO[p.situacao].texto}</span>
                    </span>
                    <time className="texto-suave numero" dateTime={p.passagem_em ?? p.reconhecido_em}>
                      {formatarHora(p.passagem_em ?? p.reconhecido_em)}
                    </time>
                  </li>
                ))}
              </ul>
            )}
            <p className="texto-suave lista-detalhe">
              Só "entrou" conta como entrada (com o horário da passagem). As entradas aparecem na auditoria e contam
              para a conferência das justificativas.
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}

const SITUACAO: Record<Passagem['situacao'], { texto: string; tom: string }> = {
  entrou: { texto: 'entrou', tom: 'sucesso' },
  nao_passou: { texto: 'não passou', tom: 'alerta' },
  tentou_de_novo: { texto: 'tentou de novo', tom: 'neutro' },
  aguardando: { texto: 'liberado', tom: 'info' },
}

function PainelFase({ fase, ligada, restante, passando, aoPassar }: {
  fase: Fase; ligada: boolean; restante: number; passando: boolean; aoPassar(): void
}) {
  switch (fase.tipo) {
    case 'liberado': {
      const segundos = Math.ceil(restante / 1000)
      return (
        <>
          <Anel fracao={restante / fase.prazoMs} tom={segundos <= 5 ? 'alerta' : 'sucesso'} tamanho={88} espessura={7}>
            {segundos}
          </Anel>
          <strong>Liberado</strong>
          <span className="catraca-nome">{fase.nome}</span>
          <span className="texto-suave">
            cód. {fase.codigo}
            {fase.ultimaEntrada && <> · última entrada {formatarHora(fase.ultimaEntrada)}</>}
          </span>
          <button type="button" className="botao primario botao-passar" onClick={aoPassar} disabled={passando}>
            {passando ? 'Registrando…' : 'Passar pela catraca'}
          </button>
          <span className="texto-suave lista-detalhe">ou aperte a barra de espaço</span>
        </>
      )
    }
    case 'entrou':
      return (
        <>
          <span className="catraca-icone" aria-hidden="true">✓</span>
          <strong>Entrada registrada</strong>
          <span className="catraca-nome">{fase.nome}</span>
          <span className="texto-suave">cód. {fase.codigo} · às <span className="numero">{formatarHora(fase.dataHora)}</span></span>
        </>
      )
    case 'expirou':
      return (
        <>
          <span className="catraca-icone" aria-hidden="true">!</span>
          <strong>Não passou a tempo</strong>
          <span className="catraca-nome">{fase.nome}</span>
          <span className="texto-suave">A entrada não foi registrada. Coloque o rosto de novo.</span>
        </>
      )
    case 'ja_entrou':
      return (
        <>
          <span className="catraca-icone" aria-hidden="true">✓</span>
          <strong>Entrada já registrada</strong>
          <span className="catraca-nome">{fase.nome}</span>
          <span className="texto-suave">
            cód. {fase.codigo}{fase.dataHora && <> · entrou às <span className="numero">{formatarHora(fase.dataHora)}</span></>}
          </span>
        </>
      )
    case 'negado':
      return (
        <>
          <span className="catraca-icone" aria-hidden="true">✕</span>
          <strong>Rosto não reconhecido</strong>
          <span className="texto-suave">Procure a recepção.</span>
        </>
      )
    default:
      return (
        <>
          <span className="catraca-icone" aria-hidden="true">◎</span>
          <strong>{ligada ? 'Pronta' : 'Pausada'}</strong>
          <span className="texto-suave">{ligada ? 'Olhe para a câmera.' : 'Toque em “Retomar leitura” para voltar.'}</span>
        </>
      )
  }
}
