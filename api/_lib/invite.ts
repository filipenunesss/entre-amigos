import { rpc } from "./supabase.js";

export interface InviteCard {
  name: string;
  event_date: string | null;
  budget_cents: number | null;
  status: "open" | "drawn";
  organizer_name: string | null;
  participant_count: number;
  game?: "secret" | "colors" | "wheel" | "onca";
}

export const siteUrl = "https://www.entramigos.com.br";

const cacheTtl = 5 * 60_000;
const cache = new Map<string, { card: InviteCard | null; expires: number }>();

export function parseInviteCode(raw: string | null) {
  const code = (raw ?? "").trim().toUpperCase();
  return /^[A-Z0-9]{8}$/.test(code) ? code : null;
}

export async function fetchInviteCard(
  code: string,
): Promise<InviteCard | null> {
  const cached = cache.get(code);
  if (cached && cached.expires > Date.now()) return cached.card;

  const response = await rpc<InviteCard>("get_invite_card", {
    p_invite_code: code,
  });
  if (!response.ok) throw new Error(`Supabase responded ${response.status}`);
  const card = response.data;

  if (cache.size > 500) cache.clear();
  cache.set(code, { card, expires: Date.now() + cacheTtl });
  return card;
}

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

export function formatBudget(cents: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

function formatShortDate(isoDate: string) {
  const [, month, day] = isoDate.split("-");
  return `${day}/${month}`;
}

export function inviteMeta(card: InviteCard) {
  const title = card.organizer_name
    ? `${card.organizer_name} te convidou para ${card.name} 🎁`
    : `Convite para ${card.name} 🎁`;

  const colors = card.game === "colors";
  const details = [
    card.event_date &&
      `${card.game === "wheel" ? "Encontro" : "Troca"} em ${formatShortDate(card.event_date)}`,
    card.budget_cents !== null &&
      `até ${formatBudget(card.budget_cents)}${colors ? " por presente" : ""}`,
    `${card.participant_count} ${card.participant_count === 1 ? "pessoa" : "pessoas"} no grupo`,
  ].filter(Boolean);

  const call =
    card.status === "drawn"
      ? "O sorteio já foi feito."
      : card.game === "wheel"
        ? "Entre pelo link e veja a roleta escolher o jogo."
        : colors
          ? "Entre pelo link para participar do amigo das cores."
          : card.game === "onca"
            ? "Entre pelo link para participar do amigo da onça."
            : "Entre pelo link e escreva sua lista de desejos.";

  return { title, description: `${details.join(" · ")}. ${call}` };
}

function setMeta(
  html: string,
  attribute: "name" | "property",
  key: string,
  value: string,
) {
  const pattern = new RegExp(
    `<meta ${attribute}="${key}" content="[^"]*"\\s*/?>`,
  );
  const tag = `<meta ${attribute}="${key}" content="${escapeHtml(value)}" />`;
  return pattern.test(html)
    ? html.replace(pattern, tag)
    : html.replace("</head>", `    ${tag}\n  </head>`);
}

export function renderInvitePage(
  template: string,
  card: InviteCard,
  code: string,
) {
  const { title, description } = inviteMeta(card);
  const url = `${siteUrl}/invite/${code}`;
  let html = template.replace(
    /<title>[^<]*<\/title>/,
    `<title>${escapeHtml(title)}</title>`,
  );
  html = setMeta(html, "name", "description", description);
  html = setMeta(html, "property", "og:title", title);
  html = setMeta(html, "property", "og:description", description);
  html = setMeta(html, "property", "og:url", url);
  html = setMeta(html, "name", "twitter:title", title);
  html = setMeta(html, "name", "twitter:description", description);
  return html.replace(
    /<link rel="canonical" href="[^"]*"\s*\/?>/,
    `<link rel="canonical" href="${url}" />`,
  );
}
