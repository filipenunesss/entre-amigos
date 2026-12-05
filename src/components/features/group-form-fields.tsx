import type { ReactNode } from "react";
import { Input, Textarea } from "@/components/ui/field";
import { formatBudget, formatMoneyInput, todayIso } from "@/lib/format";
import type { FieldErrors } from "@/validation/forms";
import type { Game } from "@/lib/colors";
import { defineCopy } from "@/i18n/locale";
import { useCopy } from "@/i18n/use-locale";

const copy = defineCopy({
  pt: {
    name: "Nome do grupo",
    namePlaceholder: "Exemplo: Amigo secreto da firma",
    date: "Data da troca",
    budget: "Valor máximo do presente",
    colorsNamePlaceholder: "Exemplo: Natal colorido da família",
    colorsNotesPlaceholder:
      "Exemplo: troca no almoço de domingo, vale embrulho na cor…",
    colorsBudgetHint:
      "Cada pessoa leva um presente para cada colega, então combine um valor baixo.",
    wheelNamePlaceholder: "Exemplo: Noitada de jogos",
    oncaNamePlaceholder: "Exemplo: Onça da firma",
    oncaNotesPlaceholder:
      "Exemplo: vale presente de zoeira, limite de 3 roubos por presente…",
    oncaBudgetHint:
      "Todo mundo leva um presente nesse valor, para a troca ficar justa.",
    wheelDate: "Data do encontro",
    wheelNotesPlaceholder: "Exemplo: local, horário, o que cada um leva…",
    suggestions: "Sugestões de valor",
    notes: "Observações",
    notesPlaceholder: "Exemplo: local da troca, tema dos presentes…",
    notesHint: "Todos do grupo vão ver.",
  },
  en: {
    name: "Group name",
    namePlaceholder: "Example: Office secret santa",
    date: "Exchange date",
    budget: "Gift budget",
    colorsNamePlaceholder: "Example: Family colorful Christmas",
    colorsNotesPlaceholder:
      "Example: exchange at Sunday lunch, wrapping in the color counts…",
    colorsBudgetHint: "Everyone brings a gift for each person, so keep it low.",
    wheelNamePlaceholder: "Example: Game night",
    oncaNamePlaceholder: "Example: Office white elephant",
    oncaNotesPlaceholder: "Example: funny gifts welcome, 3 steals per gift…",
    oncaBudgetHint:
      "Everyone brings a gift around this amount so the swap stays fair.",
    wheelDate: "Meetup date",
    wheelNotesPlaceholder: "Example: place, time, what to bring…",
    suggestions: "Suggested amounts",
    notes: "Notes",
    notesPlaceholder: "Example: where to meet, gift theme…",
    notesHint: "Everyone in the group will see this.",
  },
});

export interface GroupFormValues {
  name: string;
  eventDate: string;
  budget: string;
  notes: string;
}

interface GroupFormFieldsProps {
  values: GroupFormValues;
  errors: FieldErrors;
  onChange: (values: GroupFormValues, field: keyof GroupFormValues) => void;
  restrictPastDates?: boolean;
  afterName?: ReactNode;
  game?: Game;
}

const budgetSuggestions = {
  secret: [3000, 5000, 10000, 15000],
  colors: [1000, 1500, 2000, 3000],
};

export function GroupFormFields({
  values,
  errors,
  onChange,
  restrictPastDates = true,
  afterName,
  game = "secret",
}: GroupFormFieldsProps) {
  const t = useCopy(copy);
  const colors = game === "colors";
  const wheel = game === "wheel";
  const onca = game === "onca";
  const set = (field: keyof GroupFormValues, value: string) =>
    onChange({ ...values, [field]: value }, field);

  return (
    <>
      <Input
        label={t.name}
        placeholder={
          wheel
            ? t.wheelNamePlaceholder
            : colors
              ? t.colorsNamePlaceholder
              : onca
                ? t.oncaNamePlaceholder
                : t.namePlaceholder
        }
        value={values.name}
        onChange={(event) => set("name", event.target.value)}
        error={errors.name}
        maxLength={80}
        autoCapitalize="sentences"
        enterKeyHint="next"
        required
      />
      {afterName}
      <Input
        label={wheel ? t.wheelDate : t.date}
        optional
        type="date"
        min={restrictPastDates ? todayIso() : undefined}
        value={values.eventDate}
        onChange={(event) => set("eventDate", event.target.value)}
        error={errors.eventDate}
        className="min-h-[50px] appearance-none"
      />
      {!wheel && (
        <div className="flex flex-col gap-2">
          <Input
            label={t.budget}
            hint={
              colors ? t.colorsBudgetHint : onca ? t.oncaBudgetHint : undefined
            }
            optional
            prefix="R$"
            placeholder="0,00"
            inputMode="numeric"
            enterKeyHint="next"
            value={values.budget}
            onChange={(event) =>
              set("budget", formatMoneyInput(event.target.value))
            }
            error={errors.budget}
          />
          <div
            className="flex flex-wrap gap-2 px-1"
            role="group"
            aria-label={t.suggestions}
          >
            {budgetSuggestions[colors ? "colors" : "secret"].map((cents) => {
              const suggestion = formatMoneyInput(String(cents));
              const active = values.budget === suggestion;
              return (
                <button
                  key={cents}
                  type="button"
                  aria-pressed={active}
                  onClick={() => set("budget", active ? "" : suggestion)}
                  className={`rounded-full px-3.5 py-1.5 text-subhead font-medium transition duration-200 ${
                    active
                      ? "bg-accent text-white"
                      : "bg-field text-label-secondary shadow-soft hover:text-label"
                  }`}
                >
                  {formatBudget(cents)?.replace(/,00$/, "")}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <Textarea
        label={t.notes}
        optional
        placeholder={
          wheel
            ? t.wheelNotesPlaceholder
            : colors
              ? t.colorsNotesPlaceholder
              : onca
                ? t.oncaNotesPlaceholder
                : t.notesPlaceholder
        }
        value={values.notes}
        onChange={(event) => set("notes", event.target.value)}
        error={errors.notes}
        maxLength={1000}
        hint={t.notesHint}
      />
    </>
  );
}
