export type StreetProperty = { kind: 'street'; id: string; group: number; name: string; district: string; price: number; rent: number[] }
export type Property = StreetProperty | { kind: 'station' | 'utility'; id: string; name: string; district: string; price: number }
export type Deck = 'chance' | 'chest'
export type Tax = 'income' | 'super'
export type Space = { kind: 'corner'; label: string } | { kind: 'property'; id: string } | { kind: 'deck'; deck: Deck } | { kind: 'tax'; tax: Tax }
export type MoveEffect = { type: 'move' } & ({ to: number } | { by: number } | { nearest: 'station' | 'utility' })
export type CardEffect =
  | { type: 'receive' | 'pay' | 'collect-each' | 'pay-each'; amount: number }
  | { type: 'repairs'; perHouse: number; perHotel: number }
  | { type: 'keep' }
  | { type: 'jail' }
  | MoveEffect
export type Card = { text: string; effect: CardEffect }

export const GROUPS = [
  { name: 'Brown', color: '#7d4a2d', houseCost: 50 },
  { name: 'Light blue', color: '#9fd6ef', houseCost: 50 },
  { name: 'Pink', color: '#c93b8c', houseCost: 100 },
  { name: 'Orange', color: '#ee8a1d', houseCost: 100 },
  { name: 'Red', color: '#d2222b', houseCost: 150 },
  { name: 'Yellow', color: '#f4d81e', houseCost: 150 },
  { name: 'Green', color: '#1b8a4b', houseCost: 200 },
  { name: 'Dark blue', color: '#1c449c', houseCost: 200 },
]

const street = (group: number, id: string, name: string, district: string, price: number, rent: number[]): Property => ({
  kind: 'street',
  group,
  id,
  name,
  district,
  price,
  rent,
})

export const PROPERTIES: Property[] = [
  street(0, 'old-kent-road', 'Old Kent Road', 'SE1', 60, [2, 10, 30, 90, 160, 250]),
  street(0, 'whitechapel-road', 'Whitechapel Road', 'E1', 60, [4, 20, 60, 180, 320, 450]),
  street(1, 'the-angel-islington', 'The Angel Islington', 'N1', 100, [6, 30, 90, 270, 400, 550]),
  street(1, 'euston-road', 'Euston Road', 'NW1', 100, [6, 30, 90, 270, 400, 550]),
  street(1, 'pentonville-road', 'Pentonville Road', 'N1', 120, [8, 40, 100, 300, 450, 600]),
  street(2, 'pall-mall', 'Pall Mall', 'SW1', 140, [10, 50, 150, 450, 625, 750]),
  street(2, 'whitehall', 'Whitehall', 'SW1', 140, [10, 50, 150, 450, 625, 750]),
  street(2, 'northumberland-avenue', 'Northumberland Avenue', 'WC2', 160, [12, 60, 180, 500, 700, 900]),
  street(3, 'bow-street', 'Bow Street', 'WC2', 180, [14, 70, 200, 550, 750, 950]),
  street(3, 'marlborough-street', 'Marlborough Street', 'W1', 180, [14, 70, 200, 550, 750, 950]),
  street(3, 'vine-street', 'Vine Street', 'W1', 200, [16, 80, 220, 600, 800, 1000]),
  street(4, 'strand', 'Strand', 'WC2', 220, [18, 90, 250, 700, 875, 1050]),
  street(4, 'fleet-street', 'Fleet Street', 'EC4', 220, [18, 90, 250, 700, 875, 1050]),
  street(4, 'trafalgar-square', 'Trafalgar Square', 'WC2', 240, [20, 100, 300, 750, 925, 1100]),
  street(5, 'leicester-square', 'Leicester Square', 'WC2', 260, [22, 110, 330, 800, 975, 1150]),
  street(5, 'coventry-street', 'Coventry Street', 'W1', 260, [22, 110, 330, 800, 975, 1150]),
  street(5, 'piccadilly', 'Piccadilly', 'W1', 280, [24, 120, 360, 850, 1025, 1200]),
  street(6, 'regent-street', 'Regent Street', 'W1', 300, [26, 130, 390, 900, 1100, 1275]),
  street(6, 'oxford-street', 'Oxford Street', 'W1', 300, [26, 130, 390, 900, 1100, 1275]),
  street(6, 'bond-street', 'Bond Street', 'W1', 320, [28, 150, 450, 1000, 1200, 1400]),
  street(7, 'park-lane', 'Park Lane', 'W1', 350, [35, 175, 500, 1100, 1300, 1500]),
  street(7, 'mayfair', 'Mayfair', 'W1', 400, [50, 200, 600, 1400, 1700, 2000]),
  { kind: 'station', id: 'kings-cross', name: 'King’s Cross Station', district: 'N1', price: 200 },
  { kind: 'station', id: 'marylebone', name: 'Marylebone Station', district: 'NW1', price: 200 },
  { kind: 'station', id: 'fenchurch-st', name: 'Fenchurch St Station', district: 'EC3', price: 200 },
  { kind: 'station', id: 'liverpool-st', name: 'Liverpool St Station', district: 'EC2', price: 200 },
  { kind: 'utility', id: 'electric-company', name: 'Electric Company', district: '', price: 150 },
  { kind: 'utility', id: 'water-works', name: 'Water Works', district: '', price: 150 },
]

