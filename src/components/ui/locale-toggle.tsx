import { useLocale } from '@/i18n/use-locale'
import type { Locale } from '@/i18n/locale'

const options: { value: Locale; label: string; name: string }[] = [
  { value: 'pt', label: 'PT', name: 'Português' },
  { value: 'en', label: 'EN', name: 'English' },
]

export function LocaleToggle() {
  const { locale, setLocale } = useLocale()

  return (
    <div role="radiogroup" aria-label={locale === 'en' ? 'Language' : 'Idioma'} className="relative flex rounded-full bg-fill p-0.5">
      <span
        aria-hidden
        className={`absolute top-0.5 left-0.5 h-8 w-9 rounded-full bg-bg-elevated shadow-[0_1px_3px_rgb(0_0_0/0.14)] transition-transform duration-300 ease-standard dark:bg-fill-strong ${
          locale === 'en' ? 'translate-x-9' : ''
        }`}
      />
      {options.map(({ value, label, name }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={locale === value}
          aria-label={name}
          title={name}
          lang={value === 'en' ? 'en' : 'pt-BR'}
          onClick={() => setLocale(value)}
          className={`relative grid h-8 w-9 place-items-center rounded-full text-footnote font-semibold tracking-wide transition-colors duration-300 ${
            locale === value ? 'text-label' : 'text-label-tertiary hover:text-label-secondary'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
