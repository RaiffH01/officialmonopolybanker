import { index, integer, jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import type { GameState } from '../shared/schema.js'

/** Which device holds each player: player id -> SHA-256 of that device's key. */
export type Seats = Record<string, string>

export const games = pgTable(
  'games',
  {
    code: text().primaryKey(),
    /** Goes up by one on every write. Writes are conditional on it, so two can never overlap. */
    version: integer().notNull().default(1),
    state: jsonb().$type<GameState>().notNull(),
    /** The table before the last move, kept only when that move can be undone. */
    previous: jsonb().$type<GameState>(),
    /** The player who made the last move, and so the only one who can undo it. */
    undoBy: text('undo_by'),
    hostHash: text('host_hash').notNull(),
    seats: jsonb().$type<Seats>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('games_updated_at_idx').on(table.updatedAt)],
)

export type Game = typeof games.$inferSelect
