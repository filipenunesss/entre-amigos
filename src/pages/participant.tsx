import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  CalendarPlus,
  Check,
  CloudOff,
  Eye,
  EyeOff,
  Gift,
  Hourglass,
  ImageDown,
  KeyRound,
  LoaderCircle,
  Settings,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/field";
import { Avatar } from "@/components/ui/avatar";
import { ShareButtons } from "@/components/ui/share-buttons";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { GroupSummary } from "@/components/features/group-summary";
import { MatchCardSheet } from "@/components/features/match-card-sheet";
import { Fireworks } from "@/components/ui/fireworks";
import { useAutoRefresh } from "@/hooks/use-auto-refresh";
import { useResource } from "@/hooks/use-resource";
import {
  formatBudget,
  formatCountdown,
  links,
  shareMessages,
} from "@/lib/format";
import { forgetGroup, saveGroup } from "@/lib/saved-groups";
import { paths } from "@/lib/routes";
import type { MatchCardData } from "@/lib/match-card";
import { api, type Match, type ParticipantView } from "@/services/api";
import { defineCopy } from "@/i18n/locale";
import { useCopy, useErrorText, useLocale } from "@/i18n/use-locale";
import { pill } from "@/components/ui/pill";
import { ColorReveal } from "./participant-colors";
import { OncaReveal } from "./participant-onca";
import { WheelView } from "./participant-wheel";
import { FoodWheel } from "@/components/features/food-wheel";
import { FeedbackPrompt } from "@/components/features/feedback-prompt";

