import { useEffect, useRef, useState } from 'react'
import { SPACES } from '../../shared/board.js'
import type { GameState } from '../../shared/schema.js'

const positionsIn = (state: GameState) => Object.fromEntries(state.players.map((p) => [p.id, p.position]))
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Plays each new roll and move on the board before showing the table that came out of it. */
export function useReplay(state: GameState) {
  const [view, setView] = useState(state)
  const [positions, setPositions] = useState<Record<string, number>>(() => positionsIn(state))
  const [dice, setDice] = useState<{ values: [number, number]; key: number }>({ values: state.roll?.dice ?? [6, 1], key: state.roll?.seq ?? 0 })
  const [stage, setStage] = useState<'still' | 'rolling' | 'moving'>('still')
  const [hopping, setHopping] = useState<{ playerId: string; ms: number } | null>(null)
  const latest = useRef(state)

  useEffect(() => {
    const before = latest.current
    latest.current = state
    if (before === state) return
    let cancelled = false

    function finish() {
      setPositions(positionsIn(state))
      setHopping(null)
      setStage('still')
      setView(state)
      if (state.roll) setDice({ values: state.roll.dice, key: state.roll.seq })
    }

    const roll = state.roll && state.roll.seq > before.seq ? state.roll : null
    const move = state.move && state.move.seq > before.seq ? state.move : null
    if ((!roll && !move) || reducedMotion()) {
      finish()
      return
    }

    async function replay() {
      if (move) setPositions({ ...positionsIn(before), [move.playerId]: move.from })
      if (roll) {
        setDice({ values: roll.dice, key: roll.seq })
        setStage('rolling')
        await wait(950)
        if (cancelled) return
      }
      if (move) {
        setStage('moving')
        let at = move.from
        for (const leg of move.legs) {
          const jump = leg.by === 'jump'
          const step = leg.by === 'back' ? -1 : 1
          const hops = jump ? 1 : (((leg.to - at) * step) % SPACES.length + SPACES.length) % SPACES.length
          const ms = jump ? 500 : Math.min(170, 2200 / hops)
          if (jump) await wait(350)
          for (let i = 0; i < hops && !cancelled; i++) {
            at = jump ? leg.to : (at + step + SPACES.length) % SPACES.length
            const position = at
            setHopping({ playerId: move.playerId, ms })
            setPositions((current) => ({ ...current, [move.playerId]: position }))
            await wait(ms)
          }
          if (cancelled) return
        }
        await wait(200)
      }
      if (!cancelled) finish()
    }
    void replay()
    return () => {
      cancelled = true
    }
  }, [state])

  return { view, positions, dice, stage, hopping }
}
