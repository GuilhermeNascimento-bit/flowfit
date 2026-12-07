import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { celebrar } from '../../lib/efeitos'
import { mensagemDeErro } from '../../lib/erros'
import { supabase } from '../../lib/supabase'
import Camera, { type EstadoCamera } from './Camera'
import { useRostoAoVivo } from './useRostoAoVivo'

type Resultado =
  | { tipo: 'liberado'; nome: string; codigo: string; registrou: boolean; distancia: number; quando: Date }
  | { tipo: 'negado'; quando: Date }

interface RespostaIdentificar {
  reconhecido: boolean
  nome?: string
  codigo?: string
  registrou?: boolean
  distancia?: number
}

/** Intervalo mínimo entre consultas ao banco com um rosto na frente da câmera. */
const ESPERA_ENTRE_CONSULTAS = 1500
/** Quanto tempo o resultado fica na tela. */
const TEMPO_RESULTADO = 3500

/**
 * Catraca virtual (gerente, notebook com webcam). Reconheceu → grava o acesso na mesma tabela
 * da importação da catraca, e a regra 4 (justificativa contestada) passa a enxergar essa entrada.
 */
export default function CatracaVirtualPage() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const painelRef = useRef<HTMLDivElement>(null)
  const [camera, setCamera] = useState<EstadoCamera>('abrindo')
  const [ligada, setLigada] = useState(true)
  const [resultado, setResultado] = useState<Resultado | null>(null)
  const [historico, setHistorico] = useState<Resultado[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const leitura = useRostoAoVivo(videoRef, ligada && camera === 'pronta')
  const ultimaConsulta = useRef(0)
  const consultando = useRef(false)

  // Com um rosto no quadro, pergunta ao banco quem é (no máximo a cada 1,5 s).
  useEffect(() => {
    if (!leitura || consultando.current) return
    const agora = Date.now()
    if (agora - ultimaConsulta.current < ESPERA_ENTRE_CONSULTAS) return
    ultimaConsulta.current = agora
    consultando.current = true
    Promise.resolve(supabase.rpc('identificar_face', { p_vetor: leitura.vetor }))
      .then(({ data, error }) => {
        if (error) throw error
        const r = data as unknown as RespostaIdentificar
        const novo: Resultado = r.reconhecido
          ? { tipo: 'liberado', nome: r.nome ?? '', codigo: r.codigo ?? '', registrou: !!r.registrou, distancia: r.distancia ?? 0, quando: new Date() }
          : { tipo: 'negado', quando: new Date() }
        setErro(null)
        setResultado(novo)
        if (novo.tipo === 'liberado' && novo.registrou) {
          setHistorico((h) => [novo, ...h].slice(0, 8))
          const caixa = painelRef.current?.getBoundingClientRect()
          if (caixa) celebrar(caixa.left + caixa.width / 2, caixa.top + caixa.height / 2, 28)
        }
      })
      .catch((e: unknown) => setErro(mensagemDeErro(e)))
      .finally(() => { consultando.current = false })
  }, [leitura])

  // O resultado some sozinho depois de alguns segundos.
  useEffect(() => {
    if (!resultado) return
    const t = setTimeout(() => setResultado(null), TEMPO_RESULTADO)
    return () => clearTimeout(t)
  }, [resultado])

  const tom = resultado?.tipo === 'liberado' ? 'sucesso' : resultado?.tipo === 'negado' ? 'perigo' : 'neutro'

  return (
    <div className="pilha catraca-virtual">
      <div className="titulo-pagina">
        <h1>Catraca virtual</h1>
      </div>
      <p className="aviso-sensivel">
        Demonstração: reconhece rostos cadastrados em <Link to="/biometria">Biometria</Link> e registra a entrada
        como se fosse a catraca. Não detecta rosto vivo (uma foto engana), então não serve como segurança de verdade.
      </p>

      <div className="catraca-grade">
        <div className="pilha">
          <Camera videoRef={videoRef} aoMudar={setCamera} moldura={leitura?.caixa ?? null} tom={tom} />
          <div className="acoes">
            <button type="button" className="botao secundario" onClick={() => setLigada((v) => !v)} disabled={camera !== 'pronta'}>
              {ligada ? 'Pausar leitura' : 'Retomar leitura'}
            </button>
            <span className="texto-suave" aria-live="polite">
              {camera !== 'pronta' ? '' : !ligada ? 'Leitura pausada.' : leitura ? 'Rosto no quadro…' : 'Aguardando alguém na frente da câmera.'}
            </span>
          </div>
        </div>

        <div className="pilha">
          <div ref={painelRef} className={`catraca-resultado ${tom}`} role="status" aria-live="assertive">
            {resultado?.tipo === 'liberado' ? (
              <>
                <span className="catraca-icone" aria-hidden="true">✓</span>
                <strong>Acesso liberado</strong>
                <span className="catraca-nome">{resultado.nome}</span>
                <span className="texto-suave">
                  cód. {resultado.codigo} · {resultado.registrou ? 'entrada registrada' : 'já registrada há pouco'}
                </span>
              </>
            ) : resultado?.tipo === 'negado' ? (
              <>
                <span className="catraca-icone" aria-hidden="true">✕</span>
                <strong>Rosto não reconhecido</strong>
                <span className="texto-suave">Procure a recepção.</span>
              </>
            ) : (
              <>
                <span className="catraca-icone" aria-hidden="true">◎</span>
                <strong>{ligada ? 'Pronta' : 'Pausada'}</strong>
                <span className="texto-suave">{ligada ? 'Olhe para a câmera.' : 'Toque em “Retomar leitura” para voltar.'}</span>
              </>
            )}
          </div>
          {erro && <p className="erro" role="alert">{erro}</p>}

          <section className="cartao pilha" aria-labelledby="titulo-entradas">
            <h2 id="titulo-entradas">Entradas nesta sessão</h2>
            {historico.length === 0 ? (
              <p className="texto-suave">Nenhuma ainda.</p>
            ) : (
              <ul className="lista">
                {historico.map((h, i) => h.tipo === 'liberado' && (
                  <li key={i} className="entrada">
                    <span>{h.nome} <span className="texto-suave">· cód. {h.codigo}</span></span>
                    <time className="texto-suave numero">{h.quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</time>
                  </li>
                ))}
              </ul>
            )}
            <p className="texto-suave lista-detalhe">As entradas também aparecem na auditoria e contam para a conferência das justificativas.</p>
          </section>
        </div>
      </div>
    </div>
  )
}
