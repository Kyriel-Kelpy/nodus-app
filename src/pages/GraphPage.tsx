import { useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { Link2, Minus, Network, Plus, RotateCcw } from 'lucide-react'
import { PageHeader } from '../components/common/PageHeader'
import { EmptyState } from '../components/common/EmptyState'
import { LoadingState } from '../components/common/LoadingState'
import { useShell } from '../hooks/useShell'
import { useLiveData } from '../hooks/useLiveData'
import { db } from '../services/database'
import type { CardRecord, CardRelationRecord, WorkspaceRecord } from '../types/models'
import { CARD_TYPE_META } from '../utils/cardTypes'

type GraphData = { cards: CardRecord[]; relations: CardRelationRecord[]; workspaces: WorkspaceRecord[] }
type Point = { x: number; y: number }

const WIDTH = 1200
const HEIGHT = 760
const NODE_RADIUS = 30
const TYPE_COLORS: Record<CardRecord['type'], string> = {
  note: 'var(--color-gold)',
  concept: 'var(--color-tone-sage)',
  person: 'var(--color-tone-rose)',
  place: 'var(--color-tone-sky)',
  event: 'var(--color-gold-strong)',
  resource: 'var(--color-tone-sage)',
}

function seedPosition(id: string, index: number, count: number): Point {
  let seed = 0
  for (let i = 0; i < id.length; i += 1) seed = (seed * 31 + id.charCodeAt(i)) >>> 0
  const angle = ((seed % 360) * Math.PI) / 180 + (index / Math.max(count, 1)) * Math.PI * 2
  const radius = 180 + (seed % 130)
  return { x: WIDTH / 2 + Math.cos(angle) * radius, y: HEIGHT / 2 + Math.sin(angle) * radius }
}

/** Layout force-directed simple, borné pour garder un temps de calcul raisonnable. */
function layoutNodes(cards: CardRecord[], relations: CardRelationRecord[]): Map<string, Point> {
  const points = new Map<string, Point>()
  const count = cards.length
  if (count === 0) return points

  if (count > 180) {
    const columns = Math.ceil(Math.sqrt(count * (WIDTH / HEIGHT)))
    const rows = Math.ceil(count / columns)
    cards.forEach((card, index) => {
      const column = index % columns
      const row = Math.floor(index / columns)
      points.set(card.id, {
        x: 90 + (column / Math.max(columns - 1, 1)) * (WIDTH - 180),
        y: 100 + (row / Math.max(rows - 1, 1)) * (HEIGHT - 200),
      })
    })
    return points
  }

  cards.forEach((card, index) => points.set(card.id, seedPosition(card.id, index, count)))
  const edges = relations.filter((relation) => points.has(relation.sourceCardId) && points.has(relation.targetCardId))
  const velocity = new Map(cards.map((card) => [card.id, { x: 0, y: 0 }]))

  for (let iteration = 0; iteration < 70; iteration += 1) {
    const forces = new Map(cards.map((card) => [card.id, { x: 0, y: 0 }]))
    for (let i = 0; i < cards.length; i += 1) {
      const first = cards[i]
      const a = points.get(first.id)!
      for (let j = i + 1; j < cards.length; j += 1) {
        const second = cards[j]
        const b = points.get(second.id)!
        let dx = a.x - b.x
        let dy = a.y - b.y
        const distanceSquared = Math.max(dx * dx + dy * dy, 20)
        const distance = Math.sqrt(distanceSquared)
        const repulsion = 5200 / distanceSquared
        dx = (dx / distance) * repulsion
        dy = (dy / distance) * repulsion
        const fa = forces.get(first.id)!
        const fb = forces.get(second.id)!
        fa.x += dx
        fa.y += dy
        fb.x -= dx
        fb.y -= dy
      }
    }

    for (const edge of edges) {
      const a = points.get(edge.sourceCardId)!
      const b = points.get(edge.targetCardId)!
      const dx = b.x - a.x
      const dy = b.y - a.y
      const distance = Math.max(Math.hypot(dx, dy), 1)
      const spring = (distance - 145) * 0.008
      const fx = (dx / distance) * spring
      const fy = (dy / distance) * spring
      forces.get(edge.sourceCardId)!.x += fx
      forces.get(edge.sourceCardId)!.y += fy
      forces.get(edge.targetCardId)!.x -= fx
      forces.get(edge.targetCardId)!.y -= fy
    }

    for (const card of cards) {
      const point = points.get(card.id)!
      const force = forces.get(card.id)!
      const speed = velocity.get(card.id)!
      force.x += (WIDTH / 2 - point.x) * 0.0015
      force.y += (HEIGHT / 2 - point.y) * 0.0015
      speed.x = (speed.x + force.x) * 0.72
      speed.y = (speed.y + force.y) * 0.72
      point.x = Math.max(80, Math.min(WIDTH - 80, point.x + speed.x))
      point.y = Math.max(90, Math.min(HEIGHT - 100, point.y + speed.y))
    }
  }
  return points
}

function titleLines(title: string): string[] {
  const words = title.trim().split(/\s+/)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (next.length > 19 && line) {
      lines.push(line)
      line = word
    } else line = next
    if (lines.length === 2) break
  }
  if (line && lines.length < 2) lines.push(line)
  if (lines.length === 2 && words.join(' ').length > lines.join(' ').length) {
    lines[1] = `${lines[1].slice(0, 16).trimEnd()}…`
  }
  return lines.length ? lines : ['Sans titre']
}

