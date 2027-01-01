import type { Config } from '@netlify/functions'
import { Refusal } from '../../shared/rules.js'
import { parseState } from '../../shared/schema.js'
import { createGame, deviceHash, json } from '../lib/rooms.js'

/** Puts a table online. The device that does it becomes the host. */
export default async (req: Request) => {
  const hash = await deviceHash(req)
  if (!hash) return json({ error: 'This browser didn’t identify itself. Reload the page and try again.' }, 401)
  const body = (await req.json().catch(() => null)) as { state?: unknown } | null
  const state = parseState(body?.state)
  if (!state) return json({ error: 'This table couldn’t be read. Start a new game and try again.' }, 400)

  try {
    return json({ code: await createGame(state, hash) }, 201)
  } catch (error) {
    if (error instanceof Refusal) return json({ error: error.message }, 409)
    console.error('Could not create a game', error)
    return json({ error: 'The game couldn’t be put online. Try again in a moment.' }, 500)
  }
}

export const config: Config = { path: '/api/games', method: 'POST' }
