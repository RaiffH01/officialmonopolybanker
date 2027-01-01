import { Dices, EllipsisVertical, History, Landmark, LandPlot, Layers, RotateCcw, Undo2, Users, WifiOff, type LucideIcon } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import type { GameState, Player } from '../../shared/schema.js'
import type { Session } from '../lib/session.js'
import { read, write } from '../lib/storage.js'
import { cn } from '../lib/utils.js'
import { BankTab } from './BankTab.js'
import { DrawTab } from './DrawTab.js'
import { Offers } from './Offers.js'
import { OnlineDialog } from './OnlineDialog.js'
import { Avatar, Cash, LogList, Wordmark } from './pieces.js'
import { PlayTab } from './PlayTab.js'
import { PropertiesTab } from './PropertiesTab.js'
import { PropertyDialog } from './PropertyDialog.js'
import { SeatPicker, WaitingForHost } from './SeatPicker.js'
import { Setup } from './Setup.js'
import { Button, Confirm } from './ui.js'

type Tab = 'play' | 'bank' | 'properties' | 'draw' | 'history'
const TABS: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: 'play', label: 'Play', icon: Dices },
  { id: 'bank', label: 'Bank', icon: Landmark },
  { id: 'properties', label: 'Properties', icon: LandPlot },
  { id: 'draw', label: 'Draw', icon: Layers },
  { id: 'history', label: 'History', icon: History },
]

const LOCAL_PLAYER = 'seat.local'

