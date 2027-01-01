import { Plus, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { MAX_PLAYERS } from '../../shared/board.js'
import type { Session } from '../lib/session.js'
import { Avatar } from './pieces.js'
import { Button, Input } from './ui.js'

export function Setup({ session }: { session: Session }) {
  const [names, setNames] = useState(['', ''])
  const [cash, setCash] = useState('1500')
  const [starting, setStarting] = useState(false)

  async function start(event: FormEvent) {
    event.preventDefault()
    const players = names.map((name) => name.trim()).filter(Boolean)
    if (players.length < 2) {
      toast.error('Add at least two players.')
      return
    }
    setStarting(true)
    await session.dispatch({ type: 'start', names: players, startingCash: cash.trim() === '' ? NaN : Number(cash) })
    setStarting(false)
  }

  return (
    <main className="mx-auto grid w-full max-w-content gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_30rem] lg:gap-16 lg:py-20">
      <div>
        <h1 className="type-sign text-5xl leading-[0.92] sm:text-7xl">Who’s at the table?</h1>
        <p className="mt-5 max-w-md text-lg text-muted-foreground">
          Two to eight players, in the order they’ll roll. Everyone starts on GO with the same cash, and you can seat latecomers once the game is under
          way.
        </p>
        {session.seat && (
          <p className="mt-6 max-w-md">
            This game is online with code <strong className="type-money">{session.seat.code}</strong>. Add one player for each person: everyone who joins
            has to pick one of them, and can only play as that one.
          </p>
        )}
      </div>
      <form onSubmit={start} className="panel space-y-6 self-start p-5 sm:p-7">
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-medium text-muted-foreground">Players</legend>
          {names.map((name, index) => (
            <div key={index} className="flex items-center gap-3">
              <Avatar player={{ name: name.trim() || String(index + 1), color: index }} />
              <Input
                aria-label={`Player ${index + 1} name`}
                placeholder={`Player ${index + 1}`}
                maxLength={14}
                autoComplete="off"
                value={name}
                onChange={(event) => setNames(names.map((old, i) => (i === index ? event.target.value : old)))}
              />
              {names.length > 2 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove player ${index + 1}`}
                  onClick={() => setNames(names.filter((_, i) => i !== index))}
                >
                  <X />
                </Button>
              )}
            </div>
          ))}
          {names.length < MAX_PLAYERS && (
            <Button type="button" variant="ghost" onClick={() => setNames([...names, ''])}>
              <Plus /> Add another player
            </Button>
          )}
        </fieldset>
        <div>
          <label htmlFor="starting-cash" className="mb-2 block text-sm font-medium text-muted-foreground">
            Starting cash (£)
          </label>
          <Input
            id="starting-cash"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={cash}
            onChange={(event) => setCash(event.target.value)}
            className="type-money h-14 text-2xl"
          />
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={starting}>
          Start the game
        </Button>
      </form>
    </main>
  )
}
