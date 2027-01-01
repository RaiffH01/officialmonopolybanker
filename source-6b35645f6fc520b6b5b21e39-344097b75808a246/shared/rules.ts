import {
  CARDS,
  DECK_NAMES,
  findProperty,
  GO_PAY,
  GROUPS,
  JAIL,
  JAIL_FINE,
  keepCardIndex,
  MAX_PLAYERS,
  PLAYER_COLORS,
  PROPERTIES,
  SPACES,
  spaceName,
  TAXES,
  type Deck,
  type MoveEffect,
  type Property,
  type StreetProperty,
  type Tax,
} from './board.js'
import type { Action, ActionOf, GameState, LogEntry, Player } from './schema.js'

/** A move the rules don't allow. The message is shown to the player as it is. */
export class Refusal extends Error {}

type Dice = [number, number]
type Turn = { rollDice: () => Dice; startSeq: number }

/** Plays one action on a copy of the table. Knows the rules, not who is asking: see permissions.ts. */
export function play(state: GameState, action: Action, rollDice = throwDice): { ok: true; state: GameState } | { ok: false; error: string } {
  const next = structuredClone(state)
  try {
    apply(next, action, { rollDice, startSeq: state.seq })
    tidy(next)
    return { ok: true, state: next }
  } catch (error) {
    if (error instanceof Refusal) return { ok: false, error: error.message }
    throw error
  }
}

export function emptyTable(): GameState {
  return {
    seq: 0,
    players: [],
    holdings: {},
    decks: { chance: shuffled('chance'), chest: shuffled('chest') },
    held: { chance: null, chest: null },
    drawn: null,
    turn: null,
    pending: null,
    offers: [],
    roll: null,
    move: null,
    log: [],
  }
}

// Chance

/** An unbiased random whole number below `limit`. */
export function randomBelow(limit: number) {
  const ceiling = Math.floor(2 ** 32 / limit) * limit
  const draw = new Uint32Array(1)
  do crypto.getRandomValues(draw)
  while (draw[0] >= ceiling)
  return draw[0] % limit
}

export const throwDice = (): Dice => [randomBelow(6) + 1, randomBelow(6) + 1]

function shuffled(deck: Deck, without = -1) {
  const cards = CARDS[deck].map((_, index) => index).filter((index) => index !== without)
  for (let i = cards.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1)
    ;[cards[i], cards[j]] = [cards[j], cards[i]]
  }
  return cards
}

export const reshuffle = (state: GameState, deck: Deck) => {
  state.decks[deck] = shuffled(deck, state.held[deck] ? keepCardIndex(deck) : -1)
}

// Reading the table

export const money = (amount: number) => `£${amount.toLocaleString('en-GB')}`
export const buildingLabel = (houses: number) => (houses === 5 ? 'Hotel' : `${houses} house${houses === 1 ? '' : 's'}`)
export const setOf = (property: Property) =>
  PROPERTIES.filter((p) => (property.kind === 'street' ? p.kind === 'street' && p.group === property.group : p.kind === property.kind))
export const ownsSet = (state: GameState, playerId: string, property: Property) =>
  setOf(property).every((p) => state.holdings[p.id]?.owner === playerId)
export const deedsOf = (state: GameState, playerId: string) => PROPERTIES.filter((p) => state.holdings[p.id]?.owner === playerId)
export const mortgageValue = (property: Property) => property.price / 2
export const unmortgageCost = (property: Property) => Math.ceil((mortgageValue(property) * 11) / 10)
export const houseCost = (property: StreetProperty) => GROUPS[property.group].houseCost
export const hasJailCard = (state: GameState, playerId: string) => state.held.chance === playerId || state.held.chest === playerId
export const cardWaiting = (state: GameState) => !!state.drawn && !state.drawn.settled
export const setHasBuildings = (state: GameState, property: Property) => setOf(property).some((p) => (state.holdings[p.id]?.houses ?? 0) > 0)

export function rentDue(state: GameState, property: Property, options: { dice?: number | null; byCard?: boolean } = {}) {
  const holding = state.holdings[property.id]
  if (!holding || holding.mortgaged) return 0
  const owned = setOf(property).filter((p) => state.holdings[p.id]?.owner === holding.owner).length
  if (property.kind === 'station') return 25 * 2 ** (owned - 1) * (options.byCard ? 2 : 1)
  if (property.kind === 'utility') return (owned === 2 || options.byCard ? 10 : 4) * (options.dice ?? 0)
  if (property.kind !== 'street') return 0
  const rent = property.rent[holding.houses]
  return holding.houses === 0 && ownsSet(state, holding.owner, property) ? rent * 2 : rent
}

