// Efeitos visuais. Tudo respeita "reduzir movimento" do sistema: nesse caso só aplica a mudança.
import type { CSSProperties } from 'react'
import { flushSync } from 'react-dom'

/** Posição na cascata de entrada: o CSS usa --i para atrasar cada item um pouco mais. */
export const ordem = (i: number, nome = '--i') => ({ [nome]: i }) as CSSProperties

export const semMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

type DocumentoComTransicao = Document & {
  startViewTransition?: (atualizar: () => void) => { ready: Promise<void> }
}

/**
 * Troca o tema com um círculo que se abre a partir do botão clicado.
 * Sem suporte a View Transitions (ou com movimento reduzido), só troca.
 */
export function trocarComCirculo(origem: HTMLElement | null, atualizar: () => void) {
  const doc = document as DocumentoComTransicao
  if (!doc.startViewTransition || semMovimento() || !origem) {
    atualizar()
    return
  }
  const r = origem.getBoundingClientRect()
  const x = r.left + r.width / 2
  const y = r.top + r.height / 2
  const raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  document.documentElement.dataset.transicao = 'tema'
  const t = doc.startViewTransition(() => flushSync(atualizar))
  void t.ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] },
      { duration: 650, easing: 'cubic-bezier(.7,0,.2,1)', pseudoElement: '::view-transition-new(root)' },
    ).finished.finally(() => delete document.documentElement.dataset.transicao)
  })
}

const CORES_ANILHA = ['--anilha-vermelha', '--anilha-azul', '--anilha-amarela', '--anilha-verde']

/**
 * Explosão de anilhas: discos coloridos saltam do ponto (x, y), giram e caem.
 * Para momentos de conclusão (anamnese concluída, treino salvo, avisos lidos).
 */
export function celebrar(x: number, y: number, quantidade = 22) {
  if (semMovimento()) return
  const estilo = getComputedStyle(document.documentElement)
  const camada = document.createElement('div')
  camada.className = 'celebracao'
  camada.setAttribute('aria-hidden', 'true')
  document.body.appendChild(camada)

  const animacoes = Array.from({ length: quantidade }, (_, i) => {
    const disco = document.createElement('span')
    const tamanho = 10 + Math.random() * 14
    disco.style.width = disco.style.height = `${tamanho}px`
    disco.style.left = `${x}px`
    disco.style.top = `${y}px`
    disco.style.borderColor = estilo.getPropertyValue(CORES_ANILHA[i % 4]!)
    camada.appendChild(disco)
    const angulo = Math.random() * Math.PI * 2
    const forca = 90 + Math.random() * 160
    const dx = Math.cos(angulo) * forca
    const dy = Math.sin(angulo) * forca - 120
    const giro = (Math.random() - 0.5) * 720
    return disco.animate(
      [
        { transform: 'translate(-50%, -50%) scale(.2) rotate(0deg)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1) rotate(${giro / 2}deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(calc(-50% + ${dx * 1.2}px), calc(-50% + ${dy + 260}px)) scale(.8) rotate(${giro}deg)`, opacity: 0 },
      ],
      { duration: 1100 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.4,1)' },
    ).finished
  })
  void Promise.allSettled(animacoes).then(() => camada.remove())
}

/** Celebra a partir do centro de um elemento (ex.: o botão que concluiu a ação). */
export function celebrarEm(el: Element | null) {
  if (!el) return
  const r = el.getBoundingClientRect()
  celebrar(r.left + r.width / 2, r.top + r.height / 2)
}

/**
 * Luz que segue o ponteiro: elementos com a classe .brilho recebem --mx/--my
 * (posição do ponteiro dentro deles). O CSS desenha o brilho. Um só ouvinte para a página toda.
 */
export function ligarBrilho() {
  if (semMovimento() || !matchMedia('(hover: hover)').matches) return
  document.addEventListener('pointermove', (e) => {
    const alvo = (e.target as Element | null)?.closest?.<HTMLElement>('.brilho')
    if (!alvo) return
    const r = alvo.getBoundingClientRect()
    alvo.style.setProperty('--mx', `${e.clientX - r.left}px`)
    alvo.style.setProperty('--my', `${e.clientY - r.top}px`)
  }, { passive: true })
}

// Transições de tela (padrões da skill react-view-transitions) -----------------------------

export type DirecaoNavegacao = 'frente' | 'tras' | 'lado'

/**
 * Marca o tipo da próxima navegação para o CSS escolher a animação:
 * frente = entrar num detalhe (lista → ficha), tras = voltar, lado = trocar de aba na lateral.
 * Fica no <html> só enquanto a transição roda.
 */
export function marcarNavegacao(direcao: DirecaoNavegacao) {
  const html = document.documentElement
  html.dataset.nav = direcao
  window.clearTimeout(Number(html.dataset.navTimer))
  html.dataset.navTimer = String(window.setTimeout(() => {
    delete html.dataset.nav
    delete html.dataset.navTimer
  }, 900))
}

/**
 * Elemento compartilhado lista → ficha: dá o nome da transição só ao item clicado
 * (um aluno pode aparecer em dois grupos do painel, e nome repetido aborta a transição).
 * Na ficha, o anel e o nome do aluno têm os mesmos nomes fixos.
 */
export function abrirAluno(link: HTMLElement) {
  marcarNavegacao('frente')
  const anel = link.querySelector<HTMLElement>('.anel')
  const nome = link.querySelector<HTMLElement>('.linha-aluno-nome')
  if (anel) anel.style.viewTransitionName = 'aluno-anel'
  if (nome) nome.style.viewTransitionName = 'aluno-nome'
}
