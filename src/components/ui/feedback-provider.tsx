import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CheckCircle2 } from 'lucide-react'
import { FeedbackContext, type ConfirmOptions } from '@/hooks/use-feedback'
import { Button } from './button'

interface Toast {
  id: number
  message: string
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const [request, setRequest] = useState<ConfirmOptions | null>(null)
  const resolver = useRef<((value: boolean) => void) | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const nextId = useRef(0)

  const toast = useCallback((message: string) => {
    const id = ++nextId.current
    setToasts((current) => [...current.slice(-2), { id, message }])
    setTimeout(() => setToasts((current) => current.filter((item) => item.id !== id)), 2800)
  }, [])

  const confirm = useCallback((options: ConfirmOptions) => {
    resolver.current?.(false)
    setRequest(options)
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve
    })
  }, [])

  useEffect(() => {
    const dialog = dialogRef.current
    if (request && dialog && !dialog.open) dialog.showModal()
  }, [request])

  function close(result: boolean) {
    resolver.current?.(result)
    resolver.current = null
    dialogRef.current?.close()
    setRequest(null)
  }

  const value = useMemo(() => ({ toast, confirm }), [toast, confirm])

  return (
    <FeedbackContext.Provider value={value}>
      {children}

      <dialog
        ref={dialogRef}
        aria-labelledby="confirm-title"
        onCancel={(event) => {
          event.preventDefault()
          close(false)
        }}
        onClick={(event) => {
          if (event.target === dialogRef.current) close(false)
        }}
        className="sheet m-0 mt-auto w-full max-w-none bg-transparent p-0 backdrop:bg-black/40 backdrop:backdrop-blur-sm sm:m-auto sm:max-w-md"
      >
        {request && (
          <div className="rounded-t-sheet bg-bg-elevated p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-label sm:rounded-sheet">
            <h2 id="confirm-title" className="text-title-2 font-semibold">
              {request.title}
            </h2>
            {request.message && <p className="mt-2 text-body text-label-secondary">{request.message}</p>}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={() => close(false)}>
                Cancelar
              </Button>
              <Button
                autoFocus
                variant={request.tone === 'danger' ? 'danger' : 'primary'}
                onClick={() => close(true)}
                className={request.tone === 'danger' ? 'bg-danger! text-white!' : ''}
              >
                {request.confirmLabel}
              </Button>
            </div>
          </div>
        )}
      </dialog>

      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
      >
        <AnimatePresence>
          {toasts.map((item) => (
            <motion.div
              key={item.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.25, ease: [0.25, 0.1, 0.25, 1] }}
              className="flex items-center gap-2 rounded-full bg-label px-4 py-2.5 text-subhead font-medium text-bg shadow-raised"
            >
              <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden />
              {item.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </FeedbackContext.Provider>
  )
}
