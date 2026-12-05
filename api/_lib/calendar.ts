import { formatBudget } from "./invite.js";

export interface CalendarGroup {
  name: string;
  event_date: string;
  budget_cents: number | null;
  notes: string | null;
  invite_code: string;
  game?: "secret" | "colors" | "wheel" | "onca";
}

export type CalendarLang = "pt" | "en";

function escapeText(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function fold(line: string) {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > (parts.length === 0 ? 75 : 74)) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += char;
    size += bytes;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

function compactDate(isoDate: string) {
  return isoDate.replace(/-/g, "");
}

function nextDay(isoDate: string) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

function timestamp(now: Date) {
  return now
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

const text = {
  pt: {
    summary: (name: string) => `Amigo secreto: ${name}`,
    budget: (value: string) => `Presente de até ${value}`,
    footer: (link: string) =>
      `Seu link pessoal, para ver quem você tirou e a lista de desejos:\n${link}`,
    reminder: (name: string) => `Amanhã é a troca do amigo secreto ${name}`,
    colorsSummary: (name: string) => `Amigo das cores: ${name}`,
    colorsBudget: (value: string) => `Até ${value} por presente`,
    colorsFooter: (link: string) =>
      `Seu link pessoal, para ver sua cor e as cores da turma:\n${link}`,
    colorsReminder: (name: string) =>
      `Amanhã é a troca do amigo das cores ${name}`,
    wheelSummary: (name: string) => `Roleta de jogos: ${name}`,
    wheelFooter: (link: string) =>
      `Seu link pessoal, para ver a roleta e jogar o que ela escolher:\n${link}`,
    wheelReminder: (name: string) => `Amanhã é o encontro ${name}`,
    oncaSummary: (name: string) => `Amigo da onça: ${name}`,
    oncaFooter: (link: string) =>
      `Seu link pessoal, para ver sua posição na fila:\n${link}`,
    oncaReminder: (name: string) =>
      `Amanhã é a troca do amigo da onça ${name}. Não esqueça o presente embrulhado`,
  },
  en: {
    summary: (name: string) => `Secret santa: ${name}`,
    budget: (value: string) => `Gift up to ${value}`,
    footer: (link: string) =>
      `Your personal link, to see who you drew and their wishlist:\n${link}`,
    reminder: (name: string) => `Tomorrow is the gift exchange for ${name}`,
    colorsSummary: (name: string) => `Color exchange: ${name}`,
    colorsBudget: (value: string) => `Up to ${value} per gift`,
    colorsFooter: (link: string) =>
      `Your personal link, to see your color and everyone else's:\n${link}`,
    colorsReminder: (name: string) =>
      `Tomorrow is the gift exchange for ${name}`,
    wheelSummary: (name: string) => `Game wheel: ${name}`,
    wheelFooter: (link: string) =>
      `Your personal link, to watch the wheel and play the game it picks:\n${link}`,
    wheelReminder: (name: string) => `Tomorrow is the meetup for ${name}`,
    oncaSummary: (name: string) => `White elephant: ${name}`,
    oncaFooter: (link: string) =>
      `Your personal link, to see your place in line:\n${link}`,
    oncaReminder: (name: string) =>
      `Tomorrow is the white elephant ${name}. Don't forget your wrapped gift`,
  },
};

export function buildCalendar(
  group: CalendarGroup,
  link: string,
  lang: CalendarLang,
  now = new Date(),
) {
  const t = text[lang];
  const colors = group.game === "colors";
  const wheel = group.game === "wheel";
  const onca = group.game === "onca";
  const summary = wheel
    ? t.wheelSummary
    : colors
      ? t.colorsSummary
      : onca
        ? t.oncaSummary
        : t.summary;
  const reminder = wheel
    ? t.wheelReminder
    : colors
      ? t.colorsReminder
      : onca
        ? t.oncaReminder
        : t.reminder;
  const description = [
    group.budget_cents !== null &&
      (colors ? t.colorsBudget : t.budget)(formatBudget(group.budget_cents)),
    group.notes,
    (wheel
      ? t.wheelFooter
      : colors
        ? t.colorsFooter
        : onca
          ? t.oncaFooter
          : t.footer)(link),
  ]
    .filter(Boolean)
    .join("\n\n");

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Entramigos//Amigo secreto//PT",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${group.invite_code.toLowerCase()}@entramigos.com.br`,
    `DTSTAMP:${timestamp(now)}`,
    `LAST-MODIFIED:${timestamp(now)}`,
    `SEQUENCE:${Math.floor(now.getTime() / 60_000)}`,
    `DTSTART;VALUE=DATE:${compactDate(group.event_date)}`,
    `DTEND;VALUE=DATE:${compactDate(nextDay(group.event_date))}`,
    `SUMMARY:${escapeText(`${summary(group.name)} 🎁`)}`,
    `DESCRIPTION:${escapeText(description)}`,
    `URL:${link}`,
    "TRANSP:TRANSPARENT",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:-PT15H",
    `DESCRIPTION:${escapeText(reminder(group.name))}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return `${lines.map(fold).join("\r\n")}\r\n`;
}