const byId = new Map(PROPERTIES.map((property) => [property.id, property]))
export const findProperty = (id: string) => byId.get(id)

export const PROPERTY_SETS = [
  ...GROUPS.map((group, index) => ({ name: group.name, properties: PROPERTIES.filter((p) => p.kind === 'street' && p.group === index) })),
  { name: 'Stations', properties: PROPERTIES.filter((p) => p.kind === 'station') },
  { name: 'Utilities', properties: PROPERTIES.filter((p) => p.kind === 'utility') },
]

export function propertyColor(property: Property) {
  if (property.kind === 'street') return GROUPS[property.group].color
  return property.kind === 'station' ? '#1d2622' : '#a9b3ad'
}

export const DECK_NAMES: Record<Deck, string> = { chance: 'Chance', chest: 'Community Chest' }
export const DECK_COLORS: Record<Deck, string> = { chance: '#ee8a1d', chest: '#9fd6ef' }
export const TAXES: Record<Tax, { label: string; amount: number }> = {
  income: { label: 'Income tax', amount: 200 },
  super: { label: 'Super tax', amount: 100 },
}
export const PLAYER_COLORS = ['#b8141b', '#1c449c', '#137a41', '#b85c00', '#b02c78', '#7d4a2d', '#6a3a9c', '#0b7480']

export const JAIL = 10
export const JAIL_FINE = 50
export const GO_PAY = 200
export const MAX_PLAYERS = 8

const at = (id: string): Space => ({ kind: 'property', id })
const chance: Space = { kind: 'deck', deck: 'chance' }
const chest: Space = { kind: 'deck', deck: 'chest' }

export const SPACES: Space[] = [
  { kind: 'corner', label: 'GO' },
  at('old-kent-road'),
  chest,
  at('whitechapel-road'),
  { kind: 'tax', tax: 'income' },
  at('kings-cross'),
  at('the-angel-islington'),
  chance,
  at('euston-road'),
  at('pentonville-road'),
  { kind: 'corner', label: 'Jail' },
  at('pall-mall'),
  at('electric-company'),
  at('whitehall'),
  at('northumberland-avenue'),
  at('marylebone'),
  at('bow-street'),
  chest,
  at('marlborough-street'),
  at('vine-street'),
  { kind: 'corner', label: 'Free parking' },
  at('strand'),
  chance,
  at('fleet-street'),
  at('trafalgar-square'),
  at('fenchurch-st'),
  at('leicester-square'),
  at('coventry-street'),
  at('water-works'),
  at('piccadilly'),
  { kind: 'corner', label: 'Go to jail' },
  at('regent-street'),
  at('oxford-street'),
  chest,
  at('bond-street'),
  at('liverpool-st'),
  chance,
  at('park-lane'),
  { kind: 'tax', tax: 'super' },
  at('mayfair'),
]