export default function GraphPage() {
  const { openCard, demoEnabled } = useShell()
  const query = useLiveData<GraphData>(
    () => Promise.all([db.cards.toArray(), db.relations.toArray(), db.workspaces.toArray()]).then(([cards, relations, workspaces]) => ({ cards, relations, workspaces })),
    [],
  )
  const svgRef = useRef<SVGSVGElement | null>(null)
  const panRef = useRef<{ pointerId: number; start: Point; origin: Point } | null>(null)
  const [offset, setOffset] = useState<Point>({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)

  const layout = useMemo(() => {
    const cards = [...(query.data?.cards ?? [])].sort((first, second) => first.title.localeCompare(second.title, 'fr'))
    const positions = layoutNodes(cards, query.data?.relations ?? [])
    const workspaceNames = new Map((query.data?.workspaces ?? []).map((workspace) => [workspace.id, workspace.name]))
    return cards.map((card) => ({ ...card, workspaceName: workspaceNames.get(card.workspaceId) ?? 'Espace inconnu', point: positions.get(card.id)! }))
  }, [query.data])
  const nodeById = useMemo(() => new Map(layout.map((node) => [node.id, node])), [layout])

  const zoomBy = (factor: number) => {
    const nextZoom = Math.max(0.45, Math.min(2.5, zoom * factor))
    const ratio = nextZoom / zoom
    setOffset({ x: WIDTH / 2 - (WIDTH / 2 - offset.x) * ratio, y: HEIGHT / 2 - (HEIGHT / 2 - offset.y) * ratio })
    setZoom(nextZoom)
  }
  const resetView = () => {
    setZoom(1)
    setOffset({ x: 0, y: 0 })
  }
  const getSvgPoint = (event: ReactPointerEvent<SVGSVGElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect()
    return { x: ((event.clientX - bounds.left) / bounds.width) * WIDTH, y: ((event.clientY - bounds.top) / bounds.height) * HEIGHT }
  }
  const handlePointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if ((event.target as Element).closest('[data-graph-node]')) return
    const point = getSvgPoint(event)
    panRef.current = { pointerId: event.pointerId, start: point, origin: offset }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const handlePointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (!panRef.current || panRef.current.pointerId !== event.pointerId) return
    const point = getSvgPoint(event)
    setOffset({ x: panRef.current.origin.x + point.x - panRef.current.start.x, y: panRef.current.origin.y + point.y - panRef.current.start.y })
  }
  const handlePointerUp = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (panRef.current?.pointerId === event.pointerId) panRef.current = null
  }

  return (
    <>
      <PageHeader title="Graphe des relations" description="Explorez les liens explicites entre vos cartes. La hiérarchie des espaces et des cartes n’est pas représentée ici." />
      {demoEnabled ? (
        <EmptyState icon={Network} title="Graphe indisponible en mode démonstration" description="Le graphe représente vos relations réelles enregistrées localement. Désactivez le mode démonstration pour l’explorer." />
      ) : query.isLoading ? (
        <LoadingState label="Chargement du graphe…" />
      ) : query.error ? (
        <EmptyState icon={Network} title="Impossible de charger le graphe" description={query.error.message} />
      ) : query.data?.cards.length === 0 ? (
        <EmptyState icon={Network} title="Votre graphe est encore vide" description="Créez des cartes, puis reliez-les depuis leurs fiches pour voir apparaître votre réseau de connaissances." />
      ) : (
        <section className="overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
            <div className="flex items-center gap-2 text-sm text-muted">
              <Link2 size={16} aria-hidden="true" />
              <span>{layout.length} cartes</span>
              <span aria-hidden="true">·</span>
              <span>{query.data?.relations.length ?? 0} relations</span>
            </div>
            <div className="flex items-center gap-1">
                <button type="button" aria-label="Zoom arrière" title="Zoom arrière" onClick={() => zoomBy(1 / 1.2)} className="grid size-9 place-items-center rounded-lg border border-line text-muted hover:bg-raised hover:text-ink"><Minus size={16} /></button>
                <span className="min-w-12 text-center text-xs tabular-nums text-muted">{Math.round(zoom * 100)}%</span>
                <button type="button" aria-label="Zoom avant" title="Zoom avant" onClick={() => zoomBy(1.2)} className="grid size-9 place-items-center rounded-lg border border-line text-muted hover:bg-raised hover:text-ink"><Plus size={16} /></button>
                <button type="button" aria-label="Recentrer le graphe" title="Recentrer" onClick={resetView} className="ml-1 grid size-9 place-items-center rounded-lg border border-line text-muted hover:bg-raised hover:text-ink"><RotateCcw size={16} /></button>
            </div>
          </div>
          <div className="relative bg-canvas/50">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
              role="group"
              aria-label="Graphe interactif des relations entre cartes. Faites glisser pour déplacer et utilisez la molette pour zoomer."
              className="nodus-graph w-full touch-none select-none"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onWheel={(event) => { event.preventDefault(); zoomBy(event.deltaY < 0 ? 1.08 : 1 / 1.08) }}
            >
              <defs>
                <marker id="nodus-graph-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--color-muted)" />
                </marker>
              </defs>
              <g transform={`translate(${offset.x} ${offset.y}) translate(${WIDTH / 2} ${HEIGHT / 2}) scale(${zoom}) translate(${-WIDTH / 2} ${-HEIGHT / 2})`}>
                {query.data?.relations.map((relation) => {
                  const source = nodeById.get(relation.sourceCardId)
                  const target = nodeById.get(relation.targetCardId)
                  if (!source || !target) return null
                  const dx = target.point.x - source.point.x
                  const dy = target.point.y - source.point.y
                  const distance = Math.max(Math.hypot(dx, dy), 1)
                  const unitX = dx / distance
                  const unitY = dy / distance
                  const midX = (source.point.x + target.point.x) / 2
                  const midY = (source.point.y + target.point.y) / 2
                  return (
                    <g key={relation.id} className="nodus-graph-edge">
                      <line x1={source.point.x + unitX * NODE_RADIUS} y1={source.point.y + unitY * NODE_RADIUS} x2={target.point.x - unitX * (NODE_RADIUS + 5)} y2={target.point.y - unitY * (NODE_RADIUS + 5)} stroke="var(--color-muted)" strokeOpacity="0.58" strokeWidth="1.8" markerEnd="url(#nodus-graph-arrow)" />
                      {relation.label && <text x={midX} y={midY - 7} textAnchor="middle" className="nodus-graph-edge-label">{relation.label}</text>}
                      <title>{`${source.title} → ${target.title}${relation.label ? ` : ${relation.label}` : ''}`}</title>
                    </g>
                  )
                })}
                {layout.map((node) => {
                  const lines = titleLines(node.title)
                  const typeLabel = CARD_TYPE_META[node.type].label
                  const color = node.color ? `var(--color-${node.color === 'gold' ? 'gold' : `tone-${node.color}`})` : TYPE_COLORS[node.type]
                  return (
                    <g
                      key={node.id}
                      data-graph-node
                      role="button"
                      tabIndex={0}
                      aria-label={`Ouvrir la carte ${node.title}, type ${typeLabel}, espace ${node.workspaceName}`}
                      transform={`translate(${node.point.x} ${node.point.y})`}
                      className="nodus-graph-node cursor-pointer outline-none"
                      onClick={() => openCard(node.id)}
                      onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openCard(node.id) } }}
                    >
                      <title>{`${node.title} · ${typeLabel} · ${node.workspaceName}`}</title>
                      <circle r={NODE_RADIUS} fill={color} fillOpacity="0.15" stroke={color} strokeWidth="2.5" />
                      <circle r="4" fill={color} />
                      <circle r={NODE_RADIUS + 4} fill="none" stroke="var(--color-gold)" strokeWidth="2" strokeOpacity="0" className="nodus-graph-focus" />
                      <text y="48" textAnchor="middle" className="nodus-graph-title">
                        {lines.map((line, index) => <tspan key={index} x="0" dy={index === 0 ? 0 : 16}>{line}</tspan>)}
                      </text>
                      <text y={48 + lines.length * 16 + 4} textAnchor="middle" className="nodus-graph-type">{typeLabel}</text>
                    </g>
                  )
                })}
              </g>
            </svg>
            <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-line bg-surface/90 px-3 py-2 text-xs text-faint backdrop-blur-sm">
              Glisser pour déplacer · Molette pour zoomer · Cliquer sur une carte pour l’ouvrir
            </div>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-line px-4 py-3 sm:px-5" aria-label="Légende des types de cartes">
            {(Object.keys(CARD_TYPE_META) as CardRecord['type'][]).map((type) => (
              <span key={type} className="flex items-center gap-2 text-xs text-muted">
                <span className="size-2.5 rounded-full" style={{ backgroundColor: TYPE_COLORS[type] }} />
                {CARD_TYPE_META[type].label}
              </span>
            ))}
          </div>
        </section>
      )}
    </>
  )
}
