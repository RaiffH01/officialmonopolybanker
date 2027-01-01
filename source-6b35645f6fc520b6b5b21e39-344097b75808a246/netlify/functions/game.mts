import type { Config, Context } from '@netlify/functions'
import { Refusal } from '../../shared/rules.js'
import { changeGame, claimSeat, deviceHash, findGame, json, releaseSeat, takeAction, undoMove, viewOf } from '../lib/rooms.js'

const missing = () => json({ error: 'That game has ended or never existed.' }, 404)

/** Reads an online game, or changes it on behalf of the player this device picked. */
export default async (req: Request, context: Context) => {
  const code = (context.params.code ?? '').toUpperCase()
  const hash = await deviceHash(req)

  try {
    if (req.method === 'GET') {
      const game = await findGame(code)
      if (!game) return missing()
      const known = Number(new URL(req.url).searchParams.get('v'))
      if (known >= game.version) return new Response(null, { status: 204, headers: { 'Cache-Control': 'private, no-store' } })
      return json(viewOf(game, hash))
    }

    if (!hash) return json({ error: 'Pick your player first.' }, 401)
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
    const game = await changeGame(code, (current) => {
      if (typeof body?.claim === 'string') return claimSeat(current, hash, body.claim)
      if (typeof body?.release === 'string') return releaseSeat(current, hash, body.release)
      if (body?.undo === true) return undoMove(current, hash)
      return takeAction(current, hash, body?.action)
    })
    return game ? json(viewOf(game, hash)) : missing()
  } catch (error) {
    if (error instanceof Refusal) return json({ error: error.message }, 409)
    console.error('Game request failed', error)
    return json({ error: 'The bank had a problem. Try again in a moment.' }, 500)
  }
}

export const config: Config = { path: '/api/game/:code', method: ['GET', 'POST'] }
