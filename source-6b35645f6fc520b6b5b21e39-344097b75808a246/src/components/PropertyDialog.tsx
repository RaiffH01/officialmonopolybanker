import { useState, type FormEvent, type ReactNode } from 'react'
import { findProperty, type Property } from '../../shared/board.js'
import {
  buildBlocker,
  buildingLabel,
  houseCost,
  money,
  mortgageValue,
  rentDue,
  setHasBuildings,
  unmortgageCost,
} from '../../shared/rules.js'
import type { Holding, Player } from '../../shared/schema.js'
import type { Session } from '../lib/session.js'
import { Avatar, PlayerPicker, TitleDeed } from './pieces.js'
import { Button, Input, Modal } from './ui.js'

type OwnedProps = { session: Session; property: Property; holding: Holding; owner: Player; onClose: () => void }

export function PropertyDialog({
  session,
  propertyId,
  playerId,
  onClose,
}: {
  session: Session
  propertyId: string | null
  /** Who the dialog is for: this device's player online, whoever's turn it is otherwise. */
  playerId: string
  onClose: () => void
}) {
  const property = propertyId ? findProperty(propertyId) : undefined
  const { state, seat } = session
  const holding = property && state.holdings[property.id]
  const owner = holding && state.players.find((p) => p.id === holding.owner)

  let content: ReactNode = null
  if (property && holding && owner) {
    const props = { session, property, holding, owner, onClose }
    if (!seat) content = <SharedDesk key={owner.id} {...props} playerId={playerId} />
    else if (owner.id === seat.me) content = <OwnDeed key={owner.id} {...props} />
    else content = <SomeoneElsesDeed key={owner.id} {...props} />
  } else if (property) {
    content = seat ? <OnlineForSale session={session} property={property} onClose={onClose} /> : <ForSale session={session} property={property} playerId={playerId} />
  }

  return (
    <Modal
      open={!!property}
      onOpenChange={(open) => !open && onClose()}
      title={property?.name}
      description="Title deed and everything the bank can do with it."
      hideHeading
      className="gap-6 p-4 pt-12 sm:max-w-3xl sm:grid-cols-[17rem_minmax(0,1fr)] sm:p-6 sm:pt-12"
    >
      {property && (
        <>
          <TitleDeed property={property} state={state} className="self-start" />
          {content}
        </>
      )}
    </Modal>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 border-t pt-4 first:border-t-0 first:pt-0">
      <h3 className="font-bold">{title}</h3>
      {children}
    </section>
  )
}

function OwnerLine({ holding, owner, you }: { holding: Holding; owner: Player; you?: boolean }) {
  return (
    <p className="flex items-center gap-3 text-lg">
      <Avatar player={owner} />
      <span>
        <strong className="font-bold">{you ? 'You' : owner.name}</strong> {you ? 'own' : 'owns'} this
        {holding.mortgaged && ', mortgaged'}
        {holding.houses > 0 && `, with ${buildingLabel(holding.houses).toLowerCase()}`}
      </span>
    </p>
  )
}

const BUILDINGS_FIRST = 'Sell the buildings in this set before mortgaging, trading or returning it.'

function Buildings({ session, property, holding }: Pick<OwnedProps, 'session' | 'property' | 'holding'>) {
  if (property.kind !== 'street') return null
  const blocker = buildBlocker(session.state, property)
  return (
    <Section title="Buildings">
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" disabled={!!blocker} onClick={() => session.dispatch({ type: 'build', propertyId: property.id })}>
          {holding.houses === 4 ? 'Hotel' : 'House'} −{money(houseCost(property))}
        </Button>
        <Button variant="outline" disabled={holding.houses === 0} onClick={() => session.dispatch({ type: 'sell-building', propertyId: property.id })}>
          Sell one +{money(houseCost(property) / 2)}
        </Button>
      </div>
      {blocker && <p className="text-sm text-muted-foreground">{blocker}</p>}
    </Section>
  )
}

function Mortgage({ session, property, holding }: Pick<OwnedProps, 'session' | 'property' | 'holding'>) {
  return (
    <Section title="Mortgage">
      {holding.mortgaged ? (
        <Button variant="outline" onClick={() => session.dispatch({ type: 'unmortgage', propertyId: property.id })}>
          Lift mortgage −{money(unmortgageCost(property))}
        </Button>
      ) : (
        <Button
          variant="outline"
          disabled={setHasBuildings(session.state, property)}
          onClick={() => session.dispatch({ type: 'mortgage', propertyId: property.id })}
        >
          Mortgage +{money(mortgageValue(property))}
        </Button>
      )}
    </Section>
  )
}

