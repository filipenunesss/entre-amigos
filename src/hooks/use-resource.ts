import { useCallback, useEffect, useRef, useState } from 'react'
import { isGoneError } from '@/services/api'

type Result<T> = { status: 'ready'; data: T; error?: undefined } | { status: 'error'; data?: undefined; error: string; gone?: boolean }

type State<T> = { status: 'loading'; data?: undefined; error?: undefined } | Result<T>

function toResult<T>(promise: Promise<T>): Promise<Result<T>> {
  return promise.then(
    (data) => ({ status: 'ready', data }),
    (error: unknown) => ({ status: 'error', error: error instanceof Error ? error.message : 'Algo deu errado', gone: isGoneError(error) }),
  )
}

export function useResource<T>(load: () => Promise<T>, key: string) {
  const [entry, setEntry] = useState<{ key: string; result: Result<T> } | null>(null)
  const loadRef = useRef(load)
  const keyRef = useRef(key)

  useEffect(() => {
    loadRef.current = load
    keyRef.current = key
  })

  useEffect(() => {
    let active = true
    void toResult(loadRef.current()).then((result) => {
      if (active) setEntry({ key, result })
    })
    return () => {
      active = false
    }
  }, [key])

  const reload = useCallback(async () => {
    const result = await toResult(loadRef.current())
    if (keyRef.current !== key) return false
    setEntry((current) => (result.status === 'error' && !result.gone && current?.key === key && current.result.status === 'ready' ? current : { key, result }))
    return result.status === 'ready'
  }, [key])

  const state: State<T> = entry && entry.key === key ? entry.result : { status: 'loading' }
  return { ...state, reload }
}
