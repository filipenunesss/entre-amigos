import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { FormError } from '@/components/ui/states'
import { GroupFormFields, type GroupFormValues } from '@/components/features/group-form-fields'
import { focusFirstInvalid } from '@/lib/dom'
import { budgetToInput } from '@/lib/format'
import { api, type AdminView } from '@/services/api'
import { collectErrors, groupForm, type FieldErrors } from '@/validation/forms'
import { useCopy } from '@/i18n/use-locale'
import { copy, errorMessage } from './copy'

export function EditGroup({ token, view, onSaved }: { token: string; view: AdminView; onSaved: () => Promise<unknown> }) {
  const { group } = view
  const [values, setValues] = useState<GroupFormValues>({
    name: group.name,
    eventDate: group.event_date ?? '',
    budget: budgetToInput(group.budget_cents),
    notes: group.notes ?? '',
  })
  const [errors, setErrors] = useState<FieldErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const t = useCopy(copy)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const parsed = groupForm.safeParse(values)
    if (!parsed.success) {
      setErrors(collectErrors(parsed.error))
      focusFirstInvalid(form)
      return
    }
    setErrors({})
    setError(null)
    setSaving(true)
    try {
      await api.updateGroup(token, {
        name: parsed.data.name,
        eventDate: parsed.data.eventDate,
        budgetCents: parsed.data.budget,
        notes: parsed.data.notes,
      })
      await onSaved()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card title={t.editTitle}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <GroupFormFields
          game={view.group.game}
          values={values}
          errors={errors}
          restrictPastDates={false}
          onChange={(next, field) => {
            setValues(next)
            setErrors((current) => ({ ...current, [field]: undefined }))
          }}
        />
        <FormError message={error} />
        <Button type="submit" loading={saving} block>
          {t.saveChanges}
        </Button>
      </form>
    </Card>
  )
}
