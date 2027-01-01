import { and, eq, lt } from 'drizzle-orm'
import { db } from '../../db/index.js'
import { games, type Game } from '../../db/schema.js'
import { authorize, isReversible, type Viewer } from '../../shared/permissions.js'
import type { RoomView } from '../../shared/room.js'
import { play, randomBelow, Refusal, reshuffle } from '../../shared/rules.js'
import { parseAction, type GameState } from '../../shared/schema.js'

const KEEP_DAYS = 90
// No 0/O or 1/I/L, so a code can be read out across a table.
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

export const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })

/**
 * Turns the device's secret key into the hash stored with the game. Only hashes are kept, and no
 * hash is ever sent out, so nobody can learn another player's key from the game.
 */
export async function deviceHash(req: Request) {
  const key = req.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9-]{20,64})$/)?.[1]
  if (!key) return null
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))
  return Buffer.from(digest).toString('hex')
}

export const findGame = async (code: string) => (await db.select().from(games).where(eq(games.code, code)))[0] as Game | undefined

export async function createGame(state: GameState, hostHash: string) {
  // The host's browser held this table until now, so its card order is no longer a secret.
  reshuffle(state, 'chance')
  reshuffle(state, 'chest')
  state.offers = []

  await db.delete(games).where(lt(games.updatedAt, new Date(Date.now() - KEEP_DAYS * 864e5)))
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = Array.from({ length: 4 }, () => CODE_LETTERS[randomBelow(CODE_LETTERS.length)]).join('')
    const [created] = await db.insert(games).values({ code, state, hostHash, seats: {} }).onConflictDoNothing().returning({ code: games.code })
    if (created) return created.code
  }
  throw new Refusal('No free game code turned up. Try again.')
}

type Change = Partial<Pick<Game, 'state' | 'previous' | 'undoBy' | 'seats'>>

/**
 * Changes a game without ever overlapping another change: the write only lands if the version is
 * still the one that was read, and otherwise the change is worked out again from the newer table.
 */
export async function changeGame(code: string, change: (game: Game) => Change): Promise<Game | null> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const game = await findGame(code)
    if (!game) return null
    const [saved] = await db
      .update(games)
      .set({ ...change(game), version: game.version + 1, updatedAt: new Date() })
      .where(and(eq(games.code, code), eq(games.version, game.version)))
      .returning()
    if (saved) return saved
  }
  throw new Refusal('The bank is busy. Try that again.')
}

export function viewerOf(game: Game, hash: string | null): Viewer {
  if (!hash) return { playerId: null, isHost: false }
  const seat = Object.entries(game.seats).find(([, holder]) => holder === hash)
  return { playerId: seat?.[0] ?? null, isHost: game.hostHash === hash }
}

export function viewOf(game: Game, hash: string | null): RoomView {
  const { playerId, isHost } = viewerOf(game, hash)
  const { decks } = game.state
  return {
    code: game.code,
    version: game.version,
    state: { ...game.state, decks: { chance: decks.chance.map(() => 0), chest: decks.chest.map(() => 0) } },
    me: playerId,
    isHost,
    taken: Object.keys(game.seats),
    canUndo: !!game.previous && !!playerId && game.undoBy === playerId,
  }
}

const nameOf = (game: Game, id: string) => game.state.players.find((p) => p.id === id)?.name

export function claimSeat(game: Game, hash: string, playerId: string): Change {
  const name = nameOf(game, playerId)
  if (!name) throw new Refusal('That player has left the game.')
  const mine = viewerOf(game, hash).playerId
  if (mine && mine !== playerId) throw new Refusal(`You’re already playing as ${nameOf(game, mine)}.`)
  const holder = game.seats[playerId]
  if (holder && holder !== hash) throw new Refusal(`Someone is already playing as ${name}. Pick another player.`)
  return { seats: { ...game.seats, [playerId]: hash } }
}

export function releaseSeat(game: Game, hash: string, playerId: string): Change {
  if (game.hostHash !== hash) throw new Refusal('Only the host can do that.')
  const { [playerId]: _, ...seats } = game.seats
  return { seats, ...(game.undoBy === playerId ? { previous: null, undoBy: null } : {}) }
}

export function takeAction(game: Game, hash: string, input: unknown): Change {
  const parsed = parseAction(input)
  if (!parsed.ok) throw new Refusal(parsed.error)
  const viewer = viewerOf(game, hash)
  const verdict = authorize(game.state, viewer, parsed.action)
  if (!verdict.ok) throw new Refusal(verdict.error)
  const result = play(game.state, verdict.action)
  if (!result.ok) throw new Refusal(result.error)

  const { state } = result
  const undoable = isReversible(verdict.action)
  // A new game reuses player ids, so clearing the table clears the seats too.
  const present = new Set(verdict.action.type === 'reset' ? [] : state.players.map((p) => p.id))
  return {
    state,
    previous: undoable ? game.state : null,
    undoBy: undoable ? viewer.playerId : null,
    seats: Object.fromEntries(Object.entries(game.seats).filter(([id]) => present.has(id))),
  }
}

export function undoMove(game: Game, hash: string): Change {
  const { playerId } = viewerOf(game, hash)
  if (!game.previous) throw new Refusal('There is nothing to undo.')
  if (!playerId || game.undoBy !== playerId) throw new Refusal('You can only undo your own last move.')
  return { state: game.previous, previous: null, undoBy: null }
}
