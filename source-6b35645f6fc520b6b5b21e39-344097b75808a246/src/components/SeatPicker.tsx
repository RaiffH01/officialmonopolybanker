import { Lock } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { money } from '../../shared/rules.js'
import type { Seat, Session } from '../lib/session.js'
import { cn } from '../lib/utils.js'
import { Avatar } from './pieces.js'
import { Button } from './ui.js'

/** The way into an online game: nobody sees the table until they have picked a free player. */
export function SeatPicker({ session, seat, onInvite }: { session: Session; seat: Seat; onInvite: () => void }) {
  const { players } = session.state
  const name = useId()
  const [picked, setPicked] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const choice = players.find((p) => p.id === picked && !seat.taken.includes(p.id))
  const full = players.every((p) => seat.taken.includes(p.id))

  async function sitDown(event: FormEvent) {
    event.preventDefault()
    if (!choice) return
    setSending(true)
    await seat.claim(choice.id)
    setSending(false)
  }

  return (
    <main className="mx-auto grid w-full max-w-content gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_30rem] lg:gap-16 lg:py-20">
      <div>
        <h1 className="type-sign text-5xl leading-[0.92] sm:text-7xl">Which player are you?</h1>
        <p className="mt-5 max-w-md text-lg text-muted-foreground">
          You’ll play as them for the whole game. Only you can roll their dice, spend their money and manage their properties, and you can’t do any
          of that for anyone else.
        </p>
        {seat.isHost && (
          <div className="mt-6 max-w-md space-y-4">
            <p>You’re the host. Pick your own player, then share the code so everyone else can pick theirs.</p>
            <Button type="button" variant="outline" onClick={onInvite}>
              Invite and manage players
            </Button>
          </div>
        )}
      </div>

      <form onSubmit={sitDown} className="panel space-y-6 self-start p-5 sm:p-7">
        <fieldset>
          <legend className="mb-3 text-sm font-medium text-muted-foreground">Players in this game</legend>
          <div className="space-y-2">
            {players.map((player) => {
              const taken = seat.taken.includes(player.id)
              return (
                <label
                  key={player.id}
                  className={cn(
                    'flex min-h-16 items-center gap-3 rounded-md border border-input px-4 transition-colors motion-reduce:transition-none',
                    taken
                      ? 'text-muted-foreground'
                      : 'cursor-pointer hover:border-foreground/50 has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50',
                  )}
                >
                  <input
                    type="radio"
                    className="sr-only"
                    name={name}
                    disabled={taken}
                    checked={choice?.id === player.id}
                    onChange={() => setPicked(player.id)}
                  />
                  <Avatar player={player} className={cn(taken && 'opacity-50')} />
                  <span className="min-w-0 flex-1 truncate font-semibold">{player.name}</span>
                  {taken ? (
                    <span className="flex items-center gap-1.5 text-sm">
                      <Lock className="size-3.5" aria-hidden /> Taken
                    </span>
                  ) : (
                    <span className="type-money">{money(player.cash)}</span>
                  )}
                </label>
              )
            })}
          </div>
        </fieldset>
        {full ? (
          <p role="status" className="font-medium">
            Every player is taken. Ask the host to add a player, or to free yours if you’ve changed phone.
          </p>
        ) : (
          <Button type="submit" size="lg" className="w-full" disabled={!choice || sending}>
            {choice ? `Play as ${choice.name}` : 'Pick a player'}
          </Button>
        )}
      </form>
    </main>
  )
}

export function WaitingForHost({ code }: { code: string }) {
  return (
    <main className="mx-auto max-w-content px-4 py-16 sm:px-6 lg:py-28">
      <h1 className="type-sign max-w-3xl text-5xl leading-[0.92] sm:text-7xl">The host is setting the table</h1>
      <p className="mt-5 max-w-md text-lg text-muted-foreground">
        You’re in game <strong className="type-money text-foreground">{code}</strong>. The players show up here as soon as the host has added them, and
        then you pick yours.
      </p>
    </main>
  )
}
