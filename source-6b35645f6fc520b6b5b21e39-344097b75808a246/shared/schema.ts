import { z } from 'zod'
import { CARDS, keepCardIndex, findProperty, MAX_PLAYERS, PLAYER_COLORS, SPACES } from './board.js'

const id = z.string().min(1).max(40)
const count = z.number().int().min(0)
const deck = z.enum(['chance', 'chest'])
const tax = z.enum(['income', 'super'])
const amount = z.number().int().min(1).max(1e7)
const price = z.number().int().min(0).max(1e7)
const playerName = z.string().trim().min(1, 'Type a name first.').max(14)
const startingCash = z.number().int().min(0).max(1e6)
const position = z.number().int().min(0).max(SPACES.length - 1)
const die = z.number().int().min(1).max(6)
const diceTotal = z.number().int().min(2).max(12)

const player = z.object({
  id,
  name: playerName,
  cash: count.max(1e9),
  color: count.max(PLAYER_COLORS.length - 1),
  position,
  jailed: z.boolean(),
  failedRolls: count.max(3),
})

const holding = z.object({ owner: id, houses: count.max(5), mortgaged: z.boolean() })

/** Something the board needs from a player before the turn can go on. */
const pending = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('buy'), playerId: id, propertyId: id }),
  z.object({ kind: z.literal('rent'), playerId: id, propertyId: id, dice: diceTotal.nullable(), byCard: z.boolean() }),
  z.object({ kind: z.literal('draw'), playerId: id, deck }),
  z.object({ kind: z.literal('tax'), playerId: id, tax }),
  z.object({ kind: z.literal('fine'), playerId: id, steps: diceTotal }),
])

/** A deed for a price, waiting for the other side to agree. Only used online. */
const offer = z.object({ id: count, propertyId: id, by: id, seller: id, buyer: id, price })

const gameState = z.object({
  seq: count,
  players: z.array(player).max(MAX_PLAYERS),
  holdings: z.record(z.string().max(40), holding),
  decks: z.object({ chance: z.array(count).max(20), chest: z.array(count).max(20) }),
  held: z.object({ chance: id.nullable(), chest: id.nullable() }),
  drawn: z.object({ seq: count, deck, card: count, playerId: id, settled: z.boolean() }).nullable(),
  turn: z.object({ playerId: id, phase: z.enum(['roll', 'done']), doubles: count.max(3) }).nullable(),
  pending: pending.nullable(),
  offers: z.array(offer).max(250).default([]),
  roll: z.object({ seq: count, playerId: id, dice: z.tuple([die, die]) }).nullable(),
  move: z
    .object({
      seq: count,
      playerId: id,
      from: position,
      legs: z.array(z.object({ to: position, by: z.enum(['forward', 'back', 'jump']) })).max(6),
    })
    .nullable(),
  log: z
    .array(
      z.object({
        id: count,
        at: z.number().min(0).max(864e13),
        kind: z.enum(['money', 'deed', 'card', 'jail', 'table', 'dice']),
        text: z.string().max(300),
        amount: z.number().int().optional(),
      }),
    )
    .max(200),
})