/** Why a house can't go here, or null when it can. */
export function buildBlocker(state: GameState, property: Property) {
  const holding = state.holdings[property.id]
  if (!holding || property.kind !== 'street') return 'Only owned streets can be built on.'
  if (!ownsSet(state, holding.owner, property)) return `Own every ${GROUPS[property.group].name.toLowerCase()} street to build.`
  if (setOf(property).some((p) => state.holdings[p.id].mortgaged)) return 'Lift every mortgage in this set to build.'
  return holding.houses >= 5 ? 'This street already has a hotel.' : null
}

export function countBuildings(state: GameState, owner?: string) {
  let houses = 0
  let hotels = 0
  for (const holding of Object.values(state.holdings)) {
    if (owner && holding.owner !== owner) continue
    if (holding.houses === 5) hotels++
    else houses += holding.houses
  }
  return { houses, hotels }
}

export function netWorth(state: GameState, player: Player) {
  return deedsOf(state, player.id).reduce((total, property) => {
    const holding = state.holdings[property.id]
    const buildings = property.kind === 'street' ? holding.houses * houseCost(property) : 0
    return total + (holding.mortgaged ? mortgageValue(property) : property.price) + buildings
  }, player.cash)
}

/** What a player has to find before the turn can go on. */
export function debtOf(state: GameState, playerId: string) {
  const { pending, drawn } = state
  if (pending?.playerId === playerId) {
    if (pending.kind === 'rent') return rentDue(state, findProperty(pending.propertyId)!, pending)
    if (pending.kind === 'tax') return TAXES[pending.tax].amount
    if (pending.kind === 'fine') return JAIL_FINE
  }
  if (drawn && !drawn.settled && drawn.playerId === playerId) {
    const { effect } = CARDS[drawn.deck][drawn.card]
    if (effect.type === 'pay') return effect.amount
    if (effect.type === 'pay-each') return effect.amount * (state.players.length - 1)
    if (effect.type === 'repairs') {
      const { houses, hotels } = countBuildings(state, playerId)
      return houses * effect.perHouse + hotels * effect.perHotel
    }
  }
  return 0
}

const wrap = (position: number) => (position + SPACES.length) % SPACES.length

export function moveTarget(from: number, effect: MoveEffect) {
  if ('to' in effect) return effect.to
  if ('by' in effect) return wrap(from + effect.by)
  for (let step = 1; step < SPACES.length; step++) {
    const space = SPACES[wrap(from + step)]
    if (space.kind === 'property' && findProperty(space.id)!.kind === effect.nearest) return wrap(from + step)
  }
  return from
}

// Changing the table

function note(state: GameState, kind: LogEntry['kind'], text: string, amount?: number) {
  state.log.unshift({ id: ++state.seq, at: Date.now(), kind, text, amount })
  state.log.length = Math.min(state.log.length, 150)
}

function seated(state: GameState, id: string) {
  const player = state.players.find((p) => p.id === id)
  if (!player) throw new Refusal('That player has left the game.')
  return player
}

function deed(id: string) {
  const property = findProperty(id)
  if (!property) throw new Refusal('That property isn’t on this board.')
  return property
}

function owned(state: GameState, property: Property) {
  const holding = state.holdings[property.id]
  if (!holding) throw new Refusal(`${property.name} belongs to the bank.`)
  return holding
}

function mustAfford(player: Player, amount: number) {
  if (player.cash < amount)
    throw new Refusal(`${player.name} has ${money(player.cash)} and needs ${money(amount)}. Mortgage or sell something first.`)
}

function transfer(state: GameState, from: string, to: string, amount: number, reason?: string, kind: LogEntry['kind'] = 'money') {
  if (from === to) throw new Refusal('Choose two different accounts.')
  const payer = from === 'bank' ? null : seated(state, from)
  const payee = to === 'bank' ? null : seated(state, to)
  if (payer) {
    mustAfford(payer, amount)
    payer.cash -= amount
  }
  if (payee) payee.cash += amount
  note(state, kind, `${payer?.name ?? 'Bank'} paid ${payee?.name ?? 'the bank'}${reason ? ` for ${reason}` : ''}`, amount)
}

