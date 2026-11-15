import { useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import { applyTheme, currentTheme, type Theme } from '@/lib/theme'
import { defineCopy } from '@/i18n/locale'
import { useCopy } from '@/i18n/use-locale'

const copy = defineCopy({
  pt: { group: 'Tema', light: 'Tema claro', dark: 'Tema escuro' },
  en: { group: 'Theme', light: 'Light theme', dark: 'Dark theme' },
})

const options: { value: Theme; icon: typeof Sun }[] = [
  { value: 'light', icon: Sun },
  { value: 'dark', icon: Moon },
]

export function ThemeToggle() {
  const [theme, setTheme] = useState(currentTheme)
  const t = useCopy(copy)

  function choose(next: Theme) {
    setTheme(next)
    applyTheme(next)
  }

  return (
    <div role="radiogroup" aria-label={t.group} className="relative flex rounded-full bg-fill p-0.5">
      <span
        aria-hidden
        className={`absolute top-0.5 left-0.5 size-8 rounded-full bg-bg-elevated shadow-[0_1px_3px_rgb(0_0_0/0.14)] transition-transform duration-300 ease-standard dark:bg-fill-strong ${
          theme === 'dark' ? 'translate-x-8' : ''
        }`}
      />
      {options.map(({ value, icon: Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={theme === value}
          aria-label={t[value]}
          title={t[value]}
          onClick={() => choose(value)}
          className={`relative grid size-8 place-items-center rounded-full transition-colors duration-300 ${
            theme === value ? 'text-label' : 'text-label-tertiary hover:text-label-secondary'
          }`}
        >
          <Icon className="size-4" aria-hidden />
        </button>
      ))}
    </div>
  )
}
