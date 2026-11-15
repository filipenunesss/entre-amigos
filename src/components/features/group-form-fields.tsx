import { Input, Textarea } from '@/components/ui/field'
import { formatBudget, formatMoneyInput, todayIso } from '@/lib/format'
import type { FieldErrors } from '@/validation/forms'

export interface GroupFormValues {
  name: string
  eventDate: string
  budget: string
  notes: string
}

interface GroupFormFieldsProps {
  values: GroupFormValues
  errors: FieldErrors
  onChange: (values: GroupFormValues, field: keyof GroupFormValues) => void
  restrictPastDates?: boolean
}

const budgetSuggestions = [3000, 5000, 10000, 15000]

export function GroupFormFields({ values, errors, onChange, restrictPastDates = true }: GroupFormFieldsProps) {
  const set = (field: keyof GroupFormValues, value: string) => onChange({ ...values, [field]: value }, field)

  return (
    <>
      <Input
        label="Nome do grupo"
        placeholder="Exemplo: Amigo secreto da firma"
        value={values.name}
        onChange={(event) => set('name', event.target.value)}
        error={errors.name}
        maxLength={80}
        autoCapitalize="sentences"
        enterKeyHint="next"
        required
      />
      <Input
        label="Data da troca"
        optional
        type="date"
        min={restrictPastDates ? todayIso() : undefined}
        value={values.eventDate}
        onChange={(event) => set('eventDate', event.target.value)}
        error={errors.eventDate}
        className="min-h-[50px] appearance-none"
      />
      <div className="flex flex-col gap-2">
        <Input
          label="Valor máximo do presente"
          optional
          prefix="R$"
          placeholder="0,00"
          inputMode="numeric"
          enterKeyHint="next"
          value={values.budget}
          onChange={(event) => set('budget', formatMoneyInput(event.target.value))}
          error={errors.budget}
        />
        <div className="flex flex-wrap gap-2 px-1" role="group" aria-label="Sugestões de valor">
          {budgetSuggestions.map((cents) => {
            const suggestion = formatMoneyInput(String(cents))
            const active = values.budget === suggestion
            return (
              <button
                key={cents}
                type="button"
                aria-pressed={active}
                onClick={() => set('budget', active ? '' : suggestion)}
                className={`rounded-full px-3.5 py-1.5 text-subhead font-medium transition duration-200 ${
                  active ? 'bg-accent text-white' : 'bg-field text-label-secondary shadow-soft hover:text-label'
                }`}
              >
                {formatBudget(cents)?.replace(/,00$/, '')}
              </button>
            )
          })}
        </div>
      </div>
      <Textarea
        label="Observações"
        optional
        placeholder="Exemplo: local da troca, tema dos presentes…"
        value={values.notes}
        onChange={(event) => set('notes', event.target.value)}
        error={errors.notes}
        maxLength={1000}
        hint="Todos do grupo vão ver."
      />
    </>
  )
}
