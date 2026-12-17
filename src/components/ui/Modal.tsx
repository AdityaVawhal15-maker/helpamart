import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

type Props = {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl'
}

export function Modal({ open, onClose, title, children, maxWidth = 'md' }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open) {
      if (!dialog.open) dialog.showModal()
    } else if (dialog.open) {
      dialog.close()
    }
  }, [open])

  const widths = {
    sm: 'w-[min(92vw,24rem)]',
    md: 'w-[min(92vw,28rem)]',
    lg: 'w-[min(92vw,34rem)]',
    xl: 'w-[min(92vw,40rem)]',
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDialogElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    const outside =
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    if (outside) onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={title ? titleId : undefined}
      aria-label={!title ? 'Dialog' : undefined}
      onCancel={e => {
        e.preventDefault()
        onClose()
      }}
      onPointerDown={handlePointerDown}
      className={`m-auto ${widths[maxWidth]} rounded-3xl border border-warm-grey bg-white p-0 shadow-[0_24px_70px_rgba(21,21,21,0.2)] outline-none`}
    >
      {open && (
        <div className="relative">
          {title ? (
            <div className="flex items-center justify-between border-b border-warm-grey px-6 py-4">
              <h2 id={titleId} className="font-display text-base font-semibold text-ink">
                {title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-secondary hover:bg-ivory hover:text-ink transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute right-4 top-4 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full text-secondary hover:bg-ivory hover:text-ink transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <div className="p-6">{children}</div>
        </div>
      )}
    </dialog>
  )
}