function seatPlayer(state: GameState, name: string, cash: number) {
  if (state.players.length >= MAX_PLAYERS) throw new Refusal(`The table is full at ${MAX_PLAYERS} players.`)
  if (state.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) throw new Refusal(`There is already a ${name} at the table.`)
  const taken = new Set(state.players.map((p) => p.color))
  const color = PLAYER_COLORS.findIndex((_, index) => !taken.has(index))
  state.players.push({ id: `p${++state.seq}`, name, cash, color, position: 0, jailed: false, failedRolls: 0 })
  note(state, 'table', `${name} joined with ${money(cash)}`)
}

function returnJailCard(state: GameState, deck: Deck) {
  state.held[deck] = null
  state.decks[deck].splice(randomBelow(state.decks[deck].length + 1), 0, keepCardIndex(deck))
}

/** Closes an account. Deeds and cards the player still has go back to the bank. */
function unseat(state: GameState, player: Player) {
  if (state.turn?.playerId === player.id) {
    const next = playerAfter(state, player.id)
    if (next.id === player.id) state.turn = null
    else startTurn(state, next.id)
  }
  state.players = state.players.filter((p) => p !== player)
  for (const [id, holding] of Object.entries(state.holdings)) if (holding.owner === player.id) delete state.holdings[id]
  for (const deck of ['chance', 'chest'] as const) if (state.held[deck] === player.id) returnJailCard(state, deck)
  if (state.drawn?.playerId === player.id) state.drawn = null
}

function mustBeSettled(state: GameState) {
  if (cardWaiting(state)) throw new Refusal('Settle the card on the table first.')
  if (state.pending) {
    const player = seated(state, state.pending.playerId)
    throw new Refusal(`${player.name} still has ${spaceName(player.position)} to settle.`)
  }
}

const startTurn = (state: GameState, playerId: string) => {
  state.turn = { playerId, phase: 'roll', doubles: 0 }
}

const playerAfter = (state: GameState, id: string) => {
  const index = state.players.findIndex((p) => p.id === id)
  return state.players[(index + 1) % state.players.length]
}

type LegKind = NonNullable<GameState['move']>['legs'][number]['by']

function moveToken(state: GameState, turn: Turn, player: Player, to: number, by: LegKind) {
  if (state.move && state.move.seq > turn.startSeq && state.move.playerId === player.id) state.move.legs.push({ to, by })
  else state.move = { seq: ++state.seq, playerId: player.id, from: player.position, legs: [{ to, by }] }
  const passedGo = by === 'forward' && to <= player.position
  player.position = to
  if (passedGo) transfer(state, 'bank', player.id, GO_PAY, 'passing GO')
}

function sendToJail(state: GameState, turn: Turn, player: Player) {
  player.jailed = true
  player.failedRolls = 0
  if (player.position !== JAIL) moveToken(state, turn, player, JAIL, 'jump')
  if (state.pending?.playerId === player.id) state.pending = null
  if (state.turn?.playerId === player.id) state.turn.phase = 'done'
  note(state, 'jail', `${player.name} went to jail`)
}

function release(player: Player) {
  player.jailed = false
  player.failedRolls = 0
}

const payTax = (state: GameState, player: Player, tax: Tax) =>
  transfer(state, player.id, 'bank', TAXES[tax].amount, TAXES[tax].label.toLowerCase())

function land(state: GameState, turn: Turn, player: Player, rent: { dice: number | null; byCard: boolean }) {
  const playerId = player.id
  const space = SPACES[player.position]
  switch (space.kind) {
    case 'corner':
      if (space.label === 'Go to jail') sendToJail(state, turn, player)
      return
    case 'deck':
      state.pending = { kind: 'draw', playerId, deck: space.deck }
      return
    case 'tax':
      if (player.cash >= TAXES[space.tax].amount) payTax(state, player, space.tax)
      else state.pending = { kind: 'tax', playerId, tax: space.tax }
      return
    case 'property': {
      const holding = state.holdings[space.id]
      if (!holding) state.pending = { kind: 'buy', playerId, propertyId: space.id }
      else if (holding.owner !== playerId && !holding.mortgaged) state.pending = { kind: 'rent', playerId, propertyId: space.id, ...rent }
    }
  }
}

