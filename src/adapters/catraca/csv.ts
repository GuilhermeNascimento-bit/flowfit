// Adaptador CSV da catraca. Colunas: codigo_aluno, data_hora (em qualquer ordem).
// Aceita separador ',' ou ';' e datas "2026-12-01 08:30", "2026-12-01T08:30:00-03:00" ou "01/12/2026 08:30".
import type { AdaptadorCatraca, LeituraCatraca, LinhaAcesso, LinhaIgnorada } from './tipos'

const ISO = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}(:?\d{2})?)?$/
const BR = /^(\d{2})\/(\d{2})\/(\d{4})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/

/** Normaliza para ISO. Retorna null se não reconhecer ou se a data não existir (ex.: 31/02). */
export function normalizarDataHora(valor: string): string | null {
  const v = valor.trim()
  if (ISO.test(v)) return dataExiste(v.slice(0, 10)) ? v.replace(' ', 'T') : null
  const m = v.match(BR)
  if (!m) return null
  const [, dia, mes, ano, hora, minuto, segundo = '00'] = m
  const data = `${ano}-${mes}-${dia}`
  return dataExiste(data) ? `${data}T${hora}:${minuto}:${segundo}` : null
}

function dataExiste(aaaaMmDd: string) {
  const d = new Date(`${aaaaMmDd}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === aaaaMmDd
}

/** Divide uma linha respeitando aspas simples de CSV ("a;b" vira um campo). */
function dividir(linha: string, sep: string): string[] {
  const campos: string[] = []
  let atual = ''
  let aspas = false
  for (let i = 0; i < linha.length; i++) {
    const ch = linha[i]
    if (ch === '"') {
      if (aspas && linha[i + 1] === '"') {
        atual += '"'
        i++
      } else aspas = !aspas
    } else if (ch === sep && !aspas) {
      campos.push(atual)
      atual = ''
    } else atual += ch
  }
  campos.push(atual)
  return campos.map((c) => c.trim())
}

export function lerCsvCatraca(texto: string): LeituraCatraca {
  // Remove o BOM que o Excel coloca no início do arquivo.
  const linhasTexto = texto.replace(/^\uFEFF/, '').split(/\r?\n/)
  const cabecalho = linhasTexto[0] ?? ''
  const sep = (cabecalho.match(/;/g)?.length ?? 0) > (cabecalho.match(/,/g)?.length ?? 0) ? ';' : ','
  const colunas = dividir(cabecalho, sep).map((c) => c.toLowerCase())
  const iCodigo = colunas.indexOf('codigo_aluno')
  const iData = colunas.indexOf('data_hora')
  if (iCodigo < 0 || iData < 0) {
    throw new Error('O arquivo precisa ter as colunas codigo_aluno e data_hora na primeira linha.')
  }

  const linhas: LinhaAcesso[] = []
  const ignoradas: LinhaIgnorada[] = []
  linhasTexto.slice(1).forEach((bruta, i) => {
    const numero = i + 2 // 1-based, contando o cabeçalho
    if (!bruta.trim()) return
    const campos = dividir(bruta, sep)
    const codigo = campos[iCodigo] ?? ''
    const dataBruta = campos[iData] ?? ''
    if (!codigo) return ignoradas.push({ linha: numero, motivo: 'sem código do aluno' })
    const data_hora = normalizarDataHora(dataBruta)
    if (!data_hora) return ignoradas.push({ linha: numero, motivo: `data/hora inválida: "${dataBruta}"` })
    linhas.push({ codigo_aluno: codigo, data_hora })
  })
  return { linhas, ignoradas }
}

export const adaptadorCsv: AdaptadorCatraca = { nome: 'Arquivo CSV', ler: lerCsvCatraca }
