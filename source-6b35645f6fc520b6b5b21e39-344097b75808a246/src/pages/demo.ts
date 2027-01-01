import { emptyTable } from '../../shared/rules.js'
import type { GameState, LogEntry, Player } from '../../shared/schema.js'

// A made-up game for the pictures on the home page.
const player = (id: string, name: string, color: number, position: number): Player => ({ id, name, color, position, cash: 0, jailed: false, failedRolls: 0 })
const deed = (owner: string, houses = 0) => ({ owner, houses, mortgaged: false })
const START = Date.UTC(2026, 0, 3, 20, 41)

export const demoLog: LogEntry[] = [
  { id: 6, at: START + 360_000, kind: 'money', text: 'Dev paid Marta for rent on Mayfair', amount: 2000 },
  { id: 5, at: START + 360_000, kind: 'dice', text: 'Dev rolled 6 + 3 and moved to Mayfair' },
  { id: 4, at: START + 180_000, kind: 'jail', text: 'Kofi rolled 5 + 2 and missed doubles (2 of 3)' },
  { id: 3, at: START + 60_000, kind: 'money', text: 'Bank paid Imogen for passing GO', amount: 200 },
]

export const demoTable: GameState = {
  ...emptyTable(),
  players: [player('p1', 'Imogen', 0, 6), player('p2', 'Dev', 1, 39), player('p3', 'Kofi', 2, 10), player('p4', 'Marta', 4, 24)],
  holdings: {
    'whitechapel-road': deed('p3'),
    'the-angel-islington': deed('p1', 3),
    'euston-road': deed('p1', 3),
    'pentonville-road': deed('p1', 4),
    'kings-cross': deed('p2'),
    'pall-mall': deed('p4'),
    'bow-street': deed('p3', 2),
    'marlborough-street': deed('p3', 2),
    'vine-street': deed('p3', 3),
    strand: deed('p2'),
    'fenchurch-st': deed('p2'),
    'coventry-street': deed('p4'),
    'oxford-street': deed('p1'),
    'park-lane': deed('p4', 5),
    mayfair: deed('p4', 5),
  },
}
