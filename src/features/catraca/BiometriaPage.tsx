import { useMemo, useRef, useState } from 'react'
import Carregando from '../../components/Carregando'
import { formatarData } from '../../lib/datas'
import { celebrarEm, ordem } from '../../lib/efeitos'
import { mensagemDeErro } from '../../lib/erros'
import { supabase } from '../../lib/supabase'
import { useCarregar } from '../../lib/useCarregar'
import { iniciais } from '../aluno/textos'
import { TERMO_BIOMETRIA } from '../recepcao/termos'
import Camera, { type EstadoCamera } from './Camera'
import { lerRosto } from './rosto'
import { useRostoAoVivo } from './useRostoAoVivo'
import { mediaVetores } from './vetor'

interface AlunoBio {
  id: string
  nome: string
  codigo: string
  rostoEm: string | null
}

async function carregar(): Promise<AlunoBio[]> {
  const [alunos, faces] = await Promise.all([
    supabase.from('aluno').select('id, nome, codigo_externo').eq('status', 'ativo').order('nome'),
    supabase.rpc('listar_faces'),
  ])
  if (alunos.error) throw alunos.error
  if (faces.error) throw faces.error
  const quando = new Map(faces.data.map((f) => [f.aluno_id, f.consentimento_em]))
  return alunos.data.map((a) => ({ id: a.id, nome: a.nome, codigo: a.codigo_externo, rostoEm: quando.get(a.id) ?? null }))
}

