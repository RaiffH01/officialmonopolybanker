# Working on Monopoly Banker

See `README.md` for what the app does and the roadmap.

## Layout

- `shared/`: used by both browser and server.
  - `board.ts`: properties, spaces and cards. `schema.ts`: Zod schemas and types.
  - `rules.ts`: the rules engine. `play(state, action)` returns a new state or a refusal. It doesn't know who is asking.
  - `permissions.ts`: `authorize()` decides whether an online player may take an action.
  - `room.ts`: the request and response shapes of the online API.
- `netlify/functions/`: `POST /api/games` creates a game; `GET` and `POST /api/game/:code` read and change one. The logic is in `netlify/lib/rooms.ts`.
- `db/schema.ts`: the `games` table. Migrations are in `netlify/database/migrations/`.
- `src/`: the React app. `lib/session.ts` provides the same `Session` interface for local and online games.

## Decisions to keep

- **The server enforces ownership.** Hiding a button is only for clarity. Any new action needs a case in `authorize()`.
- **Identity is a random device key** kept in local storage and sent as a bearer token. Only its SHA-256 hash is stored, and hashes are never returned to clients. Never trust a player ID in a request as proof of identity.
- **Known amounts come from the table.** `authorize()` replaces the price and rent details in a request with the server's own.
- **Card order is secret.** Decks are reshuffled when a game goes online and blanked in every response.
- **Writes are conditional on `version`** and retried, so simultaneous moves can't overwrite each other.
- **Undo online is narrow:** only your own last move, and only the types in `REVERSIBLE`.
- **`session.seat` marks an online game.** Without it, everyone shares one device and may act for anyone. Keep that mode working.
- Clients poll every two seconds, slowing to eight after five idle minutes.

## Conventions

- Relative imports end in `.js`. No semicolons, single quotes.
- Refusal messages are shown to players as written, so keep them plain.
- After changing `db/schema.ts`, run `npm run db:generate -- --name <what_changed>`. Don't edit a migration that has been applied.
