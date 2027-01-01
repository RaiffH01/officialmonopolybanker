import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import type { RoomRequest, RoomView } from '../../shared/room.js'
import { emptyTable, play } from '../../shared/rules.js'
import { parseAction, parseState, type Action, type GameState } from '../../shared/schema.js'
import { getDeviceKey, LAST_ROOM, read, write } from './storage.js'

/** This device's place in an online game. */
export interface Seat {
  code: string
  me: string | null
  isHost: boolean
  taken: string[]
  claim: (playerId: string) => Promise<boolean>
  release: (playerId: string) => Promise<boolean>
}

export interface Session {
  state: GameState
  canUndo: boolean
  /** False when moves aren't being saved: storage is blocked, or the connection dropped. */
  healthy: boolean
  dispatch: (action: Action) => Promise<boolean>
  undo: () => Promise<boolean>
  /** Set in an online game. Without it, everyone shares this device and can act for anyone. */
  seat?: Seat
}

/** Whether this device may act for a player. The server checks this again on every request. */
export const controls = (session: Session, playerId: string | undefined) => !session.seat || (!!playerId && session.seat.me === playerId)

function checked(action: Action) {
  const result = parseAction(action)
  if (result.ok) return result.action
  toast.error(result.error)
  return null
}

// One shared device

type Saved = { state: GameState; previous: GameState | null }

export function savedGame(): Saved | null {
  try {
    const saved = JSON.parse(read('game') ?? 'null')
    const state = parseState(saved?.state)
    return state && { state, previous: parseState(saved?.previous) }
  } catch {
    return null
  }
}

export function useLocalSession(): Session {
  const [game, setGame] = useState<Saved>(() => savedGame() ?? { state: emptyTable(), previous: null })
  const [healthy, setHealthy] = useState(true)
  const latest = useRef(game)

  const save = useCallback((next: Saved) => {
    latest.current = next
    setGame(next)
    setHealthy(write('game', JSON.stringify(next)))
  }, [])

  const dispatch = useCallback(
    async (input: Action) => {
      const action = checked(input)
      if (!action) return false
      const { state } = latest.current
      const result = play(state, action)
      if (!result.ok) {
        toast.error(result.error)
        return false
      }
      save({ state: result.state, previous: action.type === 'roll' ? null : state })
      return true
    },
    [save],
  )

  const undo = useCallback(async () => {
    const { previous } = latest.current
    if (!previous) return false
    save({ state: previous, previous: null })
    return true
  }, [save])

  return { state: game.state, canUndo: game.previous !== null, healthy, dispatch, undo }
}

// Online

const headers = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${getDeviceKey()}` })

/** Puts a table online with this device as host, and returns its code. */
export async function createRoom(state: GameState): Promise<string | null> {
  try {
    const response = await fetch('/api/games', {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ state }),
      signal: AbortSignal.timeout(20_000),
    })
    const result = (await response.json()) as { code: string } | { error: string }
    if ('code' in result) return result.code
    toast.error(result.error)
  } catch {
    toast.error('The game couldn’t be put online. Check your connection.')
  }
  return null
}

export type Room = { status: 'loading' } | { status: 'missing' } | { status: 'unreachable'; retry: () => void } | { status: 'ready'; session: Session }

const POLL_MS = 2000
const IDLE_POLL_MS = 8000
const IDLE_AFTER_MS = 300_000

export function useRoom(code: string): Room {
  const [view, setView] = useState<RoomView | null>(null)
  const [missing, setMissing] = useState(false)
  const [healthy, setHealthy] = useState(true)
  const version = useRef(0)
  const lastChange = useRef(0)
  const sending = useRef(false)
  const pollNow = useRef(() => {})

  const receive = useCallback((next: RoomView) => {
    if (next.version <= version.current) return
    version.current = next.version
    lastChange.current = Date.now()
    setView(next)
  }, [])

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let stopped = false
    let polling = false
    version.current = 0
    lastChange.current = Date.now()
    setView(null)
    setMissing(false)
    setHealthy(true)

    async function poll() {
      clearTimeout(timer)
      if (stopped || polling || document.hidden) return
      polling = true
      try {
        const response = await fetch(`/api/game/${encodeURIComponent(code)}?v=${version.current}`, {
          headers: headers(),
          signal: AbortSignal.timeout(10_000),
        })
        if (stopped) return
        if (response.status === 404) {
          if (read(LAST_ROOM) === code) write(LAST_ROOM, null)
          setMissing(true)
          stopped = true
          return
        }
        if (!response.ok) throw new Error(`Status ${response.status}`)
        if (response.status !== 204) {
          const next = (await response.json()) as RoomView
          if (stopped) return
          receive(next)
          write(LAST_ROOM, code)
        }
        setHealthy(true)
      } catch {
        if (!stopped) setHealthy(false)
      } finally {
        polling = false
        if (!stopped) {
          const idle = Date.now() - lastChange.current > IDLE_AFTER_MS
          timer = setTimeout(poll, idle ? IDLE_POLL_MS : POLL_MS)
        }
      }
    }

    const wake = () => void poll()
    pollNow.current = wake
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', wake)
    wake()
    return () => {
      stopped = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
    }
  }, [code, receive])

  const send = useCallback(
    async (request: RoomRequest) => {
      if (sending.current) return false
      sending.current = true
      try {
        const response = await fetch(`/api/game/${encodeURIComponent(code)}`, {
          method: 'POST',
          headers: headers(),
          body: JSON.stringify(request),
          signal: AbortSignal.timeout(15_000),
        })
        const result = (await response.json()) as RoomView | { error: string }
        if ('error' in result) {
          toast.error(result.error)
          pollNow.current()
          return false
        }
        receive(result)
        setHealthy(true)
        return true
      } catch {
        toast.error('Lost touch with the bank. Check the board before trying again.')
        pollNow.current()
        return false
      } finally {
        sending.current = false
      }
    },
    [code, receive],
  )

  const dispatch = useCallback(
    async (input: Action) => {
      const action = checked(input)
      return action ? send({ action }) : false
    },
    [send],
  )
  const undo = useCallback(() => send({ undo: true }), [send])
  const claim = useCallback((playerId: string) => send({ claim: playerId }), [send])
  const release = useCallback((playerId: string) => send({ release: playerId }), [send])

  if (missing) return { status: 'missing' }
  if (!view) return healthy ? { status: 'loading' } : { status: 'unreachable', retry: () => pollNow.current() }
  return {
    status: 'ready',
    session: {
      state: view.state,
      canUndo: view.canUndo,
      healthy,
      dispatch,
      undo,
      seat: { code: view.code, me: view.me, isHost: view.isHost, taken: view.taken, claim, release },
    },
  }
}