const spaceOf = (id: string) => SPACES.findIndex((space) => space.kind === 'property' && space.id === id)

export function spaceName(position: number) {
  const space = SPACES[position]
  switch (space.kind) {
    case 'property':
      return byId.get(space.id)!.name
    case 'deck':
      return DECK_NAMES[space.deck]
    case 'tax':
      return TAXES[space.tax].label
    case 'corner':
      return space.label
  }
}

const toJail: Card = { text: 'Go to Jail. Go directly to Jail. Do not pass GO, do not collect £200.', effect: { type: 'jail' } }
const keep: Card = { text: 'Get Out of Jail Free. Keep this card until needed or sold.', effect: { type: 'keep' } }
const toGo: Card = { text: 'Advance to GO. Collect £200.', effect: { type: 'move', to: 0 } }
const toStation: Card = {
  text: 'Advance to the nearest Station and pay the owner twice the rent. If unowned, you may buy it.',
  effect: { type: 'move', nearest: 'station' },
}
const receive = (text: string, amount: number): Card => ({ text, effect: { type: 'receive', amount } })
const pay = (text: string, amount: number): Card => ({ text, effect: { type: 'pay', amount } })

export const CARDS: Record<Deck, Card[]> = {
  chance: [
    toGo,
    { text: 'Advance to Trafalgar Square. If you pass GO, collect £200.', effect: { type: 'move', to: spaceOf('trafalgar-square') } },
    { text: 'Advance to Pall Mall. If you pass GO, collect £200.', effect: { type: 'move', to: spaceOf('pall-mall') } },
    {
      text: 'Advance to the nearest Utility. If unowned, you may buy it from the Bank. If owned, roll the dice and pay the owner 10× the roll.',
      effect: { type: 'move', nearest: 'utility' },
    },
    toStation,
    toStation,
    keep,
    receive('Bank pays you a dividend of £50.', 50),
    { text: 'Go back 3 spaces.', effect: { type: 'move', by: -3 } },
    toJail,
    { text: 'Make general repairs on all your property. Pay £25 per house and £100 per hotel.', effect: { type: 'repairs', perHouse: 25, perHotel: 100 } },
    pay('Speeding fine. Pay £15.', 15),
    { text: 'Take a trip to King’s Cross Station. If you pass GO, collect £200.', effect: { type: 'move', to: spaceOf('kings-cross') } },
    { text: 'Advance to Mayfair.', effect: { type: 'move', to: spaceOf('mayfair') } },
    { text: 'You have been elected Chairman of the Board. Pay each player £50.', effect: { type: 'pay-each', amount: 50 } },
    receive('Your building loan matures. Collect £150.', 150),
  ],
  chest: [
    toGo,
    receive('Bank error in your favour. Collect £200.', 200),
    pay('Doctor’s fees. Pay £50.', 50),
    receive('From sale of stock you get £50.', 50),
    keep,
    toJail,
    { text: 'Grand Opera Night. Collect £50 from every player for opening night seats.', effect: { type: 'collect-each', amount: 50 } },
    receive('Holiday fund matures. Receive £100.', 100),
    receive('Income tax refund. Collect £20.', 20),
    { text: 'It is your birthday. Collect £10 from every player.', effect: { type: 'collect-each', amount: 10 } },
    receive('Life insurance matures. Collect £100.', 100),
    pay('Pay hospital fees of £100.', 100),
    pay('Pay school fees of £50.', 50),
    receive('Receive interest on 7% preference shares: £25.', 25),
    { text: 'You are assessed for street repairs. Pay £40 per house and £115 per hotel.', effect: { type: 'repairs', perHouse: 40, perHotel: 115 } },
    receive('You have won second prize in a beauty contest. Collect £10.', 10),
    receive('You inherit £100.', 100),
  ],
}

export const keepCardIndex = (deck: Deck) => CARDS[deck].findIndex((card) => card.effect.type === 'keep')
