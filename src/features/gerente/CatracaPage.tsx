import { useRef, useState } from 'react'
import { adaptadorCsv } from '../../adapters/catraca/csv'
import type { LeituraCatraca } from '../../adapters/catraca/tipos'
import SoltarArquivo from '../../components/SoltarArquivo'
import { mensagemDeErro } from '../../lib/erros'
import { importarAcessos, type ResumoImportacao } from './dados'

const LIMITE = 50_000

export default function CatracaPage() {
  const [arquivo, setArquivo] = useState<string | null>(null)
  const [leitura, setLeitura] = useState<LeituraCatraca | null>(null)
  const [resumo, setResumo] = useState<ResumoImportacao | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [importando, setImportando] = useState(false)
  // Escolheu outro arquivo antes do anterior terminar de ler: o resultado antigo é descartado.
  const escolha = useRef(0)

  // O SoltarArquivo já limpa o input (escolher o mesmo arquivo de novo funciona) e só chama com arquivo.
  async function escolher(f: File) {
    setErro(null)
    setResumo(null)
    setLeitura(null)
    setArquivo(f.name)
    const minha = ++escolha.current
    try {
      const texto = await f.text()
      if (minha !== escolha.current) return
      const r = adaptadorCsv.ler(texto)
      if (r.linhas.length > LIMITE) throw new Error(`Arquivo com ${r.linhas.length} linhas; o máximo é ${LIMITE}. Divida em partes.`)
      setLeitura(r)
    } catch (err) {
      if (minha !== escolha.current) return
      // Erros do adaptador já vêm em português e sem detalhe técnico.
      setErro(err instanceof Error ? err.message : mensagemDeErro(err))
    }
  }

  async function importar() {
    if (!leitura) return
    setErro(null)
    setImportando(true)
    try {
      setResumo(await importarAcessos(leitura.linhas))
    } catch (err) {
      setErro(mensagemDeErro(err))
    } finally {
      setImportando(false)
    }
  }

  return (
    <div className="pilha">
      <h1>Acessos da catraca</h1>
      <p className="texto-suave">
        Importe o arquivo exportado da catraca/sistema da academia. Os acessos são usados para conferir as justificativas
        de "não encontrei o aluno". Importar o mesmo arquivo de novo não duplica nada.
      </p>

      <div className="cartao pilha">
        <SoltarArquivo rotulo="Arquivo CSV" extensoes={['.csv']} aceita=".csv,text/csv"
          nomeArquivo={arquivo} desabilitado={importando} aoEscolher={(f) => void escolher(f)} />
        <p className="texto-suave lista-detalhe">
          Colunas: <code>codigo_aluno</code> (o código do EVO/Pacto) e <code>data_hora</code> (ex.: 01/12/2026 08:30).
          Separador vírgula ou ponto e vírgula.
        </p>
      </div>

      {erro && <p className="erro" role="alert">{erro}</p>}

      {leitura && !resumo && (
        <div className="cartao pilha">
          <strong>{arquivo}</strong>
          <p>{leitura.linhas.length} acessos prontos para importar.</p>
          {leitura.ignoradas.length > 0 && <LinhasIgnoradas leitura={leitura} />}
          <button className="botao primario" disabled={importando || leitura.linhas.length === 0} onClick={() => void importar()}>
            {importando ? 'Importando…' : `Importar ${leitura.linhas.length} acessos`}
          </button>
        </div>
      )}

      {resumo && leitura && (
        <div className="cartao pilha resultado sucesso" role="status">
          <strong>Importação concluída: {arquivo}</strong>
          <dl className="resumo-importacao">
            <div><dt>Importados</dt><dd>{resumo.importados}</dd></div>
            <div><dt>Já existiam (duplicados)</dt><dd>{resumo.duplicados}</dd></div>
            <div><dt>Sem aluno correspondente</dt><dd>{resumo.sem_aluno}</dd></div>
            <div><dt>Linhas inválidas</dt><dd>{resumo.invalidos + leitura.ignoradas.length}</dd></div>
          </dl>
          {resumo.sem_aluno > 0 && (
            <p className="texto-suave lista-detalhe">
              "Sem aluno correspondente" são códigos que não existem no Flowfit (aluno ainda não cadastrado aqui).
            </p>
          )}
          {leitura.ignoradas.length > 0 && <LinhasIgnoradas leitura={leitura} />}
        </div>
      )}
    </div>
  )
}

function LinhasIgnoradas({ leitura }: { leitura: LeituraCatraca }) {
  return (
    <details>
      <summary>{leitura.ignoradas.length} linha(s) do arquivo não puderam ser lidas</summary>
      <ul className="lista">
        {leitura.ignoradas.slice(0, 50).map((l) => (
          <li key={l.linha} className="lista-detalhe">Linha {l.linha}: {l.motivo}</li>
        ))}
      </ul>
    </details>
  )
}
