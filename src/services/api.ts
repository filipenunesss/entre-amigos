import { z } from "zod";
import { rpc, type RpcResult } from "@/lib/supabase";
import type { AppGame, Game, PaletteColor } from "@/lib/colors";
import type { Rarity } from "@/lib/wheel";

const groupStatus = z.enum(["open", "drawn"]);
const game = z.enum(["secret", "colors", "wheel", "onca"]).catch("secret");
const appGame = z.enum(["secret", "colors"]);
const rarity = z.enum(["normal", "hard", "legendary"]).catch("normal");

const wheel = z
  .object({
    options: z.array(
      z.object({
        id: z.string(),
        label: z.string().nullable(),
        game: appGame.nullable(),
        rarity: rarity.default("normal"),
      }),
    ),
    spin: z
      .object({
        id: z.string(),
        label: z.string().nullable(),
        game: appGame.nullable(),
        rarity: rarity.default("normal"),
        turn: z.number().nullable().default(null),
        option_index: z.number(),
        option_count: z.number(),
        landing: z.number(),
        created_at: z.string(),
      })
      .nullable(),
  })
  .default({ options: [], spin: null });

const paletteColor = z.object({
  id: z.string(),
  key: z.string().nullable(),
  name: z.string().nullable(),
  hex: z.string(),
});

const queueReveal = z.object({
  position: z.number(),
  queue: z.array(z.object({ name: z.string(), position: z.number() })),
});

const colorReveal = z.object({
  color: paletteColor,
  team: z.array(z.object({ name: z.string(), color: paletteColor })),
});

const createGroupResult = z.object({
  group_id: z.string(),
  admin_token: z.string(),
  invite_code: z.string(),
  participant_token: z.string(),
});

const groupPreview = z.object({
  name: z.string(),
  event_date: z.string().nullable(),
  budget_cents: z.number().nullable(),
  status: groupStatus,
  game,
  organizer_name: z.string().nullable(),
  participants: z.array(z.string()),
});

const adminView = z.object({
  group: z.object({
    id: z.string(),
    name: z.string(),
    event_date: z.string().nullable(),
    budget_cents: z.number().nullable(),
    notes: z.string().nullable(),
    invite_code: z.string(),
    status: groupStatus,
    drawn_at: z.string().nullable(),
    game,
    live_channel: z.string().default(""),
  }),
  participants: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      is_organizer: z.boolean(),
      has_wishlist: z.boolean(),
      has_pin: z.boolean().default(false),
      revealed: z.boolean(),
      claimed: z.boolean(),
      access_token: z.string().nullable(),
      claim_token: z.string().nullable(),
      color_id: z.string().nullable().default(null),
      queue_position: z.number().nullable().default(null),
    }),
  ),
  exclusions: z.array(z.object({ a: z.string(), b: z.string() })),
  colors: z.array(paletteColor).default([]),
  wheel,
});

const participantView = z.object({
  group: z.object({
    name: z.string(),
    event_date: z.string().nullable(),
    budget_cents: z.number().nullable(),
    notes: z.string().nullable(),
    invite_code: z.string(),
    status: groupStatus,
    game,
    live_channel: z.string().default(""),
    organizer_name: z.string().nullable(),
  }),
  me: z.object({
    id: z.string(),
    name: z.string(),
    wishlist: z.string().nullable(),
    is_organizer: z.boolean(),
    revealed: z.boolean(),
    has_pin: z.boolean().default(false),
  }),
  participants: z.array(z.string()),
  color_reveal: colorReveal.nullable().default(null),
  queue_reveal: queueReveal.nullable().default(null),
  wheel,
});

const match = z.object({ name: z.string(), wishlist: z.string().nullable() });

export type GroupPreview = z.infer<typeof groupPreview>;
export type AdminView = z.infer<typeof adminView>;
export type AdminParticipant = AdminView["participants"][number];
export type ParticipantView = z.infer<typeof participantView>;
export type Match = z.infer<typeof match>;
export type GroupColor = z.infer<typeof paletteColor>;
export type ColorReveal = z.infer<typeof colorReveal>;
export type QueueReveal = z.infer<typeof queueReveal>;
export type Wheel = z.infer<typeof wheel>;
export type WheelSpin = NonNullable<Wheel["spin"]>;
export interface WheelOptionInput {
  label: string | null;
  game: AppGame | null;
  rarity: Rarity;
}

export type FeedbackMoment = "reveal" | "all_revealed" | "spin" | "footer";

export class ApiError extends Error {}

async function call<T>(
  request: Promise<RpcResult>,
  schema?: z.ZodType<T>,
): Promise<T> {
  let result: RpcResult;
  try {
    result = await request;
  } catch {
    throw new ApiError("Sem conexão. Verifique sua internet e tente de novo.");
  }
  if (result.error) {
    if (result.error.message.includes("invalid input syntax for type uuid"))
      throw new ApiError("Este link é inválido.");
    if (result.error.code === "P0001" && result.error.message)
      throw new ApiError(result.error.message);
    throw new ApiError("Algo deu errado. Tente de novo.");
  }
  return schema ? schema.parse(result.data) : (undefined as T);
}

export function isGoneError(error: unknown) {
  return error instanceof ApiError && error.message.includes("inválido");
}

export interface GroupInput {
  name: string;
  eventDate: string | null;
  budgetCents: number | null;
  notes: string | null;
}

function groupArgs(input: GroupInput) {
  return {
    p_name: input.name,
    p_event_date: input.eventDate ?? undefined,
    p_budget_cents: input.budgetCents ?? undefined,
    p_notes: input.notes ?? undefined,
  };
}

