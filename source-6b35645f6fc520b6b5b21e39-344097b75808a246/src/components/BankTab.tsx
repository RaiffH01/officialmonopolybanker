import { Lock } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { JAIL_FINE, MAX_PLAYERS, propertyColor } from '../../shared/board.js'
import { debtOf, deedsOf, hasJailCard, money, netWorth } from '../../shared/rules.js'
import type { Player } from '../../shared/schema.js'
import { controls, type Session } from '../lib/session.js'
import { cn } from '../lib/utils.js'
import { AddPlayer } from './AddPlayer.js'
import { LeaveGameButton } from './Bankrupt.js'
import { Avatar, Cash, LogList, PlayerPicker } from './pieces.js'
import { Button, Confirm, Input, Segmented } from './ui.js'

export function BankTab({
  session,
  player,
  onSelectPlayer,
  onOpenDeed,
}: {
  session: Session
  player: Player
  onSelectPlayer: (id: string) => void
  onOpenDeed: (propertyId: string) => void
}) {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[21rem_minmax(0,1fr)]">
      <Accounts session={session} selectedId={player.id} onSelect={onSelectPlayer} />
      <Desk key={player.id} session={session} player={player} onOpenDeed={onOpenDeed} />
    </div>
  )
}

/** Everyone's balance. On a shared device each one opens; online only your own does. */
function Accounts({ session, selectedId, onSelect }: { session: Session; selectedId: string; onSelect: (id: string) => void }) {
  const { state, seat } = session
  return (
    <section aria-labelledby="accounts-heading">
      <h2 id="accounts-heading" className="mb-3 text-lg font-bold">
        Accounts
      </h2>
      <ul className="grid grid-cols-2 gap-2 lg:grid-cols-1">
        {state.players.map((player) => {
          const deeds = deedsOf(state, player.id)
          const selected = player.id === selectedId
          const content = (
            <>
              <span className="flex w-full min-w-0 flex-col gap-2 lg:flex-row lg:items-center lg:gap-3">
                <span className="flex min-w-0 flex-1 items-center gap-2 lg:gap-3">
                  <Avatar player={player} />
                  <span className="truncate font-semibold">{player.name}</span>
                  {player.jailed && (
                    <>
                      <Lock className="size-3.5 shrink-0" aria-hidden />
                      <span className="sr-only">in jail</span>
                    </>
                  )}
                </span>
                <Cash cash={player.cash} className="self-start text-2xl leading-none lg:self-auto" />
              </span>
              <span className="flex h-2 gap-0.5" aria-hidden>
                {deeds.map((deed) => (
                  <span key={deed.id} className="h-2 w-full max-w-3 rounded-[1px] ring-1 ring-white/40" style={{ background: propertyColor(deed) }} />
                ))}
              </span>
              <span className="sr-only">
                {deeds.length} {deeds.length === 1 ? 'property' : 'properties'}
              </span>
            </>
          )
          const style = cn(
            'panel flex w-full flex-col gap-2 p-3 text-left lg:p-4',
            selected && 'border-primary bg-primary text-primary-foreground',
          )
          return (
            <li key={player.id} className="min-w-0">
              {seat ? (
                <div className={style} aria-current={selected || undefined}>
                  {content}
                </div>
              ) : (
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onSelect(player.id)}
                  className={cn(
                    style,
                    'cursor-pointer outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none',
                    !selected && 'hover:border-foreground/50',
                  )}
                >
                  {content}
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {state.players.length < MAX_PLAYERS && (!seat || seat.isHost) && (
        <div className="mt-2">
          <AddPlayer session={session} />
        </div>
      )}
    </section>
  )
}

function Desk({ session, player, onOpenDeed }: { session: Session; player: Player; onOpenDeed: (propertyId: string) => void }) {
  const { state, seat, dispatch } = session
  const [removing, setRemoving] = useState(false)
  const deeds = deedsOf(state, player.id)
  if (!controls(session, player.id)) return null

  return (
    <div className="min-w-0 space-y-6">
      <section className="panel p-5 sm:p-7" aria-labelledby="desk-heading">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
          <div>
            <h2 id="desk-heading" className="text-lg font-bold">
              {player.name}
            </h2>
            <Cash cash={player.cash} className="mt-1 text-5xl leading-none sm:text-6xl" />
          </div>
          <p className="text-muted-foreground">
            Net worth <strong className="font-semibold text-card-foreground tabular-nums">{money(netWorth(state, player))}</strong>
          </p>
        </div>
        {seat ? (
          <p className="mt-4 text-sm text-muted-foreground">
            This is your account, and only you can spend from it. The dice take care of GO, taxes and jail.
          </p>
        ) : (
          <>
            <div className="mt-6 grid grid-cols-2 gap-2 xl:grid-cols-4">
              <Button variant="outline" onClick={() => dispatch({ type: 'pass-go', playerId: player.id })}>
                Pass GO +£200
              </Button>
              <Button variant="outline" onClick={() => dispatch({ type: 'tax', playerId: player.id, tax: 'income' })}>
                Income tax £200
              </Button>
              <Button variant="outline" onClick={() => dispatch({ type: 'tax', playerId: player.id, tax: 'super' })}>
                Super tax £100
              </Button>
              <Button variant="outline" disabled={player.jailed} onClick={() => dispatch({ type: 'go-to-jail', playerId: player.id })}>
                {player.jailed ? 'In jail' : 'Go to jail'}
              </Button>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">The dice take care of these. Use the buttons only to put something right.</p>
          </>
        )}
      </section>

      {player.jailed && (
        <section className="panel border-destructive p-5 sm:p-7" aria-labelledby="jail-heading">
          <h3 id="jail-heading" className="flex items-center gap-2 text-lg font-bold">
            <Lock className="size-5" aria-hidden /> {player.name} is in jail
          </h3>
          <p className="mt-1 text-muted-foreground">
            Missed rolls: {player.failedRolls} of 3. Roll for doubles on the Play tab, pay {money(JAIL_FINE)}, or use a card. A third miss pays the fine
            automatically.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={() => dispatch({ type: 'leave-jail', playerId: player.id, by: 'fine' })}>Pay {money(JAIL_FINE)} fine</Button>
            {hasJailCard(state, player.id) && (
              <Button variant="outline" onClick={() => dispatch({ type: 'leave-jail', playerId: player.id, by: 'card' })}>
                Use Get Out of Jail Free
              </Button>
            )}
          </div>
        </section>
      )}

      <MoveMoney session={session} player={player} />

      <section className="panel p-5 sm:p-7" aria-labelledby="deeds-heading">
        <h3 id="deeds-heading" className="text-lg font-bold">
          {player.name}’s deeds
        </h3>
        {deeds.length ? (
          <ul className="mt-4 flex flex-wrap gap-2">
            {deeds.map((deed) => {
              const holding = state.holdings[deed.id]
              return (
                <li key={deed.id}>
                  <button
                    type="button"
                    onClick={() => onOpenDeed(deed.id)}
                    className={cn(
                      'plate flex h-11 cursor-pointer items-stretch overflow-hidden outline-none focus-visible:ring-[3px] focus-visible:ring-ring',
                      holding.mortgaged && 'hatched',
                    )}
                  >
                    <span className="w-2" style={{ background: propertyColor(deed) }} />
                    <span className="flex items-center gap-2 px-3">
                      <span className="type-sign text-base leading-none">{deed.name}</span>
                      {holding.mortgaged && <span className="text-xs text-plate-mute">Mortgaged</span>}
                      {holding.houses > 0 && (
                        <span className="text-xs font-semibold text-plate-mute">{holding.houses === 5 ? 'Hotel' : `×${holding.houses}`}</span>
                      )}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="mt-2 text-muted-foreground">
            No deeds yet. The bank offers one whenever {player.name} lands on a property that’s for sale.
          </p>
        )}
      </section>

      {state.log.length > 0 && (
        <section className="panel p-5 sm:p-7" aria-labelledby="recent-heading">
          <h3 id="recent-heading" className="mb-2 text-lg font-bold">
            Latest at the table
          </h3>
          <LogList entries={state.log.slice(0, 4)} />
        </section>
      )}

      {seat ? (
        <LeaveGameButton session={session} player={player} />
      ) : (
        <>
          <Button variant="ghost" className="text-destructive" onClick={() => setRemoving(true)}>
            Remove {player.name} from the game
          </Button>
          <Confirm
            open={removing}
            onOpenChange={setRemoving}
            title={`Remove ${player.name}?`}
            description="Their account closes and their deeds go back to the bank."
            confirmLabel="Remove player"
            onConfirm={() => void dispatch({ type: 'remove-player', playerId: player.id })}
          />
        </>
      )}
    </div>
  )
}

const NOTES = [
  [1, '#f4f4ee'],
  [5, '#f3b6c4'],
  [10, '#f3e08a'],
  [20, '#a9d6a4'],
  [50, '#9cc3e6'],
  [100, '#e3cfa8'],
  [500, '#f0ae5c'],
] as const

/** Pays another account. Taking money is for a shared device only: online, it's never yours to take. */
function MoveMoney({ session, player }: { session: Session; player: Player }) {
  const { state, seat } = session
  const others = state.players.filter((p) => p.id !== player.id)
  const amountId = useId()
  const [direction, setDirection] = useState<'pay' | 'receive'>('pay')
  const [otherId, setOtherId] = useState('bank')
  const [text, setText] = useState('')
  const other = others.find((p) => p.id === otherId)
  const account = other?.id ?? 'bank'
  const accountName = other?.name ?? 'the bank'
  const amount = Number(text)
  const paying = !!seat || direction === 'pay'
  const owing = !!seat && debtOf(state, player.id) > 0

  async function submit(event: FormEvent) {
    event.preventDefault()
    const [from, to] = paying ? [player.id, account] : [account, player.id]
    if (await session.dispatch({ type: 'transfer', from, to, amount })) setText('')
  }

  return (
    <form onSubmit={submit} className="panel space-y-6 p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-bold">{seat ? 'Pay someone' : 'Move money'}</h3>
        {!seat && (
          <Segmented
            label="Direction"
            value={direction}
            onChange={setDirection}
            options={[
              { value: 'pay', label: 'Pay' },
              { value: 'receive', label: 'Receive' },
            ]}
          />
        )}
      </div>
      <PlayerPicker
        label={paying ? `${player.name} pays` : `${player.name} receives from`}
        includeBank
        players={others}
        value={account}
        onChange={setOtherId}
      />
      <div>
        <label htmlFor={amountId} className="mb-2 block text-sm font-medium text-muted-foreground">
          Amount
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <span
              aria-hidden
              className="type-money pointer-events-none absolute inset-y-0 left-4 grid place-items-center text-2xl text-muted-foreground"
            >
              £
            </span>
            <Input
              id={amountId}
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              placeholder="0"
              value={text}
              onChange={(event) => setText(event.target.value)}
              className="type-money h-14 pl-10 text-2xl"
            />
          </div>
          {text !== '' && (
            <Button variant="ghost" type="button" className="h-14" onClick={() => setText('')}>
              Clear
            </Button>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {NOTES.map(([value, color]) => (
            <button
              key={value}
              type="button"
              className="banknote type-money text-base"
              style={{ background: color }}
              aria-label={`Add £${value}`}
              onClick={() => setText(String((Number(text) || 0) + value))}
            >
              {value}
            </button>
          ))}
        </div>
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={!(amount > 0) || owing}>
        {owing
          ? 'Settle what you owe first'
          : amount > 0
            ? paying
              ? `Pay ${accountName} ${money(amount)}`
              : `Take ${money(amount)} from ${accountName}`
            : 'Enter an amount'}
      </Button>
    </form>
  )
}
