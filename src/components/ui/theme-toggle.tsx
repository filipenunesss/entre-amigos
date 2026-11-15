import { useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import { applyTheme, currentTheme, type Theme } from '@/lib/theme'

const options: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Tema claro', icon: Sun },
  { value: 'dark', label: 'Tema escuro', icon: Moon },
]

export function ThemeToggle() {
  const [theme, setTheme] = useState(currentTheme)

  function choose(next: Theme) {
    setTheme(next)
    applyTheme(next)
  }

  return (
    <div role="radiogroup" aria-label="Tema" className="relative flex rounded-full bg-fill p-0.5">
      <span
        aria-hidden
        className={`absolute top-0.5 left-0.5 size-8 rounded-full bg-bg-elevated shadow-[0_1px_3px_rgb(0_0_0/0.14)] transition-transform duration-300 ease-standard dark:bg-fill-strong ${
          theme === 'dark' ? 'translate-x-8' : ''
        }`}
      />
      {options.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={theme === value}
          aria-label={label}
          title={label}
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