const copy = defineCopy({
  pt: {
    pin: {
      title: "Crie um PIN de recuperação",
      text: "Se você perder este link, recupera sozinho com o código do grupo, seu nome e o PIN.",
      pinLabel: "Seu PIN",
      newPin: "Novo PIN",
      hint: "De 4 a 6 números. Escolha um fácil de lembrar.",
      invalid: "O PIN precisa ter de 4 a 6 números",
      create: "Criar PIN",
      change: "Salvar PIN",
      cancel: "Cancelar",
      changeButton: "Trocar PIN",
      savedTitle: "Link protegido com PIN",
      savedText: (code: string, name: string) =>
        `Se perder este link, acesse entramigos.com.br/recover e informe o código ${code}, o nome ${name} e o seu PIN.`,
      done: "PIN salvo. Guarde bem: ninguém mais consegue ver qual é.",
      showPin: "Mostrar PIN",
      hidePin: "Esconder PIN",
    },
    hello: "Olá,",
    organizedBy: (name: string) => `Organizado por ${name}`,
    joinedTitle: "Pronto, você entrou!",
    joinedDescription:
      "Guarde este link: é por ele que você vai ver quem tirou. Mande para você mesmo no WhatsApp para não perder.",
    copyMyLink: "Copiar meu link",
    waitingTitle: "Aguardando o sorteio",
    waitingText: (organizer: string | null) =>
      `Quando ${organizer ?? "quem organiza"} fizer o sorteio, é só voltar a este link para descobrir quem você tirou. Enquanto isso, capriche na sua lista de desejos.`,
    participantsTitle: "Quem participa",
    participantsCount: (count: number) =>
      `${count} ${count === 1 ? "pessoa" : "pessoas"} no grupo`,
    you: "(você)",
    missingSomeone: "Falta alguém? Mande o convite",
    copyInvite: "Copiar convite",
    inviteCopied: "Convite copiado",
    youDrew: "Parabéns, você tirou",
    giftUpTo: (budget: string) => `Presente de até ${budget}`,
    exchange: (countdown: string) => `troca ${countdown}`,
    wishlistOf: (name: string) => `Lista de desejos de ${name}`,
    emptyWishlist: (name: string) =>
      `${name} ainda não escreveu nada. Volte mais tarde para conferir.`,
    hide: "Esconder",
    saveCard: "Salvar cartão",
    drawDone: "O sorteio foi feito!",
    alreadyRevealed: "Você já viu, mas pode conferir de novo quando quiser.",
    notRevealed: "Garanta que ninguém está olhando a sua tela.",
    reveal: "Ver quem eu tirei",
    saving: "Salvando…",
    saved: "Salvo",
    saveFailed: "Não foi possível salvar.",
    retry: "Tentar de novo",
    wishlistTitle: "Sua lista de desejos",
    wishlistDescription:
      "Quem te tirou vai ver isto. Salva automaticamente enquanto você escreve.",
    wishlistLabel: "O que você gostaria de ganhar",
    wishlistPlaceholder:
      "Exemplo:\n• Livro de ficção científica\n• Camiseta tamanho M, cores escuras\n• Nada de chocolate",
    wishlistHint: "Dica: tamanhos, cores e o que você não gosta ajudam muito.",
    openAdminPanel: "Abrir painel do organizador",
    addToCalendar: "Adicionar à agenda",
    colorsJoinedDescription:
      "Guarde este link: é por ele que você vai ver sua cor. Mande para você mesmo no WhatsApp para não perder.",
    wheelJoinedDescription:
      "Guarde este link: é por ele que você vai ver a roleta e jogar o que ela escolher. Mande para você mesmo no WhatsApp para não perder.",
    colorsWaitingText: (organizer: string | null) =>
      `Quando ${organizer ?? "quem organiza"} fizer o sorteio, volte a este link para descobrir a sua cor e as cores da turma.`,
    oncaJoinedDescription:
      "Guarde este link: é por ele que você vai ver a sua posição na fila. Mande para você mesmo no WhatsApp para não perder.",
    oncaWaitingText: (organizer: string | null) =>
      `Quando ${organizer ?? "quem organiza"} fizer o sorteio, volte a este link para ver a sua posição na fila. Enquanto isso, garanta o presente embrulhado.`,
  },
  en: {
    pin: {
      title: "Create a recovery PIN",
      text: "If you lose this link, you can get it back yourself with the group code, your name and the PIN.",
      pinLabel: "Your PIN",
      newPin: "New PIN",
      hint: "4 to 6 digits. Pick one that is easy to remember.",
      invalid: "The PIN must have 4 to 6 digits",
      create: "Create PIN",
      change: "Save PIN",
      cancel: "Cancel",
      changeButton: "Change PIN",
      savedTitle: "Link protected with a PIN",
      savedText: (code: string, name: string) =>
        `If you lose this link, go to entramigos.com.br/recover and enter the code ${code}, the name ${name} and your PIN.`,
      done: "PIN saved. Keep it safe: no one else can see it.",
      showPin: "Show PIN",
      hidePin: "Hide PIN",
    },
    hello: "Hi,",
    organizedBy: (name: string) => `Organized by ${name}`,
    joinedTitle: "You're in!",
    joinedDescription:
      "Keep this link: it's how you'll see who you drew. Send it to yourself on WhatsApp so you don't lose it.",
    copyMyLink: "Copy my link",
    waitingTitle: "Waiting for the draw",
    waitingText: (organizer: string | null) =>
      `Once ${organizer ?? "the organizer"} runs the draw, just come back to this link to find out who you drew. In the meantime, make your wishlist great.`,
    participantsTitle: "Who's in",
    participantsCount: (count: number) =>
      `${count} ${count === 1 ? "person" : "people"} in the group`,
    you: "(you)",
    missingSomeone: "Someone missing? Send the invite",
    copyInvite: "Copy invite",
    inviteCopied: "Invite copied",
    youDrew: "Congrats, you drew",
    giftUpTo: (budget: string) => `Gift up to ${budget}`,
    exchange: (countdown: string) =>
      `exchange ${countdown === "already passed" ? "is over" : countdown}`,
    wishlistOf: (name: string) => `${name}'s wishlist`,
    emptyWishlist: (name: string) =>
      `${name} hasn't written anything yet. Check back later.`,
    hide: "Hide",
    saveCard: "Save card",
    drawDone: "The draw is done!",
    alreadyRevealed: "You've already seen it, but you can check again anytime.",
    notRevealed: "Make sure no one is looking at your screen.",
    reveal: "See who I drew",
    saving: "Saving…",
    saved: "Saved",
    saveFailed: "Couldn't save.",
    retry: "Try again",
    wishlistTitle: "Your wishlist",
    wishlistDescription:
      "Whoever drew you will see this. It saves automatically as you type.",
    wishlistLabel: "What would you like to get",
    wishlistPlaceholder:
      "Example:\n• A sci-fi book\n• T-shirt, size M, dark colors\n• No chocolate, please",
    wishlistHint: "Tip: sizes, colors and things you don't like help a lot.",
    openAdminPanel: "Open organizer panel",
    addToCalendar: "Add to calendar",
    colorsJoinedDescription:
      "Keep this link: it's how you'll see your color. Send it to yourself on WhatsApp so you don't lose it.",
    wheelJoinedDescription:
      "Keep this link: it's where you'll watch the wheel and play the chosen game. Send it to yourself on WhatsApp so you don't lose it.",
    colorsWaitingText: (organizer: string | null) =>
      `Once ${organizer ?? "the organizer"} runs the draw, come back to this link to find out your color and everyone else's.`,
    oncaJoinedDescription:
      "Keep this link: it's how you'll see your place in line. Send it to yourself on WhatsApp so you don't lose it.",
    oncaWaitingText: (organizer: string | null) =>
      `Once ${organizer ?? "the organizer"} runs the draw, come back to this link to see your place in line. Meanwhile, get your wrapped gift ready.`,
  },
});