function ReturnDeed({ session, property, onClose }: Pick<OwnedProps, 'session' | 'property' | 'onClose'>) {
  async function giveBack() {
    if (await session.dispatch({ type: 'return-deed', propertyId: property.id })) onClose()
  }
  return (
    <Button variant="ghost" className="-ml-4 text-destructive" disabled={setHasBuildings(session.state, property)} onClick={giveBack}>
      Return to the bank for nothing
    </Button>
  )
}

// Online: what you can do depends on whose deed it is.

function OnlineForSale({ session, property, onClose }: { session: Session; property: Property; onClose: () => void }) {
  const { state, seat, dispatch } = session
  const me = state.players.find((p) => p.id === seat?.me)
  const { pending } = state
  const landed = !!me && pending?.kind === 'buy' && pending.playerId === me.id && pending.propertyId === property.id
  async function buy() {
    if (me && (await dispatch({ type: 'buy', propertyId: property.id, playerId: me.id, price: property.price }))) onClose()
  }
  return (
    <div className="min-w-0 space-y-5">
      <h3 className="text-lg font-bold">For sale by the bank</h3>
      {landed ? (
        <>
          <p className="text-muted-foreground">You’ve landed here, so it’s yours for the asking. You have {money(me.cash)}.</p>
          <Button size="lg" className="w-full" disabled={me.cash < property.price} onClick={buy}>
            Buy for {money(property.price)}
          </Button>
        </>
      ) : (
        <p className="text-muted-foreground">Whoever lands here can buy it for {money(property.price)}.</p>
      )}
    </div>
  )
}

function OwnDeed({ session, property, holding, owner, onClose }: OwnedProps) {
  const { state, dispatch } = session
  const others = state.players.filter((p) => p.id !== owner.id)
  const [buyerId, setBuyerId] = useState('')
  const [price, setPrice] = useState('')
  const buyer = others.find((p) => p.id === buyerId)
  const built = setHasBuildings(state, property)
  async function offer(event: FormEvent) {
    event.preventDefault()
    if (buyer && (await dispatch({ type: 'offer', propertyId: property.id, by: owner.id, buyer: buyer.id, price: Number(price || 0) }))) onClose()
  }
  return (
    <div className="min-w-0 space-y-5">
      <OwnerLine holding={holding} owner={owner} you />
      <Buildings session={session} property={property} holding={holding} />
      <Mortgage session={session} property={property} holding={holding} />
      <Section title="Trade">
        {others.length > 0 && (
          <form onSubmit={offer} className="space-y-3">
            <PlayerPicker label="Offer it to" players={others} value={buyerId} onChange={setBuyerId} />
            <div className="flex gap-2">
              <Input
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                placeholder="Price (£), or blank for a gift"
                aria-label="Price in pounds, or blank for a gift"
                value={price}
                onChange={(event) => setPrice(event.target.value)}
              />
              <Button type="submit" variant="outline" disabled={!buyer || built}>
                Send offer
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">{built ? BUILDINGS_FIRST : 'The deed changes hands when they accept.'}</p>
          </form>
        )}
        <ReturnDeed session={session} property={property} onClose={onClose} />
      </Section>
    </div>
  )
}

function SomeoneElsesDeed({ session, property, holding, owner, onClose }: OwnedProps) {
  const { state, seat, dispatch } = session
  const [price, setPrice] = useState('')
  const me = seat?.me
  const built = setHasBuildings(state, property)
  async function offer(event: FormEvent) {
    event.preventDefault()
    if (me && (await dispatch({ type: 'offer', propertyId: property.id, by: me, buyer: me, price: Number(price || 0) }))) onClose()
  }
  return (
    <div className="min-w-0 space-y-5">
      <OwnerLine holding={holding} owner={owner} />
      <p className="text-muted-foreground">Only {owner.name} can build on it, mortgage it or sell it.</p>
      <Section title="Make an offer">
        <form onSubmit={offer} className="space-y-3">
          <div className="flex gap-2">
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              placeholder="Your price (£)"
              aria-label="Your price in pounds"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
            <Button type="submit" variant="outline" disabled={!(Number(price) > 0) || built}>
              Send offer
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            {built ? `${owner.name} would have to sell the buildings in this set first.` : `You pay when ${owner.name} accepts.`}
          </p>
        </form>
      </Section>
    </div>
  )
}

