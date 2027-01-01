import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { findProperty } from '../../shared/board.js'
import { throwDice } from '../../shared/rules.js'
import { Board } from '../components/Board.js'
import { Dice } from '../components/Dice.js'
import { JoinForm, LogList, TitleDeed, Wordmark } from '../components/pieces.js'
import { Button } from '../components/ui.js'
import { savedGame } from '../lib/session.js'
import { LAST_ROOM, read } from '../lib/storage.js'
import { demoLog, demoTable } from './demo.js'

const FANNED_DEEDS = [
  ['old-kent-road', 'relative w-60 shrink-0 -rotate-6 self-end shadow-xl max-md:hidden'],
  ['kings-cross', 'relative w-60 shrink-0 -rotate-2 self-start shadow-xl max-sm:hidden md:-ml-16'],
  ['mayfair', 'relative w-64 shrink-0 rotate-3 shadow-xl sm:-ml-12 sm:mt-10'],
]

export function Home() {
  const [saved] = useState(() => !!savedGame()?.state.players.length)
  const [lastRoom] = useState(() => read(LAST_ROOM))
  const start = saved ? 'Continue your game' : 'Start a game'
  return (
    <div className="min-h-svh overflow-x-clip">
      <header className="relative z-10 mx-auto flex max-w-content items-center justify-between gap-4 px-4 pt-5 sm:px-6">
        <Wordmark />
        <Button variant="outline" asChild>
          <Link to="/bank">{saved ? 'Continue' : 'Start a game'}</Link>
        </Button>
      </header>
      <main>
        <section className="mx-auto grid max-w-content items-center gap-6 px-4 pt-12 pb-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:pt-4 lg:pb-20">
          <div className="relative z-10">
            <h1 className="type-sign text-6xl leading-[0.88] sm:text-7xl xl:text-8xl">Roll the dice. Retire the paper money.</h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed">
              Monopoly Banker runs the London edition: it rolls the dice, walks the tokens and keeps the balances, title deeds, rent, houses, jail and both
              card decks. Pass one phone round, or play online with everyone on their own.
            </p>
            <div className="mt-8 flex flex-wrap items-end gap-x-8 gap-y-6">
              <Button size="lg" asChild>
                <Link to="/bank">
                  {start}
                  <ArrowRight />
                </Link>
              </Button>
              <JoinForm />
            </div>
            {lastRoom && (
              <p className="mt-5">
                <Link to={`/game/${lastRoom}`} className="font-semibold underline underline-offset-4">
                  Rejoin online game {lastRoom}
                </Link>
              </p>
            )}
          </div>
          <div className="grid place-items-center max-lg:-my-6 lg:translate-x-14">
            <div className="hero-stage w-[72vw] max-w-104 lg:w-136 lg:max-w-none xl:w-152">
              <div className="hero-board">
                <Board state={demoTable} />
              </div>
            </div>
          </div>
        </section>
        <TryTheDice />
        <section className="border-t">
          <div className="mx-auto grid max-w-content items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1.35fr_1fr] lg:gap-20 lg:py-28">
            <div className="flex justify-center max-sm:-mx-2 lg:justify-start">
              {FANNED_DEEDS.map(([id, className]) => (
                <TitleDeed key={id} property={findProperty(id)!} className={className} />
              ))}
            </div>
            <div>
              <h2 className="type-sign text-4xl leading-[0.92] sm:text-5xl">All 28 deeds, with the sums done</h2>
              <p className="mt-5 max-w-md text-lg leading-relaxed text-muted-foreground">
                Rent doubles on a full set, climbs with every station and is worked out from the dice for utilities. Nobody builds on half a set, and a
                mortgage costs 10% to lift.
              </p>
            </div>
          </div>
        </section>
        <section className="border-t bg-card text-card-foreground">
          <div className="mx-auto grid max-w-content items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.2fr] lg:gap-20 lg:py-28">
            <div>
              <h2 className="type-sign text-4xl leading-[0.92] sm:text-5xl">No more “did you pay me?”</h2>
              <p className="mt-5 max-w-md text-lg leading-relaxed text-muted-foreground">
                Every roll and payment lands in the history with who, what and how much. A roll of the dice always stands.
              </p>
            </div>
            <div className="panel px-5 py-2 sm:px-7">
              <LogList entries={demoLog} />
            </div>
          </div>
        </section>
        <section className="bg-[#12352a] text-[#f1faf5]">
          <div className="mx-auto grid max-w-content items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1.2fr_1fr] lg:gap-20 lg:py-24">
            <div>
              <h2 className="type-sign text-4xl leading-[0.92] sm:text-6xl">Your phone, your player</h2>
              <p className="mt-5 max-w-lg text-lg leading-relaxed text-[#c5dccf]">
                Start a game, press Play online and share the four-character code. Everyone who joins picks one of the players, and from then on only they
                can roll for that player, spend their money and manage their properties. There are no accounts and nothing to install.
              </p>
              <Button size="lg" className="mt-8 bg-white text-[#12352a] hover:bg-[#d6e9dd]" asChild>
                <Link to="/bank">
                  {start}
                  <ArrowRight />
                </Link>
              </Button>
            </div>
            <div aria-hidden className="plate justify-self-start px-8 pt-7 pb-6 lg:justify-self-end">
              <p className="type-sign text-8xl leading-[0.85] sm:text-9xl">K7QM</p>
              <p className="mt-3 text-sm font-bold text-plate-red uppercase">Your game code goes here</p>
            </div>
          </div>
        </section>
      </main>
      <footer className="mx-auto max-w-content px-4 py-10 text-sm text-muted-foreground sm:px-6">
        <p className="max-w-reading">
          A companion for people who already own the board. Not affiliated with or endorsed by Hasbro, which owns the MONOPOLY trademark.
        </p>
      </footer>
    </div>
  )
}

function TryTheDice() {
  const [roll, setRoll] = useState<{ dice: [number, number]; key: number }>({ dice: [6, 1], key: 0 })
  const [rolling, setRolling] = useState(false)
  const [first, second] = roll.dice
  function tryIt() {
    setRoll({ dice: throwDice(), key: roll.key + 1 })
    setRolling(true)
    setTimeout(() => setRolling(false), 950)
  }
  return (
    <section className="border-t bg-card text-card-foreground">
      <div className="mx-auto grid max-w-content items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.2fr] lg:gap-20 lg:py-28">
        <div>
          <h2 className="type-sign text-4xl leading-[0.92] sm:text-5xl">Roll once. The token walks itself.</h2>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-muted-foreground">
            Passing GO pays £200, taxes are taken and Go to jail means jail. Buying, rent and cards come up as a single tap. Doubles roll again, and a third
            in a row gets you locked up.
          </p>
        </div>
        <div className="flex flex-col items-center gap-8">
          <Dice dice={roll.dice} rollKey={roll.key} rolling={rolling} size="6.5rem" />
          <Button variant="outline" size="lg" onClick={tryIt} disabled={rolling} className="min-w-48">
            Try a roll
          </Button>
          <p aria-live="polite" className="-mt-4 h-6 text-muted-foreground">
            {roll.key > 0 && !rolling && `${first} + ${second} moves you ${first + second} spaces${first === second ? ', then roll again' : ''}.`}
          </p>
        </div>
      </div>
    </section>
  )
}
