import { useState } from "react";
import { Link } from "react-router";
import { Gift, RotateCcw, Shuffle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FormError } from "@/components/ui/states";
import { useFeedback } from "@/hooks/use-feedback";
import { paths } from "@/lib/routes";
import { api } from "@/services/api";
import { useCopy } from "@/i18n/use-locale";
import { copy, errorMessage, type ContentProps } from "./copy";

export function DrawPanel({ token, view, reload }: ContentProps) {
  const { toast, confirm } = useFeedback();
  const { group, participants } = view;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const revealedCount = participants.filter((p) => p.revealed).length;
  const locked = participants.some((p) => p.revealed);
  const organizer = participants.find((p) => p.is_organizer);
  const withoutWishlist = participants.filter((p) => !p.has_wishlist).length;
  const all = useCopy(copy);
  const t = all.draw;
  const colors = group.game === "colors";
  const onca = group.game === "onca";
  const flexible = colors || onca;
  const c = onca ? all.oncaGame : all.colorsGame;
  const missingColors = colors
    ? Math.max(0, participants.length - view.colors.length)
    : 0;

  async function run(action: () => Promise<unknown>, message: string) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await reload();
      toast(message);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleDraw() {
    const ok = await confirm({
      title: flexible
        ? c.confirmTitle(participants.length)
        : t.confirmTitle(participants.length),
      message: flexible
        ? c.confirmMessage
        : withoutWishlist > 0
          ? t.withoutWishlist(withoutWishlist)
          : t.closesGroup,
      confirmLabel: t.confirm,
    });
    if (ok) void run(() => api.draw(token), t.done);
  }

  async function handleUndo() {
    const ok = await confirm({
      title: t.undoTitle,
      message: flexible ? c.undoMessage : t.undoMessage,
      confirmLabel: t.undoConfirm,
      tone: "danger",
    });
    if (ok) void run(() => api.undoDraw(token), t.undone);
  }

  async function handleRedraw() {
    const ok = await confirm({
      title: t.redrawTitle,
      message: (flexible ? c.redrawMessage : t.redrawMessage)(
        participants.length,
      ),
      confirmLabel: t.redrawConfirm,
      tone: "danger",
    });
    if (ok) void run(() => api.redraw(token), flexible ? c.redrawn : t.redrawn);
  }

  const allRevealed =
    participants.length > 0 && revealedCount === participants.length;

  if (group.status === "drawn") {
    return (
      <Card
        title={t.drawnTitle}
        description={flexible ? c.drawnDescription : t.drawnDescription}
      >
        <div className="flex flex-col gap-4">
          {organizer?.access_token && (
            <Link
              to={paths.participant(organizer.access_token)}
              state={{ focusReveal: true }}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-button bg-accent px-5 text-headline font-semibold text-white hover:bg-accent-hover"
            >
              <Gift className="size-5" aria-hidden />
              {flexible ? c.seeMine : t.seeMine}
            </Link>
          )}
          <FormError message={error} />
          {flexible ? (
            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                variant="ghost"
                onClick={handleRedraw}
                loading={busy}
                icon={<Shuffle className="size-5" aria-hidden />}
              >
                {t.redraw}
              </Button>
              <Button
                variant="ghost"
                onClick={handleUndo}
                loading={busy}
                icon={<RotateCcw className="size-5" aria-hidden />}
                className="text-danger! hover:bg-danger-soft!"
              >
                {t.undo}
              </Button>
            </div>
          ) : allRevealed ? (
            <div className="flex flex-col gap-2">
              <Button
                variant="ghost"
                onClick={handleRedraw}
                loading={busy}
                icon={<Shuffle className="size-5" aria-hidden />}
                className="text-danger! hover:bg-danger-soft!"
              >
                {t.redraw}
              </Button>
              <p className="text-center text-footnote text-label-tertiary">
                {t.redrawHint}
              </p>
            </div>
          ) : locked ? (
            <p className="text-center text-footnote text-label-tertiary">
              {t.locked} {t.redrawLocked}
            </p>
          ) : (
            <Button
              variant="ghost"
              onClick={handleUndo}
              loading={busy}
              icon={<RotateCcw className="size-5" aria-hidden />}
              className="text-danger! hover:bg-danger-soft!"
            >
              {t.undo}
            </Button>
          )}
        </div>
      </Card>
    );
  }

  const missing = Math.max(0, 3 - participants.length);

  return (
    <Card
      title={t.title}
      description={
        missing > 0
          ? t.missing(missing)
          : missingColors > 0
            ? all.colorsGame.missingColors(missingColors)
            : flexible
              ? c.ready
              : t.ready
      }
    >
      <div className="flex flex-col gap-3">
        <FormError message={error} />
        <Button
          onClick={handleDraw}
          loading={busy}
          disabled={missing > 0 || missingColors > 0}
          block
          icon={<Shuffle className="size-5" aria-hidden />}
        >
          {t.run}
        </Button>
      </div>
    </Card>
  );
}
