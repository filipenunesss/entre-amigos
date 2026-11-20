import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { defineCopy } from '@/i18n/locale'
import { useCopy, useErrorText } from '@/i18n/use-locale'

const copy = defineCopy({
  pt: { optional: 'opcional' },
  en: { optional: 'optional' },
})

const control =
  'w-full rounded-field border border-transparent bg-field px-4 py-3 text-body text-label shadow-soft placeholder:text-placeholder transition duration-200 ease-standard focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent-soft aria-invalid:border-danger aria-invalid:focus:ring-danger-soft'

interface FieldProps {
  label: string
  hint?: ReactNode
  error?: string
  optional?: boolean
}

interface FieldShellProps extends FieldProps {
  id: string
  count?: { length: number; max: number }
  children: ReactNode
}

function FieldShell({ id, label, hint, error, optional, count, children }: FieldShellProps) {
  const t = useCopy(copy)
  const errorText = useErrorText()
  const showCount = count && count.length >= count.max * 0.6
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <label htmlFor={id} className="text-subhead font-medium text-label-secondary">
          {label}
          {optional && <span className="ml-1.5 font-normal text-label-tertiary">· {t.optional}</span>}
        </label>
        {showCount && (
          <span className={`text-footnote tabular-nums ${count.length >= count.max ? 'text-danger' : 'text-label-tertiary'}`} aria-hidden>
            {count.length}/{count.max}
          </span>
        )}
      </div>
      {children}
      {error ? (
        <p id={`${id}-message`} role="alert" className="px-1 text-footnote text-danger">
          {errorText(error)}
        </p>
      ) : hint ? (
        <div id={`${id}-message`} className="px-1 text-footnote text-label-tertiary">
          {hint}
        </div>
      ) : null}
    </div>
  )
}

interface InputProps extends FieldProps, Omit<InputHTMLAttributes<HTMLInputElement>, 'prefix'> {
  prefix?: string
  trailing?: ReactNode
}

export function Input({ label, hint, error, optional, prefix, trailing, className = '', ...props }: InputProps) {
  const id = useId()
  const input = (
    <input
      id={id}
      aria-invalid={error ? true : undefined}
      aria-describedby={error || hint ? `${id}-message` : undefined}
      className={`${control} ${prefix ? 'pl-12' : ''} ${trailing ? 'pr-14' : ''} ${className}`}
      {...props}
    />
  )
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional}>
      {prefix || trailing ? (
        <div className="relative">
          {prefix && (
            <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-body text-label-secondary">{prefix}</span>
          )}
          {input}
          {trailing && <div className="absolute inset-y-0 right-1.5 flex items-center">{trailing}</div>}
        </div>
      ) : (
        input
      )}
    </FieldShell>
  )
}

type TextareaProps = FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>

export function Textarea({ label, hint, error, optional, className = '', ...props }: TextareaProps) {
  const id = useId()
  const length = typeof props.value === 'string' ? props.value.length : 0
  const count = props.maxLength ? { length, max: props.maxLength } : undefined
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional} count={count}>
      <textarea
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-message` : undefined}
        className={`${control} field-sizing-content min-h-28 resize-none ${className}`}
        {...props}
      />
    </FieldShell>
  )
}
