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

export interface ClaimCard extends InviteCard {
  person_name: string;
}

export const siteUrl = "https://www.entramigos.com.br";

const cacheTtl = 5 * 60_000;
const cache = new Map<string, { card: InviteCard | null; expires: number }>();

const claimCache = new Map<
  string,
  { card: ClaimCard | null; expires: number }
>();

export function parseClaimToken(raw: string | null) {
  const token = (raw ?? "").trim().toLowerCase();
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
    token,
  )
    ? token
    : null;
}

export async function fetchClaimCard(token: string): Promise<ClaimCard | null> {
  const cached = claimCache.get(token);
  if (cached && cached.expires > Date.now()) return cached.card;

  const response = await rpc<ClaimCard>("get_claim_card", {
    p_claim_token: token,
  });
  if (!response.ok) throw new Error(`Supabase responded ${response.status}`);
  const card = response.data;

  if (claimCache.size > 500) claimCache.clear();
  claimCache.set(token, { card, expires: Date.now() + 60_000 });
  return card;
}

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

const gameNames = {
  secret: "Amigo secreto",
  colors: "Amigo das cores",
  onca: "Amigo da onça",
  wheel: "Roleta de jogos",
} as const;

export function claimMeta(card: ClaimCard) {
  const game = gameNames[card.game ?? "secret"];
  const host = card.organizer_name
    ? `${game} organizado por ${card.organizer_name}.`
    : `${game}.`;
  const call =
    card.status === "drawn"
      ? card.game === "wheel"
        ? "Toque para ver o que a roleta escolheu."
        : `O sorteio já foi feito: toque para ver ${card.game === "colors" ? "a sua cor" : card.game === "onca" ? "a sua posição" : "quem você tirou"}.`
      : card.game === "wheel"
        ? "Toque para entrar e ver a roleta ao vivo."
        : (card.game ?? "secret") === "secret"
          ? "Toque para entrar e escrever sua lista de desejos."
          : "Toque para entrar no grupo.";
  return {
    title: `${card.person_name}, este é o seu link do ${card.name}`,
    description: `${host} ${call} Não repasse: o link é só seu.`,
  };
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

const imageGames = ["secret", "colors", "onca", "wheel"];

export function gameImage(game: string | null | undefined) {
  const key = game && imageGames.includes(game) ? game : "secret";
  return { url: `${siteUrl}/og/${key}.jpg?v=1` };
}

function cardChips(card: InviteCard) {
  return [
    card.event_date &&
      `${card.game === "wheel" ? "Encontro" : "Troca"} em ${formatShortDate(card.event_date)}`,
    card.budget_cents !== null && `Até ${formatBudget(card.budget_cents)}`,
    `${card.participant_count} ${card.participant_count === 1 ? "pessoa" : "pessoas"}`,
  ].filter((chip): chip is string => !!chip);
}

export function inviteOg(card: InviteCard) {
  const game = card.game ?? "secret";
  return {
    game,
    kicker: gameNames[game],
    title: card.name,
    chips: cardChips(card),
  };
}

export function claimOg(card: ClaimCard) {
  const game = card.game ?? "secret";
  return {
    game,
    kicker: "Seu link pessoal",
    title: `${card.person_name}, este convite é só seu`,
    chips: [],
    note: `${gameNames[game]} · ${card.name}`,
  };
}

export function version(value: unknown) {
  let hash = 5381;
  for (const char of JSON.stringify(value)) {
    hash = ((hash << 5) + hash + char.charCodeAt(0)) | 0;
  }
  return (hash >>> 0).toString(36);
}

export function renderInvitePage(
  template: string,
  card: InviteCard,
  code: string,
) {
  return renderPreview(
    template,
    inviteMeta(card),
    `${siteUrl}/invite/${code}`,
    `${siteUrl}/api/og?code=${code}&g=${card.game ?? "secret"}&v=${version(inviteOg(card))}`,
    `Entramigos: convite para ${card.name}, ${gameNames[card.game ?? "secret"].toLowerCase()}.`,
  );
}

export function renderClaimPage(
  template: string,
  card: ClaimCard,
  token: string,
) {
  const html = renderPreview(
    template,
    claimMeta(card),
    `${siteUrl}/claim/${token}`,
    `${siteUrl}/api/og?claim=${token}&g=${card.game ?? "secret"}&v=${version(claimOg(card))}`,
    `Entramigos: convite pessoal de ${card.person_name} para ${card.name}.`,
  );
  return setMeta(html, "name", "robots", "noindex");
}

function renderPreview(
  template: string,
  { title, description }: { title: string; description: string },
  url: string,
  imageUrl: string,
  imageAlt: string,
) {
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
  html = setMeta(html, "property", "og:image", imageUrl);
  html = html.replace(
    /\s*<meta property="og:image:type" content="[^"]*"\s*\/?>/,
    "",
  );
  html = setMeta(html, "property", "og:image:alt", imageAlt);
  html = setMeta(html, "name", "twitter:image", imageUrl);
  return html.replace(
    /<link rel="canonical" href="[^"]*"\s*\/?>/,
    `<link rel="canonical" href="${url}" />`,
  );
}
