import { Lock } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { DECK_NAMES, findProperty, GO_PAY, JAIL_FINE, propertyColor, SPACES, spaceName, TAXES } from '../../shared/board.js'
import { cardWaiting, hasJailCard, money, rentDue } from '../../shared/rules.js'
import type { GameState, Pending, Player } from '../../shared/schema.js'
import { useReplay } from '../lib/replay.js'
import { controls, type Session } from '../lib/session.js'
import { cn } from '../lib/utils.js'
import { BankruptButton } from './Bankrupt.js'
import { Board } from './Board.js'
import { Dice } from './Dice.js'
import { DrawnCard } from './DrawnCard.js'
import { Avatar, Cash, LogList } from './pieces.js'
import { Button } from './ui.js'

const joined = (session: Session, player: Player) => !session.seat || session.seat.taken.includes(player.id)

export function PlayTab({ session, onOpenDeed }: { session: Session; onOpenDeed: (propertyId: string) => void }) {
  const { view: state, positions, dice, stage, hopping } = useReplay(session.state)
  const [throwing, setThrowing] = useState(false)
  const { turn, pending } = state
  const player = state.players.find((p) => p.id === turn?.playerId)
  if (!turn || !player) return null

  const busy = stage !== 'still'
  const rollForRent = pending?.kind === 'rent' && pending.dice === null
  const roller = rollForRent ? state.players.find((p) => p.id === pending.playerId)! : player
  const clear = !pending && !cardWaiting(state)
  const canRoll = rollForRent || (clear && turn.phase === 'roll')
  const mine = controls(session, roller.id)

  async function roll() {
    setThrowing(true)
    await session.dispatch({ type: 'roll', playerId: roller.id, seq: session.state.seq })
    setThrowing(false)
  }

  const captionStyle = 'grid h-11 place-items-center text-sm font-semibold sm:h-13 sm:text-base'
  const buttonStyle = 'sm:h-13 sm:px-6 sm:text-base'
  let centre: ReactNode
  if (busy || throwing) centre = <p className={captionStyle}>{stage === 'moving' ? `${player.name} is moving` : 'Rolling'}</p>
  else if (canRoll && mine)
    centre = (
      <Button variant="ink" className={buttonStyle} onClick={roll}>
        {rollForRent ? 'Roll for the rent' : turn.doubles > 0 ? 'Roll again' : session.seat ? 'Roll your dice' : `Roll for ${player.name}`}
      </Button>
    )
  else if (canRoll)
    centre = <p className={captionStyle}>{joined(session, roller) ? `Only ${roller.name} can roll` : `Waiting for ${roller.name} to join`}</p>
  else if (clear && mine)
    centre = (
      <Button variant="ink" className={buttonStyle} onClick={() => session.dispatch({ type: 'end-turn', playerId: player.id })}>
        {session.seat ? 'End your turn' : `End ${player.name}’s turn`}
      </Button>
    )
  else if (clear) centre = <p className={captionStyle}>{player.name} is finishing up</p>
  else centre = <p className={captionStyle}>{spaceName(player.position)}</p>

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-6">
      <Board
        state={state}
        positions={positions}
        hopping={hopping}
        activeId={player.id}
        onSelect={onOpenDeed}
        className="mx-auto max-w-[min(100%,calc(100dvh-8rem))] max-lg:max-w-[42rem] lg:sticky lg:top-24"
      >
        <div className="flex h-full flex-col items-center justify-center gap-[4cqw] text-center">
          <p className="type-sign text-[7cqw] leading-none">{player.name}</p>
          <Dice dice={dice.values} rollKey={dice.key} rolling={stage === 'rolling'} waiting={throwing} size="13cqw" />
          {centre}
        </div>
      </Board>
      <div className="min-w-0 space-y-5">
        <div aria-live="polite">
          {busy ? (
            <StatusPanel title={stage === 'rolling' ? `${roller.name} rolls…` : `${player.name} is moving`}>
              {stage === 'moving' && `${dice.values[0]} + ${dice.values[1]} makes ${dice.values[0] + dice.values[1]}.`}
            </StatusPanel>
          ) : cardWaiting(state) ? (
            <DrawnCard session={session} state={state} compact />
          ) : pending ? (
            <PendingPanel session={session} state={state} pending={pending} onOpenDeed={onOpenDeed} />
          ) : player.jailed && turn.phase === 'roll' ? (
            <JailPanel session={session} state={state} player={player} />
          ) : (
            <TurnPanel state={state} player={player} />
          )}
        </div>
        <Standings session={session} state={state} busy={busy} />
        <section className="panel p-5" aria-labelledby="play-log">
          <h2 id="play-log" className="mb-1 text-lg font-bold">
            Latest at the table
          </h2>
          <LogList entries={state.log.slice(0, 5)} />
        </section>
      </div>
    </div>
  )
}

