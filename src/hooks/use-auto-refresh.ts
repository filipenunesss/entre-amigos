import { useEffect, useRef } from 'react'

export function useAutoRefresh(refresh: () => unknown, intervalMs?: number) {
  const refreshRef = useRef(refresh)
  const running = useRef(false)

  useEffect(() => {
    refreshRef.current = refresh
  })

  useEffect(() => {
    const run = async () => {
      if (running.current || document.visibilityState !== 'visible' || !navigator.onLine) return
      running.current = true
      try {
        await refreshRef.current()
      } finally {
        running.current = false
      }
    }
    const onEvent = () => void run()
    document.addEventListener('visibilitychange', onEvent)
    window.addEventListener('focus', onEvent)
    window.addEventListener('online', onEvent)
    const timer = intervalMs ? window.setInterval(onEvent, intervalMs) : undefined
    return () => {
      document.removeEventListener('visibilitychange', onEvent)
      window.removeEventListener('focus', onEvent)
      window.removeEventListener('online', onEvent)
      if (timer) window.clearInterval(timer)
    }
  }, [intervalMs])
}
