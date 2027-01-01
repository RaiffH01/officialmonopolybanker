import type { CSSProperties, ReactNode } from 'react'
import { DECK_COLORS, DECK_NAMES, findProperty, PLAYER_COLORS, propertyColor, SPACES, TAXES, type Property, type Space } from '../../shared/board.js'
import { buildingLabel, money } from '../../shared/rules.js'
import type { GameState, Player } from '../../shared/schema.js'
import { cn } from '../lib/utils.js'
import { initial } from './pieces.js'

export type Hop = { playerId: string; ms: number }

function placeOf(index: number) {
  if (index <= 10) return { side: 'bottom', row: 11, column: 11 - index }
  if (index < 20) return { side: 'left', row: 21 - index, column: 1 }
  if (index <= 30) return { side: 'top', row: 1, column: index - 19 }
  return { side: 'right', row: index - 29, column: 11 }
}

/** Centre of a row or column as a percentage: corners are 1.6 squares wide. */
const centre = (line: number) => ((line === 1 ? 0.8 : line === 11 ? 11.4 : line + 0.1) / 12.2) * 100

function describe(property: Property, state: GameState) {
  const holding = state.holdings[property.id]
  const owner = holding && state.players.find((p) => p.id === holding.owner)
  if (!owner) return `${property.name}, for sale at ${money(property.price)}`
  return [
    `${property.name}, owned by ${owner.name}`,
    holding.mortgaged && 'mortgaged',
    holding.houses > 0 && buildingLabel(holding.houses).toLowerCase(),
  ]
    .filter(Boolean)
    .join(', ')
}

export function Board({
  state,
  onSelect,
  positions,
  activeId,
  hopping,
  className,
  children,
}: {
  state: GameState
  onSelect?: (propertyId: string) => void
  positions?: Record<string, number>
  activeId?: string
  hopping?: Hop | null
  className?: string
  children?: ReactNode
}) {
  const positionOf = (player: Player) => positions?.[player.id] ?? player.position
  const active = state.players.find((p) => p.id === activeId)
  const current = active && positionOf(active)
  return (
    <div className={cn('board', className)} aria-hidden={!onSelect || undefined}>
      <div className="board-grid">
        {SPACES.map((space, index) => {
          const { side, row, column } = placeOf(index)
          const style = { gridRow: row, gridColumn: column }
          const isCurrent = index === current || undefined
          if (space.kind !== 'property')
            return (
              <div key={index} className="board-space" data-current={isCurrent} style={style}>
                <PlainSpace space={space} />
              </div>
            )
          const property = findProperty(space.id)!
          const props = {
            className: cn('board-space', state.holdings[property.id]?.mortgaged && 'hatched'),
            'data-side': side,
            'data-current': isCurrent,
            style,
          }
          const content = <PropertySpace property={property} state={state} />
          return onSelect ? (
            <button key={index} type="button" aria-label={describe(property, state)} onClick={() => onSelect(property.id)} {...props}>
              {content}
            </button>
          ) : (
            <div key={index} {...props}>
              {content}
            </div>
          )
        })}
        <div className="board-centre">{children}</div>
      </div>
      {state.players.map((player) => {
        const position = positionOf(player)
        const here = state.players.filter((p) => positionOf(p) === position)
        return (
          <Token
            key={player.id}
            player={player}
            position={position}
            slot={here.indexOf(player)}
            of={here.length}
            active={player.id === activeId}
            hopMs={hopping?.playerId === player.id ? hopping.ms : undefined}
          />
        )
      })}
    </div>
  )
}

function Token({ player, position, slot, of, active, hopMs }: { player: Player; position: number; slot: number; of: number; active: boolean; hopMs?: number }) {
  const { side, row, column } = placeOf(position)
  // Tokens stand clear of the colour band, four to a row.
  const inset = position % 10 === 0 ? 0 : 5
  const insetX = side === 'left' ? inset : side === 'right' ? -inset : 0
  const insetY = side === 'top' ? inset : side === 'bottom' ? -inset : 0
  const rows = Math.ceil(of / 4)
  const inRow = Math.min(4, of - Math.floor(slot / 4) * 4)
  const x = ((slot % 4) - (inRow - 1) / 2) * Math.min(3, 7 / inRow) + insetX
  const y = (Math.floor(slot / 4) - (rows - 1) / 2) * 3.2 + insetY
  const style = {
    left: `calc(${centre(column)}% + ${x}cqw)`,
    top: `calc(${centre(row)}% + ${y}cqw)`,
    '--hop': hopMs ? `${hopMs}ms` : undefined,
  } as CSSProperties
  return (
    <div className="token" aria-hidden data-active={active || undefined} data-hopping={hopMs ? true : undefined} style={style}>
      <svg key={hopMs ? position : 'still'} viewBox="0 0 40 54" className="token-piece overflow-visible">
        <path
          d="M20 2a15 15 0 0 1 9.500 26.600L34 45a4 4 0 0 1-4 6H10a4 4 0 0 1-4-6l4.500-16.400A15 15 0 0 1 20 2Z"
          fill={PLAYER_COLORS[player.color]}
          stroke="#fff"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path d="M10.500 41h19" stroke="#fff" strokeOpacity=".65" strokeWidth="2.500" strokeLinecap="round" />
        <text x="20" y="24" textAnchor="middle" fill="#fff" fontSize="19" fontWeight="800">
          {initial(player.name)}
        </text>
      </svg>
    </div>
  )
}

function PlainSpace({ space }: { space: Exclude<Space, { kind: 'property' }> }) {
  if (space.kind === 'corner')
    return (
      <span className="board-label" style={{ fontSize: '1.9cqw' }}>
        <span style={space.label === 'GO' ? { fontSize: '4.6cqw', color: 'var(--plate-red)' } : undefined}>{space.label}</span>
      </span>
    )
  if (space.kind === 'tax')
    return (
      <span className="board-label">
        <span>{TAXES[space.tax].label}</span>
        <span>{money(TAXES[space.tax].amount)}</span>
      </span>
    )
  return (
    <span className="board-label">
      <span
        className="grid place-items-center rounded-full"
        style={{ width: '3cqw', height: '3cqw', fontSize: '2cqw', background: DECK_COLORS[space.deck] }}
      >
        {space.deck === 'chance' ? '?' : '£'}
      </span>
      <span>{DECK_NAMES[space.deck]}</span>
    </span>
  )
}

function PropertySpace({ property, state }: { property: Property; state: GameState }) {
  const holding = state.holdings[property.id]
  const owner = holding && state.players.find((p) => p.id === holding.owner)
  return (
    <>
      <span className="board-band" style={{ background: propertyColor(property) }}>
        {holding?.houses === 5 ? (
          <span className="board-house" data-hotel />
        ) : (
          Array.from({ length: holding?.houses ?? 0 }, (_, i) => <span key={i} className="board-house" />)
        )}
      </span>
      <span className="board-label">
        <span>{property.name}</span>
        {owner ? (
          <span className="board-owner" style={{ background: PLAYER_COLORS[owner.color] }}>
            {initial(owner.name)}
          </span>
        ) : (
          <span style={{ fontWeight: 500 }}>{money(property.price)}</span>
        )}
      </span>
    </>
  )
}