function walk(state: GameState, turn: Turn, player: Player, steps: number) {
  moveToken(state, turn, player, wrap(player.position + steps), 'forward')
  land(state, turn, player, { dice: steps, byCard: false })
}

function roll(state: GameState, turn: Turn, action: ActionOf<'roll'>) {
  if (action.seq !== state.seq) throw new Refusal('Someone else moved first. Check the board, then roll.')
  const player = seated(state, action.playerId)
  const { pending, turn: current } = state

  if (pending?.kind === 'rent' && pending.dice === null && pending.playerId === player.id) {
    const dice = turn.rollDice()
    pending.dice = dice[0] + dice[1]
    state.roll = { seq: ++state.seq, playerId: player.id, dice }
    note(state, 'dice', `${player.name} rolled ${dice[0]} + ${dice[1]} for the rent`)
    return
  }

  if (!current || current.playerId !== player.id)
    throw new Refusal(`It’s ${current ? seated(state, current.playerId).name : 'nobody'}’s turn to roll.`)
  mustBeSettled(state)
  if (current.phase !== 'roll') throw new Refusal(`${player.name} has already rolled. End the turn to carry on.`)

  const dice = turn.rollDice()
  const steps = dice[0] + dice[1]
  const doubles = dice[0] === dice[1]
  const text = `${player.name} rolled ${dice[0]} + ${dice[1]}`
  const target = spaceName(wrap(player.position + steps))
  state.roll = { seq: ++state.seq, playerId: player.id, dice }

  if (player.jailed) {
    current.phase = 'done'
    if (doubles) {
      release(player)
      note(state, 'jail', `${text}, left jail and moved to ${target}`)
      return walk(state, turn, player, steps)
    }
    player.failedRolls = Math.min(3, player.failedRolls + 1)
    note(state, 'jail', `${text} and missed doubles (${player.failedRolls} of 3)`)
    if (player.failedRolls < 3) return
    if (player.cash < JAIL_FINE) {
      state.pending = { kind: 'fine', playerId: player.id, steps }
      return
    }
    transfer(state, player.id, 'bank', JAIL_FINE, 'the jail fine', 'jail')
    release(player)
    return walk(state, turn, player, steps)
  }

  if (doubles && ++current.doubles === 3) {
    note(state, 'dice', `${text}, a third double in a row`)
    return sendToJail(state, turn, player)
  }
  current.phase = doubles ? 'roll' : 'done'
  note(state, 'dice', `${text} and moved to ${target}`)
  walk(state, turn, player, steps)
}

function leaveJail(state: GameState, turn: Turn, player: Player, by: 'fine' | 'card') {
  if (!player.jailed) throw new Refusal(`${player.name} isn’t in jail.`)
  if (by === 'fine') transfer(state, player.id, 'bank', JAIL_FINE, 'the jail fine', 'jail')
  else {
    const deck = (['chance', 'chest'] as const).find((name) => state.held[name] === player.id)
    if (!deck) throw new Refusal(`${player.name} has no Get Out of Jail Free card.`)
    returnJailCard(state, deck)
    note(state, 'jail', `${player.name} used Get Out of Jail Free`)
  }
  release(player)
  const { pending } = state
  if (pending?.kind === 'fine' && pending.playerId === player.id) {
    state.pending = null
    walk(state, turn, player, pending.steps)
  }
}

function dismiss(state: GameState) {
  const { pending } = state
  if (!pending) throw new Refusal('There is nothing left to settle here.')
  const player = seated(state, pending.playerId)
  if (pending.kind === 'fine') throw new Refusal(`${player.name} has to pay the fine before moving on.`)
  const place = spaceName(player.position)
  state.pending = null
  switch (pending.kind) {
    case 'buy':
      return note(state, 'deed', `${player.name} didn’t buy ${place}`)
    case 'rent':
      return note(state, 'money', `${player.name} settled ${place} by hand`)
    case 'tax':
      return note(state, 'money', `${player.name} settled ${place.toLowerCase()} by hand`)
    case 'draw':
      return note(state, 'card', `${player.name} skipped the ${place} card`)
  }
}

