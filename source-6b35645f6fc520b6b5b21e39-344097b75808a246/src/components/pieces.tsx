import { ArrowRightLeft, Check, Copy, Dices, Landmark, LandPlot, Layers, Lock, Users, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { PLAYER_COLORS, propertyColor, type Property } from '../../shared/board.js'
import { buildingLabel, houseCost, money, mortgageValue, ownsSet, setOf } from '../../shared/rules.js'
import type { GameState, LogEntry, Player } from '../../shared/schema.js'
import { cn } from '../lib/utils.js'
import { Button, Input } from './ui.js'

export const initial = (name: string) => Array.from(name)[0]?.toUpperCase()

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('plate inline-flex flex-col gap-0.5 px-3 pt-2 pb-1.5 text-left whitespace-nowrap', className)}>
      <span className="type-sign text-[1.35rem] leading-none">Monopoly Banker</span>
      <span className="text-[0.625rem] leading-none font-bold text-plate-red uppercase">London edition</span>
    </span>
  )
}

export function Avatar({ player, className }: { player: Pick<Player, 'name' | 'color'>; className?: string }) {
  return (
    <span
      aria-hidden
      style={{ background: PLAYER_COLORS[player.color] }}
      className={cn('grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold text-white ring-2 ring-white/80', className)}
    >
      {initial(player.name)}
    </span>
  )
}

const LOG_ICONS: Record<LogEntry['kind'], LucideIcon> = { money: ArrowRightLeft, deed: LandPlot, card: Layers, jail: Lock, table: Users, dice: Dices }

