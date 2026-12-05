import { useState } from "react";
import { Eye, EyeOff, ImageDown, Send } from "lucide-react";
import { Card } from "@/components/ui/card";
import { MatchCardSheet } from "@/components/features/match-card-sheet";
import { links, ordinal } from "@/lib/format";
import { queueColor } from "@/lib/colors";
import type { OncaCardData } from "@/lib/match-card";
import type { AdminView } from "@/services/api";
import { useCopy, useLocale } from "@/i18n/use-locale";
import { copy } from "./copy";

export function OncaQueue({ view }: { view: AdminView }) {
  const t = useCopy(copy).oncaGame;
  const { locale } = useLocale();
  const [card, setCard] = useState<OncaCardData | null>(null);
  const queue = view.participants
    .filter((p) => p.queue_position !== null)
    .sort((a, b) => (a.queue_position ?? 0) - (b.queue_position ?? 0));

  function openCard() {
    setCard({
      kind: "onca",
      locale,
      groupName: view.group.name,
      position: null,
      queue: queue.map((p) => ({
        name: p.name,
        position: p.queue_position ?? 0,
        me: false,
      })),
      budgetCents: view.group.budget_cents,
      eventDate: view.group.event_date,
      inviteCode: view.group.invite_code,
      link: links.invite(view.group.invite_code),
    });
  }

  return (
    <Card title={t.queueTitle} description={t.queueDescription}>
      <ol className="rounded-field bg-field px-4 shadow-soft">
        {queue.map((participant) => {
          const position = participant.queue_position ?? 0;
          const tint = queueColor(position, queue.length);
          const linked = participant.is_organizer || participant.claimed;
          return (
            <li
              key={participant.id}
              className="flex min-h-16 items-center gap-3.5 border-separator/60 py-3 not-last:border-b"
            >
              <span
                className="flex size-11 shrink-0 items-center justify-center rounded-[14px] font-display text-headline font-extrabold tabular-nums"
                style={{
                  color: tint,
                  backgroundColor: `color-mix(in srgb, ${tint} 14%, transparent)`,
                }}
              >
                {ordinal(position, locale)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-headline font-medium">
                  {participant.name}
                  {participant.is_organizer && (
                    <span className="ml-2 text-footnote font-normal text-label-secondary">
                      {t.you}
                    </span>
                  )}
                </p>
                <p className="inline-flex items-center gap-1 text-footnote text-label-secondary">
                  {!linked ? (
                    <Send className="size-3.5" aria-hidden />
                  ) : participant.revealed ? (
                    <Eye className="size-3.5 text-success" aria-hidden />
                  ) : (
                    <EyeOff className="size-3.5" aria-hidden />
                  )}
                  {!linked
                    ? t.added
                    : participant.revealed
                      ? t.revealed
                      : t.notSeenYet}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        onClick={openCard}
        className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-fill-strong px-4 text-subhead font-semibold transition active:scale-[0.97]"
      >
        <ImageDown className="size-4" aria-hidden />
        {t.saveCard}
      </button>
      <MatchCardSheet data={card} onClose={() => setCard(null)} />
    </Card>
  );
}
