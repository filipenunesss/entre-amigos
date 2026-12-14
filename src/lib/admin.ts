import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

export const adminClient = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  {
    auth: {
      flowType: "implicit",
      storageKey: "entramigos:admin",
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
);

export const gameKeys = ["secret", "colors", "onca", "wheel"] as const;
export type AdminGame = (typeof gameKeys)[number];
const gameKey = z.enum(gameKeys);

const gameDay = z.object({
  groups_created: z.number().default(0),
  participants_joined: z.number().default(0),
  draws: z.number().default(0),
  reveals: z.number().default(0),
  spins: z.number().default(0),
});

const day = z.object({
  day: z.string(),
  groups_created: z.number(),
  participants_joined: z.number(),
  draws: z.number(),
  reveals: z.number(),
  recoveries: z.number().default(0),
  link_resets: z.number().default(0),
  spins: z.number().default(0),
  by_game: z.partialRecord(gameKey, gameDay).default({}),
});

const gameSums = z.object({
  groups_created: z.number(),
  participants_joined: z.number(),
  draws: z.number(),
  reveals: z.number(),
  spins: z.number(),
  hard_hits: z.number().default(0),
  legendary_hits: z.number().default(0),
  from_wheel: z.number().default(0),
});

const gameStats = z.object({
  game: gameKey,
  period: gameSums,
  previous: gameSums.pick({
    groups_created: true,
    participants_joined: true,
    draws: true,
    reveals: true,
    spins: true,
  }),
  total: gameSums,
  active: z.object({
    groups: z.number(),
    open: z.number(),
    drawn: z.number(),
    participants: z.number(),
    drawn_participants: z.number(),
    revealed: z.number(),
    avg_group_size: z.number(),
  }),
});

const wheelStats = z.object({
  groups: z.number(),
  spun: z.number(),
  avg_options: z.number(),
  with_rarity: z.number(),
  with_custom: z.number(),
  with_app_games: z.number(),
  rarity_options: z.object({
    normal: z.number(),
    hard: z.number(),
    legendary: z.number(),
  }),
});

const sums = z.object({
  groups_created: z.number(),
  participants_joined: z.number(),
  draws: z.number(),
  reveals: z.number(),
  recoveries: z.number().default(0),
  link_resets: z.number().default(0),
});

const upcoming = z.object({
  id: z.string(),
  name: z.string(),
  event_date: z.string(),
  status: z.enum(["open", "drawn"]),
  game: gameKey.catch("secret"),
  participants: z.number(),
  revealed: z.number(),
});

const device = z.object({
  role: z.enum(["organizer", "participant"]),
  device: z.enum(["mobile", "tablet", "desktop", "unknown"]),
  os: z.string(),
  total: z.number(),
});

const stats = z.object({
  totals: sums.extend({ since: z.string().nullable() }),
  previous: sums,
  active: z.object({
    groups: z.number(),
    open: z.number(),
    drawn: z.number(),
    participants: z.number(),
    wishlists: z.number(),
    secret_participants: z.number().default(0),
    revealed: z.number(),
    with_pin: z.number().default(0),
    drawn_participants: z.number(),
    avg_group_size: z.number(),
    avg_budget_cents: z.number(),
    with_date: z.number(),
    expiring: z.number(),
  }),
  upcoming: z.array(upcoming),
  cleanup: z.object({
    last_run: z.string().nullable(),
    last_status: z.string().nullable(),
  }),
  days: z.array(day),
  devices: z.array(device).default([]),
  games: z.array(gameStats).default([]),
  game_since: z.string().nullable().default(null),
  wheel: wheelStats.nullable().default(null),
});

export type AdminStats = z.infer<typeof stats>;
export type DayStats = z.infer<typeof day>;
export type DeviceStat = z.infer<typeof device>;
export type UpcomingGroup = z.infer<typeof upcoming>;
export type Metric = Exclude<keyof DayStats, "day" | "by_game">;
export type GameStats = z.infer<typeof gameStats>;
export type WheelStats = z.infer<typeof wheelStats>;

const EMAIL_KEY = "entramigos:admin-email";

export function rememberedEmail() {
  try {
    return localStorage.getItem(EMAIL_KEY) ?? "";
  } catch {
    return "";
  }
}

export function rememberEmail(email: string) {
  try {
    localStorage.setItem(EMAIL_KEY, email);
  } catch {
    return;
  }
}

export function linkErrorFromUrl() {
  const params = new URLSearchParams(
    window.location.hash.slice(1) || window.location.search.slice(1),
  );
  const code = params.get("error_code") ?? params.get("error");
  if (!code) return null;
  window.history.replaceState(null, "", window.location.pathname);
  return code === "otp_expired"
    ? "Este link de acesso expirou ou já foi usado. Peça um novo."
    : "Não foi possível entrar com este link. Peça um novo.";
}

export async function sendMagicLink(email: string) {
  const { error } = await adminClient.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${window.location.origin}/admin`,
      shouldCreateUser: false,
    },
  });
  if (
    !error ||
    error.code === "otp_disabled" ||
    error.code === "user_not_found" ||
    error.status === 422
  )
    return;
  throw new Error(
    error.status === 429
      ? "Muitas tentativas. Aguarde alguns minutos."
      : "Não foi possível enviar o link.",
  );
}

export async function getAdminStats(days: number) {
  const { data, error } = await adminClient.rpc("get_admin_stats", {
    p_days: days,
  });
  if (error)
    throw new Error(
      error.message.includes("Acesso restrito")
        ? "Acesso restrito"
        : "Não foi possível carregar os números.",
    );
  return stats.parse(data);
}

const adminGroup = z.object({
  id: z.string(),
  name: z.string(),
  invite_code: z.string(),
  status: z.enum(["open", "drawn"]),
  game: gameKey.catch("secret"),
  event_date: z.string().nullable(),
  budget_cents: z.number().nullable(),
  created_at: z.string(),
  drawn_at: z.string().nullable(),
  expires_on: z.string(),
  participants: z.number(),
  wishlists: z.number(),
  revealed: z.number(),
  pins: z.number().default(0),
  wheel_options: z.number().default(0),
  wheel_spins: z.number().default(0),
  colors: z.number().default(0),
  from_wheel: z.boolean().default(false),
  organizer: z.string().nullable().default(null),
  participant_names: z.array(z.string()).default([]),
  added_by_organizer: z.number().default(0),
  exclusions: z.number().default(0),
  colors_drawn: z.number().default(0),
  wheel_hard: z.number().default(0),
  wheel_legendary: z.number().default(0),
  wheel_app_games: z.number().default(0),
  last_spin_at: z.string().nullable().default(null),
  last_spin_game: z
    .enum(["secret", "colors", "custom"])
    .nullable()
    .catch(null)
    .default(null),
  last_spin_rarity: z
    .enum(["normal", "hard", "legendary"])
    .nullable()
    .catch(null)
    .default(null),
  last_reveal_at: z.string().nullable().default(null),
  last_activity_at: z.string().nullable().default(null),
  has_notes: z.boolean().default(false),
});

const groupList = z.object({ total: z.number(), groups: z.array(adminGroup) });

export type AdminGroup = z.infer<typeof adminGroup>;
export type GroupFilter = "all" | "open" | "drawn" | "expiring";
export type GroupSort = "recent" | "exchange" | "size" | "expiring";
export type GameFilter = "all" | AdminGame;

export const GROUPS_PAGE = 20;

export async function listGroups(
  search: string,
  filter: GroupFilter,
  sort: GroupSort,
  game: GameFilter,
  offset: number,
  limit = GROUPS_PAGE,
) {
  const { data, error } = await adminClient.rpc("admin_list_groups", {
    p_search: search || null,
    p_status: filter === "all" ? null : filter,
    p_limit: limit,
    p_offset: offset,
    p_sort: sort,
    p_game: game === "all" ? null : game,
  });
  if (error)
    throw new Error(
      error.message.includes("Acesso restrito")
        ? "Acesso restrito"
        : "Não foi possível carregar os grupos.",
    );
  return groupList.parse(data);
}

export async function deleteGroup(id: string) {
  const { error } = await adminClient.rpc("admin_delete_group", {
    p_group_id: id,
  });
  if (error) throw new Error("Não foi possível excluir o grupo.");
}

export async function markAsTest(id: string) {
  const { error } = await adminClient.rpc("admin_set_test", {
    p_group_id: id,
    p_test: true,
  });
  if (error) throw new Error("Não foi possível marcar o grupo como teste.");
}

export async function runCleanup() {
  const { data, error } = await adminClient.rpc("admin_run_cleanup");
  if (error) throw new Error("Não foi possível executar a limpeza.");
  return z.object({ groups: z.number(), rate_limits: z.number() }).parse(data);
}

export async function listAllGroups(
  search: string,
  filter: GroupFilter,
  sort: GroupSort,
  game: GameFilter,
) {
  const all: AdminGroup[] = [];
  let total = 0;
  for (let offset = 0; offset < 5000; offset += 100) {
    const page = await listGroups(search, filter, sort, game, offset, 100);
    total = page.total;
    all.push(...page.groups);
    if (all.length >= page.total || page.groups.length === 0) break;
  }
  return { groups: all, total };
}

const deletions = z.object({
  since: z.string(),
  existing: z.number(),
  rows: z.array(
    z.object({
      game: gameKey,
      reason: z.enum(["organizer", "admin", "cleanup"]),
      total: z.number(),
      period: z.number(),
    }),
  ),
});

export type AdminDeletions = z.infer<typeof deletions>;

export async function getAdminDeletions(days: number) {
  const { data, error } = await adminClient.rpc("get_admin_deletions", {
    p_days: days,
  });
  if (error) throw new Error("Não foi possível carregar os grupos apagados.");
  return deletions.parse(data);
}

const feedbackGame = z.enum(["secret", "colors", "onca", "wheel", "site"]);

const feedbackData = z.object({
  summary: z.array(
    z.object({
      game: feedbackGame,
      total: z.number(),
      love: z.number(),
      ok: z.number(),
      bad: z.number(),
      messages: z.number(),
    }),
  ),
  previous: z.object({ total: z.number(), love: z.number() }),
  unread: z.number(),
  messages: z.array(
    z.object({
      id: z.string(),
      at: z.string(),
      game: gameKey.nullable(),
      role: z.enum(["organizer", "participant", "visitor"]),
      moment: z.enum(["reveal", "all_revealed", "spin", "footer"]),
      rating: z.number().nullable(),
      message: z.string(),
      group: z.string().nullable(),
      read: z.boolean(),
    }),
  ),
});

export type AdminFeedback = z.infer<typeof feedbackData>;
export type FeedbackGame = z.infer<typeof feedbackGame>;

export async function getAdminFeedback(
  days: number,
  game: FeedbackGame | "all",
) {
  const { data, error } = await adminClient.rpc("get_admin_feedback", {
    p_days: days,
    p_game: game === "all" ? null : game,
  });
  if (error) throw new Error("Não foi possível carregar o feedback.");
  return feedbackData.parse(data);
}

export async function markFeedbackRead(ids: string[]) {
  const { error } = await adminClient.rpc("admin_mark_feedback_read", {
    p_ids: ids,
  });
  if (error) throw new Error("Não foi possível marcar como lido.");
}

const adminParticipant = z.object({
  id: z.string(),
  name: z.string(),
  is_organizer: z.boolean(),
  added_by_organizer: z.boolean(),
  claimed: z.boolean(),
  revealed: z.boolean(),
  created_at: z.string(),
});

export type AdminParticipant = z.infer<typeof adminParticipant>;

export async function listParticipants(groupId: string) {
  const { data, error } = await adminClient.rpc("admin_list_participants", {
    p_group_id: groupId,
  });
  if (error) throw new Error("Não foi possível carregar os participantes.");
  return z.array(adminParticipant).parse(data);
}

export async function getParticipantLink(id: string) {
  const { data, error } = await adminClient.rpc("admin_participant_link", {
    p_participant_id: id,
  });
  if (error) throw new Error("Não foi possível copiar o link.");
  return z
    .object({ kind: z.enum(["claim", "personal"]), token: z.string() })
    .parse(data);
}

export async function removeParticipant(id: string) {
  const { error } = await adminClient.rpc("admin_remove_participant", {
    p_participant_id: id,
  });
  if (error)
    throw new Error(
      error.message.includes("sorteio")
        ? "O sorteio já foi feito. Peça para desfazer antes de excluir."
        : "Não foi possível excluir o participante.",
    );
}

export async function transferOrganizer(id: string) {
  const { data, error } = await adminClient.rpc("admin_transfer_organizer", {
    p_participant_id: id,
  });
  if (error) throw new Error("Não foi possível transferir a organização.");
  return z.object({ admin_token: z.string() }).parse(data).admin_token;
}

const result = z.object({
  id: z.string(),
  receiver: z.string().nullable(),
  color: z.string().nullable(),
  hex: z.string().nullable(),
  position: z.number().nullable(),
});

export type AdminResult = z.infer<typeof result>;

export async function getGroupResults(groupId: string) {
  const { data, error } = await adminClient.rpc("admin_group_results", {
    p_group_id: groupId,
  });
  if (error) throw new Error("Não foi possível carregar os resultados.");
  return z.array(result).parse(data);
}
