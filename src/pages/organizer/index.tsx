import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import {
  Check,
  Link2,
  Pencil,
  ShieldAlert,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ShareButtons } from "@/components/ui/share-buttons";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { GroupSummary } from "@/components/features/group-summary";
import { useAutoRefresh } from "@/hooks/use-auto-refresh";
import { useFeedback } from "@/hooks/use-feedback";
import { useResource } from "@/hooks/use-resource";
import { links, shareMessages } from "@/lib/format";
import { forgetGroup, getSavedGroups, saveGroup } from "@/lib/saved-groups";
import { paths } from "@/lib/routes";
import { api, type AdminView } from "@/services/api";
import { useCopy, useLocale } from "@/i18n/use-locale";
import { copy, type ContentProps } from "./copy";
import { DeleteGroup } from "./delete-group";
import { DrawPanel } from "./draw-panel";
import { EditGroup } from "./edit-group";
import { Colors } from "./colors";
import { OncaQueue } from "./onca";
import { WheelPanel } from "./wheel";
import { FoodWheel } from "@/components/features/food-wheel";
import { Exclusions } from "./exclusions";
import { Participants } from "./participants";
import { PrivateAccess } from "./private-access";
import { PinReminder } from "./pin-reminder";
import { FeedbackPrompt } from "@/components/features/feedback-prompt";
import { pill } from "@/components/ui/pill";

export function OrganizerPage() {
  const { token = "" } = useParams();
  const view = useResource(() => api.getAdminView(token), token);
  useAutoRefresh(view.reload, 15_000);

  const [trusted, setTrusted] = useState(() =>
    getSavedGroups().some(
      (group) => group.role === "admin" && group.token === token,
    ),
  );
  const groupName = view.data?.group.name;
  const inviteCode = view.data?.group.invite_code;
  useEffect(() => {
    if (groupName && trusted)
      saveGroup({ name: groupName, role: "admin", token, inviteCode });
  }, [groupName, inviteCode, token, trusted]);

  const gone = view.status === "error" && view.error.includes("inválido");
  useEffect(() => {
    if (gone) forgetGroup(token);
  }, [gone, token]);

  if (view.status === "loading") return <LoadingState />;
  if (view.status === "error")
    return <ErrorState message={view.error} onRetry={view.reload} />;
  if (!trusted)
    return (
      <OrganizerGate
        groupName={view.data.group.name}
        inviteCode={view.data.group.invite_code}
        onConfirm={() => setTrusted(true)}
      />
    );

  return (
    <OrganizerContent token={token} view={view.data} reload={view.reload} />
  );
}

function OrganizerGate({
  groupName,
  inviteCode,
  onConfirm,
}: {
  groupName: string;
  inviteCode: string;
  onConfirm: () => void;
}) {
  const navigate = useNavigate();
  const t = useCopy(copy);

  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-3 text-center">
      <span className="mb-2 inline-flex size-14 items-center justify-center rounded-full bg-accent-soft text-accent">
        <ShieldAlert className="size-7" aria-hidden />
      </span>
      <h1 className="text-title-2 font-semibold">{t.gate.title}</h1>
      <p className="max-w-md text-body text-label-secondary">
        {t.gate.message(groupName)}
      </p>
      <div className="mt-4 flex w-full max-w-xs flex-col gap-3">
        <Button
          onClick={() => navigate(paths.invite(inviteCode), { replace: true })}
          block
        >
          {t.gate.join}
        </Button>
        <Button variant="ghost" onClick={onConfirm} block>
          {t.gate.confirm}
        </Button>
      </div>
    </div>
  );
}

