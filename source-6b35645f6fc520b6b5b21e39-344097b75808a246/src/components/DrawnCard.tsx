import { CARDS, DECK_COLORS, DECK_NAMES, spaceName } from '../../shared/board.js'
import { canWaiveCard } from '../../shared/permissions.js'
import { countBuildings, money, moveTarget } from '../../shared/rules.js'
import type { GameState, Player } from '../../shared/schema.js'
import { controls, type Session } from '../lib/session.js'
import { cn } from '../lib/utils.js'
import { BankruptButton } from './Bankrupt.js'
import { Button } from './ui.js'

function settleLabel(state: GameState, player: Player) {
  const { effect } = CARDS[state.drawn!.deck][state.drawn!.card]
  const others = state.players.length - 1
  switch (effect.type) {
    case 'receive':
      return `Collect ${money(effect.amount)}`
    case 'pay':
      return `Pay ${money(effect.amount)}`
    case 'collect-each':
      return `Collect ${money(effect.amount * others)}`
    case 'pay-each':
      return `Pay out ${money(effect.amount * others)}`
    case 'repairs': {
      const { houses, hotels } = countBuildings(state, player.id)
      return `Pay ${money(houses * effect.perHouse + hotels * effect.perHotel)}`
    }
    case 'keep':
      return 'Keep this card'
    case 'jail':
      return `Send ${player.name} to jail`
    case 'move':
      return `Move to ${spaceName(moveTarget(player.position, effect))}`
  }
}

export function DrawnCard({ session, state, compact }: { session: Session; state: GameState; compact?: boolean }) {
  const { drawn } = state
  const player = drawn && state.players.find((p) => p.id === drawn.playerId)
  if (!drawn || !player) return null
  const card = CARDS[drawn.deck][drawn.card]
  const mine = controls(session, player.id)
  // Online, a card can only be let go when it brings money in and someone can't pay their share.
  const { effect } = card
  const stuck = effect.type === 'collect-each' && state.players.some((p) => p.id !== player.id && p.cash < effect.amount)
  const canSkip = session.seat ? stuck && canWaiveCard(state) : effect.type !== 'keep'

  return (
    <article key={drawn.seq} className={cn('plate card-turn overflow-hidden rounded-xl', drawn.settled && 'opacity-75')}>
      <p className="px-5 py-3 font-semibold text-plate-ink" style={{ background: DECK_COLORS[drawn.deck] }}>
        {DECK_NAMES[drawn.deck]} for {player.name}
      </p>
      <div className={cn('space-y-5 px-5 py-5', !compact && 'sm:px-8 sm:py-9')}>
        <p className={cn('leading-snug font-semibold text-balance', compact ? 'text-xl' : 'text-2xl sm:text-3xl')}>{card.text}</p>
        {drawn.settled ? (
          <p className="text-plate-mute">{session.seat ? 'Settled.' : 'Settled. Draw the next card when ready.'}</p>
        ) : !mine ? (
          <p className="text-plate-mute">Waiting for {player.name} to settle this.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button variant="ink" onClick={() => session.dispatch({ type: 'settle-card' })}>
              {settleLabel(state, player)}
            </Button>
            {canSkip && (
              <Button variant="plate" onClick={() => session.dispatch({ type: 'settle-card', skip: true })}>
                {session.seat ? 'Let everyone off' : 'Settle by hand'}
              </Button>
            )}
            <BankruptButton session={session} state={state} player={player} variant="plate" />
          </div>
        )}
      </div>
    </article>
  )
}