function StatusPanel({ title, band, children, actions }: { title: string; band?: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <section className="panel min-h-32 overflow-hidden">
      {band && <div className="h-3" style={{ background: band }} />}
      <div className="p-5">
        <h2 className="text-xl leading-tight font-bold text-balance">{title}</h2>
        {children && <div className="mt-1.5 text-muted-foreground">{children}</div>}
        {actions && <div className="mt-4 flex flex-wrap gap-2">{actions}</div>}
      </div>
    </section>
  )
}

const shortfall = (player: Player, amount: number) =>
  player.cash < amount
    ? `${player.name} has ${money(player.cash)}, so is ${money(amount - player.cash)} short. Mortgage or sell something first.`
    : null

/** What the board is waiting for. Everyone sees it; only the player it belongs to gets the buttons. */
function PendingPanel({
  session,
  state,
  pending,
  onOpenDeed,
}: {
  session: Session
  state: GameState
  pending: Pending
  onOpenDeed: (propertyId: string) => void
}) {
  const { dispatch, seat } = session
  const player = state.players.find((p) => p.id === pending.playerId)!
  const mine = controls(session, player.id)
  const byHand = (label: string) => (
    <Button variant="ghost" onClick={() => dispatch({ type: 'dismiss' })}>
      {label}
    </Button>
  )
  const bankrupt = mine && <BankruptButton session={session} state={state} player={player} />

  switch (pending.kind) {
    case 'buy': {
      const property = findProperty(pending.propertyId)!
      const short = shortfall(player, property.price)
      return (
        <StatusPanel
          band={propertyColor(property)}
          title={`${property.name} is for sale`}
          actions={
            <>
              {mine && (
                <Button disabled={!!short} onClick={() => dispatch({ type: 'buy', propertyId: property.id, playerId: player.id, price: property.price })}>
                  Buy for {money(property.price)}
                </Button>
              )}
              <Button variant="outline" onClick={() => onOpenDeed(property.id)}>
                {seat ? 'See deed' : 'See deed or auction'}
              </Button>
              {mine && byHand('Don’t buy')}
            </>
          }
        >
          {mine ? (short ?? `${player.name} would have ${money(player.cash - property.price)} left.`) : `${player.name} is deciding whether to buy it.`}
        </StatusPanel>
      )
    }
    case 'rent': {
      const property = findProperty(pending.propertyId)!
      const owner = state.players.find((p) => p.id === state.holdings[property.id].owner)!
      const letOff = seat ? seat.me === owner.id && byHand(`Let ${player.name} off`) : byHand('Settle by hand')
      const title = `${property.name} belongs to ${owner.name}`
      if (pending.dice === null && property.kind === 'utility')
        return (
          <StatusPanel band={propertyColor(property)} title={title} actions={letOff || undefined}>
            The card asks for 10 × the dice. {player.name} rolls again to set the rent.
          </StatusPanel>
        )
      const rent = rentDue(state, property, pending)
      const short = shortfall(player, rent)
      return (
        <StatusPanel
          band={propertyColor(property)}
          title={title}
          actions={
            (mine || letOff) && (
              <>
                {mine && (
                  <Button
                    disabled={!!short}
                    onClick={() =>
                      dispatch({ type: 'rent', propertyId: property.id, payerId: player.id, dice: pending.dice ?? undefined, byCard: pending.byCard })
                    }
                  >
                    Pay {owner.name} {money(rent)}
                  </Button>
                )}
                {letOff}
                {bankrupt}
              </>
            )
          }
        >
          {short ?? `${player.name} owes ${money(rent)} in rent.`}
        </StatusPanel>
      )
    }
    case 'draw':
      return (
        <StatusPanel
          title={`${player.name} landed on ${DECK_NAMES[pending.deck]}`}
          actions={
            mine && (
              <>
                <Button onClick={() => dispatch({ type: 'draw', deck: pending.deck, playerId: player.id })}>Draw a card</Button>
                {!seat && byHand('Skip the card')}
              </>
            )
          }
        >
          {mine ? 'The bank does what the card says, and moves the token too.' : `Waiting for ${player.name} to draw.`}
        </StatusPanel>
      )
    case 'tax': {
      const { label, amount } = TAXES[pending.tax]
      const short = shortfall(player, amount)
      return (
        <StatusPanel
          title={`${label} of ${money(amount)} is due`}
          actions={
            mine && (
              <>
                <Button disabled={!!short} onClick={() => dispatch({ type: 'tax', playerId: player.id, tax: pending.tax })}>
                  Pay {money(amount)}
                </Button>
                {!seat && byHand('Settle by hand')}
                {bankrupt}
              </>
            )
          }
        >
          {short}
        </StatusPanel>
      )
    }
    case 'fine': {
      const short = shortfall(player, JAIL_FINE)
      return (
        <StatusPanel
          title={`${player.name} has to pay the ${money(JAIL_FINE)} fine`}
          actions={
            mine && (
              <>
                <Button disabled={!!short} onClick={() => dispatch({ type: 'leave-jail', playerId: player.id, by: 'fine' })}>
                  Pay {money(JAIL_FINE)} and move {pending.steps}
                </Button>
                {hasJailCard(state, player.id) && (
                  <Button variant="outline" onClick={() => dispatch({ type: 'leave-jail', playerId: player.id, by: 'card' })}>
                    Use Get Out of Jail Free
                  </Button>
                )}
                {bankrupt}
              </>
            )
          }
        >
          That was the third missed roll. {short}
        </StatusPanel>
      )
    }
  }
}

