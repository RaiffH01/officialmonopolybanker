import { Landmark, Shuffle } from 'lucide-react'
import { DECK_COLORS, DECK_NAMES } from '../../shared/board.js'
import { cardWaiting } from '../../shared/rules.js'
import type { Player } from '../../shared/schema.js'
import type { Session } from '../lib/session.js'
import { DrawnCard } from './DrawnCard.js'
import { PlayerPicker } from './pieces.js'
import { Button } from './ui.js'

const DECKS = ['chance', 'chest'] as const

export function DrawTab({ session, player, onSelectPlayer }: { session: Session; player: Player; onSelectPlayer: (id: string) => void }) {
  const { state, seat, dispatch } = session
  const { pending } = state
  const unsettled = cardWaiting(state)
  const held = DECKS.flatMap((deck) => {
    const holder = state.players.find((p) => p.id === state.held[deck])
    return holder ? [{ deck, holder }] : []
  })
  // Online, a card is only yours to draw when you've landed on that deck.
  const locked = (deck: (typeof DECKS)[number]) =>
    unsettled || (!!seat && !(pending?.kind === 'draw' && pending.playerId === player.id && pending.deck === deck))

  return (
    <section className="mx-auto max-w-4xl space-y-8">
      <div>
        <h2 className="type-sign text-4xl">Draw a card</h2>
        <p className="mt-2 text-muted-foreground">
          {seat
            ? 'A deck opens up for you when you land on Chance or Community Chest.'
            : 'Landing on Chance or Community Chest offers a card on the Play tab. Draw one here at any other time.'}
        </p>
      </div>
      {!seat && <PlayerPicker label="Who is drawing?" players={state.players} value={player.id} onChange={onSelectPlayer} />}
      <div className="grid gap-4 sm:grid-cols-2">
        {DECKS.map((deck) => (
          <button
            key={deck}
            type="button"
            disabled={locked(deck)}
            onClick={() => dispatch({ type: 'draw', deck, playerId: player.id })}
            style={{ background: DECK_COLORS[deck] }}
            className="relative flex h-40 cursor-pointer flex-col justify-between overflow-hidden rounded-xl p-5 text-left text-plate-ink outline-none transition-transform enabled:hover:-translate-y-1 enabled:active:translate-y-0 focus-visible:ring-[3px] focus-visible:ring-ring disabled:cursor-default disabled:opacity-45 motion-reduce:transition-none sm:h-52"
          >
            <span aria-hidden className="type-sign absolute -right-1 -bottom-8 text-[13rem] leading-none text-plate-ink/12">
              {deck === 'chance' ? '?' : <Landmark className="mr-2 mb-10 size-40" strokeWidth={1.75} />}
            </span>
            <span className="type-sign text-4xl leading-[0.92]">{DECK_NAMES[deck]}</span>
            <span className="text-sm font-semibold">{state.decks[deck].length || 'No'} cards left</span>
          </button>
        ))}
      </div>
      <div aria-live="polite">
        <DrawnCard session={session} state={state} />
      </div>
      {held.length > 0 && (
        <ul className="panel divide-y px-5">
          {held.map(({ deck, holder }) => (
            <li key={deck} className="py-4">
              <strong className="font-semibold">{holder.name}</strong> is holding Get Out of Jail Free from {DECK_NAMES[deck]}. It can be used when{' '}
              {holder.name} is in jail.
            </li>
          ))}
        </ul>
      )}
      {!seat && (
        <Button variant="outline" disabled={unsettled} onClick={() => dispatch({ type: 'shuffle' })}>
          <Shuffle /> Reshuffle both decks
        </Button>
      )}
    </section>
  )
}