export function Table({ session }: { session: Session }) {
  const { state, seat } = session
  const [tab, setTab] = useState<Tab>('play')
  const [selectedId, setSelectedId] = useState(() => read(LOCAL_PLAYER))
  const [openDeed, setOpenDeed] = useState<string | null>(null)
  const [inviting, setInviting] = useState(false)
  const [clearing, setClearing] = useState(false)
  const turnId = state.turn?.playerId

  // Online you are the player you picked and nobody else. On a shared device the desk follows the turn.
  const player: Player | undefined = seat
    ? state.players.find((p) => p.id === seat.me)
    : (state.players.find((p) => p.id === selectedId) ?? state.players[0])

  const online = !!seat
  useEffect(() => {
    if (!online && turnId) setSelectedId(turnId)
  }, [online, turnId])

  const playing = !!player
  useEffect(() => {
    if (playing) window.scrollTo({ top: 0 })
  }, [playing])

  function selectPlayer(id: string) {
    setSelectedId(id)
    write(LOCAL_PLAYER, id)
  }

  function openTab(id: Tab) {
    setTab(id)
    window.scrollTo({ top: 0 })
  }

  async function undo() {
    if (await session.undo()) toast.success('Last move undone.')
  }

  return (
    <div className="min-h-svh">
      <header className="sticky top-0 z-30 border-b bg-background pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-18 max-w-content items-center gap-3 px-4 sm:px-6">
          <Link to="/" aria-label="Monopoly Banker home" className="rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring">
            <Wordmark />
          </Link>
          {player && (
            <nav
              aria-label="Game"
              className="max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:border-t max-lg:bg-background max-lg:pb-[env(safe-area-inset-bottom)] lg:ml-4"
            >
              <ul className="flex lg:gap-1">
                {TABS.map(({ id, label, icon: Icon }) => (
                  <li key={id} className="max-lg:flex-1">
                    <button
                      type="button"
                      aria-current={tab === id ? 'page' : undefined}
                      onClick={() => openTab(id)}
                      className={cn(
                        'flex w-full cursor-pointer items-center justify-center font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 max-lg:h-16 max-lg:flex-col max-lg:gap-1 max-lg:text-xs lg:h-10 lg:rounded-md lg:px-4 lg:text-sm',
                        tab === id ? 'text-foreground lg:bg-primary lg:text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      <span className={cn('grid place-items-center rounded-full px-4 py-0.5 lg:hidden', tab === id && 'bg-primary text-primary-foreground')}>
                        <Icon className="size-5" aria-hidden />
                      </span>
                      {label}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {(player || session.canUndo) && (
              <Button variant="ghost" disabled={!session.canUndo} onClick={undo} aria-label="Undo last move" className="max-sm:px-3">
                <Undo2 /> <span className="max-xl:hidden">Undo</span>
              </Button>
            )}
            <Button variant="outline" onClick={() => setInviting(true)}>
              <Users />
              {seat ? (
                <>
                  <span className="sr-only">Invite players to game</span>
                  <span className="type-money">{seat.code}</span>
                </>
              ) : (
                <span className="max-sm:sr-only">Play online</span>
              )}
            </Button>
            {state.players.length > 0 && (!seat || seat.isHost) && (
              <DropdownMenu.Root modal={false}>
                <DropdownMenu.Trigger asChild>
                  <Button variant="ghost" size="icon" aria-label="More" className="max-sm:w-8">
                    <EllipsisVertical />
                  </Button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content align="end" sideOffset={4} className="panel z-50 min-w-44 p-1 shadow-md">
                    <DropdownMenu.Item
                      onSelect={() => setClearing(true)}
                      className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-3 text-sm font-medium text-destructive outline-none data-highlighted:bg-accent"
                    >
                      <RotateCcw className="size-4" aria-hidden /> New game
                    </DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            )}
          </div>
        </div>
      </header>

      {!session.healthy && (
        <p
          role="status"
          className="flex items-center justify-center gap-2 bg-destructive px-4 py-2 text-center text-sm font-semibold text-destructive-foreground"
        >
          <WifiOff className="size-4 shrink-0" aria-hidden />
          {seat ? 'Reconnecting to the bank. The board may be out of date.' : 'This browser isn’t saving your game. Keep this tab open.'}
        </p>
      )}

      {player ? (
        <>
          {seat && <PlayingAs state={state} player={player} />}
          <main className="mx-auto w-full max-w-content px-4 pt-4 pb-28 sm:px-6 lg:pt-8 lg:pb-16">
            <h1 className="sr-only">Monopoly Banker</h1>
            <Offers session={session} onOpenDeed={setOpenDeed} />
            {tab === 'play' && <PlayTab session={session} onOpenDeed={setOpenDeed} />}
            {tab === 'bank' && <BankTab session={session} player={player} onSelectPlayer={selectPlayer} onOpenDeed={setOpenDeed} />}
            {tab === 'properties' && <PropertiesTab session={session} onOpenDeed={setOpenDeed} />}
            {tab === 'draw' && <DrawTab session={session} player={player} onSelectPlayer={selectPlayer} />}
            {tab === 'history' && <HistoryTab state={state} />}
            <PropertyDialog
              session={session}
              propertyId={openDeed}
              playerId={seat ? player.id : (tab === 'play' && turnId) || player.id}
              onClose={() => setOpenDeed(null)}
            />
          </main>
        </>
      ) : seat && state.players.length > 0 ? (
        <SeatPicker session={session} seat={seat} onInvite={() => setInviting(true)} />
      ) : seat && !seat.isHost ? (
        <WaitingForHost code={seat.code} />
      ) : (
        <Setup session={session} />
      )}

      <OnlineDialog session={session} open={inviting} onOpenChange={setInviting} />
      <Confirm
        open={clearing}
        onOpenChange={setClearing}
        title="Start a new game?"
        description={
          seat
            ? 'This clears every player, balance and deed for everyone in this game. Once you’ve added the players again, everyone picks a new one.'
            : 'This clears every player, balance and deed.'
        }
        confirmLabel="Clear the table"
        onConfirm={() => {
          setTab('play')
          void session.dispatch({ type: 'reset' })
        }}
      />
    </div>
  )
}

/** Keeps it plain which player this phone is, and whether anyone is waiting for it. */
function PlayingAs({ state, player }: { state: GameState; player: Player }) {
  const active = state.players.find((p) => p.id === state.turn?.playerId)
  const waitingOn = state.pending?.playerId ?? active?.id
  return (
    <div className={cn('border-b', waitingOn === player.id ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground')}>
      <div className="mx-auto flex min-h-12 max-w-content items-center gap-3 px-4 py-2 sm:px-6">
        <Avatar player={player} className="size-7 text-xs" />
        <p className="min-w-0 truncate">
          You’re <strong className="font-bold">{player.name}</strong>
        </p>
        <Cash cash={player.cash} />
        <p className="ml-auto shrink-0 font-semibold">{active?.id === player.id ? 'Your turn' : active ? `${active.name}’s turn` : ''}</p>
      </div>
    </div>
  )
}

function HistoryTab({ state }: { state: GameState }) {
  return (
    <section className="mx-auto max-w-3xl">
      <h2 className="type-sign text-4xl">History</h2>
      <p className="mt-2 mb-6 text-muted-foreground">The last 150 moves, newest first.</p>
      <div className="panel px-5 py-2 sm:px-7">
        <LogList entries={state.log} />
      </div>
    </section>
  )
}
