import { useState } from 'react'
import { debtOf } from '../../shared/rules.js'
import type { GameState, Player } from '../../shared/schema.js'
import type { Session } from '../lib/session.js'
import { Button, Confirm } from './ui.js'

const TERMS = 'You leave the game for good. If you owe rent, everything you have goes to that player. Otherwise it goes back to the bank.'

/** Online there's no settling by hand, so a player who can't pay needs a way out. Shows only when they're short. */
export function BankruptButton({ session, state, player, variant = 'ghost' }: { session: Session; state: GameState; player: Player; variant?: 'ghost' | 'plate' }) {
  const [asking, setAsking] = useState(false)
  if (!session.seat || debtOf(state, player.id) <= player.cash) return null
  return (
    <>
      <Button variant={variant} onClick={() => setAsking(true)}>
        Declare bankruptcy
      </Button>
      <Confirm
        open={asking}
        onOpenChange={setAsking}
        title="Declare bankruptcy?"
        description={TERMS}
        confirmLabel="Declare bankruptcy"
        onConfirm={() => void session.dispatch({ type: 'bankrupt', playerId: player.id })}
      />
    </>
  )
}

export function LeaveGameButton({ session, player }: { session: Session; player: Player }) {
  const [asking, setAsking] = useState(false)
  return (
    <>
      <Button variant="ghost" className="text-destructive" onClick={() => setAsking(true)}>
        Give up and leave the game
      </Button>
      <Confirm
        open={asking}
        onOpenChange={setAsking}
        title="Give up?"
        description={TERMS}
        confirmLabel="Leave the game"
        onConfirm={() => void session.dispatch({ type: 'bankrupt', playerId: player.id })}
      />
    </>
  )
}
