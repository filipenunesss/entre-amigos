const KEY = 'entramigos:reloaded-at'

export function isChunkError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error ?? '')
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i.test(message)
}

export function canReloadNow() {
  try {
    return Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) >= 10_000
  } catch {
    return false
  }
}

export function reloadForNewVersion() {
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0)
    if (Date.now() - last < 10_000) return false
    sessionStorage.setItem(KEY, String(Date.now()))
  } catch {
    return false
  }
  window.location.reload()
  return true
}