function settleCard(state: GameState, turn: Turn, skip: boolean) {
  const { drawn } = state
  if (!drawn || drawn.settled) throw new Refusal('That card is already settled.')
  drawn.settled = true
  const player = seated(state, drawn.playerId)
  const others = state.players.filter((p) => p.id !== player.id)
  const { effect } = CARDS[drawn.deck][drawn.card]
  const reason = `a ${DECK_NAMES[drawn.deck]} card`
  if (skip && effect.type !== 'keep') return

  switch (effect.type) {
    case 'receive':
      return transfer(state, 'bank', player.id, effect.amount, reason)
    case 'pay':
      return transfer(state, player.id, 'bank', effect.amount, reason)
    case 'collect-each':
      for (const other of others) transfer(state, other.id, player.id, effect.amount, reason)
      return
    case 'pay-each':
      mustAfford(player, effect.amount * others.length)
      for (const other of others) transfer(state, player.id, other.id, effect.amount, reason)
      return
    case 'repairs': {
      const { houses, hotels } = countBuildings(state, player.id)
      const cost = houses * effect.perHouse + hotels * effect.perHotel
      if (cost > 0) transfer(state, player.id, 'bank', cost, 'repairs')
      else note(state, 'card', `${player.name} has no buildings to repair`)
      return
    }
    case 'keep':
      state.held[drawn.deck] = player.id
      return note(state, 'card', `${player.name} kept a Get Out of Jail Free card`)
    case 'jail':
      return sendToJail(state, turn, player)
    case 'move': {
      const target = moveTarget(player.position, effect)
      const back = 'by' in effect && effect.by < 0
      note(state, 'card', `${player.name} moved to ${spaceName(target)}`)
      moveToken(state, turn, player, target, back ? 'back' : 'forward')
      land(state, turn, player, { dice: null, byCard: 'nearest' in effect })
    }
  }
}

/** Hands a deed over, for money or as a gift. Both trades and accepted offers end up here. */
function handOver(state: GameState, propertyId: string, toId: string, price: number) {
  const property = deed(propertyId)
  const holding = owned(state, property)
  const buyer = seated(state, toId)
  const seller = seated(state, holding.owner)
  if (buyer === seller) throw new Refusal(`${buyer.name} already owns ${property.name}.`)
  if (setHasBuildings(state, property)) throw new Refusal('Sell the buildings in this set before trading.')
  if (price > 0) transfer(state, buyer.id, seller.id, price, property.name, 'deed')
  else note(state, 'deed', `${seller.name} gave ${property.name} to ${buyer.name}`)
  holding.owner = buyer.id
}

function makeOffer(state: GameState, action: ActionOf<'offer'>) {
  const property = deed(action.propertyId)
  const seller = seated(state, owned(state, property).owner)
  const buyer = seated(state, action.buyer)
  if (buyer === seller) throw new Refusal(`${buyer.name} already owns ${property.name}.`)
  if (action.by !== seller.id && action.by !== buyer.id) throw new Refusal('An offer has to come from the buyer or the seller.')
  if (setHasBuildings(state, property)) throw new Refusal('Sell the buildings in this set before trading.')
  if (action.by === buyer.id) mustAfford(buyer, action.price)

  // One open offer per deed and buyer: a new price replaces the old one.
  state.offers = state.offers.filter((o) => o.propertyId !== property.id || o.buyer !== buyer.id)
  const price = action.price > 0 ? money(action.price) : 'nothing'
  note(
    state,
    'deed',
    action.by === seller.id
      ? `${seller.name} offered ${property.name} to ${buyer.name} for ${price}`
      : `${buyer.name} offered ${seller.name} ${price} for ${property.name}`,
  )
  state.offers.push({ id: ++state.seq, propertyId: property.id, by: action.by, seller: seller.id, buyer: buyer.id, price: action.price })
}

function answerOffer(state: GameState, action: ActionOf<'answer-offer'>) {
  const offer = state.offers.find((o) => o.id === action.offerId)
  if (!offer) throw new Refusal('That offer is no longer open.')
  const player = seated(state, action.playerId)
  if (player.id !== offer.seller && player.id !== offer.buyer) throw new Refusal('That offer is between two other players.')
  const { name } = deed(offer.propertyId)
  state.offers = state.offers.filter((o) => o !== offer)
  if (!action.accept) {
    note(state, 'deed', player.id === offer.by ? `${player.name} withdrew the offer for ${name}` : `${player.name} turned down the offer for ${name}`)
    return
  }
  if (player.id === offer.by) throw new Refusal('The other player has to accept this offer.')
  handOver(state, offer.propertyId, offer.buyer, offer.price)
}

