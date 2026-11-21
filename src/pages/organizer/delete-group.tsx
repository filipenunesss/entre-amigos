import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Trash2 } from 'lucide-react'
import { FormError } from '@/components/ui/states'
import { useFeedback } from '@/hooks/use-feedback'
import { forgetGroups, getSavedGroups } from '@/lib/saved-groups'
import { api } from '@/services/api'
import { useCopy } from '@/i18n/use-locale'
import { copy, errorMessage } from './copy'

export function DeleteGroup({ token, groupName, inviteCode }: { token: string; groupName: string; inviteCode: string }) {
  const navigate = useNavigate()
  const { toast, confirm } = useFeedback()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const t = useCopy(copy).deleteGroup

  async function handleDelete() {
    const ok = await confirm({
      title: t.title(groupName),
      message: t.message,
      confirmLabel: t.confirm,
      tone: 'danger',
    })
    if (!ok) return
    setBusy(true)
    setError(null)
    try {
      await api.deleteGroup(token)
      forgetGroups([token, ...getSavedGroups().filter((group) => group.inviteCode === inviteCode).map((group) => group.token)])
      toast(t.done)
      navigate('/', { replace: true })
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col items-center gap-2 pt-4">
      <button
        type="button"
        onClick={handleDelete}
        disabled={busy}
        className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-subhead font-medium text-danger hover:bg-danger-soft disabled:opacity-50"
      >
        <Trash2 className="size-4" aria-hidden />
        {t.button}
      </button>
      <FormError message={error} />
    </div>
  )
}
