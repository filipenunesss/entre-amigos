import { z } from 'zod'
import { parseBudget } from '@/lib/format'

export const personName = z
  .string()
  .trim()
  .min(1, 'Informe o nome')
  .max(60, 'Use no máximo 60 caracteres')

export const groupForm = z.object({
  name: z.string().trim().min(1, 'Dê um nome ao grupo').max(80, 'Use no máximo 80 caracteres'),
  eventDate: z
    .string()
    .transform((value) => value || null),
  budget: z
    .string()
    .transform((value, ctx) => {
      if (!value.trim()) return null
      const cents = parseBudget(value)
      if (cents === null || cents < 0) {
        ctx.addIssue({ code: 'custom', message: 'Valor inválido' })
        return z.NEVER
      }
      return cents
    }),
  notes: z
    .string()
    .trim()
    .max(1000, 'Use no máximo 1000 caracteres')
    .transform((value) => value || null),
})

export const createGroupForm = groupForm.extend({ organizerName: personName })

export type FieldErrors = Partial<Record<string, string>>

export function collectErrors(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {}
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? '')
    errors[key] ??= issue.message
  }
  return errors
}