export function LogList({ entries }: { entries: LogEntry[] }) {
  return (
    <ol>
      {entries.map((entry) => {
        const Icon = LOG_ICONS[entry.kind]
        return (
          <li key={entry.id} className="flex items-start gap-3 border-b py-3 last:border-b-0">
            <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0 flex-1">
              {entry.text}
              <time dateTime={new Date(entry.at).toISOString()} className="block text-sm text-muted-foreground tabular-nums">
                {new Date(entry.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
              </time>
            </span>
            {entry.amount !== undefined && <span className="type-money">{money(entry.amount)}</span>}
          </li>
        )
      })}
    </ol>
  )
}

/** A balance that shows what just changed. */
export function Cash({ cash, className }: { cash: number; className?: string }) {
  const previous = useRef(cash)
  const [change, setChange] = useState<{ amount: number; key: number } | null>(null)
  useEffect(() => {
    const amount = cash - previous.current
    previous.current = cash
    if (amount !== 0) setChange((last) => ({ amount, key: (last?.key ?? 0) + 1 }))
  }, [cash])

  return (
    <span className={cn('type-money relative inline-block', className)}>
      {money(cash)}
      {change && (
        <span
          key={change.key}
          aria-hidden
          onAnimationEnd={() => setChange(null)}
          className={cn(
            'delta pointer-events-none absolute right-0 bottom-full rounded-full px-2 py-0.5 text-xs leading-4 tracking-normal whitespace-nowrap text-white',
            change.amount > 0 ? 'bg-[#137a41]' : 'bg-[#b8141b]',
          )}
        >
          {change.amount > 0 ? '+' : '−'}
          {money(Math.abs(change.amount))}
        </span>
      )}
    </span>
  )
}

export function PlayerPicker({
  label,
  players,
  value,
  onChange,
  includeBank,
}: {
  label: string
  players: Player[]
  value: string
  onChange: (id: string) => void
  includeBank?: boolean
}) {
  const name = useId()
  const chip =
    'relative flex h-11 cursor-pointer items-center gap-2 rounded-full border border-input bg-card pr-4 pl-1.5 text-sm font-semibold text-card-foreground transition-colors hover:border-foreground/50 has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50 motion-reduce:transition-none'
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium text-muted-foreground">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {includeBank && (
          <label className={chip}>
            <input type="radio" className="sr-only" name={name} checked={value === 'bank'} onChange={() => onChange('bank')} />
            <span className="grid size-8 place-items-center" aria-hidden>
              <Landmark className="size-4" />
            </span>
            Bank
          </label>
        )}
        {players.map((player) => (
          <label key={player.id} className={chip}>
            <input type="radio" className="sr-only" name={name} checked={value === player.id} onChange={() => onChange(player.id)} />
            <Avatar player={player} />
            {player.name}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function rentRows(property: Property): [string, string][] {
  if (property.kind === 'station') return [1, 2, 3, 4].map((n) => [n === 1 ? '1 station owned' : `${n} stations`, money(25 * 2 ** (n - 1))])
  if (property.kind !== 'street')
    return [
      ['1 utility owned', '4 × dice'],
      ['Both utilities', '10 × dice'],
    ]
  const { rent } = property
  return [
    ['Rent', money(rent[0])],
    ['With the full set', money(rent[0] * 2)],
    ...[1, 2, 3, 4, 5].map((n): [string, string] => [n === 5 ? 'With a hotel' : `With ${buildingLabel(n)}`, money(rent[n])]),
  ]
}

function currentRentRow(state: GameState, property: Property) {
  const holding = state.holdings[property.id]
  if (!holding || holding.mortgaged) return -1
  if (property.kind === 'street') return holding.houses > 0 ? holding.houses + 1 : Number(ownsSet(state, holding.owner, property))
  return setOf(property).filter((p) => state.holdings[p.id]?.owner === holding.owner).length - 1
}

const isPale = (property: Property) => property.kind === 'utility' || (property.kind === 'street' && [1, 3, 5].includes(property.group))

export function TitleDeed({ property, state, className }: { property: Property; state?: GameState; className?: string }) {
  const current = state ? currentRentRow(state, property) : -1
  return (
    <div className={cn('plate overflow-hidden', className)}>
      <div className="px-4 py-5" style={{ background: propertyColor(property), color: isPale(property) ? '#14201a' : '#ffffff' }}>
        <p className="text-xs font-semibold">Title deed</p>
        <p className="type-sign mt-1 text-3xl leading-[0.92]">{property.name}</p>
      </div>
      <div className="px-4 pt-3 pb-4 text-sm">
        <p className="flex items-baseline justify-between gap-3 pb-2">
          <span className="font-bold text-plate-red">{property.district ? `London ${property.district}` : 'Utility'}</span>
          <span className="type-money text-base">{money(property.price)}</span>
        </p>
        <dl>
          {rentRows(property).map(([label, value], index) => (
            <div
              key={label}
              className={cn('flex justify-between gap-4 border-t border-plate-line px-2 py-1.5', index === current && 'bg-plate-ink font-semibold text-white')}
            >
              <dt>{label}</dt>
              <dd className="tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="border-t border-plate-line pt-3 text-plate-mute">
          {property.kind === 'street' && `Houses and hotels ${money(houseCost(property))} each. `}
          Mortgage value {money(mortgageValue(property))}.
        </p>
      </div>
    </div>
  )
}

export function JoinForm() {
  const id = useId()
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  function submit(event: FormEvent) {
    event.preventDefault()
    if (code.length === 4) navigate(`/game/${code}`)
    else setError('Game codes have four characters.')
  }
  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor={id} className="mb-2 block text-sm font-medium">
        Got a game code?
      </label>
      <div className="flex gap-2">
        <Input
          id={id}
          value={code}
          onChange={(event) => {
            setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
            setError('')
          }}
          maxLength={4}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          placeholder="K7QM"
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className="type-money h-13 w-32 text-xl uppercase"
        />
        <Button type="submit" variant="outline" size="lg">
          Join
        </Button>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-2 text-sm font-medium">
          {error}
        </p>
      )}
    </form>
  )
}

export function CopyLinkButton({ link, className }: { link: string; className?: string }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Copying was blocked. Read out the code instead.')
    }
  }
  return (
    <Button onClick={copy} className={className}>
      {copied ? <Check /> : <Copy />} {copied ? 'Copied' : 'Copy link'}
    </Button>
  )
}