export function ParticipantPage() {
  const { token = "" } = useParams();
  const view = useResource(() => api.getParticipantView(token), token);
  useAutoRefresh(view.reload);

  const groupName = view.data?.group.name;
  const inviteCode = view.data?.group.invite_code;
  useEffect(() => {
    if (groupName)
      saveGroup({ name: groupName, role: "participant", token, inviteCode });
  }, [groupName, inviteCode, token]);

  const gone = view.status === "error" && view.error.includes("inválido");
  useEffect(() => {
    if (gone) forgetGroup(token);
  }, [gone, token]);

  if (view.status === "loading") return <LoadingState />;
  if (view.status === "error")
    return <ErrorState message={view.error} onRetry={view.reload} />;

  return (
    <ParticipantContent token={token} view={view.data} reload={view.reload} />
  );
}

function ParticipantContent({
  token,
  view,
  reload,
}: {
  token: string;
  view: ParticipantView;
  reload: () => Promise<unknown>;
}) {
  const location = useLocation();
  const state = location.state as {
    justJoined?: boolean;
    focusReveal?: boolean;
    focusPin?: boolean;
  } | null;
  const justJoined = state?.justJoined === true;
  const [revealedNow, setRevealedNow] = useState(false);
  const focusReveal = state?.focusReveal === true;
  const focusPin = state?.focusPin === true;
  const { group, me } = view;
  const isOpen = group.status === "open";
  const colors = group.game === "colors";
  const wheel = group.game === "wheel";
  const onca = group.game === "onca";
  const organizer =
    group.organizer_name && !me.is_organizer ? group.organizer_name : null;
  const t = useCopy(copy);
  const { locale } = useLocale();
  const messages = shareMessages(locale, group.game);

  return (
    <div className="flex flex-col gap-6">
      <section>
        <p className="text-subhead font-medium">
          <span className="font-normal">{t.hello}</span>{" "}
          <strong className="font-semibold text-accent">{me.name}</strong>
        </p>
        <h1 className="mt-1 font-display text-large-title font-bold">
          {group.name}
        </h1>
        {organizer && (
          <p className="mt-1 text-subhead text-label-secondary">
            {t.organizedBy(organizer)}
          </p>
        )}
        <div className="mt-4">
          <GroupSummary
            perGift={group.game === "colors"}
            eventDate={group.event_date}
            budgetCents={group.budget_cents}
            participantCount={view.participants.length}
            notes={group.notes}
          />
        </div>
        {(me.is_organizer || group.event_date) && (
          <div className="mt-4 flex flex-wrap items-start gap-2">
            {group.event_date && (
              <a
                href={`/api/calendar?token=${token}&lang=${locale}`}
                className={pill}
              >
                <CalendarPlus className="size-4" aria-hidden />
                {t.addToCalendar}
              </a>
            )}
            {me.is_organizer && (
              <OpenAdminPanel
                token={token}
                groupName={group.name}
                inviteCode={group.invite_code}
              />
            )}
          </div>
        )}
      </section>

      {justJoined && (
        <Card
          title={t.joinedTitle}
          description={
            wheel
              ? t.wheelJoinedDescription
              : colors
                ? t.colorsJoinedDescription
                : onca
                  ? t.oncaJoinedDescription
                  : t.joinedDescription
          }
        >
          <ShareButtons
            link={links.participant(token)}
            message={messages.personalLink(group.name, me.name, token)}
            copyLabel={t.copyMyLink}
          />
        </Card>
      )}

      {wheel ? (
        <>
          <WheelView
            token={token}
            channel={group.live_channel}
            wheel={view.wheel}
            organizer={organizer}
            reload={reload}
          />
          <FoodWheel groupKey={token} />
        </>
      ) : isOpen ? (
        <section className="flex items-start gap-4 rounded-card bg-bg-secondary p-5 sm:p-6">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
            <Hourglass className="size-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-headline font-semibold">{t.waitingTitle}</h2>
            <p className="mt-1 text-subhead text-label-secondary">
              {(colors
                ? t.colorsWaitingText
                : onca
                  ? t.oncaWaitingText
                  : t.waitingText)(organizer)}
            </p>
          </div>
        </section>
      ) : onca ? (
        <OncaReveal
          onRevealed={() => setRevealedNow(true)}
          token={token}
          revealed={view.queue_reveal}
          budgetCents={group.budget_cents}
          groupName={group.name}
          inviteCode={group.invite_code}
          eventDate={group.event_date}
          total={view.participants.length}
          isOrganizer={me.is_organizer}
        />
      ) : colors ? (
        <ColorReveal
          onRevealed={() => setRevealedNow(true)}
          token={token}
          myName={me.name}
          revealed={view.color_reveal}
          budgetCents={group.budget_cents}
          groupName={group.name}
          inviteCode={group.invite_code}
          eventDate={group.event_date}
        />
      ) : (
        <Reveal
          onRevealed={() => setRevealedNow(true)}
          focus={focusReveal}
          token={token}
          alreadyRevealed={me.revealed}
          groupName={group.name}
          inviteCode={group.invite_code}
          budgetCents={group.budget_cents}
          eventDate={group.event_date}
          notes={group.notes}
        />
      )}

      {!wheel &&
        !isOpen &&
        (me.revealed ||
          view.color_reveal ||
          view.queue_reveal ||
          revealedNow) && <FeedbackPrompt token={token} moment="reveal" />}

      {group.game === "secret" && (
        <Wishlist
          token={token}
          initial={me.wishlist ?? ""}
          autoFocus={justJoined && !me.wishlist}
        />
      )}

      <PinCard
        token={token}
        hasPin={me.has_pin}
        inviteCode={group.invite_code}
        name={me.name}
        focus={focusPin}
      />

      <Card
        title={t.participantsTitle}
        description={t.participantsCount(view.participants.length)}
      >
        <ul className="flex flex-wrap gap-2">
          {view.participants.map((name) => (
            <li
              key={name}
              className="inline-flex items-center gap-2 rounded-full bg-field py-1 pr-3.5 pl-1 text-subhead shadow-soft"
            >
              <Avatar name={name} size="sm" />
              {name}
              {name === me.name && (
                <span className="text-label-tertiary">{t.you}</span>
              )}
            </li>
          ))}
        </ul>
        {isOpen && (
          <div className="mt-5 border-t border-separator/60 pt-5">
            <p className="mb-3 inline-flex items-center gap-2 text-subhead font-medium">
              <UserPlus className="size-4 text-accent" aria-hidden />
              {t.missingSomeone}
            </p>
            <ShareButtons
              link={links.invite(group.invite_code)}
              message={messages.invite(group, group.invite_code)}
              copyLabel={t.copyInvite}
              copiedToast={t.inviteCopied}
            />
          </div>
        )}
      </Card>
    </div>
  );
}

