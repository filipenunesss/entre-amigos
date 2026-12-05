import { paths } from "@/lib/routes";
import { intlLocale, type Locale } from "@/i18n/locale";
import type { Game } from "@/lib/colors";

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function ordinal(n: number, locale: Locale) {
  return locale === "pt" ? `${n}º` : String(n);
}

export function formatBudget(cents: number | null) {
  if (cents === null) return null;
  return currency.format(cents / 100);
}

export function parseIsoDate(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year ?? 0, (month ?? 1) - 1, day ?? 1);
}

export function formatEventDate(isoDate: string | null, locale: Locale) {
  if (!isoDate) return null;
  return parseIsoDate(isoDate).toLocaleDateString(intlLocale[locale], {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

export function formatShortDate(isoDate: string | null, locale: Locale) {
  if (!isoDate) return null;
  return parseIsoDate(isoDate).toLocaleDateString(intlLocale[locale], {
    day: "numeric",
    month: "short",
  });
}

export function daysUntil(isoDate: string | null) {
  if (!isoDate) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round(
    (parseIsoDate(isoDate).getTime() - today.getTime()) / 86_400_000,
  );
}

export function formatCountdown(isoDate: string | null, locale: Locale) {
  const days = daysUntil(isoDate);
  if (days === null) return null;
  if (locale === "en") {
    if (days < 0) return "already passed";
    if (days === 0) return "today";
    if (days === 1) return "tomorrow";
    return `in ${days} days`;
  }
  if (days < 0) return "já passou";
  if (days === 0) return "é hoje";
  if (days === 1) return "amanhã";
  return `em ${days} dias`;
}

export function todayIso() {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function parseBudget(value: string): number | null {
  const clean = value
    .replace(/[^\d,.]/g, "")
    .replace(/\.(?=\d{3}(\D|$))/g, "")
    .replace(",", ".");
  if (!clean) return null;
  const amount = Number(clean);
  return Number.isFinite(amount) ? Math.round(amount * 100) : null;
}

const moneyInput = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatMoneyInput(raw: string) {
  const cents = Number(raw.replace(/\D/g, "").replace(/^0+/, "").slice(0, 8));
  return cents ? moneyInput.format(cents / 100) : "";
}

export function budgetToInput(cents: number | null) {
  if (cents === null) return "";
  return moneyInput.format(cents / 100);
}

export function normalizeInviteCode(raw: string) {
  const fromLink = raw.match(/(?:invite|convite)\/([A-Za-z0-9]+)/)?.[1] ?? raw;
  return fromLink
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}

const appUrl = "https://www.entramigos.com.br";

export const links = {
  invite: (code: string) => `${appUrl}${paths.invite(code)}`,
  participant: (token: string) => `${appUrl}${paths.participant(token)}`,
  organizer: (token: string) => `${appUrl}${paths.organizer(token)}`,
  claim: (token: string) => `${appUrl}${paths.claim(token)}`,
};

export function whatsappUrl(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

interface GroupInfo {
  name: string;
  event_date: string | null;
  budget_cents: number | null;
}

function groupDetails(group: GroupInfo, locale: Locale, perGift = false) {
  const budget = formatBudget(group.budget_cents);
  const upTo =
    locale === "en"
      ? `up to ${budget}${perGift ? " per gift" : ""}`
      : `até ${budget}${perGift ? " por presente" : ""}`;
  const details = [formatEventDate(group.event_date, locale), budget && upTo];
  return details.filter(Boolean).join(" · ");
}

export function shareMessages(locale: Locale, game: Game = "secret") {
  const colors = game === "colors";
  const wheel = game === "wheel";
  const onca = game === "onca";
  const noWishlist = game !== "secret";
  if (locale === "en") {
    const label = wheel
      ? "game wheel"
      : colors
        ? "color exchange"
        : onca
          ? "white elephant"
          : "secret santa";
    const reveal = wheel
      ? "watch the wheel spin"
      : colors
        ? "see your color"
        : onca
          ? "see your place in line"
          : "see who you drew";
    return {
      invite: (group: GroupInfo, code: string) => {
        const details = groupDetails(group, locale, colors);
        const call = wheel
          ? "Join through the link and watch the wheel pick the game"
          : noWishlist
            ? "Join through the link"
            : "Join through the link and write your wishlist";
        return `You're invited to the ${label} "${group.name}"${details ? ` (${details})` : ""}. ${call}: ${links.invite(code)}`;
      },
      personalLink: (groupName: string, personName: string, token: string) =>
        `${personName}, this is your personal link for the ${label} "${groupName}". Keep it: it's how you'll ${reveal}. ${links.participant(token)}`,
      claimLink: (
        groupName: string,
        personName: string,
        claimToken: string,
        drawn: boolean,
      ) =>
        drawn
          ? `${personName}, the draw for the ${label} "${groupName}" is done! Open this link to ${reveal}. It works only once and then becomes your personal link: ${links.claim(claimToken)}`
          : `${personName}, you're in the ${label} "${groupName}". Open this link to join${noWishlist ? "" : " and write your wishlist"}. It works only once and then becomes your personal link: ${links.claim(claimToken)}`,
      organizerLink: (groupName: string, token: string) =>
        `Organizer panel link for the ${label} "${groupName}" (do not share): ${links.organizer(token)}`,
    };
  }
  const label = wheel
    ? "roleta de jogos"
    : colors
      ? "amigo das cores"
      : onca
        ? "amigo da onça"
        : "amigo secreto";
  const the = wheel ? "a" : "o";
  const of = wheel ? "da" : "do";
  const reveal = wheel
    ? "ver a roleta girar"
    : colors
      ? "ver sua cor"
      : onca
        ? "ver sua posição na fila"
        : "ver quem tirou";
  const revealDrawn = wheel
    ? "ver a roleta girar"
    : colors
      ? "ver sua cor"
      : onca
        ? "ver sua posição na fila"
        : "ver quem você tirou";
  return {
    invite: (group: GroupInfo, code: string) => {
      const details = groupDetails(group, locale, colors);
      const call = wheel
        ? "Entre pelo link e veja a roleta escolher o jogo"
        : noWishlist
          ? "Entre pelo link para participar"
          : "Entre pelo link e escreva sua lista de desejos";
      return `Você foi convidado para ${the} ${label} "${group.name}"${details ? ` (${details})` : ""}. ${call}: ${links.invite(code)}`;
    },
    personalLink: (groupName: string, personName: string, token: string) =>
      `${personName}, este é o seu link pessoal ${of} ${label} "${groupName}". Guarde-o: é por ele que você vai ${reveal}. ${links.participant(token)}`,
    claimLink: (
      groupName: string,
      personName: string,
      claimToken: string,
      drawn: boolean,
    ) =>
      drawn
        ? `${personName}, o sorteio ${of} ${label} "${groupName}" já foi feito! Abra este link para ${revealDrawn}. Ele funciona uma única vez e depois vira o seu link pessoal: ${links.claim(claimToken)}`
        : `${personName}, você está ${wheel ? "na" : "no"} ${label} "${groupName}". Abra este link para entrar${noWishlist ? "" : " e escrever sua lista de desejos"}. Ele funciona uma única vez e depois vira o seu link pessoal: ${links.claim(claimToken)}`,
    organizerLink: (groupName: string, token: string) =>
      `Link do painel ${of} ${label} "${groupName}" (não compartilhe): ${links.organizer(token)}`,
  };
}
