import { useEffect } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { Analytics } from '@vercel/analytics/react'
import { FeedbackProvider } from '@/components/ui/feedback-provider'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { LocaleToggle } from '@/components/ui/locale-toggle'
import { PiexSignature } from '@/components/piex/piex-signature'
import { redactEvent } from '@/lib/analytics'
import { defineCopy } from '@/i18n/locale'
import { useCopy } from '@/i18n/use-locale'

const copy = defineCopy({ pt: { feedback: 'Enviar sugestão' }, en: { feedback: 'Send feedback' } })

export function Layout() {
  const { pathname } = useLocation()
  const t = useCopy(copy)
  const width = pathname === '/' || pathname.startsWith('/admin') ? 'max-w-5xl' : 'max-w-2xl'

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <FeedbackProvider>
      <div className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-10 border-b border-separator/60 bg-bg pt-[env(safe-area-inset-top)]">
          <div className="relative flex h-14 items-center justify-center px-5">
            <Link
              to="/"
              aria-label="Entramigos"
              onClick={(event) => {
                if (pathname !== '/') return
                event.preventDefault()
                const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
                window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
              }}
              className="group inline-flex items-center gap-2.5"
            >
              <img
                src="/logo.svg"
                alt=""
                className="size-8 rounded-[9px] shadow-soft transition duration-300 ease-standard group-hover:-rotate-6 group-hover:scale-105"
              />
              <span aria-hidden className="font-display text-[1.1875rem] leading-none font-bold tracking-[-0.04em]">
                entr
                <span className="inline-block origin-[50%_59%] text-[#ff5c5c] transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:rotate-180 group-focus-visible:rotate-180">
                  a
                </span>
                migos
              </span>
            </Link>
            <div className="absolute inset-y-0 left-[max(1rem,env(safe-area-inset-left))] flex items-center">
              <ThemeToggle />
            </div>
            <div className="absolute inset-y-0 right-[max(1rem,env(safe-area-inset-right))] flex items-center">
              <LocaleToggle />
            </div>
          </div>
        </header>
        <main className={`mx-auto w-full ${width} flex-1 px-5 pt-8 pb-16`}>
          <Outlet />
        </main>
        <footer className="flex flex-col items-center gap-4 pb-[max(2rem,env(safe-area-inset-bottom))] text-center text-label-tertiary">
          {!pathname.startsWith('/admin') && pathname !== '/feedback' && (
            <Link to="/feedback" className="inline-flex min-h-9 items-center px-3 text-footnote font-medium hover:text-label-secondary">
              {t.feedback}
            </Link>
          )}
          <PiexSignature className="hover:text-label" />
        </footer>
      </div>
      <Analytics beforeSend={redactEvent} />
    </FeedbackProvider>
  )
}
