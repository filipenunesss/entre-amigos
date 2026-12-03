const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export type LiveEvent = 'options' | 'spin' | 'game'

const topic = (channel: string) => `wheel:${channel}`

export function notifyLive(channel: string, type: LiveEvent) {
  if (!channel) return
  void fetch(`${url}/realtime/v1/api/broadcast`, {
    method: 'POST',
    headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [{ topic: topic(channel), event: 'wheel', payload: { type }, private: false }] }),
  }).catch(() => undefined)
}

export function subscribeLive(channel: string, onEvent: (type: LiveEvent) => void, onStatus?: (live: boolean) => void) {
  let closed = false
  let cleanup = () => {}
  void import('@supabase/supabase-js').then(({ RealtimeClient }) => {
    if (closed) return
    const client = new RealtimeClient(`${url.replace(/^http/, 'ws')}/realtime/v1`, { params: { apikey: anonKey } })
    const room = client.channel(topic(channel), { config: { broadcast: { self: false } } })
    let last = 0
    let pending: number | undefined
    room.on('broadcast', { event: 'wheel' }, ({ payload }) => {
      const type = (payload as { type: LiveEvent }).type
      const wait = last + 1000 - Date.now()
      window.clearTimeout(pending)
      if (wait <= 0) {
        last = Date.now()
        onEvent(type)
      } else {
        pending = window.setTimeout(() => {
          last = Date.now()
          onEvent(type)
        }, wait)
      }
    })
    room.subscribe((status) => onStatus?.(status === 'SUBSCRIBED'))
    cleanup = () => {
      window.clearTimeout(pending)
      void client.removeAllChannels()
      client.disconnect()
    }
  })
  return () => {
    closed = true
    cleanup()
  }
}
