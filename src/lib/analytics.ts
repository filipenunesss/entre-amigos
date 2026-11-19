import type { BeforeSendEvent } from '@vercel/analytics/react'

const privatePath = /^\/(organizer|participant|claim|invite)\/[^/]+/

export function redactEvent(event: BeforeSendEvent): BeforeSendEvent | null {
  const url = new URL(event.url)
  if (url.pathname.startsWith('/admin')) return null
  url.pathname = url.pathname.replace(privatePath, '/$1/:token')
  url.search = ''
  url.hash = ''
  return { ...event, url: url.toString() }
}
