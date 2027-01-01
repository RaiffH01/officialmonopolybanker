import { cva, type VariantProps } from 'class-variance-authority'
import { X } from 'lucide-react'
import { Dialog, Slot } from 'radix-ui'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '../lib/utils.js'

const buttonStyles = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md text-sm font-semibold whitespace-nowrap transition-[background-color,border-color,color,opacity,transform] outline-none active:translate-y-px motion-reduce:transition-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary/90',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
        outline: 'border border-input bg-card text-card-foreground hover:border-foreground/50 hover:bg-accent hover:text-accent-foreground',
        ghost: 'hover:bg-foreground/8',
        ink: 'bg-plate-ink text-white hover:bg-plate-ink/90',
        plate: 'border border-plate-ink/30 bg-plate text-plate-ink hover:border-plate-ink',
      },
      size: { default: 'h-11 px-4 py-2', lg: 'h-13 px-6 text-base', icon: 'size-11' },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export function Button({ className, variant, size, asChild, ...props }: ComponentProps<'button'> & VariantProps<typeof buttonStyles> & { asChild?: boolean }) {
  const Component = asChild ? Slot.Root : 'button'
  return <Component className={cn(buttonStyles({ variant, size }), className)} {...props} />
}

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'h-11 w-full min-w-0 rounded-md border border-input bg-card px-3 py-1 text-base text-card-foreground outline-none placeholder:text-muted-foreground disabled:opacity-50 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive',
        className,
      )}
      {...props}
    />
  )
}

type ModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description: ReactNode
  hideHeading?: boolean
  className?: string
  children?: ReactNode
}

export function Modal({ open, onOpenChange, title, description, hideHeading, className, children }: ModalProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-reduce:animate-none" />
        <Dialog.Content
          className={cn(
            'fixed top-1/2 left-1/2 z-50 grid max-h-[92dvh] w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-lg border bg-background p-6 shadow-lg outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 motion-reduce:animate-none sm:max-w-lg',
            className,
          )}
        >
          <div className={cn('flex flex-col gap-2 pr-8', hideHeading && 'sr-only')}>
            <Dialog.Title className="text-lg leading-tight font-semibold">{title}</Dialog.Title>
            <Dialog.Description className="text-sm text-muted-foreground">{description}</Dialog.Description>
          </div>
          {children}
          <Dialog.Close className="absolute top-2 right-2 grid size-10 cursor-pointer place-items-center rounded-md opacity-70 outline-none hover:opacity-100 focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <X className="size-4" aria-hidden />
            <span className="sr-only">Close</span>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function Confirm({ confirmLabel, onConfirm, ...props }: Omit<ModalProps, 'children'> & { confirmLabel: string; onConfirm: () => void }) {
  return (
    <Modal {...props}>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={() => props.onOpenChange(false)}>
          Cancel
        </Button>
        <Button
          variant="destructive"
          onClick={() => {
            onConfirm()
            props.onOpenChange(false)
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  )
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: T; label: ReactNode }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex rounded-md bg-secondary p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            'flex h-9 cursor-pointer items-center gap-2 rounded-sm px-4 text-sm font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&_svg]:size-4',
            option.value === value ? 'bg-card text-card-foreground' : 'text-secondary-foreground/75 hover:text-secondary-foreground',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