/** Recepção e gerente: cadastrar ou apagar o rosto do aluno, com consentimento específico. */
export default function BiometriaPage() {
  const lista = useCarregar(carregar, 'biometria')
  const [busca, setBusca] = useState('')
  const [escolhidoId, setEscolhidoId] = useState<string | null>(null)

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return (lista.dados ?? []).filter((a) => !termo || a.nome.toLowerCase().includes(termo) || a.codigo.includes(termo))
  }, [lista.dados, busca])
  const escolhido = lista.dados?.find((a) => a.id === escolhidoId) ?? null
  const comRosto = lista.dados?.filter((a) => a.rostoEm).length ?? 0

  return (
    <div className="pilha">
      <div className="titulo-pagina">
        <h1>Biometria facial</h1>
        {lista.dados && <span className="titulo-contagem numero">{comRosto} de {lista.dados.length}</span>}
      </div>
      <p className="aviso-sensivel">
        Demonstração para a catraca virtual. Guardamos só um código numérico do rosto, nunca a foto.
        É opcional e precisa do consentimento do aluno.
      </p>

      {lista.erro && <p className="erro" role="alert">{lista.erro}</p>}
      {lista.carregando && !lista.dados && <Carregando texto="Carregando alunos…" />}

      {lista.dados && (
        <div className="biometria">
          <section className="pilha" aria-label="Alunos">
            <input className="busca" type="search" placeholder="Buscar por nome ou código" aria-label="Buscar aluno"
              value={busca} onChange={(e) => setBusca(e.target.value)} />
            <ul className="linhas-alunos">
              {filtrados.map((a, i) => (
                <li key={a.id} style={ordem(i)}>
                  <button type="button" className="linha-aluno linha-bio" aria-pressed={a.id === escolhidoId}
                    onClick={() => setEscolhidoId(a.id)}>
                    <span className="avatar-bio" aria-hidden="true">{iniciais(a.nome)}</span>
                    <span className="linha-aluno-corpo">
                      <span className="linha-aluno-nome">{a.nome}</span>
                      <span className="texto-suave">cód. {a.codigo}</span>
                    </span>
                    {a.rostoEm
                      ? <span className="etiqueta sucesso">rosto cadastrado</span>
                      : <span className="etiqueta neutro">sem rosto</span>}
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {escolhido ? (
            <PainelRosto key={escolhido.id} aluno={escolhido} aoMudar={lista.recarregar} />
          ) : (
            <div className="cartao vazio">Escolha um aluno para cadastrar o rosto.</div>
          )}
        </div>
      )}
    </div>
  )
}

function PainelRosto({ aluno, aoMudar }: { aluno: AlunoBio; aoMudar(): void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [aceitou, setAceitou] = useState(false)
  const [camera, setCamera] = useState<EstadoCamera>('abrindo')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [mensagem, setMensagem] = useState<string | null>(null)
  const [confirmarApagar, setConfirmarApagar] = useState(false)
  const leitura = useRostoAoVivo(videoRef, aceitou && camera === 'pronta' && !ocupado)

  // Três leituras seguidas viram uma média: cadastro mais estável do que uma foto só.
  async function capturar(botao: HTMLElement) {
    const video = videoRef.current
    if (!video) return
    setErro(null)
    setMensagem(null)
    setOcupado(true)
    try {
      const leituras: number[][] = []
      for (let tentativa = 0; tentativa < 12 && leituras.length < 3; tentativa++) {
        const l = await lerRosto(video)
        if (l) leituras.push(l.vetor)
        await new Promise((r) => setTimeout(r, 120))
      }
      if (leituras.length < 3) {
        setErro('Não encontrei um rosto. Peça para o aluno olhar para a câmera, com o rosto bem iluminado.')
        return
      }
      const { error } = await supabase.rpc('cadastrar_face', {
        p_aluno_id: aluno.id, p_vetor: mediaVetores(leituras), p_consentimento_versao: TERMO_BIOMETRIA.versao,
        p_aceitou: aceitou, // o servidor confere o aceite e a versão vigente do termo
      })
      if (error) throw error
      setMensagem(`Rosto de ${aluno.nome} cadastrado. Já dá para testar na catraca virtual.`)
      celebrarEm(botao)
      aoMudar()
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setOcupado(false)
    }
  }

  async function apagar() {
    setErro(null)
    setOcupado(true)
    try {
      const { error } = await supabase.rpc('remover_face', { p_aluno_id: aluno.id })
      if (error) throw error
      setMensagem('Rosto apagado. O código do rosto foi excluído de vez.')
      setConfirmarApagar(false)
      aoMudar()
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setOcupado(false)
    }
  }

  return (
    <section className="cartao pilha painel-rosto" aria-labelledby="titulo-rosto">
      <div className="secao-topo">
        <h2 id="titulo-rosto">{aluno.nome}</h2>
        {aluno.rostoEm && <span className="texto-suave">cadastrado em {formatarData(aluno.rostoEm)}</span>}
      </div>

      {!aceitou ? (
        <div className="pilha">
          <h3>Consentimento para biometria</h3>
          <p className="termo">{TERMO_BIOMETRIA.texto}</p>
          <label className="opcao">
            <input type="checkbox" checked={aceitou} onChange={(e) => setAceitou(e.target.checked)} />
            <span>O aluno leu e autorizou o uso do rosto ({TERMO_BIOMETRIA.versao})</span>
          </label>
        </div>
      ) : (
        <>
          <Camera videoRef={videoRef} aoMudar={setCamera} moldura={leitura?.caixa ?? null} tom={leitura ? 'sucesso' : 'neutro'} />
          <p className="texto-suave lista-detalhe" aria-live="polite">
            {camera !== 'pronta' ? '' : leitura ? 'Rosto encontrado. Pode capturar.' : 'Procurando um rosto…'}
          </p>
          <button type="button" className="botao primario" disabled={camera !== 'pronta' || ocupado}
            onClick={(e) => void capturar(e.currentTarget)}>
            {ocupado ? 'Capturando…' : aluno.rostoEm ? 'Capturar de novo' : 'Capturar rosto'}
          </button>
        </>
      )}

      {erro && <p className="erro" role="alert">{erro}</p>}
      {mensagem && <p className="sucesso-texto" role="status">{mensagem}</p>}

      {aluno.rostoEm && (
        <div className="acoes">
          {confirmarApagar ? (
            <>
              <button type="button" className="botao perigo" disabled={ocupado} onClick={() => void apagar()}>Confirmar: apagar rosto</button>
              <button type="button" className="botao fantasma" onClick={() => setConfirmarApagar(false)}>Cancelar</button>
            </>
          ) : (
            <button type="button" className="botao fantasma" onClick={() => setConfirmarApagar(true)}>Apagar rosto (aluno revogou)</button>
          )}
        </div>
      )}
    </section>
  )
}
