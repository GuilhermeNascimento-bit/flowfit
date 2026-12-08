import { useId, useMemo, useState } from 'react'
import Carregando from '../../components/Carregando'
import EstadoErro from '../../components/EstadoErro'
import { Avatar, Badge, BarraProgresso, BlocoEmBreve, Botao, Card, Icone, useEmBreve } from '../../components/pulso'
import { descreverQuando } from '../../lib/datas'
import { useCarregar } from '../../lib/useCarregar'
import { primeiroNome } from '../aluno/textos'
import { useUsuario } from '../auth/sessao'
import { buscarAlunos, filaRecepcao, type AlunoRecepcao, type ItemFila } from '../recepcao/fila'
import { carregarInicioRecepcao } from '../recepcao/inicio'
import { saudacao } from './textos'

const MAX_ACHADOS = 6

/** Tela inicial da recepção: docs/flowfit-referencia/recepcao-desktop.html. */
export default function InicioRecepcao() {
  const usuario = useUsuario()
  const dados = useCarregar(carregarInicioRecepcao, 'inicio-recepcao')
  const [busca, setBusca] = useState('')
  const avisar = useEmBreve()

  const fila = useMemo(() => (dados.dados ? filaRecepcao(dados.dados.alunos) : []), [dados.dados])
  const achados = useMemo(() => (dados.dados ? buscarAlunos(dados.dados.alunos, busca) : []), [dados.dados, busca])

  if (dados.erro) return <EstadoErro titulo="Não deu para carregar o início" mensagem={dados.erro} aoTentar={dados.recarregar} />

  const semPersonal = dados.dados?.alunos.filter((a) => !a.personalId) ?? []
  const personais = dados.dados?.personais ?? []
  const sugerido = personais[0]
  const maiorCarga = Math.max(1, ...personais.map((p) => p.alunos))

  return (
    <div className="p-tela p-tela-pc">
      <div className="p-recepcao-topo">
        <Busca valor={busca} aoMudar={setBusca} />
        <Botao tamanho="alto" icone="cadastro" para="/cadastro">Novo aluno</Botao>
      </div>

      {busca.trim() && (
        <Card as="section" tamanho="secao" className="p-resultados" aria-label="Resultado da busca" aria-live="polite">
          {achados.length === 0
            ? <span className="p-item-detalhe-pc">Ninguém com “{busca.trim()}”. Confira o nome, o código ou o telefone.</span>
            : (
              <ul className="p-lista">
                {achados.slice(0, MAX_ACHADOS).map((a) => (
                  <li key={a.id} className="p-linha-pc">
                    <Avatar nome={a.nome} tamanho={40} />
                    <span className="p-linha-corpo">
                      <span className="p-item-nome-pc">{a.nome}</span>
                      <span className="p-item-detalhe-pc">
                        Código {a.codigo} · {a.personalNome ?? 'sem personal'}{a.telefone ? ` · ${a.telefone}` : ''}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          {achados.length > MAX_ACHADOS && (
            <span className="p-item-detalhe-pc">E mais {achados.length - MAX_ACHADOS}. Digite mais do nome para filtrar.</span>
          )}
        </Card>
      )}

      <h1 className="p-titulo-tela-pc">{saudacao()}, {primeiroNome(usuario.nome)}</h1>

      <div className="p-kpis p-kpis-3">
        <Card tamanho="kpi-pc">
          <span className="p-kpi-rotulo-pc">Alunos sem personal</span>
          <span className="p-kpi-numero-pc">{dados.dados ? semPersonal.length : '–'}</span>
          <span className="p-kpi-detalhe-pc">Aguardando um personal disponível</span>
        </Card>
        <BlocoEmBreve rotulo="Anamneses hoje">
          <Card tamanho="kpi-pc">
            <span className="p-kpi-rotulo-pc">Anamneses hoje</span>
            <span className="p-kpi-numero-pc">–</span>
            <span className="p-kpi-detalhe-pc">Agenda de anamneses</span>
          </Card>
        </BlocoEmBreve>
        <BlocoEmBreve rotulo="Personais externos agora">
          <Card tamanho="kpi-pc">
            <span className="p-kpi-rotulo-pc">Personais externos agora</span>
            <span className="p-kpi-numero-pc">–</span>
            <span className="p-kpi-detalhe-pc">Entrada pelo QR Code</span>
          </Card>
        </BlocoEmBreve>
      </div>

      <div className="p-recepcao-colunas">
        <Card as="section" tamanho="secao" className="p-fila" aria-labelledby="titulo-fila">
          <div className="p-secao-cabeca">
            <h2 id="titulo-fila" className="p-titulo-secao">Fila de pendências</h2>
            {dados.dados && <span className="p-item-detalhe-pc">{fila.length} {fila.length === 1 ? 'item' : 'itens'}</span>}
          </div>
          {!dados.dados && <Carregando texto="Carregando fila…" />}
          {dados.dados && fila.length === 0 && (
            <p className="p-item-detalhe-pc p-linha-vazia">Nada pendente no balcão agora.</p>
          )}
          {fila.length > 0 && (
            <ul className="p-lista">
              {fila.map((item) => (
                <li key={`${item.tipo}-${item.aluno.id}`} className="p-linha-pc p-linha-fila">
                  <Avatar nome={item.aluno.nome} tamanho={40} />
                  <span className="p-linha-corpo">
                    <span className="p-item-nome-pc">{item.aluno.nome}</span>
                    <span className="p-item-detalhe-pc">{detalheFila(item)}</span>
                  </span>
                  <AcaoFila item={item} aoEmBreve={avisar} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="p-recepcao-lado">
          {/* Atribuição manual pela recepção ainda não existe (hoje ela é automática no cadastro). */}
          <BlocoEmBreve rotulo="Atribuir personal">
            <Card as="section" tamanho="secao">
              <span className="p-titulo-secao">Atribuir personal</span>
              <span className="p-item-detalhe-pc">
                {semPersonal[0] ? `${semPersonal[0].nome} · ` : ''}sugestão pela distribuição justa
              </span>
              {personais.length === 0 && <span className="p-item-detalhe-pc">Nenhum personal disponível agora.</span>}
              {personais.slice(0, 3).map((p) => (
                <div key={p.id} className={p === sugerido ? 'p-opcao p-opcao-escolhida' : 'p-opcao'}>
                  <Avatar nome={p.nome} tamanho={36} />
                  <div className="p-opcao-corpo">
                    <div className="p-opcao-nome">
                      <span className="p-item-nome">{p.nome}</span>
                      {p === sugerido && <Badge tom="accent" tamanho="pequeno">Sugerido</Badge>}
                    </div>
                    <BarraProgresso fracao={p.alunos / maiorCarga} espessura={6} tom="grafite" />
                  </div>
                  <span className="p-opcao-numero">{p.alunos} {p.alunos === 1 ? 'aluno' : 'alunos'}</span>
                </div>
              ))}
              <Botao tamanho="bloco-pc">{sugerido ? `Confirmar ${primeiroNome(sugerido.nome)}` : 'Confirmar'}</Botao>
            </Card>
          </BlocoEmBreve>

          <BlocoEmBreve rotulo="Personal externo">
            <Card as="section" tom="grafite" tamanho="secao" linha className="p-externo">
              <span className="p-externo-icone"><Icone nome="qr" tamanho={40} /></span>
              <span className="p-linha-corpo">
                <span className="p-externo-titulo">Personal externo</span>
                <span className="p-sub-escuro">Leia o QR Code para registrar a entrada</span>
              </span>
              <Botao tamanho="medio">Ler QR</Botao>
            </Card>
          </BlocoEmBreve>
        </div>
      </div>
    </div>
  )
}

function detalheFila(item: ItemFila) {
  if (item.tipo === 'sem_personal') return `Cadastrado ${descreverQuando(item.aluno.criadoEm)} · sem personal`
  return item.aluno.ultimoAcesso ? `Não vem há ${item.dias} dias` : `Nenhuma entrada em ${item.dias} dias`
}

/** Ação da linha: "Atribuir" (em breve) para sem personal; "Ligar" (tel:) para quem sumiu. */
function AcaoFila({ item, aoEmBreve }: { item: ItemFila; aoEmBreve: (rotulo?: string) => void }) {
  if (item.tipo === 'sem_personal') {
    return (
      <Botao tamanho="linha" aria-label={`Atribuir personal a ${item.aluno.nome} (em breve)`}
        onClick={() => aoEmBreve('Atribuir personal')}>
        Atribuir
      </Botao>
    )
  }
  return <Ligar aluno={item.aluno} />
}

function Ligar({ aluno }: { aluno: AlunoRecepcao }) {
  const classe = 'p-botao p-botao-secundario p-botao-linha'
  if (!aluno.telefone) {
    return <button type="button" className={classe} disabled title="Sem telefone no cadastro">Ligar</button>
  }
  return (
    <a className={classe} href={`tel:${aluno.telefone.replace(/[^\d+]/g, '')}`} aria-label={`Ligar para ${aluno.nome}`}>
      Ligar
    </a>
  )
}

function Busca({ valor, aoMudar }: { valor: string; aoMudar: (v: string) => void }) {
  const id = useId()
  return (
    <label className="p-busca" htmlFor={id}>
      <Icone nome="busca" tamanho={20} />
      <input id={id} className="p-busca-campo" value={valor} onChange={(e) => aoMudar(e.target.value)}
        placeholder="Buscar aluno por nome, código ou telefone" aria-label="Buscar aluno" autoComplete="off" />
    </label>
  )
}
