import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import {
  Check,
  Eye,
  EyeOff,
  Gift,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { ShareButtons } from "@/components/ui/share-buttons";
import { FormError } from "@/components/ui/states";
import { useFeedback } from "@/hooks/use-feedback";
import { links, shareMessages } from "@/lib/format";
import { paths } from "@/lib/routes";
import { api, type AdminParticipant } from "@/services/api";
import { personName } from "@/validation/forms";
import { useCopy, useLocale } from "@/i18n/use-locale";
import { copy, errorMessage, type ContentProps } from "./copy";
import { Stat } from "./index";

export function Participants({ token, view, reload }: ContentProps) {
  const { toast, confirm } = useFeedback();
  const { group, participants } = view;
  const isOpen = group.status === "open";
  const [name, setName] = useState("");
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { locale } = useLocale();
  const all = useCopy(copy);
  const t = all.participants;
  const colors = group.game === "colors" || group.game === "onca";
  const c = group.game === "onca" ? all.oncaGame : all.colorsGame;
  const noWishlist = group.game !== "secret";
  const share = shareMessages(locale, view.group.game);

  async function handleAdd(event: FormEvent) {
    event.preventDefault();
    const parsed = personName.safeParse(name);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Nome inválido");
      return;
    }
    setAdding(true);
    setError(null);
    try {
      await api.addParticipant(token, parsed.data);
      setName("");
      await reload();
      toast(t.added(parsed.data));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setAdding(false);
    }
  }

  async function handleRemove(participant: AdminParticipant) {
    const ok = await confirm({
      title: t.removeTitle(participant.name),
      message: t.removeMessage,
      confirmLabel: t.remove,
      tone: "danger",
    });
    if (!ok) return;
    setBusyId(participant.id);
    setError(null);
    try {
      await api.removeParticipant(token, participant.id);
      await reload();
      toast(t.removed(participant.name));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleReset(participant: AdminParticipant) {
    const ok = await confirm({
      title: t.resetTitle(participant.name),
      message: participant.revealed ? t.resetRevealedMessage : t.resetMessage,
      confirmLabel: t.reset,
    });
    if (!ok) return;
    setBusyId(participant.id);
    setError(null);
    try {
      await api.resetParticipantLink(token, participant.id);
      await reload();
      toast(t.resetDone(participant.name));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  const withWishlist = participants.filter((p) => p.has_wishlist).length;
  const revealed = participants.filter((p) => p.revealed).length;

  return (
    <Card title={t.title}>
      {(!noWishlist || !isOpen) && (
        <ul className="mb-4 rounded-field bg-field shadow-soft">
          {!noWishlist && (
            <Stat
              label={t.wishlists}
              value={withWishlist}
              total={participants.length}
              icon={Gift}
              tone="bg-gradient-to-br from-[#ff5c5c] to-[#ff9f0a]"
            />
          )}
          {!isOpen && (
            <Stat
              label={colors ? c.seen : t.seen}
              value={revealed}
              total={participants.length}
              icon={Eye}
              tone="bg-gradient-to-br from-[#0a84ff] to-[#5e5ce6]"
            />
          )}
        </ul>
      )}
      <ul className="flex flex-col divide-y divide-separator/60">
        {participants.map((participant) => (
          <li
            key={participant.id}
            className="flex flex-wrap items-center gap-3 py-3"
          >
            <Avatar name={participant.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-headline font-medium">
                {participant.name}
                {participant.is_organizer && (
                  <span className="ml-2 text-footnote font-normal text-label-secondary">
                    {t.you}
                  </span>
                )}
              </p>
              <p className="flex flex-wrap gap-x-3 text-footnote text-label-secondary">
                {!noWishlist && (
                  <span className="inline-flex items-center gap-1">
                    {participant.has_wishlist ? (
                      <Check className="size-3.5 text-success" aria-hidden />
                    ) : (
                      <X className="size-3.5" aria-hidden />
                    )}
                    {participant.has_wishlist ? t.hasWishlist : t.noWishlist}
                  </span>
                )}
                {!participant.is_organizer && (
                  <span className="inline-flex items-center gap-1">
                    {participant.claimed ? (
                      <KeyRound className="size-3.5 text-success" aria-hidden />
                    ) : (
                      <Send className="size-3.5" aria-hidden />
                    )}
                    {participant.claimed ? t.linkActive : t.linkNotOpened}
                  </span>
                )}
                {(participant.is_organizer || participant.claimed) && (
                  <span className="inline-flex items-center gap-1">
                    {participant.has_pin ? (
                      <Lock className="size-3.5 text-success" aria-hidden />
                    ) : (
                      <X className="size-3.5" aria-hidden />
                    )}
                    {participant.has_pin ? t.hasPin : t.noPin}
                  </span>
                )}
                {!isOpen && (
                  <span className="inline-flex items-center gap-1">
                    {participant.revealed ? (
                      <Eye className="size-3.5 text-success" aria-hidden />
                    ) : (
                      <EyeOff className="size-3.5" aria-hidden />
                    )}
                    {participant.revealed
                      ? colors
                        ? c.revealed
                        : t.revealed
                      : t.notRevealed}
                  </span>
                )}
              </p>
            </div>
            {participant.is_organizer && participant.access_token && (
              <Link
                to={paths.participant(participant.access_token)}
                title={
                  noWishlist ? all.colorsGame.myPageLabel : t.wishlistLabel
                }
                className={`inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full px-4 whitespace-nowrap sm:min-h-10 sm:w-auto sm:shrink-0 sm:px-3.5 text-subhead font-medium transition ${
                  participant.has_wishlist || noWishlist
                    ? "bg-fill-strong text-label hover:brightness-95 dark:hover:brightness-125"
                    : "bg-accent text-white hover:bg-accent-hover"
                }`}
              >
                <Gift className="size-4" aria-hidden />
                {noWishlist
                  ? all.colorsGame.openMyPage
                  : participant.has_wishlist
                    ? t.editWishlist
                    : t.makeWishlist}
              </Link>
            )}
            {participant.claim_token && (
              <ShareButtons
                compact
                link={links.claim(participant.claim_token)}
                message={share.claimLink(
                  group.name,
                  participant.name,
                  participant.claim_token,
                  !isOpen,
                )}
                copyLabel={t.copyLink(participant.name)}
              />
            )}
            {participant.claimed && !participant.is_organizer && (
              <button
                type="button"
                onClick={() => handleReset(participant)}
                disabled={busyId === participant.id}
                aria-label={t.resetLabel(participant.name)}
                title={t.reset}
                className="inline-flex size-11 items-center justify-center rounded-full text-label-tertiary transition hover:bg-fill-strong hover:text-label disabled:opacity-50"
              >
                <RefreshCw className="size-5" aria-hidden />
              </button>
            )}
            {isOpen && !participant.is_organizer && (
              <button
                type="button"
                onClick={() => handleRemove(participant)}
                disabled={busyId === participant.id}
                aria-label={t.removeLabel(participant.name)}
                className="inline-flex size-11 items-center justify-center rounded-full text-label-tertiary transition hover:bg-danger-soft hover:text-danger disabled:opacity-50"
              >
                <Trash2 className="size-5" aria-hidden />
              </button>
            )}
          </li>
        ))}
      </ul>

      {isOpen && (
        <form onSubmit={handleAdd} className="mt-4 flex flex-col gap-2">
          <div className="flex gap-3">
            <label htmlFor="new-participant" className="sr-only">
              {t.newNameLabel}
            </label>
            <input
              id="new-participant"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setError(null);
              }}
              placeholder={colors ? t.colorsPlaceholder : t.placeholder}
              maxLength={60}
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="done"
              aria-invalid={error ? true : undefined}
              className="min-w-0 flex-1 rounded-field border border-transparent bg-field px-4 py-3 text-body shadow-soft placeholder:text-placeholder focus:border-accent focus:ring-4 focus:ring-accent-soft focus:outline-none aria-invalid:border-danger"
            />
            <Button
              type="submit"
              variant={name.trim() ? "primary" : "secondary"}
              loading={adding}
              disabled={!name.trim()}
              icon={<Plus className="size-5" aria-hidden />}
            >
              {t.add}
            </Button>
          </div>
          <p className="px-1 text-footnote text-label-tertiary">{t.addHint}</p>
        </form>
      )}
      {error && (
        <div className="mt-3">
          <FormError message={error} />
        </div>
      )}
    </Card>
  );
}
