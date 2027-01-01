import { CARDS, findProperty } from './board.js'
import { debtOf } from './rules.js'
import type { Action, GameState } from './schema.js'

/** Who is asking, worked out by the server from the device's key and never from the request body. */
export interface Viewer {
  playerId: string | null
  isHost: boolean
}

type Verdict = { ok: true; action: Action } | { ok: false; error: string }

const refuse = (error: string): Verdict => ({ ok: false, error })

/**
 * Decides whether someone in an online game may take an action.
 *
 * The rules engine checks that a move is legal; this checks that it is theirs to make. Where the
 * request carries a figure the table already knows (a price, a dice total), the table's own figure
 * replaces it, so a tampered request can't change what is paid.
 */
export function authorize(state: GameState, viewer: Viewer, action: Action): Verdict {
  const me = viewer.playerId
  const { pending, drawn } = state
  const allow: Verdict = { ok: true, action }
  const nameOf = (id: string) => state.players.find((p) => p.id === id)?.name ?? 'another player'
  const only = (id: string): Verdict => (id === me ? allow : refuse(`Only ${nameOf(id)} can do that.`))

  switch (action.type) {
    case 'start':
    case 'add-player':
    case 'remove-player':
    case 'reset':
      return viewer.isHost ? allow : refuse('Only the host can do that.')
    case 'skip-turn':
      if (!viewer.isHost) return refuse('Only the host can do that.')
      return action.playerId === me ? refuse('You can’t skip your own turn.') : allow
  }

  if (!me) return refuse('Pick your player first.')

  switch (action.type) {
    case 'roll':
      return action.playerId === me ? allow : refuse(`Only ${nameOf(action.playerId)} can roll for ${nameOf(action.playerId)}.`)

    case 'end-turn':
    case 'leave-jail':
    case 'bankrupt':
    case 'answer-offer':
      return only(action.playerId)

    case 'offer':
      return only(action.by)

    case 'transfer':
      if (action.from !== me) return refuse('You can only pay from your own account.')
      return debtOf(state, me) > 0 ? refuse('Settle what you owe first.') : allow

    case 'buy': {
      if (action.playerId !== me) return only(action.playerId)
      if (pending?.kind !== 'buy' || pending.playerId !== me || pending.propertyId !== action.propertyId)
        return refuse('You can only buy a property when you land on it.')
      return { ok: true, action: { ...action, price: findProperty(pending.propertyId)!.price } }
    }

    case 'rent':
      if (action.payerId !== me) return only(action.payerId)
      if (pending?.kind !== 'rent' || pending.playerId !== me || pending.propertyId !== action.propertyId) return refuse('You don’t owe rent there.')
      return { ok: true, action: { ...action, dice: pending.dice ?? undefined, byCard: pending.byCard } }

    case 'tax':
      if (action.playerId !== me) return only(action.playerId)
      return pending?.kind === 'tax' && pending.playerId === me && pending.tax === action.tax ? allow : refuse('You don’t owe that tax.')

    case 'draw':
      if (action.playerId !== me) return only(action.playerId)
      return pending?.kind === 'draw' && pending.playerId === me && pending.deck === action.deck
        ? allow
        : refuse('You can only draw a card when you land on that deck.')

    case 'settle-card':
      if (!drawn || drawn.settled) return allow // the rules engine explains this one
      if (drawn.playerId !== me) return only(drawn.playerId)
      return action.skip && !canWaiveCard(state) ? refuse('You have to do what the card says.') : allow

    case 'dismiss':
      if (pending?.kind === 'buy') return only(pending.playerId)
      if (pending?.kind === 'rent') {
        const owner = state.holdings[pending.propertyId]?.owner
        return owner === me ? allow : refuse(`Only ${nameOf(owner)} can let you off the rent.`)
      }
      return refuse('This one has to be settled.')

    case 'build':
    case 'sell-building':
    case 'mortgage':
    case 'unmortgage':
    case 'return-deed': {
      const holding = state.holdings[action.propertyId]
      return holding?.owner === me ? allow : refuse('You can only manage your own properties.')
    }

    case 'trade':
      return refuse('Make an offer instead, so the other player can agree to it.')

    case 'give-turn':
    case 'pass-go':
    case 'go-to-jail':
    case 'shuffle':
      return refuse('The dice take care of that in an online game.')
  }
}

/** A card that brings money in can be let go, which matters when another player can't pay their share. */
export function canWaiveCard({ drawn }: GameState) {
  if (!drawn || drawn.settled) return false
  const { type } = CARDS[drawn.deck][drawn.card].effect
  return type === 'collect-each' || type === 'receive'
}

/** Moves a player can take back on their own, because nobody else's money or luck was involved. */
const REVERSIBLE = new Set<Action['type']>(['buy', 'build', 'sell-building', 'mortgage', 'unmortgage', 'return-deed', 'dismiss', 'offer'])
export const isReversible = (action: Action) => REVERSIBLE.has(action.type)