function JailPanel({ session, state, player }: { session: Session; state: GameState; player: Player }) {
  return (
    <StatusPanel
      title={`${player.name} is in jail`}
      actions={
        controls(session, player.id) && (
          <>
            <Button variant="outline" onClick={() => session.dispatch({ type: 'leave-jail', playerId: player.id, by: 'fine' })}>
              Pay {money(JAIL_FINE)} fine
            </Button>
            {hasJailCard(state, player.id) && (
              <Button variant="outline" onClick={() => session.dispatch({ type: 'leave-jail', playerId: player.id, by: 'card' })}>
                Use Get Out of Jail Free
              </Button>
            )}
          </>
        )
      }
    >
      Roll doubles to get out, or leave first and then roll. Missed rolls: {player.failedRolls} of 3.
    </StatusPanel>
  )
}

function TurnPanel({ state, player }: { state: GameState; player: Player }) {
  const turn = state.turn!
  if (state.players.length === 1) return <StatusPanel title={`${player.name} wins!`}>Everyone else is out of the game.</StatusPanel>
  if (turn.phase === 'roll')
    return turn.doubles > 0 ? (
      <StatusPanel title={`Doubles! ${player.name} rolls again`}>
        {turn.doubles === 2 ? 'A third double in a row goes straight to jail.' : whereabouts(state, player)}
      </StatusPanel>
    ) : (
      <StatusPanel title={`${player.name} to roll`}>
        On {spaceName(player.position)}, with {money(player.cash)}.
      </StatusPanel>
    )
  return (
    <StatusPanel title={player.jailed ? `${player.name} is in jail` : `${player.name} is on ${spaceName(player.position)}`}>
      {whereabouts(state, player)}
    </StatusPanel>
  )
}

function whereabouts(state: GameState, player: Player) {
  if (player.jailed)
    return player.failedRolls > 0
      ? `No doubles this time. Missed rolls: ${player.failedRolls} of 3.`
      : 'Their next turn starts with a roll for doubles, the fine, or a card.'
  const space = SPACES[player.position]
  if (space.kind === 'property') {
    const holding = state.holdings[space.id]
    if (!holding) return 'Still for sale by the bank.'
    if (holding.owner === player.id) return `${player.name} owns this one.`
    return holding.mortgaged ? 'It’s mortgaged, so there’s no rent.' : 'Settled. Nothing more to pay.'
  }
  if (space.kind !== 'corner') return 'Settled. Nothing more to pay.'
  if (space.label === 'GO') return `The bank paid ${money(GO_PAY)}.`
  return space.label === 'Jail' ? 'Just visiting.' : 'Nothing to pay here.'
}

function Standings({ session, state, busy }: { session: Session; state: GameState; busy: boolean }) {
  const { seat, dispatch } = session
  const settled = !busy && !cardWaiting(state) && (!state.pending || (!!seat && state.pending.kind === 'buy'))
  return (
    <section aria-labelledby="standings">
      <h2 id="standings" className="sr-only">
        Players
      </h2>
      <ul className="panel divide-y px-4">
        {state.players.map((player) => {
          const active = player.id === state.turn?.playerId
          const isMe = seat?.me === player.id
          const place = player.jailed ? 'In jail' : spaceName(player.position)
          return (
            <li key={player.id} className="flex items-center gap-3 py-2.5" aria-current={active || undefined}>
              <Avatar player={player} className={cn(active && 'ring-[3px] ring-primary')} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 font-semibold">
                  <span className="truncate">{player.name}</span>
                  {isMe && <span className="shrink-0 font-normal text-muted-foreground">(you)</span>}
                  {player.jailed && <Lock className="size-3.5 shrink-0" aria-hidden />}
                </span>
                <span className="block truncate text-sm text-muted-foreground">{joined(session, player) ? place : 'Not picked yet'}</span>
              </span>
              <Cash cash={player.cash} className="text-lg" />
              {!seat && !active ? (
                <Button
                  variant="ghost"
                  className="w-20 px-0"
                  disabled={!settled}
                  aria-label={`Give the turn to ${player.name}`}
                  onClick={() => dispatch({ type: 'give-turn', playerId: player.id })}
                >
                  Give turn
                </Button>
              ) : seat?.isHost && active && !isMe && state.players.length > 1 ? (
                <Button
                  variant="ghost"
                  className="w-20 px-0"
                  disabled={!settled}
                  aria-label={`Skip ${player.name}’s turn`}
                  onClick={() => dispatch({ type: 'skip-turn', playerId: player.id })}
                >
                  Skip turn
                </Button>
              ) : (
                <span className="w-20 text-center text-sm text-muted-foreground">{active ? (isMe ? 'Your turn' : 'Their turn') : ''}</span>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