interface RevealProps {
  onRevealed: () => void;
  focus: boolean;
  token: string;
  alreadyRevealed: boolean;
  groupName: string;
  inviteCode: string;
  budgetCents: number | null;
  eventDate: string | null;
  notes: string | null;
}

function Reveal({
  onRevealed,
  focus,
  token,
  alreadyRevealed,
  groupName,
  inviteCode,
  budgetCents,
  eventDate,
  notes,
}: RevealProps) {
  const [match, setMatch] = useState<Match | null>(null);
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [card, setCard] = useState<MatchCardData | null>(null);
  const [spotlight, setSpotlight] = useState(false);
  const [celebrations, setCelebrations] = useState(0);
  const sectionRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [contentHeight, setContentHeight] = useState<number | null>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const node = contentRef.current;
    if (!node) return;
    const observer = new ResizeObserver(() =>
      setContentHeight(node.offsetHeight),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const scrollOnShow = useRef(false);
  const navigate = useNavigate();
  const location = useLocation();
  const t = useCopy(copy);
  const { locale } = useLocale();
  const errorText = useErrorText();
  const budget = formatBudget(budgetCents);
  const countdown = formatCountdown(eventDate, locale);

  const [wasRevealed, setWasRevealed] = useState(alreadyRevealed);
  if (wasRevealed !== alreadyRevealed) {
    setWasRevealed(alreadyRevealed);
    if (!alreadyRevealed) {
      setMatch(null);
      setVisible(false);
    }
  }

  function bringIntoView(onlyIfHidden = false) {
    const section = sectionRef.current;
    if (!section) return;
    const rect = section.getBoundingClientRect();
    if (
      onlyIfHidden &&
      rect.top >= 80 &&
      rect.bottom <= window.innerHeight - 16
    )
      return;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const fits = section.offsetHeight < window.innerHeight - 120;
    section.scrollIntoView({
      behavior: reduce ? "auto" : "smooth",
      block: fits ? "center" : "start",
    });
  }

  useEffect(() => {
    if (!focus) return;
    const frame = window.requestAnimationFrame(() => {
      const section = sectionRef.current;
      if (!section) return;
      bringIntoView();
      section
        .querySelector<HTMLButtonElement>("[data-reveal]")
        ?.focus({ preventScroll: true });
      setSpotlight(true);
      navigate(location.pathname, { replace: true, state: null });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [focus, navigate, location.pathname]);

  async function reveal() {
    setLoading(true);
    setError(null);
    try {
      setMatch(match ?? (await api.revealMatch(token)));
      scrollOnShow.current = true;
      setVisible(true);
      setCelebrations((n) => n + 1);
      onRevealed();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo deu errado");
    } finally {
      setLoading(false);
    }
  }

  return (
    <motion.section
      ref={sectionRef}
      aria-live="polite"
      animate={spotlight ? { scale: [1, 1.025, 1] } : undefined}
      transition={{ duration: 0.7, delay: 0.45, ease: [0.25, 0.1, 0.25, 1] }}
      onAnimationComplete={() => setSpotlight(false)}
      className="relative scroll-mt-20 overflow-hidden rounded-card gift-card p-6 text-white sm:p-8"
    >
      <Fireworks trigger={celebrations} />
      <motion.div
        initial={false}
        animate={{ height: contentHeight ?? "auto" }}
        transition={
          reduceMotion
            ? { duration: 0 }
            : { duration: 0.45, ease: [0.23, 1, 0.32, 1] }
        }
        className="relative overflow-hidden"
      >
        <div ref={contentRef}>
          <AnimatePresence mode="wait" initial={false}>
            {visible && match ? (
          <motion.div
            key="match"
            initial={{ opacity: 0, scale: 0.92, filter: "blur(8px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.25, 0.1, 0.25, 1] }}
            onAnimationStart={() => {
              if (!scrollOnShow.current) return;
              scrollOnShow.current = false;
              bringIntoView(true);
            }}
            className="relative text-center"
          >
            <p className="text-subhead opacity-85">{t.youDrew}</p>
            <p className="mt-2 font-display text-large-title font-bold sm:text-hero">
              {match.name}
            </p>
            {(budget || countdown) && (
              <p className="mt-2 text-subhead opacity-85">
                {[
                  budget && t.giftUpTo(budget),
                  countdown && t.exchange(countdown),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
            <div className="mx-auto mt-5 max-w-md rounded-field bg-white/15 p-4 text-left">
              <p className="text-footnote font-medium opacity-85">
                {t.wishlistOf(match.name)}
              </p>
              <p className="mt-1 text-body whitespace-pre-line">
                {match.wishlist ?? t.emptyWishlist(match.name)}
              </p>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setCard({
                    locale,
                    groupName,
                    receiverName: match.name,
                    wishlist: match.wishlist,
                    budgetCents,
                    eventDate,
                    notes,
                    inviteCode,
                    link: links.participant(token),
                  })
                }
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white/15 px-4 text-subhead font-medium transition hover:bg-white/25"
              >
                <ImageDown className="size-4" aria-hidden />
                {t.saveCard}
              </button>
              <button
                type="button"
                onClick={() => setVisible(false)}
                className="inline-flex min-h-11 items-center gap-1.5 px-4 text-subhead font-medium opacity-85 hover:opacity-100"
              >
                <EyeOff className="size-4" aria-hidden />
                {t.hide}
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="relative text-center"
          >
            <span className="mx-auto inline-flex size-16 items-center justify-center rounded-[20px] bg-white/18 shadow-[0_10px_24px_-12px_rgb(120_10_40/0.6)] ring-1 ring-white/25 ring-inset">
              <Gift className="size-8" aria-hidden />
            </span>
            <h2 className="mt-4 text-title-2 font-semibold">{t.drawDone}</h2>
            <p className="mx-auto mt-1 max-w-sm text-subhead opacity-85">
              {alreadyRevealed ? t.alreadyRevealed : t.notRevealed}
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
        </div>
      </motion.div>
      <MatchCardSheet data={card} onClose={() => setCard(null)} />
    </motion.section>
  );
}

function PinCard({
  token,
  hasPin,
  inviteCode,
  name,
  focus,
}: {
  token: string;
  hasPin: boolean;
  inviteCode: string;
  name: string;
  focus: boolean;
}) {
  const t = useCopy(copy).pin;
  const [saved, setSaved] = useState(hasPin);
  const [editing, setEditing] = useState(!hasPin);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [showPin, setShowPin] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!focus || !section) return;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    section.scrollIntoView({
      behavior: reduce ? "auto" : "smooth",
      block: "center",
    });
    section.querySelector("input")?.focus({ preventScroll: true });
  }, [focus]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!/^\d{4,6}$/.test(pin)) {
      setError(t.invalid);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.setPin(token, pin);
      setSaved(true);
      setEditing(false);
      setJustSaved(true);
      setPin("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo deu errado");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      ref={sectionRef}
      className="rounded-card bg-bg-secondary p-5 sm:p-6"
    >
      <div>
        <h2 className="text-headline font-semibold">
          {saved ? t.savedTitle : t.title}
        </h2>
        <p className="mt-0.5 text-subhead text-label-secondary">
          {saved ? t.savedText(inviteCode, name) : t.text}
        </p>
      </div>

      {justSaved && !editing && (
        <p
          role="status"
          className="mt-4 animate-toast-in rounded-field bg-success-soft px-4 py-3 text-subhead font-medium text-success"
        >
          {t.done}
        </p>
      )}

      {editing ? (
        <form
          onSubmit={handleSubmit}
          className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start"
          noValidate
        >
          <div className="flex-1">
            <Input
              label={saved ? t.newPin : t.pinLabel}
              hint={t.hint}
              error={error ?? undefined}
              type={showPin ? "text" : "password"}
              inputMode="numeric"
              trailing={
                <button
                  type="button"
                  onClick={() => setShowPin((value) => !value)}
                  aria-label={showPin ? t.hidePin : t.showPin}
                  aria-pressed={showPin}
                  title={showPin ? t.hidePin : t.showPin}
                  className="inline-flex size-11 items-center justify-center rounded-full text-label-tertiary transition hover:bg-fill hover:text-label"
                >
                  {showPin ? (
                    <EyeOff className="size-5" aria-hidden />
                  ) : (
                    <Eye className="size-5" aria-hidden />
                  )}
                </button>
              }
              pattern="[0-9]*"
              autoComplete="off"
              value={pin}
              onChange={(event) => {
                setPin(event.target.value.replace(/\D/g, "").slice(0, 6));
                setError(null);
              }}
              maxLength={6}
              placeholder="••••"
              className="tracking-[0.4em] placeholder:tracking-[0.4em]"
            />
          </div>
          <div className="flex gap-2 sm:pt-7">
            {saved && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => setEditing(false)}
                className="flex-1 sm:flex-none"
              >
                {t.cancel}
              </Button>
            )}
            <Button
              type="submit"
              loading={saving}
              className="flex-1 sm:flex-none"
            >
              {saved ? t.change : t.create}
            </Button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => {
            setEditing(true);
            setJustSaved(false);
          }}
          className={`mt-4 ${pill}`}
        >
          <KeyRound className="size-4" aria-hidden />
          {t.changeButton}
        </button>
      )}
    </section>
  );
}

type SaveState = "idle" | "saving" | "saved" | "error";

function Wishlist({
  token,
  initial,
  autoFocus,
}: {
  token: string;
  initial: string;
  autoFocus: boolean;
}) {
  const [value, setValue] = useState(initial);
  const [state, setState] = useState<SaveState>("idle");
  const lastSaved = useRef(initial);
  const timer = useRef<number | undefined>(undefined);
  const t = useCopy(copy);

  async function save(text: string) {
    window.clearTimeout(timer.current);
    if (text.trim() === lastSaved.current.trim()) return;
    setState("saving");
    try {
      await api.updateWishlist(token, text);
      lastSaved.current = text;
      setState("saved");
    } catch {
      setState("error");
    }
  }

  function handleChange(text: string) {
    setValue(text);
    setState("idle");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void save(text), 900);
  }

  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);

  useEffect(() => {
    const flush = () => {
      const text = latest.current;
      if (text.trim() === lastSaved.current.trim()) return;
      window.clearTimeout(timer.current);
      lastSaved.current = text;
      void api
        .updateWishlist(token, text, { keepalive: true })
        .catch(() => undefined);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
      window.clearTimeout(timer.current);
    };
  }, [token]);

  const status = {
    idle: null,
    saving: (
      <span className="inline-flex items-center gap-1.5">
        <LoaderCircle className="size-3.5 animate-spin" aria-hidden />{" "}
        {t.saving}
      </span>
    ),
    saved: (
      <span className="inline-flex items-center gap-1.5 text-success">
        <Check className="size-3.5" aria-hidden /> {t.saved}
      </span>
    ),
    error: (
      <span className="inline-flex flex-wrap items-center gap-1.5 text-danger">
        <CloudOff className="size-3.5" aria-hidden /> {t.saveFailed}
        <button
          type="button"
          className="font-medium underline"
          onClick={() => void save(value)}
        >
          {t.retry}
        </button>
      </span>
    ),
  }[state];

  return (
    <Card title={t.wishlistTitle} description={t.wishlistDescription}>
      <Textarea
        label={t.wishlistLabel}
        placeholder={t.wishlistPlaceholder}
        value={value}
        onChange={(event) => handleChange(event.target.value)}
        onBlur={() => void save(value)}
        maxLength={2000}
        autoFocus={autoFocus}
        hint={<span aria-live="polite">{status ?? t.wishlistHint}</span>}
        className="min-h-36"
      />
    </Card>
  );
}

function OpenAdminPanel({
  token,
  groupName,
  inviteCode,
}: {
  token: string;
  groupName: string;
  inviteCode: string;
}) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = useCopy(copy);
  const errorText = useErrorText();

  async function open() {
    setLoading(true);
    setError(null);
    try {
      const { admin_token } = await api.recoverAdmin(token);
      saveGroup({
        name: groupName,
        role: "admin",
        token: admin_token,
        inviteCode,
      });
      navigate(paths.organizer(admin_token));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo deu errado");
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <button type="button" onClick={open} disabled={loading} className={pill}>
        {loading ? (
          <LoaderCircle className="size-4 animate-spin" aria-hidden />
        ) : (
          <Settings className="size-4" aria-hidden />
        )}
        {t.openAdminPanel}
      </button>
      {error && (
        <p role="alert" className="px-1 text-footnote text-danger">
          {errorText(error)}
        </p>
      )}
    </div>
  );
}