function paletteArgs(colors: PaletteColor[]) {
  return colors.map(({ key, name, hex }) => ({ key, name, hex }));
}

export const api = {
  createGroup: (
    input: GroupInput & {
      organizerName: string;
      game: Game;
      colors?: PaletteColor[];
    },
  ) =>
    call(
      rpc("create_group", {
        ...groupArgs(input),
        p_organizer_name: input.organizerName,
        p_game: input.game,
        p_colors: input.colors ? paletteArgs(input.colors) : undefined,
      }),
      createGroupResult,
    ),

  saveColors: (adminToken: string, colors: PaletteColor[]) =>
    call(
      rpc("save_colors", {
        p_admin_token: adminToken,
        p_colors: paletteArgs(colors),
      }),
    ),

  saveWheelOptions: (adminToken: string, options: WheelOptionInput[]) =>
    call(
      rpc("save_wheel_options", {
        p_admin_token: adminToken,
        p_options: options,
      }),
    ),

  spinWheel: (adminToken: string) =>
    call(rpc("spin_wheel", { p_admin_token: adminToken }), wheel),

  continueWithGame: (adminToken: string, colors?: PaletteColor[]) =>
    call(
      rpc("continue_with_game", {
        p_admin_token: adminToken,
        p_colors: colors ? paletteArgs(colors) : undefined,
      }),
    ),

  revealColor: (token: string) =>
    call(rpc("reveal_color", { p_token: token }), colorReveal),
  revealPosition: (token: string) =>
    call(rpc("reveal_position", { p_token: token }), queueReveal),

  getGroupPreview: (inviteCode: string) =>
    call(rpc("get_group_preview", { p_invite_code: inviteCode }), groupPreview),

  joinGroup: (inviteCode: string, name: string) =>
    call(
      rpc("join_group", { p_invite_code: inviteCode, p_name: name }),
      z.object({ participant_token: z.string() }),
    ),

  getAdminView: (adminToken: string) =>
    call(rpc("get_admin_view", { p_admin_token: adminToken }), adminView),

  updateGroup: (adminToken: string, input: GroupInput) =>
    call(
      rpc("update_group", { p_admin_token: adminToken, ...groupArgs(input) }),
    ),

  addParticipant: (adminToken: string, name: string) =>
    call(
      rpc("add_participant", { p_admin_token: adminToken, p_name: name }),
      z.object({ id: z.string(), claim_token: z.string() }),
    ),

  resetParticipantLink: (adminToken: string, participantId: string) =>
    call(
      rpc("reset_participant_link", {
        p_admin_token: adminToken,
        p_participant_id: participantId,
      }),
      z.object({ claim_token: z.string() }),
    ),

  claimParticipant: (claimToken: string) =>
    call(
      rpc("claim_participant", { p_claim_token: claimToken }),
      z.object({ participant_token: z.string() }),
    ),

  recoverAdmin: (participantToken: string) =>
    call(
      rpc("recover_admin", { p_token: participantToken }),
      z.object({ admin_token: z.string() }),
    ),

  removeParticipant: (adminToken: string, participantId: string) =>
    call(
      rpc("remove_participant", {
        p_admin_token: adminToken,
        p_participant_id: participantId,
      }),
    ),

  addExclusion: (adminToken: string, a: string, b: string) =>
    call(
      rpc("add_exclusion", {
        p_admin_token: adminToken,
        p_participant_a: a,
        p_participant_b: b,
      }),
    ),

  removeExclusion: (adminToken: string, a: string, b: string) =>
    call(
      rpc("remove_exclusion", {
        p_admin_token: adminToken,
        p_participant_a: a,
        p_participant_b: b,
      }),
    ),

  draw: (adminToken: string) =>
    call(
      rpc("draw", { p_admin_token: adminToken }),
      z.object({ participant_count: z.number() }),
    ),

  undoDraw: (adminToken: string) =>
    call(rpc("undo_draw", { p_admin_token: adminToken })),

  redraw: (adminToken: string) =>
    call(
      rpc("redraw", { p_admin_token: adminToken }),
      z.object({ participant_count: z.number() }),
    ),

  deleteGroup: (adminToken: string) =>
    call(rpc("delete_group", { p_admin_token: adminToken })),

  getParticipantView: (token: string) =>
    call(rpc("get_participant_view", { p_token: token }), participantView),

  groupExists: (role: "admin" | "participant", token: string) =>
    (role === "admin"
      ? api.getAdminView(token)
      : api.getParticipantView(token)
    ).then(
      () => true,
      (error: unknown) => !isGoneError(error),
    ),

  revealMatch: (token: string) =>
    call(rpc("reveal_match", { p_token: token }), match),

  updateWishlist: (
    token: string,
    wishlist: string,
    options?: { keepalive?: boolean },
  ) =>
    call(
      rpc("update_wishlist", { p_token: token, p_wishlist: wishlist }, options),
    ),

  submitFeedback: (input: {
    moment: FeedbackMoment;
    token?: string;
    rating?: number;
    message?: string;
  }) =>
    call(
      rpc("submit_feedback", {
        p_moment: input.moment,
        p_token: input.token,
        p_rating: input.rating,
        p_message: input.message,
      }),
    ),

  setPin: (token: string, pin: string) =>
    call(rpc("set_participant_pin", { p_token: token, p_pin: pin })),

  recoverParticipant: (inviteCode: string, name: string, pin: string) =>
    call(
      rpc("recover_participant", {
        p_invite_code: inviteCode,
        p_name: name,
        p_pin: pin,
      }),
      z.union([
        z.object({ participant_token: z.string(), group_name: z.string() }),
        z.object({ error: z.enum(["invalid", "locked"]) }),
      ]),
    ),
};
