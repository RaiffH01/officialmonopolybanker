import { UserPlus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type { Session } from '../lib/session.js'
import { Button, Input, Modal } from './ui.js'

export function AddPlayer({ session }: { session: Session }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [cash, setCash] = useState('1500')

  async function add(event: FormEvent) {
    event.preventDefault()
    if (await session.dispatch({ type: 'add-player', name, startingCash: cash.trim() === '' ? NaN : Number(cash) })) {
      setName('')
      setOpen(false)
    }
  }

  return (
    <>
      <Button variant="ghost" onClick={() => setOpen(true)}>
        <UserPlus /> Add a player
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Add a player"
        description="They start on GO with the cash you choose, and roll after everyone already seated."
      >
        <form onSubmit={add} className="space-y-4">
          <label className="block space-y-2 text-sm font-medium">
            <span>Name</span>
            <Input value={name} maxLength={14} autoComplete="off" onChange={(event) => setName(event.target.value)} />
          </label>
          <label className="block space-y-2 text-sm font-medium">
            <span>Starting cash (£)</span>
            <Input type="number" inputMode="numeric" min={0} value={cash} onChange={(event) => setCash(event.target.value)} />
          </label>
          <Button type="submit" className="w-full">
            Add player
          </Button>
        </form>
      </Modal>
    </>
  )
}
