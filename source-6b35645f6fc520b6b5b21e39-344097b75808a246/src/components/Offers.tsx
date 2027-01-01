import { findProperty, propertyColor } from '../../shared/board.js'
import { money } from '../../shared/rules.js'
import type { Session } from '../lib/session.js'
import { Button } from './ui.js'

/** Trades waiting on this player, or that they are waiting on. Online, a deed only moves when both sides agree. */
export function Offers({ session, onOpenDeed }: { session: Session; onOpenDeed: (propertyId: string) => void }) {
  const { state, seat, dispatch } = session
  const me = seat?.me
  if (!me) return null
  const mine = state.offers.filter((offer) => offer.seller === me || offer.buyer === me)
  if (!mine.length) return null
  const nameOf = (id: string) => state.players.find((p) => p.id === id)?.name

  return (
    <section aria-labelledby="offers-heading" className="panel mb-5 divide-y px-5">
      <h2 id="offers-heading" className="py-3 text-lg font-bold">
        Trade offers
      </h2>
      {mine.map((offer) => {
        const property = findProperty(offer.propertyId)!
        const selling = offer.seller === me
        const price = offer.price > 0 ? money(offer.price) : 'nothing'
        const waiting = offer.by === me
        const text = waiting
          ? selling
            ? `You offered ${property.name} to ${nameOf(offer.buyer)} for ${price}.`
            : `You offered ${nameOf(offer.seller)} ${price} for ${property.name}.`
          : selling
            ? `${nameOf(offer.buyer)} offers you ${price} for ${property.name}.`
            : `${nameOf(offer.seller)} offers you ${property.name} for ${price}.`
        const short = !selling && !waiting && (state.players.find((p) => p.id === me)?.cash ?? 0) < offer.price
        const answer = (accept: boolean) => dispatch({ type: 'answer-offer', offerId: offer.id, playerId: me, accept })
        return (
          <div key={offer.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
            <span aria-hidden className="h-10 w-2 shrink-0 rounded-[1px]" style={{ background: propertyColor(property) }} />
            <p className="min-w-48 flex-1 font-semibold">
              {text}
              {short && <span className="block text-sm font-normal text-muted-foreground">You don’t have that much right now.</span>}
            </p>
            <div className="flex flex-wrap gap-2">
              {!waiting && (
                <Button disabled={short} onClick={() => answer(true)}>
                  Accept
                </Button>
              )}
              <Button variant="outline" onClick={() => onOpenDeed(property.id)}>
                See deed
              </Button>
              <Button variant="ghost" onClick={() => answer(false)}>
                {waiting ? 'Withdraw' : 'Turn down'}
              </Button>
            </div>
          </div>
        )
      })}
    </section>
  )
}