export const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('start'), names: z.array(playerName).min(2, 'Add at least two players.').max(MAX_PLAYERS), startingCash }),
  z.object({ type: z.literal('add-player'), name: playerName, startingCash }),
  z.object({ type: z.literal('remove-player'), playerId: id }),
  z.object({ type: z.literal('bankrupt'), playerId: id }),
  z.object({ type: z.literal('reset') }),
  z.object({ type: z.literal('roll'), playerId: id, seq: count }),
  z.object({ type: z.literal('end-turn'), playerId: id }),
  z.object({ type: z.literal('give-turn'), playerId: id }),
  z.object({ type: z.literal('skip-turn'), playerId: id }),
  z.object({ type: z.literal('dismiss') }),
  z.object({ type: z.literal('transfer'), from: id, to: id, amount }),
  z.object({ type: z.literal('pass-go'), playerId: id }),
  z.object({ type: z.literal('tax'), playerId: id, tax }),
  z.object({ type: z.literal('go-to-jail'), playerId: id }),
  z.object({ type: z.literal('leave-jail'), playerId: id, by: z.enum(['fine', 'card']) }),
  z.object({ type: z.literal('buy'), propertyId: id, playerId: id, price: amount }),
  z.object({ type: z.literal('rent'), propertyId: id, payerId: id, dice: diceTotal.optional(), byCard: z.boolean().optional() }),
  z.object({ type: z.literal('build'), propertyId: id }),
  z.object({ type: z.literal('sell-building'), propertyId: id }),
  z.object({ type: z.literal('mortgage'), propertyId: id }),
  z.object({ type: z.literal('unmortgage'), propertyId: id }),
  z.object({ type: z.literal('trade'), propertyId: id, toId: id, price }),
  z.object({ type: z.literal('offer'), propertyId: id, by: id, buyer: id, price }),
  z.object({ type: z.literal('answer-offer'), offerId: count, playerId: id, accept: z.boolean() }),
  z.object({ type: z.literal('return-deed'), propertyId: id }),
  z.object({ type: z.literal('draw'), deck, playerId: id }),
  z.object({ type: z.literal('settle-card'), skip: z.boolean().optional() }),
  z.object({ type: z.literal('shuffle') }),
])

export type GameState = z.infer<typeof gameState>
export type Player = z.infer<typeof player>
export type Holding = z.infer<typeof holding>
export type Pending = z.infer<typeof pending>
export type Offer = z.infer<typeof offer>
export type LogEntry = GameState['log'][number]
export type Action = z.infer<typeof actionSchema>
export type ActionOf<T extends Action['type']> = Extract<Action, { type: T }>

/** Checks an action's shape and explains the first problem in words a player understands. */
export function parseAction(value: unknown): { ok: true; action: Action } | { ok: false; error: string } {
  const result = actionSchema.safeParse(value)
  if (result.success) return { ok: true, action: result.data }
  const issue = result.error.issues[0]
  switch (issue?.path[0]) {
    case 'amount':
    case 'price':
      return { ok: false, error: 'Enter a whole amount above £0.' }
    case 'dice':
      return { ok: false, error: 'Enter the dice total, from 2 to 12.' }
    case 'startingCash':
      return { ok: false, error: 'Enter the starting cash as a whole number of pounds.' }
    default:
      return { ok: false, error: issue?.message ?? 'Check the details and try again.' }
  }
}

/** Reads a saved table, dropping anything that points at players or cards that don't exist. */
export function parseState(value: unknown): GameState | null {
  const result = gameState.safeParse(value)
  if (!result.success) return null
  const state = result.data
  const ids = new Set(state.players.map((p) => p.id))
  if (ids.size !== state.players.length) return null

  state.holdings = Object.fromEntries(Object.entries(state.holdings).filter(([key, value]) => findProperty(key) && ids.has(value.owner)))
  for (const name of ['chance', 'chest'] as const) {
    const holder = state.held[name]
    if (holder && !ids.has(holder)) state.held[name] = null
    state.decks[name] = [...new Set(state.decks[name])].filter(
      (card) => card < CARDS[name].length && !(state.held[name] && card === keepCardIndex(name)),
    )
  }
  const { drawn, pending } = state
  if (drawn && (!ids.has(drawn.playerId) || drawn.card >= CARDS[drawn.deck].length)) state.drawn = null
  if (pending && (!ids.has(pending.playerId) || ('propertyId' in pending && !findProperty(pending.propertyId)))) state.pending = null
  if (!state.players.length) state.turn = null
  else if (!state.turn || !ids.has(state.turn.playerId)) state.turn = { playerId: state.players[0].id, phase: 'roll', doubles: 0 }
  return state
}
