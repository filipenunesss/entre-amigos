const KEY = 'entre-amigos:groups'
const LEGACY_KEY = 'entre-amigos:grupos'

export interface SavedGroup {
  name: string
  role: 'admin' | 'participant'
  token: string
  inviteCode?: string
  savedAt: number
}

export function getSavedGroups(): SavedGroup[] {
  try {
    const legacy = localStorage.getItem(LEGACY_KEY)
    if (legacy !== null) {
      if (localStorage.getItem(KEY) === null) localStorage.setItem(KEY, legacy)
      localStorage.removeItem(LEGACY_KEY)
    }
    const raw = localStorage.getItem(KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as SavedGroup[]) : []
  } catch {
    return []
  }
}

export function findSavedByInvite(inviteCode: string) {
  const groups = getSavedGroups().filter((group) => group.inviteCode === inviteCode)
  return {
    admin: groups.find((group) => group.role === 'admin'),
    participant: groups.find((group) => group.role === 'participant'),
  }
}

export function saveGroup(group: Omit<SavedGroup, 'savedAt'>) {
  try {
    const others = getSavedGroups().filter((item) => item.token !== group.token)
    const next = [{ ...group, savedAt: Date.now() }, ...others].slice(0, 20)
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    return
  }
}

export function forgetGroup(token: string) {
  forgetGroups([token])
}

export function forgetGroups(tokens: string[]) {
  const gone = getSavedGroups().filter((item) => tokens.includes(item.token))
  const inviteCodes = new Set(gone.map((item) => item.inviteCode).filter(Boolean))
  try {
    const next = getSavedGroups().filter(
      (item) => !tokens.includes(item.token) && !(item.inviteCode && inviteCodes.has(item.inviteCode)),
    )
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    return
  }
}
