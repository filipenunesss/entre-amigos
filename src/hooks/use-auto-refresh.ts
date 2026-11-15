import { useEffect, useRef } from 'react'

export function useAutoRefresh(refresh: () => unknown, intervalMs?: number) {
  const refreshRef = useRef(refresh)

  useEffect(() => {
    refreshRef.current = refresh
  })

  useEffect(() => {
    const run = () => {
      if (document.visibilityState === 'visible') void refreshRef.current()
    }
    document.addEventListener('visibilitychange', run)
    window.addEventListener('focus', run)
    const timer = intervalMs ? window.setInterval(run, intervalMs) : undefined
    return () => {
      document.removeEventListener('visibilitychange', run)
      window.removeEventListener('focus', run)
      if (timer) window.clearInterval(timer)
    }
  }, [intervalMs])
}
