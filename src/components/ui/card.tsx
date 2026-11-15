import type { ReactNode } from 'react'

interface CardProps {
  title?: string
  description?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}

export function Card({ title, description, action, children, className = '' }: CardProps) {
  return (
    <section className={`rounded-card bg-bg-secondary p-5 sm:p-6 ${className}`}>
      {(title || action) && (
        <header className="mb-4 flex items-start justify-between gap-4">
          <div>
            {title && <h2 className="text-title-2 font-semibold">{title}</h2>}
            {description && <p className="mt-1 text-subhead text-label-secondary">{description}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  )
}
