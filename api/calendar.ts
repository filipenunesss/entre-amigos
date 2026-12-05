import { buildCalendar, type CalendarGroup } from "./_lib/calendar.js";
import { siteUrl } from "./_lib/invite.js";
import { rpc } from "./_lib/supabase.js";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const token = params.get("token") ?? "";
  const lang = params.get("lang") === "en" ? "en" : "pt";
  if (!uuid.test(token)) return new Response("Not found", { status: 404 });

  const response = await rpc<{
    group: Omit<CalendarGroup, "event_date"> & { event_date: string | null };
  }>("get_participant_view", { p_token: token });
  if (!response.ok || !response.data)
    return new Response("Not found", { status: 404 });

  const view = response.data;
  const { event_date } = view.group;
  if (!event_date) return new Response("Not found", { status: 404 });

  return new Response(
    buildCalendar(
      { ...view.group, event_date },
      `${siteUrl}/participant/${token.toLowerCase()}`,
      lang,
    ),
    {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `inline; filename="${view.group.game === "colors" ? "amigo-das-cores" : view.group.game === "wheel" ? "roleta-de-jogos" : view.group.game === "onca" ? "amigo-da-onca" : "amigo-secreto"}.ics"`,
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex",
      },
    },
  );
}
