import { Share2 } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { MAX_PLAYERS } from '../../shared/board.js'
import type { Player } from '../../shared/schema.js'
import { createRoom, type Seat, type Session } from '../lib/session.js'
import { LAST_ROOM, write } from '../lib/storage.js'
import { AddPlayer } from './AddPlayer.js'
import { Avatar, CopyLinkButton, JoinForm } from './pieces.js'
import { Button, Confirm, Modal } from './ui.js'

/** Before a game is online: puts it there. Afterwards: the code to share, and the host's player list. */
export function OnlineDialog({ session, open, onOpenChange }: { session: Session; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { seat, state } = session
  if (!seat)
    return (
      <Modal
        open={open}
        onOpenChange={onOpenChange}
        title="Play on everyone’s phone"
        description={
          state.players.length
            ? 'This table, with its tokens, balances and deeds, is copied to an online game. Everyone who joins, you included, picks one of these players and can only play as that one.'
            : 'You get a code to share. Everyone who joins picks one of the players you add, and can only play as that one.'
        }
      >
        <GoOnline session={session} />
      </Modal>
    )
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Invite the table"
      description="Scan this, or enter the code on the home page. Everyone picks a free player when they join, and only they can roll and spend for that player."
    >
      <Invite code={seat.code} />
      {state.players.length > 0 && <PlayerList session={session} seat={seat} />}
      <Button variant="ghost" className="text-destructive" asChild>
        <Link to="/" onClick={() => write(LAST_ROOM, null)}>
          Leave on this device
        </Link>
      </Button>
    </Modal>
  )
}

function GoOnline({ session }: { session: Session }) {
  const navigate = useNavigate()
  const [opening, setOpening] = useState(false)
  async function putOnline() {
    setOpening(true)
    const code = await createRoom(session.state)
    setOpening(false)
    if (code) navigate(`/game/${code}`)
  }
  return (
    <>
      <Button size="lg" onClick={putOnline} disabled={opening}>
        {opening ? 'Opening…' : 'Put this game online'}
      </Button>
      <div className="border-t pt-4">
        <JoinForm />
      </div>
    </>
  )
}

function Invite({ code }: { code: string }) {
  const link = `${window.location.origin}/game/${code}`
  return (
    <>
      <div className="plate flex items-center justify-between gap-5 p-5">
        <span>
          <span className="block text-sm text-plate-mute">Game code</span>
          <span className="type-money text-5xl leading-tight sm:text-6xl">{code}</span>
        </span>
        <QRCodeSVG value={link} size={128} fgColor="#14201a" title={`QR code for game ${code}`} className="size-28 shrink-0 sm:size-32" />
      </div>
      <div className="flex flex-wrap gap-2">
        <CopyLinkButton link={link} className="flex-1" />
        {typeof navigator.share === 'function' && (
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => navigator.share({ title: `Monopoly Banker, game ${code}`, url: link }).catch(() => {})}
          >
            <Share2 /> Share
          </Button>
        )}
      </div>
    </>
  )
}

function PlayerList({ session, seat }: { session: Session; seat: Seat }) {
  const [asking, setAsking] = useState<{ what: 'free' | 'remove'; player: Player } | null>(null)
  const { players } = session.state
  return (
    <section aria-labelledby="who-is-in">
      <h3 id="who-is-in" className="mb-2 font-bold">
        Who’s in
      </h3>
      <ul className="panel divide-y px-4">
        {players.map((player) => {
          const taken = seat.taken.includes(player.id)
          const isMe = player.id === seat.me
          return (
            <li key={player.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
              <Avatar player={player} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{player.name}</span>
                <span className="block text-sm text-muted-foreground">{isMe ? 'You' : taken ? 'Joined' : 'Not picked yet'}</span>
              </span>
              {seat.isHost && (
                <span className="flex">
                  {taken && (
                    <Button variant="ghost" className="px-3" aria-label={`Free ${player.name}`} onClick={() => setAsking({ what: 'free', player })}>
                      Free
                    </Button>
                  )}
                  {!isMe && (
                    <Button
                      variant="ghost"
                      className="px-3 text-destructive"
                      aria-label={`Remove ${player.name}`}
                      onClick={() => setAsking({ what: 'remove', player })}
                    >
                      Remove
                    </Button>
                  )}
                </span>
              )}
            </li>
          )
        })}
      </ul>
      {seat.isHost && (
        <>
          <p className="mt-2 text-sm text-muted-foreground">
            Free a player if someone picked the wrong one or changed phone. Whoever picks them next carries on with the same money and deeds.
          </p>
          {players.length < MAX_PLAYERS && <AddPlayer session={session} />}
        </>
      )}
      <Confirm
        open={!!asking}
        onOpenChange={(open) => !open && setAsking(null)}
        title={asking?.what === 'free' ? `Free ${asking.player.name}?` : `Remove ${asking?.player.name}?`}
        description={
          asking?.what === 'free'
            ? 'Whoever is playing as them goes back to picking a player, and anyone with the code can take over.'
            : 'Their account closes and their deeds go back to the bank.'
        }
        confirmLabel={asking?.what === 'free' ? 'Free this player' : 'Remove player'}
        onConfirm={() => {
          if (asking?.what === 'free') void seat.release(asking.player.id)
          else if (asking) void session.dispatch({ type: 'remove-player', playerId: asking.player.id })
        }}
      />
    </section>
  )
}