/** A player gives up. Whoever they owe rent to gets everything they have, otherwise the bank does. */
function goBankrupt(state: GameState, player: Player) {
  const { pending } = state
  const creditorId = pending?.kind === 'rent' && pending.playerId === player.id ? state.holdings[pending.propertyId]?.owner : undefined
  const creditor = creditorId ? seated(state, creditorId) : null
  if (creditor) {
    for (const property of deedsOf(state, player.id)) {
      const holding = state.holdings[property.id]
      if (property.kind === 'street') player.cash += (holding.houses * houseCost(property)) / 2
      holding.houses = 0
      holding.owner = creditor.id
    }
    for (const deck of ['chance', 'chest'] as const) if (state.held[deck] === player.id) state.held[deck] = creditor.id
    if (player.cash > 0) transfer(state, player.id, creditor.id, player.cash, 'what they owed')
  }
  unseat(state, player)
  note(state, 'table', `${player.name} is out; everything they had went to ${creditor?.name ?? 'the bank'}`)
}

/** Clears anything the last action made pointless. */
function tidy(state: GameState) {
  const present = (id: string) => state.players.some((p) => p.id === id)
  state.offers = state.offers.filter((offer) => {
    const property = findProperty(offer.propertyId)
    return property && state.holdings[offer.propertyId]?.owner === offer.seller && present(offer.buyer) && !setHasBuildings(state, property)
  })

  const { pending } = state
  if (!pending) return
  if (!present(pending.playerId)) state.pending = null
  else if (pending.kind === 'buy' && state.holdings[pending.propertyId]) state.pending = null
  else if (pending.kind === 'rent') {
    const holding = state.holdings[pending.propertyId]
    if (!holding || holding.mortgaged || holding.owner === pending.playerId) state.pending = null
  }
}

