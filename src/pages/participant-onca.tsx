import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ImageDown, ListOrdered } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Emoji } from "@/components/ui/emoji";
import { Fireworks } from "@/components/ui/fireworks";
import { MatchCardSheet } from "@/components/features/match-card-sheet";
import { links, ordinal } from "@/lib/format";
import { queueColor } from "@/lib/colors";
import type { OncaCardData } from "@/lib/match-card";
import { api, type QueueReveal } from "@/services/api";
import { defineCopy } from "@/i18n/locale";
import { useCopy, useErrorText, useLocale } from "@/i18n/use-locale";

const copy = defineCopy({
  pt: {
    drawDone: "O sorteio foi feito!",
    tapToReveal: "Toque para descobrir a sua posição na fila.",
    alreadyRevealed:
      "Você já viu a sua posição, mas pode conferir de novo quando quiser.",
    reveal: "Ver minha posição",
    yourPosition: "Sua posição na fila",
    of: (n: number) => `de ${n} pessoas`,
    first:
      "Você começa! E, no fim, tem a última chance de trocar o seu presente.",
    last: "Você fecha a fila: vê todos os presentes abertos antes de escolher.",
    before: (n: number) =>
      `${n} ${n === 1 ? "pessoa escolhe" : "pessoas escolhem"} antes de você. Dá tempo de ficar de olho no melhor presente.`,
    saveCard: "Salvar cartão",
    saveQueue: "Cartão da fila",
    rulesTitle: "Na sua vez",
    rules: [
      "Abra um presente da pilha ou roube um que já foi aberto.",
      "Quem for roubado abre outro ou rouba de alguém.",
      "Quando a pilha acabar, quem tirou o 1º pode trocar uma última vez.",
    ],
    limitHint:
      "Limite de roubos por presente é opcional: combinem antes de começar.",
    queueTitle: "A fila",
    you: "Você",
  },
  en: {
    drawDone: "The draw is done!",
    tapToReveal: "Tap to find out your place in line.",
    alreadyRevealed:
      "You've already seen your place, but you can check again anytime.",
    reveal: "See my place",
    yourPosition: "Your place in line",
    of: (n: number) => `of ${n} people`,
    first:
      "You start! And at the end you get the last chance to swap your gift.",
    last: "You close the line: you see every opened gift before choosing.",
    before: (n: number) =>
      `${n} ${n === 1 ? "person picks" : "people pick"} before you. Time to keep an eye on the best gift.`,
    saveCard: "Save card",
    saveQueue: "Line card",
    rulesTitle: "On your turn",
    rules: [
      "Open a gift from the pile or steal one that was already opened.",
      "Whoever gets robbed opens another one or steals from someone.",
      "When the pile runs out, number 1 gets one last swap.",
    ],
    limitHint:
      "A steal limit per gift is optional: agree on it before you start.",
    queueTitle: "The line",
    you: "You",
  },
});

const easeOut = [0.23, 1, 0.32, 1] as const;
const spinDelays = [60, 60, 70, 80, 90, 110, 130, 160, 200, 250, 310];

interface OncaRevealProps {
  onRevealed?: () => void;
  token: string;
  revealed: QueueReveal | null;
  budgetCents: number | null;
  groupName: string;
  inviteCode: string;
  eventDate: string | null;
  total: number;
  isOrganizer?: boolean;
}

