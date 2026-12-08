import { useId, useRef, useState, type ChangeEvent, type DragEvent } from 'react'

interface Props {
  rotulo: string
  /** Extensões aceitas, ex.: ['.csv']. Vazio = qualquer arquivo. */
  extensoes?: string[]
  /** Valor do atributo accept do seletor de arquivos. */
  aceita?: string
  aoEscolher(arquivo: File): void
  /** Nome do arquivo já escolhido (mostrado na área). */
  nomeArquivo?: string | null
  dica?: string
  desabilitado?: boolean
}

/**
 * Área de arrastar e soltar com botão "Escolher arquivo" (substitui o input file do navegador).
 * O input de verdade fica escondido só visualmente: recebe o Tab e abre o seletor com Enter/Espaço.
 */
const TAMANHO_MAXIMO = 10 * 1024 * 1024

export default function SoltarArquivo({ rotulo, extensoes = [], aceita, aoEscolher, nomeArquivo, dica, desabilitado = false }: Props) {
  const id = useId()
  const [arrastando, setArrastando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  // dragenter/dragleave disparam a cada filho: o contador evita o "pisca".
  const profundidade = useRef(0)

  function receber(arquivo: File | undefined) {
    if (!arquivo || desabilitado) return
    const nome = arquivo.name.toLowerCase()
    if (extensoes.length > 0 && !extensoes.some((ext) => nome.endsWith(ext.toLowerCase()))) {
      setAviso(`Esse arquivo não é ${extensoes.join(' ou ')}. Escolha outro.`)
      return
    }
    // Ler um arquivo enorme na memória trava a aba antes de qualquer validação.
    if (arquivo.size > TAMANHO_MAXIMO) {
      setAviso('Arquivo grande demais (máximo de 10 MB). Divida em partes.')
      return
    }
    setAviso(null)
    aoEscolher(arquivo)
  }

  function escolher(e: ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0]
    // Limpa o input: sem isso, escolher o mesmo arquivo de novo não dispara o evento.
    e.target.value = ''
    receber(arquivo)
  }

  function entrar(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    if (desabilitado) return
    profundidade.current += 1
    setArrastando(true)
  }

  function sair(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    profundidade.current = Math.max(0, profundidade.current - 1)
    if (profundidade.current === 0) setArrastando(false)
  }

  function soltar(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    profundidade.current = 0
    setArrastando(false)
    receber(e.dataTransfer.files[0])
  }

  const classes = ['soltar', arrastando && 'arrastando', nomeArquivo && 'com-arquivo', desabilitado && 'desabilitado']
    .filter(Boolean).join(' ')

  return (
    <div className="campo">
      <span id={`${id}-rotulo`} className="campo-rotulo">{rotulo}</span>
      <div
        className={classes}
        onDragEnter={entrar}
        onDragOver={(e) => {
          e.preventDefault()
          e.dataTransfer.dropEffect = desabilitado ? 'none' : 'copy'
        }}
        onDragLeave={sair}
        onDrop={soltar}
      >
        <svg className="soltar-icone" width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
          <path d="M11 6h12l8 8v20a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M23 6v8h8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path className="soltar-seta" d="M20 30V19m-4.5 4.5L20 19l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <p className="soltar-texto" aria-live="polite">
          {arrastando ? <strong>Solte o arquivo aqui</strong>
            : nomeArquivo ? <><span className="texto-suave">Arquivo escolhido:</span> <strong className="soltar-nome">{nomeArquivo}</strong></>
            : <>Arraste o arquivo para cá ou</>}
        </p>
        <input
          id={id}
          type="file"
          className="sr-only soltar-input"
          accept={aceita}
          disabled={desabilitado}
          aria-labelledby={`${id}-rotulo ${id}-botao`}
          aria-describedby={dica ? `${id}-dica` : undefined}
          onChange={escolher}
        />
        <label id={`${id}-botao`} htmlFor={id} className="botao secundario pequeno soltar-botao">
          {nomeArquivo ? 'Trocar arquivo' : 'Escolher arquivo'}
        </label>
      </div>
      {aviso && <span className="campo-erro" role="alert">{aviso}</span>}
      {dica && <span id={`${id}-dica`} className="campo-dica">{dica}</span>}
    </div>
  )
}