function apply(state: GameState, action: Action, turn: Turn): void {
  switch (action.type) {
    case 'start':
      if (state.players.length) throw new Refusal('This game has already started.')
      for (const name of action.names) seatPlayer(state, name, action.startingCash)
      return startTurn(state, state.players[0].id)
    case 'add-player':
      seatPlayer(state, action.name, action.startingCash)
      if (!state.turn) startTurn(state, state.players[0].id)
      return
    case 'remove-player': {
      const player = seated(state, action.playerId)
      unseat(state, player)
      return note(state, 'table', `${player.name} left; their deeds went back to the bank`)
    }
    case 'bankrupt':
      return goBankrupt(state, seated(state, action.playerId))
    case 'reset':
      Object.assign(state, emptyTable())
      return
    case 'roll':
      return roll(state, turn, action)
    case 'end-turn': {
      const player = seated(state, action.playerId)
      if (state.turn?.playerId !== player.id) throw new Refusal(`${player.name}’s turn is already over.`)
      mustBeSettled(state)
      if (state.turn.phase !== 'done') throw new Refusal(`${player.name} still has a roll to take.`)
      return startTurn(state, playerAfter(state, player.id).id)
    }
    case 'give-turn': {
      const player = seated(state, action.playerId)
      mustBeSettled(state)
      startTurn(state, player.id)
      return note(state, 'table', `The turn went to ${player.name}`)
    }
    case 'skip-turn': {
      const player = seated(state, action.playerId)
      if (state.turn?.playerId !== player.id) throw new Refusal(`${player.name}’s turn is already over.`)
      if (state.pending?.kind === 'buy') state.pending = null
      mustBeSettled(state)
      const next = playerAfter(state, player.id)
      startTurn(state, next.id)
      return note(state, 'table', `The host skipped ${player.name}. It’s ${next.name}’s turn`)
    }
    case 'dismiss':
      return dismiss(state)
    case 'transfer':
      return transfer(state, action.from, action.to, action.amount)
    case 'pass-go':
      return transfer(state, 'bank', action.playerId, GO_PAY, 'passing GO')
    case 'tax': {
      const { pending } = state
      payTax(state, seated(state, action.playerId), action.tax)
      if (pending?.kind === 'tax' && pending.playerId === action.playerId && pending.tax === action.tax) state.pending = null
      return
    }
    case 'go-to-jail': {
      const player = seated(state, action.playerId)
      if (player.jailed) throw new Refusal(`${player.name} is already in jail.`)
      return sendToJail(state, turn, player)
    }
    case 'leave-jail':
      return leaveJail(state, turn, seated(state, action.playerId), action.by)
    case 'buy': {
      const property = deed(action.propertyId)
      if (state.holdings[property.id]) throw new Refusal(`${property.name} is already owned.`)
      transfer(state, action.playerId, 'bank', action.price, property.name, 'deed')
      state.holdings[property.id] = { owner: action.playerId, houses: 0, mortgaged: false }
      return
    }
    case 'rent': {
      const property = deed(action.propertyId)
      const holding = owned(state, property)
      if (holding.mortgaged) throw new Refusal(`${property.name} is mortgaged, so no rent is due.`)
      if (property.kind === 'utility' && !action.dice) throw new Refusal('Enter the dice total, from 2 to 12.')
      transfer(state, action.payerId, holding.owner, rentDue(state, property, action), `rent on ${property.name}`)
      const { pending } = state
      if (pending?.kind === 'rent' && pending.playerId === action.payerId && pending.propertyId === property.id) state.pending = null
      return
    }
    case 'build': {
      const property = deed(action.propertyId)
      const holding = owned(state, property)
      const blocker = buildBlocker(state, property)
      if (blocker || property.kind !== 'street') throw new Refusal(blocker ?? 'Only streets can be built on.')
      const what = holding.houses === 4 ? 'a hotel' : 'a house'
      transfer(state, holding.owner, 'bank', houseCost(property), `${what} on ${property.name}`, 'deed')
      holding.houses++
      return
    }
    case 'sell-building': {
      const property = deed(action.propertyId)
      const holding = owned(state, property)
      if (property.kind !== 'street' || holding.houses === 0) throw new Refusal(`${property.name} has no buildings to sell.`)
      const what = holding.houses === 5 ? 'the hotel' : 'a house'
      transfer(state, 'bank', holding.owner, houseCost(property) / 2, `${what} on ${property.name}`, 'deed')
      holding.houses--
      return
    }
    case 'mortgage': {
      const property = deed(action.propertyId)
      const holding = owned(state, property)
      if (holding.mortgaged) throw new Refusal(`${property.name} is already mortgaged.`)
      if (setHasBuildings(state, property)) throw new Refusal('Sell the buildings in this set before mortgaging.')
      transfer(state, 'bank', holding.owner, mortgageValue(property), `mortgaging ${property.name}`, 'deed')
      holding.mortgaged = true
      return
    }
    case 'unmortgage': {
      const property = deed(action.propertyId)
      const holding = owned(state, property)
      if (!holding.mortgaged) throw new Refusal(`${property.name} isn’t mortgaged.`)
      transfer(state, holding.owner, 'bank', unmortgageCost(property), `lifting the mortgage on ${property.name}`, 'deed')
      holding.mortgaged = false
      return
    }
    case 'trade':
      return handOver(state, action.propertyId, action.toId, action.price)
    case 'offer':
      return makeOffer(state, action)
    case 'answer-offer':
      return answerOffer(state, action)
    case 'return-deed': {
      const property = deed(action.propertyId)
      owned(state, property)
      if (setHasBuildings(state, property)) throw new Refusal('Sell the buildings in this set before returning it.')
      delete state.holdings[property.id]
      return note(state, 'deed', `${property.name} went back to the bank`)
    }
    case 'draw': {
      const player = seated(state, action.playerId)
      const { pending } = state
      if (pending?.kind === 'draw' && pending.playerId === player.id && pending.deck === action.deck) state.pending = null
      mustBeSettled(state)
      if (!state.decks[action.deck].length) reshuffle(state, action.deck)
      const card = state.decks[action.deck].pop()!
      note(state, 'card', `${player.name} drew ${DECK_NAMES[action.deck]}: ${CARDS[action.deck][card].text}`)
      state.drawn = { seq: state.seq, deck: action.deck, card, playerId: player.id, settled: false }
      return
    }
    case 'settle-card':
      return settleCard(state, turn, action.skip ?? false)
    case 'shuffle':
      if (cardWaiting(state)) throw new Refusal('Settle the card on the table first.')
      reshuffle(state, 'chance')
      reshuffle(state, 'chest')
      return note(state, 'card', 'Both decks were reshuffled')
  }
}
