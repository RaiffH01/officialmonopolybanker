import { useRef, type CSSProperties } from 'react'

const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }
const FACES: Record<number, string> = {
  1: '',
  6: 'rotateY(180deg)',
  2: 'rotateX(-90deg)',
  5: 'rotateX(90deg)',
  3: 'rotateY(90deg)',
  4: 'rotateY(-90deg)',
}
/** How far to turn the cube so a face points at you. */
const TURNS: Record<number, [number, number]> = { 1: [0, 0], 6: [0, 180], 2: [90, 0], 5: [-90, 0], 3: [0, -90], 4: [0, 90] }

type DieProps = { value: number; rollKey: number; rolling?: boolean; waiting?: boolean; lead: boolean }

function Die({ value, rollKey, rolling, waiting, lead }: DieProps) {
  // Each throw adds whole turns, so the cube always tumbles forwards to its new face.
  const throws = useRef({ key: rollKey, count: 0 })
  if (throws.current.key !== rollKey) throws.current = { key: rollKey, count: throws.current.count + 1 }
  const { count } = throws.current
  const [x, y] = TURNS[value]
  const spinX = x + 360 * count * (lead ? 2 : 1)
  const spinY = y + 360 * count * (lead ? 1 : 2)
  return (
    <div className="die-throw" data-rolling={rolling || undefined} data-waiting={(waiting && !rolling) || undefined}>
      <div className="die" style={{ transform: `rotateX(${spinX}deg) rotateY(${spinY}deg)` }}>
        {[1, 2, 3, 4, 5, 6].map((face) => (
          <div key={face} className="die-face" style={{ transform: `${FACES[face]} translateZ(calc(var(--die) / 2))` }}>
            {Array.from({ length: 9 }, (_, i) => (PIPS[face].includes(i) ? <span key={i} className="die-pip" /> : <span key={i} />))}
          </div>
        ))}
      </div>
    </div>
  )
}

export function Dice({ dice, size, ...props }: { dice: readonly [number, number]; size: string; rollKey: number; rolling?: boolean; waiting?: boolean }) {
  return (
    <div
      className="dice"
      style={{ '--die': size } as CSSProperties}
      role="img"
      aria-label={props.rolling ? 'Dice rolling' : `Dice showing ${dice[0]} and ${dice[1]}`}
    >
      <Die value={dice[0]} lead {...props} />
      <Die value={dice[1]} lead={false} {...props} />
    </div>
  )
}
