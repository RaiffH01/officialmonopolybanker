# Monopoly Banker, London edition

A companion for Monopoly night: it rolls the dice, moves the tokens and runs the bank. Play on one shared device, or online, where each device plays as exactly one player.

This is a rebuild of https://officialmonopolybanker.netlify.app, made from the published site because its source code wasn't available. The rules, board data and styling come from there. The online game was redesigned so that players can't act for each other.

## Online games

- The host puts a table online and shares a four-character code.
- Everyone who joins, the host included, has to pick a free player before they see the table.
- The server checks every action. You can only roll, spend and manage properties for your own player.
- Deeds change hands through offers that the other player accepts.
- The host can add or remove players, free a player for someone who changed device, skip a turn, and start a new game.

## Technology

React, TypeScript, Vite and Tailwind CSS on the front end. Netlify Functions and Netlify Database (Postgres, through Drizzle ORM) behind it. Zod checks incoming data.

## Run it locally

```bash
npm install
netlify dev --port 8889
```

In a second terminal, with the dev server still running, create the local tables:

```bash
env -u NETLIFY_DB_URL netlify db migrations apply
```

`npm run typecheck` checks the types. There are no automated tests yet.

## Roadmap

1. Play an online game through on several devices, including attempts to act for someone else.
2. Add automated tests for `shared/permissions.ts` and `shared/rules.ts`.
3. Move the new version to the original site address. Games already running on the old site don't carry over.
