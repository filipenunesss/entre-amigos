import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { Link, useNavigate } from "react-router";
import {
  ArrowRight,
  ChevronRight,
  KeyRound,
  Settings,
  Ticket,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { useInView, useReducedMotion } from "motion/react";
import { Emoji, type EmojiName } from "@/components/ui/emoji";
import {
  ColorsPreview,
  OncaPreview,
  SecretPreview,
  WheelPreview,
} from "@/components/features/game-previews";
import { pill } from "@/components/ui/pill";
import { defineCopy } from "@/i18n/locale";
import { useCopy, useLocale } from "@/i18n/use-locale";
import type { Game } from "@/lib/colors";
import { paths } from "@/lib/routes";
import { normalizeInviteCode } from "@/lib/format";
import { forgetGroups, getSavedGroups } from "@/lib/saved-groups";

const order: Game[] = ["secret", "colors", "onca", "wheel"];

const copy = defineCopy({
  pt: {
    heroTitle: "Sorteie a diversão da turma",
    heroText:
      "Amigo secreto, amigo das cores, amigo da onça e roleta de jogos online. Chame a turma e sorteie em poucos minutos.",
    gamesLabel: "Jogos",
    games: {
      secret: {
        title: "Amigo secreto",
        text: "Cada um tira uma pessoa e só descobre quem tirou pelo próprio link.",
        cta: "Jogar",
      },
      colors: {
        title: "Amigo das cores",
        text: "Cada um tira uma cor e leva um presente dessa cor para cada colega.",
        cta: "Jogar",
      },
      onca: {
        title: "Amigo da onça",
        text: "Cada um tira um número. Na sua vez, abre um presente da pilha ou rouba o de alguém.",
        cta: "Jogar",
      },
      wheel: {
        title: "Roleta de jogos",
        text: "Coloque as ideias do grupo na roleta e deixe a sorte decidir o que vocês vão jogar.",
        cta: "Jogar",
      },
    },
    yourGroups: "Seus grupos",
    youOrganize: "Você organiza",
    youParticipate: "Você participa",
    ticket: "Convite",
    inviteTitle: "Recebeu um convite?",
    inviteDescription: "Digite o código ou cole o link que te enviaram.",
    lostLink: "Perdeu seu link? Recupere com seu PIN",
    inviteCodeLabel: "Código do convite",
    inviteCodePlaceholder: "Exemplo: K7M2QX9A",
    join: "Entrar",
  },
  en: {
    heroTitle: "Draw the fun for your crew",
    heroText:
      "Secret santa, color exchange, white elephant and a game wheel online. Invite everyone and draw in minutes.",
    gamesLabel: "Games",
    games: {
      secret: {
        title: "Secret santa",
        text: "Everyone draws a person and finds out who through their own link.",
        cta: "Play",
      },
      colors: {
        title: "Color exchange",
        text: "Everyone draws a color and brings a gift in that color for each person.",
        cta: "Play",
      },
      onca: {
        title: "White elephant",
        text: "Everyone draws a number. On your turn, open a gift from the pile or steal one.",
        cta: "Play",
      },
      wheel: {
        title: "Game wheel",
        text: "Put the group's ideas on the wheel and let luck pick what you'll play.",
        cta: "Play",
      },
    },
    yourGroups: "Your groups",
    youOrganize: "You organize",
    youParticipate: "You participate",
    ticket: "Invite",
    inviteTitle: "Got an invite?",
    inviteDescription: "Type the code or paste the link you received.",
    lostLink: "Lost your link? Recover it with your PIN",
    inviteCodeLabel: "Invite code",
    inviteCodePlaceholder: "Example: K7M2QX9A",
    join: "Join",
  },
});

export function HomePage() {
  const navigate = useNavigate();
  const t = useCopy(copy);
  const { locale } = useLocale();
  const { ref: showcaseRef, props: preview, hover: spinWheel } = useShowcase();
  const [savedGroups, setSavedGroups] = useState(getSavedGroups);
  const [inviteCode, setInviteCode] = useState("");

  useEffect(() => {
    let active = true;
    const groups = getSavedGroups();
    if (groups.length === 0) return;
    void import("@/services/api")
      .then(({ api }) =>
        Promise.all(
          groups.map((group) => api.groupExists(group.role, group.token)),
        ),
      )
      .then((exists) => {
        const gone = groups
          .filter((_, index) => !exists[index])
          .map((group) => group.token);
        if (!active || gone.length === 0) return;
        forgetGroups(gone);
        setSavedGroups(getSavedGroups());
      });
    return () => {
      active = false;
    };
  }, []);

  function handleJoin(event: FormEvent) {
    event.preventDefault();
    if (inviteCode.length === 8) navigate(paths.invite(inviteCode));
  }

  const visibleGroups = savedGroups.filter(
    (group) =>
      group.role === "admin" ||
      !savedGroups.some(
        (other) =>
          other.role === "admin" &&
          other.inviteCode !== undefined &&
          other.inviteCode === group.inviteCode,
      ),
  );

  return (
    <div className="flex flex-col gap-12">
      <section className="pt-4 text-center">
        <h1 className="mx-auto max-w-3xl font-display text-large-title font-bold text-balance sm:text-hero">
          {t.heroTitle}{" "}
          <Emoji name="party" className="-mt-[0.15em] align-middle" />
        </h1>
        <p className="mx-auto mt-4 max-w-md text-body text-label-secondary">
          {t.heroText}
        </p>
      </section>

      <section
        ref={showcaseRef}
        aria-label={t.gamesLabel}
        className="grid gap-4 sm:grid-cols-2"
      >
        <GameCard game="secret" emoji="shush" {...t.games.secret}>
          <SecretPreview {...preview("secret")} />
        </GameCard>
        <GameCard game="colors" emoji="palette" {...t.games.colors}>
          <ColorsPreview {...preview("colors")} locale={locale} />
        </GameCard>
        <GameCard game="onca" emoji="leopard" {...t.games.onca}>
          <OncaPreview {...preview("onca")} locale={locale} />
        </GameCard>
        <GameCard
          game="wheel"
          emoji="dice"
          onHover={spinWheel}
          {...t.games.wheel}
        >
          <WheelPreview {...preview("wheel")} />
        </GameCard>
      </section>

      {visibleGroups.length > 0 && (
        <Card title={t.yourGroups}>
          <ul className="-mx-2 grid md:grid-cols-2 md:gap-x-2">
            {visibleGroups.map((group) => (
              <li key={group.token} className="md:odd:last:col-span-2">
                <Link
                  to={
                    group.role === "admin"
                      ? paths.organizer(group.token)
                      : paths.participant(group.token)
                  }
                  className="flex items-center gap-3 rounded-field px-2 py-3 hover:bg-fill-strong"
                >
                  <Avatar name={group.name} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-headline font-medium">
                      {group.name}
                    </span>
                    <span className="inline-flex items-center gap-1 text-footnote text-label-secondary">
                      {group.role === "admin" && (
                        <Settings className="size-3.5" aria-hidden />
                      )}
                      {group.role === "admin"
                        ? t.youOrganize
                        : t.youParticipate}
                    </span>
                  </span>
                  <ChevronRight
                    className="size-5 text-label-tertiary"
                    aria-hidden
                  />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <section
        aria-labelledby="invite-title"
        className="ticket-stub bg-bg-secondary px-5 pt-6 pb-5 sm:px-6 sm:pb-6"
      >
        <div
          aria-hidden
          className="mb-5 border-t-2 border-dashed border-separator"
        />
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-footnote font-semibold tracking-[0.14em] text-accent uppercase">
              <Ticket className="size-4" aria-hidden />
              {t.ticket}
            </p>
            <h2 id="invite-title" className="mt-2 text-title-2 font-semibold">
              {t.inviteTitle}
            </h2>
            <p className="mt-1 text-subhead text-label-secondary">
              {t.inviteDescription}
            </p>
          </div>
          <span
            aria-hidden
            className="shrink-0 font-mono text-footnote text-label-tertiary tabular-nums"
          >
            Nº {inviteCode.padEnd(8, "•")}
          </span>
        </div>
        <form
          onSubmit={handleJoin}
          className="flex flex-col gap-3 sm:flex-row md:flex-col lg:flex-row"
        >
          <label htmlFor="invite-code" className="sr-only">
            {t.inviteCodeLabel}
          </label>
          <input
            id="invite-code"
            value={inviteCode}
            onChange={(event) =>
              setInviteCode(normalizeInviteCode(event.target.value))
            }
            onPaste={(event) => {
              event.preventDefault();
              setInviteCode(
                normalizeInviteCode(event.clipboardData.getData("text")),
              );
            }}
            placeholder={t.inviteCodePlaceholder}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            className="min-w-0 flex-1 rounded-field border border-transparent bg-field px-4 py-3 font-mono text-body tracking-[0.2em] uppercase shadow-soft placeholder:font-sans placeholder:tracking-normal placeholder:normal-case placeholder:text-placeholder focus:border-accent focus:ring-4 focus:ring-accent-soft focus:outline-none"
          />
          {inviteCode.length === 8 && (
            <Button type="submit" className="animate-reveal">
              {t.join}
            </Button>
          )}
        </form>
        <Link
          to={paths.recover(inviteCode.length === 8 ? inviteCode : undefined)}
          className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-subhead font-medium text-accent hover:underline"
        >
          <KeyRound className="size-4" aria-hidden />
          {t.lostLink}
        </Link>
      </section>
    </div>
  );
}

function useShowcase() {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { amount: 0.2 });
  const reduce = useReducedMotion();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const current = order[step % order.length]!;
  const live = inView && !reduce;

  useEffect(() => {
    if (!live || busy) return;
    const timer = setTimeout(() => setBusy(true), step === 0 ? 900 : 1200);
    return () => clearTimeout(timer);
  }, [live, busy, step]);

  const onDone = useCallback(() => {
    setBusy(false);
    setStep((value) => value + 1);
  }, []);

  return {
    ref,
    props: (game: Game) => ({ playing: busy && current === game, onDone }),
    hover: () => {
      if (!reduce && !busy) {
        setStep(
          (value) =>
            value +
            ((order.indexOf("wheel") - (value % order.length) + order.length) %
              order.length),
        );
        setBusy(true);
      }
    },
  };
}

interface GameCardProps {
  game: Game;
  emoji: EmojiName;
  title: string;
  text: string;
  cta: string;
  children: ReactNode;
  className?: string;
  onHover?: () => void;
}

function GameCard({
  game,
  emoji,
  title,
  text,
  cta,
  children,
  className = "",
  onHover,
}: GameCardProps) {
  return (
    <Link
      to={paths.create(game)}
      onPointerEnter={(event) => event.pointerType === "mouse" && onHover?.()}
      className={`flex flex-col rounded-card bg-bg-secondary p-6 sm:p-7 ${className}`}
    >
      <span
        className="inline-flex size-11 items-center justify-center rounded-[14px] bg-field text-[1.5rem] shadow-soft"
        aria-hidden
      >
        <Emoji name={emoji} />
      </span>
      <span className="mt-4 text-title-2 font-semibold">{title}</span>
      <span className="mt-1 text-subhead text-label-secondary">{text}</span>
      <span className="mt-6 flex items-center justify-between gap-3">
        {children}
        <span className={`${pill} shrink-0 whitespace-nowrap`}>
          {cta}
          <ArrowRight className="size-4" aria-hidden />
        </span>
      </span>
    </Link>
  );
}
