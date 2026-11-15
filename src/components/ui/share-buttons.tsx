import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { useFeedback } from '@/hooks/use-feedback'
import { whatsappUrl } from '@/lib/format'
import { defineCopy } from '@/i18n/locale'
import { useCopy } from '@/i18n/use-locale'

const text = defineCopy({
  pt: { copyLink: 'Copiar link', copied: 'Copiado', linkCopied: 'Link copiado', whatsapp: 'Enviar no WhatsApp', whatsappLabel: 'Enviar pelo WhatsApp', prompt: 'Copie o link:' },
  en: { copyLink: 'Copy link', copied: 'Copied', linkCopied: 'Link copied', whatsapp: 'Send on WhatsApp', whatsappLabel: 'Send via WhatsApp', prompt: 'Copy the link:' },
})

function WhatsappIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm5.8 14.13c-.24.68-1.42 1.31-1.96 1.36-.5.05-1.13.07-1.82-.11a16.6 16.6 0 0 1-1.65-.61c-2.9-1.25-4.8-4.18-4.94-4.37-.14-.2-1.18-1.57-1.18-3s.75-2.13 1.02-2.42c.26-.29.57-.36.76-.36l.55.01c.18.01.41-.07.64.49.24.58.81 2.01.88 2.15.07.15.12.32.02.51-.1.2-.14.32-.29.49-.14.17-.3.38-.43.51-.14.14-.29.3-.13.59.17.29.74 1.22 1.58 1.97 1.09.97 2 1.27 2.29 1.42.29.14.46.12.63-.07.17-.2.73-.85.92-1.14.2-.29.39-.24.65-.14.27.1 1.69.8 1.98.94.29.15.48.22.55.34.07.12.07.7-.17 1.38Z" />
    </svg>
  )
}

interface ShareButtonsProps {
  link: string
  message: string
  copyLabel?: string
  copiedToast?: string
  compact?: boolean
}

export function ShareButtons({ link, message, copyLabel, copiedToast, compact = false }: ShareButtonsProps) {
  const t = useCopy(text)
  const { toast } = useFeedback()
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      toast(copiedToast ?? t.linkCopied)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt(t.prompt, link)
    }
  }

  const base =
    'inline-flex min-h-12 items-center justify-center gap-2 rounded-button px-4 text-headline font-semibold transition duration-200 ease-standard active:scale-[0.98]'

  if (compact) {
    return (
      <div className="flex gap-1">
        <a
          href={whatsappUrl(message)}
          target="_blank"
          rel="noreferrer"
          aria-label={t.whatsappLabel}
          className="inline-flex size-11 items-center justify-center rounded-full text-[#1fa855] hover:bg-[#25d366]/12"
        >
          <WhatsappIcon className="size-5" />
        </a>
        <button
          type="button"
          onClick={copy}
          aria-label={copyLabel ?? t.copyLink}
          className="inline-flex size-11 items-center justify-center rounded-full text-accent hover:bg-accent-soft"
        >
          {copied ? <Check className="size-5" aria-hidden /> : <Copy className="size-5" aria-hidden />}
        </button>
      </div>
    )
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <a href={whatsappUrl(message)} target="_blank" rel="noreferrer" className={`${base} bg-[#25d366] text-white hover:brightness-95`}>
        <WhatsappIcon className="size-5" />
        {t.whatsapp}
      </a>
      <button type="button" onClick={copy} className={`${base} bg-field text-label shadow-soft hover:brightness-95 dark:hover:brightness-125`}>
        {copied ? <Check className="size-5 text-success" aria-hidden /> : <Copy className="size-5" aria-hidden />}
        {copied ? t.copied : (copyLabel ?? t.copyLink)}
      </button>
    </div>
  )
}