export function OncaReveal({
  onRevealed,
  token,
  revealed,
  budgetCents,
  groupName,
  inviteCode,
  eventDate,
  total,
  isOrganizer = false,
}: OncaRevealProps) {
  const t = useCopy(copy);
  const { locale } = useLocale();
  const errorText = useErrorText();
  const reduceMotion = useReducedMotion();
  const [data, setData] = useState<QueueReveal | null>(null);
  const [seen, setSeen] = useState(false);
  const [spinning, setSpinning] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [celebrations, setCelebrations] = useState(0);
  const [card, setCard] = useState<OncaCardData | null>(null);
  const timers = useRef<number[]>([]);

  const [lastRevealed, setLastRevealed] = useState(revealed);
  if (revealed !== lastRevealed) {
    setLastRevealed(revealed);
    if (!revealed) {
      setData(null);
      setSeen(false);
    } else if (data) {
      setData(revealed);
    }
  }
  const alreadyRevealed = seen || revealed !== null;

  useEffect(
    () => () => timers.current.forEach((id) => window.clearTimeout(id)),
    [],
  );

  const onRevealedRef = useRef(onRevealed);
  useEffect(() => {
    onRevealedRef.current = onRevealed;
  });
  useEffect(() => {
    if (data) onRevealedRef.current?.();
  }, [data]);

  async function reveal() {
    setLoading(true);
    setError(null);
    try {
      const result = await api.revealPosition(token);
      const count = result.queue.length;
      if (reduceMotion || alreadyRevealed || count < 2) {
        setSeen(true);
        setData(result);
        if (!alreadyRevealed) setCelebrations((n) => n + 1);
        return;
      }
      let elapsed = 0;
      spinDelays.forEach((delay, index) => {
        elapsed += delay;
        timers.current.push(
          window.setTimeout(() => {
            const last = index === spinDelays.length - 1;
            setSpinning((current) => {
              if (last) return result.position;
              let next = Math.floor(Math.random() * count) + 1;
              if (next === current) next = (next % count) + 1;
              return next;
            });
          }, elapsed),
        );
      });
      timers.current.push(
        window.setTimeout(() => {
          setSeen(true);
          setSpinning(null);
          setData(result);
          setCelebrations((n) => n + 1);
        }, elapsed + 420),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo deu errado");
    } finally {
      setLoading(false);
    }
  }

  const people = data?.queue.length ?? total;
  const showResult = data !== null && spinning === null;

  return (
    <>
      <section
        aria-live="polite"
        className="gift-ink relative scroll-mt-20 overflow-hidden rounded-card bg-bg-secondary p-6 sm:p-8"
      >
        <motion.div
          aria-hidden
          initial={false}
          animate={{ opacity: showResult ? 0 : 1 }}
          transition={{ duration: reduceMotion ? 0 : 0.4, ease: easeOut }}
          className="gift-card absolute inset-0"
        />
        <Fireworks trigger={celebrations} hue={35} />
        <AnimatePresence mode="wait" initial={false}>
          {data && spinning === null ? (
            <motion.div
              key="result"
              initial={
                reduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.94, filter: "blur(6px)" }
              }
              animate={
                reduceMotion
                  ? { opacity: 1 }
                  : { opacity: 1, scale: 1, filter: "blur(0px)" }
              }
              transition={{ duration: 0.4, ease: easeOut }}
              className="relative text-center"
            >
              <p className="text-subhead font-medium text-label-secondary">
                {t.yourPosition}
              </p>
              <p className="font-display text-[8rem] leading-none font-extrabold tracking-tight text-onca tabular-nums sm:text-[10rem]">
                {ordinal(data.position, locale)}
              </p>
              <p className="mt-2 text-headline font-semibold">{t.of(people)}</p>
              <p className="mx-auto mt-1 max-w-sm text-subhead text-label-secondary">
                {data.position === 1
                  ? t.first
                  : data.position === people
                    ? t.last
                    : t.before(data.position - 1)}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCard({
                      kind: "onca",
                      locale,
                      groupName,
                      position: data.position,
                      queue: data.queue.map((item) => ({
                        ...item,
                        me: item.position === data.position,
                      })),
                      budgetCents,
                      eventDate,
                      inviteCode,
                      link: links.participant(token),
                    })
                  }
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-field px-4 text-subhead font-medium shadow-soft transition active:scale-[0.97]"
                >
                  <ImageDown className="size-4" aria-hidden />
                  {t.saveCard}
                </button>
                {isOrganizer && (
                  <button
                    type="button"
                    onClick={() =>
                      setCard({
                        kind: "onca",
                        locale,
                        groupName,
                        position: null,
                        queue: data.queue.map((item) => ({
                          ...item,
                          me: false,
                        })),
                        budgetCents,
                        eventDate,
                        inviteCode,
                        link: links.invite(inviteCode),
                      })
                    }
                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-field px-4 text-subhead font-medium shadow-soft transition active:scale-[0.97]"
                  >
                    <ListOrdered className="size-4" aria-hidden />
                    {t.saveQueue}
                  </button>
                )}
              </div>
            </motion.div>
          ) : spinning !== null ? (
            <motion.div
              key="spin"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.1 }}
              className="relative text-center text-white"
              aria-hidden
            >
              <p className="text-subhead font-medium opacity-85">
                {t.yourPosition}
              </p>
              <p className="font-display text-[8rem] leading-none font-extrabold tracking-tight tabular-nums opacity-70 sm:text-[10rem]">
                {ordinal(spinning, locale)}
              </p>
              <p className="mt-2 text-headline font-semibold opacity-0">
                {t.of(people)}
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: reduceMotion ? 1 : 0.96 }}
              transition={{ duration: 0.15, ease: easeOut }}
              className="relative text-center text-white"
            >
              <span className="mx-auto inline-flex size-16 items-center justify-center rounded-[20px] bg-white/18 text-[2.25rem] shadow-[0_10px_24px_-12px_rgb(10_40_120/0.6)] ring-1 ring-white/25 ring-inset">
                <Emoji name="leopard" />
              </span>
              <h2 className="mt-4 text-title-2 font-semibold">{t.drawDone}</h2>
              <p className="mx-auto mt-1 max-w-sm text-subhead opacity-85">
                {alreadyRevealed ? t.alreadyRevealed : t.tapToReveal}
              </p>
              <Button
                data-reveal
                onClick={reveal}
                loading={loading}
                className="mt-5 bg-white! text-(--gift-ink)! hover:opacity-90"
              >
                {t.reveal}
              </Button>
              {error && (
                <p className="mt-3 text-subhead font-medium text-white">
                  {errorText(error)}
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        <MatchCardSheet data={card} onClose={() => setCard(null)} />
      </section>

      {showResult && (
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: easeOut }}
          className="flex flex-col gap-6"
        >
          <section aria-labelledby="onca-rules" className="px-1">
            <h2 id="onca-rules" className="text-headline font-semibold">
              {t.rulesTitle}
            </h2>
            <ol className="mt-3 flex flex-col gap-3">
              {t.rules.map((rule, index) => (
                <li
                  key={rule}
                  className="flex items-start gap-3 text-subhead text-label-secondary"
                >
                  <span className="w-5 shrink-0 font-bold text-onca-ink tabular-nums">
                    {index + 1}
                  </span>
                  {rule}
                </li>
              ))}
            </ol>
            <p className="mt-3 text-footnote text-label-tertiary">
              {t.limitHint}
            </p>
          </section>

          <section
            aria-labelledby="onca-queue"
            className="rounded-card bg-bg-secondary px-4 py-1 sm:px-6"
          >
            <h2 id="onca-queue" className="sr-only">
              {t.queueTitle}
            </h2>
            <ol>
              {data.queue.map((item) => {
                const me = item.position === data.position;
                const tint = queueColor(item.position, data.queue.length);
                return (
                  <li
                    key={item.position}
                    className="flex min-h-16 items-center gap-3.5 border-separator/60 py-3 not-last:border-b"
                  >
                    <span
                      className="flex size-11 shrink-0 items-center justify-center rounded-[14px] font-display text-headline font-extrabold tabular-nums"
                      style={{
                        color: tint,
                        backgroundColor: `color-mix(in srgb, ${tint} 14%, transparent)`,
                      }}
                    >
                      {ordinal(item.position, locale)}
                    </span>
                    <span
                      className={`min-w-0 flex-1 truncate text-headline ${me ? "font-semibold" : ""}`}
                    >
                      {item.name}
                    </span>
                    {me && (
                      <span className="shrink-0 text-footnote font-semibold text-onca-ink">
                        {t.you}
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        </motion.div>
      )}
    </>
  );
}