// One shared device: the bank can do anything for anyone.

function ForSale({ session, property, playerId }: { session: Session; property: Property; playerId: string }) {
  const [buyerId, setBuyerId] = useState(playerId)
  const [price, setPrice] = useState(String(property.price))
  const buyer = session.state.players.find((p) => p.id === buyerId)
  function sell(event: FormEvent) {
    event.preventDefault()
    void session.dispatch({ type: 'buy', propertyId: property.id, playerId: buyerId, price: Number(price) })
  }
  return (
    <form onSubmit={sell} className="min-w-0 space-y-5">
      <h3 className="text-lg font-bold">For sale by the bank</h3>
      <PlayerPicker label="Buyer" players={session.state.players} value={buyerId} onChange={setBuyerId} />
      <label className="block space-y-2 text-sm font-medium text-muted-foreground">
        <span>Price (£). Change it after an auction.</span>
        <Input
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          className="type-money h-14 text-2xl"
        />
      </label>
      <Button type="submit" size="lg" className="w-full" disabled={!buyer}>
        {buyer ? `Sell to ${buyer.name}` : 'Choose a buyer'}
      </Button>
    </form>
  )
}

function SharedDesk({ session, property, holding, owner, playerId, onClose }: OwnedProps & { playerId: string }) {
  const { state, dispatch } = session
  const others = state.players.filter((p) => p.id !== owner.id)
  const [payerId, setPayerId] = useState(playerId)
  const [newOwnerId, setNewOwnerId] = useState('')
  const [dice, setDice] = useState('')
  const [byCard, setByCard] = useState(false)
  const [price, setPrice] = useState('')
  const payer = others.find((p) => p.id === payerId) ?? others[0]
  const newOwner = others.find((p) => p.id === newOwnerId)
  const rent = rentDue(state, property, { dice: Number(dice) || 0, byCard })
  const built = setHasBuildings(state, property)

  async function charge(event: FormEvent) {
    event.preventDefault()
    if (!payer) return
    const paid = await dispatch({
      type: 'rent',
      propertyId: property.id,
      payerId: payer.id,
      dice: property.kind === 'utility' ? Number(dice) : undefined,
      byCard,
    })
    if (paid) onClose()
  }
  async function trade(event: FormEvent) {
    event.preventDefault()
    if (newOwner && (await dispatch({ type: 'trade', propertyId: property.id, toId: newOwner.id, price: Number(price || 0) }))) onClose()
  }

  return (
    <div className="min-w-0 space-y-5">
      <OwnerLine holding={holding} owner={owner} />
      {!holding.mortgaged && payer && (
        <Section title="Rent">
          <form onSubmit={charge} className="space-y-3">
            <PlayerPicker label="Who landed here?" players={others} value={payer.id} onChange={setPayerId} />
            {property.kind === 'utility' && (
              <label className="block space-y-2 text-sm font-medium text-muted-foreground">
                <span>Dice total</span>
                <Input type="number" inputMode="numeric" min={2} max={12} value={dice} onChange={(event) => setDice(event.target.value)} />
              </label>
            )}
            {property.kind !== 'street' && (
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input type="checkbox" className="size-4 accent-primary" checked={byCard} onChange={(event) => setByCard(event.target.checked)} />
                Sent by a Chance card ({property.kind === 'station' ? 'double rent' : '10 × the dice'})
              </label>
            )}
            <Button type="submit" className="w-full">
              {rent > 0 ? `Charge ${payer.name} ${money(rent)}` : 'Enter the dice total'}
            </Button>
          </form>
        </Section>
      )}
      <Buildings session={session} property={property} holding={holding} />
      <Mortgage session={session} property={property} holding={holding} />
      <Section title="Trade">
        {others.length > 0 && (
          <form onSubmit={trade} className="space-y-3">
            <PlayerPicker label="New owner" players={others} value={newOwnerId} onChange={setNewOwnerId} />
            <div className="flex gap-2">
              <Input
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                placeholder="Price (£), or blank for a swap"
                aria-label="Price in pounds, or blank for a swap"
                value={price}
                onChange={(event) => setPrice(event.target.value)}
              />
              <Button type="submit" variant="outline" disabled={!newOwner || built}>
                Hand over
              </Button>
            </div>
          </form>
        )}
        {built && <p className="text-sm text-muted-foreground">{BUILDINGS_FIRST}</p>}
        <ReturnDeed session={session} property={property} onClose={onClose} />
      </Section>
    </div>
  )
}
