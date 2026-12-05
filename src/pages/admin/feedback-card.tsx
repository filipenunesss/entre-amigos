import { useEffect, useState } from "react";
import { Check, MessageSquareText } from "lucide-react";
import { Emoji } from "@/components/ui/emoji";
import { useFeedback } from "@/hooks/use-feedback";
import {
  getAdminFeedback,
  markFeedbackRead,
  type AdminFeedback,
  type FeedbackGame,
} from "@/lib/admin";
import { ratingEmojis } from "@/lib/feedback";
import { Segmented, Section } from "./ui";
import { formatDateTime, games, number } from "./utils";

const filters: { value: FeedbackGame | "all"; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "secret", label: "Secreto" },
  { value: "colors", label: "Cores" },
  { value: "onca", label: "Onça" },
  { value: "wheel", label: "Roleta" },
  { value: "site", label: "Rodapé" },
];

const moments = {
  reveal: "depois de ver o resultado",
  all_revealed: "quando todos viram",
  spin: "depois do giro",
  footer: "pelo rodapé",
} as const;
const roles = {
  organizer: "Organizador",
  participant: "Participante",
  visitor: "Visitante",
} as const;

function setRead(
  data: AdminFeedback,
  ids: string[],
  read: boolean,
): AdminFeedback {
  let changed = 0;
  const messages = data.messages.map((item) => {
    if (!ids.includes(item.id) || item.read === read) return item;
    changed += 1;
    return { ...item, read };
  });
  return {
    ...data,
    messages,
    unread: Math.max(0, data.unread + (read ? -changed : changed)),
  };
}

