import type { GameState } from './schema.js'

/** What one device is told about an online game. */
export interface RoomView {
  code: string
  version: number
  /** The table, with the order of both card decks blanked out. */
  state: GameState
  /** The player this device plays as, or null until it has picked one. */
  me: string | null
  isHost: boolean
  /** Players somebody has already picked. */
  taken: string[]
  canUndo: boolean
}

/** Everything a device can ask of an online game. */
export type RoomRequest =
  | { action: unknown }
  | { undo: true }
  /** Sit down as a player nobody has picked. */
  | { claim: string }
  /** Host only: let someone else pick this player. */
  | { release: string }
