import { Link, useParams } from 'react-router'
import { JoinForm, Wordmark } from '../components/pieces.js'
import { Table } from '../components/Table.js'
import { Button } from '../components/ui.js'
import { useLocalSession, useRoom } from '../lib/session.js'

/** One device passed round the table. */
export function LocalGame() {
  return <Table session={useLocalSession()} />
}

/** A shared game, where each device plays as one player. */
export function OnlineGame() {
  const code = (useParams().code ?? '').toUpperCase()
  return <OnlineRoom key={code} code={code} />
}

function OnlineRoom({ code }: { code: string }) {
  const room = useRoom(code)
  if (room.status === 'ready') return <Table session={room.session} />
  if (room.status === 'loading') return <Loading />
  return (
    <main className="mx-auto flex min-h-svh max-w-xl flex-col items-start justify-center gap-8 px-6 py-16">
      <Link to="/" aria-label="Monopoly Banker home">
        <Wordmark />
      </Link>
      {room.status === 'missing' ? (
        <>
          <div>
            <h1 className="type-sign text-5xl">No game called {code}</h1>
            <p className="mt-4 text-lg text-muted-foreground">
              Check the code with whoever set the game up. Games are removed after 90 days without a move.
            </p>
          </div>
          <JoinForm />
          <Button variant="outline" asChild>
            <Link to="/bank">Start your own game</Link>
          </Button>
        </>
      ) : (
        <>
          <div role="alert">
            <h1 className="type-sign text-5xl">The bank isn’t answering</h1>
            <p className="mt-4 text-lg text-muted-foreground">
              Game {code} couldn’t be loaded. Check your connection. This page keeps trying by itself.
            </p>
          </div>
          <Button onClick={room.retry}>Try now</Button>
        </>
      )}
    </main>
  )
}

function Loading() {
  return (
    <div className="min-h-svh" role="status" aria-label="Loading the game">
      <div className="border-b">
        <div className="mx-auto flex h-18 max-w-content items-center px-4 sm:px-6">
          <Wordmark />
        </div>
      </div>
      <div className="mx-auto grid max-w-content gap-6 px-4 pt-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="aspect-square animate-pulse rounded-md bg-secondary motion-reduce:animate-none" />
        <div className="h-96 animate-pulse rounded-xl bg-secondary motion-reduce:animate-none" />
      </div>
    </div>
  )
}