export function FeedbackCard({
  days,
  refresh,
}: {
  days: number;
  refresh: unknown;
}) {
  const { toast } = useFeedback();
  const [game, setGame] = useState<FeedbackGame | "all">("all");
  const [state, setState] = useState<{
    key: string;
    data: AdminFeedback;
  } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const key = `${days}:${game}`;
  const data = state?.data ?? null;
  const stale = state !== null && state.key !== key;

  useEffect(() => {
    let active = true;
    getAdminFeedback(days, game).then(
      (result) => {
        if (!active) return;
        setState({ key: `${days}:${game}`, data: result });
        setFailed(false);
      },
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
  }, [days, game, refresh, attempt]);

  async function markRead(ids: string[]) {
    if (ids.length === 0) return;
    setState(
      (current) =>
        current && { key: current.key, data: setRead(current.data, ids, true) },
    );
    try {
      await markFeedbackRead(ids);
    } catch (err) {
      setState(
        (current) =>
          current && {
            key: current.key,
            data: setRead(current.data, ids, false),
          },
      );
      toast(
        err instanceof Error
          ? err.message
          : "Não foi possível marcar como lido.",
      );
    }
  }

  const totals = (data?.summary ?? []).reduce(
    (sum, row) => ({
      love: sum.love + row.love,
      ok: sum.ok + row.ok,
      bad: sum.bad + row.bad,
    }),
    { love: 0, ok: 0, bad: 0 },
  );
  const rated = totals.love + totals.ok + totals.bad;
  const lovePct = rated ? Math.round((totals.love / rated) * 100) : 0;
  const prevPct = data?.previous.total
    ? Math.round((data.previous.love / data.previous.total) * 100)
    : null;
  const delta = prevPct === null ? 0 : lovePct - prevPct;
  const unreadIds =
    data?.messages.filter((item) => !item.read).map((item) => item.id) ?? [];

  return (
    <Section
      id="feedback"
      title="Feedback"
      description="O que as pessoas dizem depois de jogar. Mensagens não lidas primeiro."
      action={
        data && data.unread > 0 ? (
          <span className="shrink-0 px-1 text-footnote font-semibold text-accent tabular-nums">
            {number.format(data.unread)} {data.unread === 1 ? "nova" : "novas"}
          </span>
        ) : undefined
      }
    >
      {!data ? (
        failed ? (
          <div className="flex flex-col items-start gap-2">
            <p className="text-subhead text-label-secondary">
              Não foi possível carregar o feedback.
            </p>
            <button
              type="button"
              onClick={() => setAttempt((value) => value + 1)}
              className="min-h-9 text-subhead font-semibold text-accent"
            >
              Tentar de novo
            </button>
          </div>
        ) : (
          <p className="text-subhead text-label-tertiary">Carregando…</p>
        )
      ) : (
        <div
          className={`grid transition-opacity duration-200 ease-out lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-10 ${stale ? "opacity-60" : ""}`}
          aria-busy={stale}
        >
          {rated === 0 ? (
            <p className="text-subhead text-label-secondary">
              Nenhuma nota nos últimos {days} dias.
            </p>
          ) : (
            <div>
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-footnote text-label-secondary">
                    Amaram jogar
                  </p>
                  <p className="mt-1 font-display text-large-title leading-none font-semibold tracking-tight tabular-nums">
                    {lovePct}%
                  </p>
                </div>
                <p className="shrink-0 text-right text-footnote text-label-secondary tabular-nums">
                  {number.format(rated)} {rated === 1 ? "nota" : "notas"}
                  {delta !== 0 && (
                    <span
                      className={`block font-semibold ${delta > 0 ? "text-success" : "text-danger"}`}
                    >
                      {delta > 0 ? "↑" : "↓"} {Math.abs(delta)} p.p.
                    </span>
                  )}
                </p>
              </div>
              <div className="mt-3 flex h-1.5 gap-0.5 overflow-hidden rounded-full">
                {totals.love > 0 && (
                  <div
                    className="rounded-full bg-success"
                    style={{ width: `${(totals.love / rated) * 100}%` }}
                  />
                )}
                {totals.ok > 0 && (
                  <div
                    className="rounded-full bg-[#ffcc00]"
                    style={{ width: `${(totals.ok / rated) * 100}%` }}
                  />
                )}
                {totals.bad > 0 && (
                  <div
                    className="rounded-full bg-danger"
                    style={{ width: `${(totals.bad / rated) * 100}%` }}
                  />
                )}
              </div>
              <div className="mt-4 grid grid-cols-3 gap-4">
                {[
                  { emoji: ratingEmojis[2], label: "Amei", value: totals.love },
                  { emoji: ratingEmojis[1], label: "Foi ok", value: totals.ok },
                  {
                    emoji: ratingEmojis[0],
                    label: "Não curti",
                    value: totals.bad,
                  },
                ].map(({ emoji, label, value }) => (
                  <div key={label}>
                    <p className="text-footnote text-label-secondary">
                      <span aria-hidden>{emoji}</span> {label}
                    </p>
                    <p className="mt-1 text-headline font-semibold tabular-nums">
                      {number.format(value)}
                      <span className="ml-1 text-footnote font-normal text-label-tertiary">
                        {Math.round((value / rated) * 100)}%
                      </span>
                    </p>
                  </div>
                ))}
              </div>
              <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-footnote text-label-secondary tabular-nums">
                {data.summary.map((row) => (
                  <li
                    key={row.game}
                    className="inline-flex items-center gap-1.5"
                  >
                    {row.game === "site" ? (
                      <span aria-hidden>💬</span>
                    ) : (
                      <Emoji
                        name={games[row.game].emoji}
                        className="text-[0.9rem]"
                      />
                    )}
                    {row.game === "site" ? "Rodapé" : games[row.game].short}
                    <span className="font-semibold text-label">
                      {number.format(row.total)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <hr className="my-5 border-separator/60 lg:hidden" />

          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Segmented
                label="Filtrar por jogo"
                options={filters}
                value={game}
                onChange={(value) => setGame(value as FeedbackGame | "all")}
              />
              {unreadIds.length > 1 && (
                <button
                  type="button"
                  onClick={() => void markRead(unreadIds)}
                  className="min-h-9 px-1 text-footnote font-semibold text-accent"
                >
                  Marcar todas como lidas
                </button>
              )}
            </div>

            {data.messages.length === 0 ? (
              <p className="mt-4 flex items-center gap-2 px-1 text-subhead text-label-tertiary">
                <MessageSquareText className="size-4" aria-hidden />
                Nenhuma mensagem ainda.
              </p>
            ) : (
              <ul className="mt-3">
                {data.messages.map((item) => (
                  <li
                    key={item.id}
                    className="flex gap-3 border-separator/60 py-3 last:pb-0 not-first:border-t"
                  >
                    <span
                      aria-hidden
                      className="w-7 shrink-0 pt-0.5 text-center text-[1.35rem] leading-none"
                    >
                      {item.rating ? ratingEmojis[item.rating - 1] : "💬"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-subhead break-words whitespace-pre-line ${item.read ? "text-label-secondary" : "font-medium text-label"}`}
                      >
                        {item.message}
                      </p>
                      <p className="mt-1 text-footnote text-label-tertiary">
                        {item.game && (
                          <Emoji
                            name={games[item.game].emoji}
                            className="mr-1 inline-block align-[-0.1em] text-[0.8rem]"
                          />
                        )}
                        {roles[item.role]} {moments[item.moment]}
                        {item.group ? ` · ${item.group}` : ""} ·{" "}
                        {formatDateTime(item.at)}
                      </p>
                    </div>
                    {!item.read && (
                      <button
                        type="button"
                        onClick={() => void markRead([item.id])}
                        aria-label="Marcar como lida"
                        className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-accent hover:bg-accent-soft"
                      >
                        <Check className="size-4" aria-hidden />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Section>
  );
}