function OrganizerContent({ token, view, reload }: ContentProps) {
  const location = useLocation();
  const { toast } = useFeedback();
  const { locale } = useLocale();
  const t = useCopy(copy);
  const share = shareMessages(locale, view.group.game);
  const justCreated =
    (location.state as { justCreated?: boolean } | null)?.justCreated === true;
  const { group, participants } = view;
  const organizerName = participants.find((p) => p.is_organizer)?.name;
  const isOpen = group.status === "open";
  const [editing, setEditing] = useState(false);
  const [showAdminLink, setShowAdminLink] = useState(false);

  const toggle = `${pill} aria-expanded:bg-accent aria-expanded:text-white`;

  return (
    <div className="flex flex-col gap-6">
      <section>
        {organizerName ? (
          <p className="text-subhead font-medium">
            <span className="font-normal">{t.hello}</span>{" "}
            <strong className="font-semibold text-accent">
              {organizerName}
            </strong>
          </p>
        ) : (
          <p className="text-subhead font-medium text-accent">{t.eyebrow}</p>
        )}
        <h1 className="mt-1 font-display text-large-title font-bold">
          {group.name}
        </h1>
        {organizerName && (
          <p className="mt-1 text-subhead text-label-secondary">
            {t.panelIntro}
          </p>
        )}
        <div className="mt-4">
          <GroupSummary
            perGift={group.game === "colors"}
            eventDate={group.event_date}
            budgetCents={group.budget_cents}
            participantCount={participants.length}
            notes={group.notes}
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className={toggle}
            aria-expanded={editing}
          >
            <Pencil className="size-4" aria-hidden />
            {editing ? t.closeEdit : t.edit}
          </button>
          <button
            type="button"
            onClick={() => setShowAdminLink((v) => !v)}
            className={toggle}
            aria-expanded={showAdminLink}
          >
            <Link2 className="size-4" aria-hidden />
            {t.panelLink}
          </button>
        </div>
      </section>

      {editing && (
        <EditGroup
          token={token}
          view={view}
          onSaved={async () => {
            await reload();
            setEditing(false);
            toast(t.infoUpdated);
          }}
        />
      )}

      {group.game !== "wheel" && <Progress view={view} />}

      {group.game !== "wheel" &&
        group.status === "drawn" &&
        participants.length > 0 &&
        participants.every((p) => p.revealed) && (
          <FeedbackPrompt token={token} moment="all_revealed" />
        )}

      {isOpen && (
        <Card
          title={justCreated ? t.createdTitle : t.inviteTitle}
          description={t.inviteDescription}
        >
          <div className="flex flex-col gap-3">
            <div className="rounded-field bg-field px-4 py-3 text-center shadow-soft">
              <p className="text-footnote text-label-tertiary">
                {t.inviteCode}
              </p>
              <p className="font-mono text-title-2 tracking-[0.25em]">
                {group.invite_code}
              </p>
            </div>
            <ShareButtons
              link={links.invite(group.invite_code)}
              message={share.invite(group, group.invite_code)}
              copyLabel={t.copyInvite}
              copiedToast={t.inviteCopied}
            />
          </div>
        </Card>
      )}

      {showAdminLink && <PrivateAccess token={token} />}

      <PinReminder view={view} />

      {group.game === "wheel" && (
        <WheelPanel token={token} view={view} reload={reload} />
      )}
      {group.game === "wheel" && <FoodWheel groupKey={token} />}

      {group.game !== "wheel" && !isOpen && (
        <DrawPanel token={token} view={view} reload={reload} />
      )}

      {group.game === "onca" &&
        !isOpen &&
        participants.some((p) => p.is_organizer && p.revealed) && (
          <OncaQueue view={view} />
        )}

      <Participants token={token} view={view} reload={reload} />

      {group.game === "colors" && (isOpen || group.status === "drawn") && (
        <Colors token={token} view={view} reload={reload} />
      )}

      {group.game === "secret" && isOpen && participants.length >= 3 && (
        <Exclusions token={token} view={view} reload={reload} />
      )}

      {group.game !== "wheel" && isOpen && (
        <DrawPanel token={token} view={view} reload={reload} />
      )}

      <DeleteGroup
        token={token}
        groupName={group.name}
        inviteCode={group.invite_code}
      />
    </div>
  );
}

function Progress({ view }: { view: AdminView }) {
  const { group, participants } = view;
  const total = participants.length;
  const revealed = participants.filter((p) => p.revealed).length;
  const drawn = group.status === "drawn";
  const all = useCopy(copy);
  const t = all.progress;
  const colors = group.game === "colors";
  const steps = [
    { label: t.invite, done: total >= 3 || drawn },
    { label: t.draw, done: drawn },
    { label: t.allSeen, done: drawn && revealed === total },
  ];
  const current = steps.findIndex((step) => !step.done);
  if (current === -1) return null;
  const missing = Math.max(0, 3 - total);

  const next = !drawn
    ? missing > 0
      ? t.inviteMore(missing)
      : t.ready
    : (colors
        ? all.colorsGame.notSeen
        : group.game === "onca"
          ? all.oncaGame.notSeen
          : t.notSeen)(total - revealed, total);

  return (
    <section
      aria-label={t.label}
      className="rounded-card bg-bg-secondary p-5 sm:p-6"
    >
      <ol className="grid grid-cols-3">
        {steps.map((step, index) => {
          const active = index === current;
          return (
            <li
              key={step.label}
              className="relative flex flex-col items-center gap-2 text-center"
            >
              {index > 0 && (
                <span
                  className={`absolute top-3.5 right-[calc(50%+1.375rem)] left-[calc(-50%+1.375rem)] h-0.5 -translate-y-1/2 rounded-full ${steps[index - 1]?.done ? "bg-success" : "bg-separator"}`}
                  aria-hidden
                />
              )}
              <span
                className={`relative inline-flex size-7 items-center justify-center rounded-full text-footnote font-semibold transition ${
                  step.done
                    ? "bg-success text-white"
                    : active
                      ? "bg-accent text-white"
                      : "bg-fill-strong text-label-tertiary"
                }`}
                aria-hidden
              >
                {step.done ? <Check className="size-4" /> : index + 1}
              </span>
              <span
                className={`text-footnote font-medium ${step.done || active ? "text-label" : "text-label-tertiary"}`}
              >
                {step.label}
                <span className="sr-only">
                  {step.done ? t.done : active ? t.current : ""}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-center text-subhead text-label-secondary">
        {next}
      </p>
    </section>
  );
}

export function Stat({
  label,
  value,
  total,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  total: number;
  icon: LucideIcon;
  tone: string;
}) {
  const t = useCopy(copy).participants;
  const complete = total > 0 && value === total;

  return (
    <li className="relative flex items-center gap-3 px-4 py-3 not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-[3.75rem] not-first:before:h-px not-first:before:bg-separator/60">
      <span
        className={`inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] text-white shadow-soft ${tone}`}
        aria-hidden
      >
        <Icon className="size-[1.125rem]" strokeWidth={2.25} />
      </span>
      <span className="min-w-0 flex-1 text-subhead font-medium">{label}</span>
      <span className="inline-flex shrink-0 items-center gap-1 text-subhead text-label-secondary tabular-nums">
        {complete && (
          <Check
            className="size-4 text-success"
            strokeWidth={2.5}
            aria-hidden
          />
        )}
        <span className="font-semibold text-label">{value}</span> {t.of} {total}
      </span>
    </li>
  );
}
