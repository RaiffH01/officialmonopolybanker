import { LayoutGrid, Rows3 } from 'lucide-react'
import { useState } from 'react'
import { PROPERTIES, PROPERTY_SETS, propertyColor, type Property } from '../../shared/board.js'
import { buildingLabel, countBuildings, money } from '../../shared/rules.js'
import type { GameState } from '../../shared/schema.js'
import type { Session } from '../lib/session.js'
import { cn } from '../lib/utils.js'
import { Board } from './Board.js'
import { Avatar } from './pieces.js'
import { Segmented } from './ui.js'

type View = 'mine' | 'board' | 'deeds'

export function PropertiesTab({ session, onOpenDeed }: { session: Session; onOpenDeed: (propertyId: string) => void }) {
  const { state, seat } = session
  const [view, setView] = useState<View>(seat ? 'mine' : 'deeds')
  const { houses, hotels } = countBuildings(state)
  const totals: [string, string | number][] = [
    ['Deeds sold', `${Object.keys(state.holdings).length} of ${PROPERTIES.length}`],
    ['Houses', houses],
    ['Hotels', hotels],
  ]
  const board = { value: 'board' as const, label: <><LayoutGrid aria-hidden /> Board</> }
  const deeds = { value: 'deeds' as const, label: <><Rows3 aria-hidden /> {seat ? 'All' : 'Deeds'}</> }
  const sets = PROPERTY_SETS.map((set) => ({
    ...set,
    properties: view === 'mine' ? set.properties.filter((p) => state.holdings[p.id]?.owner === seat?.me) : set.properties,
  })).filter((set) => set.properties.length)

  return (
    <section>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="type-sign text-4xl">{view === 'mine' ? 'Your properties' : 'Properties'}</h2>
          <p className="mt-2 text-muted-foreground">
            {!seat
              ? 'Pick one to buy it, charge rent, build, mortgage or trade.'
              : view === 'mine'
                ? 'Pick one to build, mortgage or offer it for sale. Only you can.'
                : 'You can look at any deed, and make an offer for one that isn’t yours.'}
          </p>
        </div>
        <Segmented<View> label="View" value={view} onChange={setView} options={seat ? [{ value: 'mine', label: 'Yours' }, board, deeds] : [board, deeds]} />
      </div>
      {view === 'board' ? (
        <Board state={state} onSelect={onOpenDeed} className="mx-auto max-w-[58rem]">
          <div className="flex h-full flex-col items-center justify-center gap-[3cqw] p-[2cqw] text-center">
            <span className="plate px-[2.6cqw] pt-[1.8cqw] pb-[1.3cqw]">
              <span className="type-sign block text-[6.4cqw] leading-[0.9]">Monopoly Banker</span>
              <span className="mt-[0.8cqw] block text-[1.9cqw] leading-none font-bold text-plate-red uppercase">London edition</span>
            </span>
            <dl className="flex gap-[5cqw]">
              {totals.map(([label, value]) => (
                <div key={label} className="flex flex-col-reverse">
                  <dt className="text-[max(0.75rem,1.6cqw)]">{label}</dt>
                  <dd className="type-money text-[3.2cqw] leading-tight">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Board>
      ) : sets.length ? (
        <div className="space-y-8">
          {sets.map((set) => (
            <section key={set.name} aria-label={set.name}>
              <h3 className="mb-3 text-lg font-bold">{set.name}</h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {set.properties.map((property) => (
                  <DeedTile key={property.id} property={property} state={state} onSelect={onOpenDeed} />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <p className="panel p-5 sm:p-7">You don’t own anything yet. When you land on a property that’s for sale, you can buy it on the Play tab.</p>
      )}
    </section>
  )
}

function DeedTile({ property, state, onSelect }: { property: Property; state: GameState; onSelect: (propertyId: string) => void }) {
  const holding = state.holdings[property.id]
  const owner = holding && state.players.find((p) => p.id === holding.owner)
  return (
    <button
      type="button"
      onClick={() => onSelect(property.id)}
      className={cn(
        'plate flex min-h-28 w-full cursor-pointer flex-col overflow-hidden text-left outline-none transition-transform hover:-translate-y-0.5 focus-visible:ring-[3px] focus-visible:ring-ring motion-reduce:transition-none',
        holding?.mortgaged && 'hatched',
      )}
    >
      <span className="h-2.5 w-full shrink-0" style={{ background: propertyColor(property) }} />
      <span className="flex flex-1 flex-col justify-between gap-3 p-3">
        <span>
          <span className="type-sign block text-lg leading-none">{property.name}</span>
          {property.district && <span className="mt-1 block text-xs leading-none font-bold text-plate-red">{property.district}</span>}
        </span>
        {owner ? (
          <span className="flex min-w-0 items-center gap-2 text-sm">
            <Avatar player={owner} className="size-6 text-xs" />
            <span className="min-w-0">
              <span className="block truncate font-semibold">{owner.name}</span>
              {(holding.mortgaged || holding.houses > 0) && (
                <span className="block text-xs text-plate-mute">{holding.mortgaged ? 'Mortgaged' : buildingLabel(holding.houses)}</span>
              )}
            </span>
          </span>
        ) : (
          <span className="text-sm text-plate-mute">
            For sale, <span className="font-semibold">{money(property.price)}</span>
          </span>
        )}
      </span>
    </button>
  )
}
