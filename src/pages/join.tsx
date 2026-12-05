import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowRight, Eye, Gift, KeyRound, ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { AvatarStack } from "@/components/ui/avatar";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { GroupSummary } from "@/components/features/group-summary";
import { useResource } from "@/hooks/use-resource";
import { findSavedByInvite, saveGroup } from "@/lib/saved-groups";
import { paths } from "@/lib/routes";
import { api, type GroupPreview } from "@/services/api";
import { personName } from "@/validation/forms";
import { defineCopy } from "@/i18n/locale";
import { useCopy } from "@/i18n/use-locale";

const howItWorksIcons = [ListChecks, Gift, Eye];

const copy = defineCopy({
  pt: {
    notFoundTitle: "Convite não encontrado",
    notFoundMessage:
      "Confira o código ou peça um novo link para quem organiza o grupo.",
    invitedBy: (name: string | null) =>
      name ? `${name} te convidou para` : "Você foi convidado para",
    colorsInvitedBy: (name: string | null) =>
      name
        ? `${name} te convidou para o amigo das cores`
        : "Você foi convidado para o amigo das cores",
    colorsHowItWorks: [
      "Você entra só com o seu nome.",
      "Quem organiza sorteia, e cada pessoa tira uma cor diferente.",
      "Você leva um presente da sua cor para cada colega e ganha um de cada cor.",
    ],
    wheelInvitedBy: (name: string | null) =>
      name
        ? `${name} te convidou para a roleta de jogos`
        : "Você foi convidado para a roleta de jogos",
    wheelHowItWorks: [
      "Você entra só com o seu nome.",
      "Quem organiza gira a roleta com as ideias do grupo. Com a página aberta, você vê ao vivo.",
      "Se cair em amigo secreto ou amigo das cores, o jogo continua pelo seu link.",
    ],
    oncaInvitedBy: (name: string | null) =>
      name
        ? `${name} te convidou para o amigo da onça`
        : "Você foi convidado para o amigo da onça",
    oncaHowItWorks: [
      "Você entra só com o seu nome e leva um presente embrulhado no dia.",
      "Quem organiza sorteia, e cada um recebe a sua posição na fila.",
      "Na sua vez, você abre um presente da pilha ou rouba o de alguém.",
    ],
    alreadyMembers: (names: string[]) => {
      const shown = names.slice(0, 2).join(", ");
      const extra = names.length > 2 ? ` e mais ${names.length - 2}` : "";
      return `${shown}${extra} já ${names.length === 1 ? "está" : "estão"} no grupo`;
    },
    alreadyInTitle: "Você já está neste grupo",
    alreadyInDescription: "Encontramos sua participação salva neste aparelho.",
    openParticipation: "Abrir minha participação",
    openAdminPanel: "Abrir painel do organizador",
    drawnTitle: "O sorteio já aconteceu",
    drawnText:
      "Este grupo não aceita mais pessoas. Se você já participa, abra o link pessoal que recebeu.",
    lostTitle: "Perdeu seu link?",
    lostSteps: (organizer: string | null) => [
      "Procure a mensagem em que você recebeu seu link pessoal ou o convite.",
      "Se você criou um PIN, recupere sozinho no botão abaixo.",
      `Se não, peça a ${organizer ?? "quem organiza"} um novo link pelo painel do grupo.`,
    ],
    recover: "Recuperar com PIN",
    joinTitle: "Entrar no grupo",
    joinDescription: "Use o nome pelo qual a turma te conhece.",
    nameLabel: "Seu nome",
    namePlaceholder: "Exemplo: Sarah",
    colorsNamePlaceholder: "Exemplo: Bia",
    nameHint: "Se houver duas pessoas com o mesmo nome, inclua o sobrenome.",
    duplicateHelp:
      "Se você já entrou antes, abra o link pessoal que apareceu quando entrou. Se é outra pessoa, adicione o sobrenome.",
    submit: "Participar",
    howTitle: "Como funciona",
    howItWorks: [
      "Você entra com seu nome e escreve o que gostaria de ganhar.",
      "Quem organiza faz o sorteio quando todos tiverem entrado.",
      "Você volta pelo seu link e descobre quem tirou. Só você vê.",
    ],
  },
  en: {
    notFoundTitle: "Invite not found",
    notFoundMessage: "Check the code or ask the organizer for a new link.",
    invitedBy: (name: string | null) =>
      name ? `${name} invited you to` : "You're invited to",
    colorsInvitedBy: (name: string | null) =>
      name
        ? `${name} invited you to the color exchange`
        : "You're invited to the color exchange",
    colorsHowItWorks: [
      "Join with just your name.",
      "The organizer runs the draw, and everyone gets a different color.",
      "Bring a gift in your color for each person, and get one of every color.",
    ],
    wheelInvitedBy: (name: string | null) =>
      name
        ? `${name} invited you to the game wheel`
        : "You're invited to the game wheel",
    wheelHowItWorks: [
      "Join with just your name.",
      "The organizer spins the wheel with the group's ideas. Keep the page open to watch live.",
      "If it lands on secret santa or color exchange, the game carries on through your link.",
    ],
    oncaInvitedBy: (name: string | null) =>
      name
        ? `${name} invited you to the white elephant`
        : "You're invited to the white elephant",
    oncaHowItWorks: [
      "Join with just your name and bring a wrapped gift on the day.",
      "The organizer runs the draw, and everyone gets a place in line.",
      "On your turn, open a gift from the pile or steal someone's.",
    ],
    alreadyMembers: (names: string[]) => {
      if (names.length > 2)
        return `${names.slice(0, 2).join(", ")} and ${names.length - 2} more are already in the group`;
      if (names.length === 2)
        return `${names[0]} and ${names[1]} are already in the group`;
      return `${names[0]} is already in the group`;
    },
    alreadyInTitle: "You're already in this group",
    alreadyInDescription: "We found your spot saved on this device.",
    openParticipation: "Open my page",
    openAdminPanel: "Open organizer panel",
    drawnTitle: "The draw already happened",
    drawnText:
      "This group isn't taking new people. If you're already in, open the personal link you received.",
    lostTitle: "Lost your link?",
    lostSteps: (organizer: string | null) => [
      "Look for the message where you got your personal link or the invite.",
      "If you created a PIN, recover it yourself with the button below.",
      `If not, ask ${organizer ?? "the organizer"} for a new link from the group panel.`,
    ],
    recover: "Recover with PIN",
    joinTitle: "Join the group",
    joinDescription: "Use the name your friends know you by.",
    nameLabel: "Your name",
    namePlaceholder: "Example: Sarah",
    colorsNamePlaceholder: "Example: Bea",
    nameHint: "If two people share the same name, add your last name.",
    duplicateHelp:
      "If you've joined before, open the personal link you got when you joined. If you're someone else, add your last name.",
    submit: "Join",
    howTitle: "How it works",
    howItWorks: [
      "Join with your name and write what you'd like to get.",
      "The organizer runs the draw once everyone is in.",
      "Come back through your link to see who you drew. Only you can see it.",
    ],
  },
});

export function JoinPage() {
  const { code = "" } = useParams();
  const inviteCode = code.toUpperCase();
  const preview = useResource(
    () => api.getGroupPreview(inviteCode),
    inviteCode,
  );
  const t = useCopy(copy);

  if (preview.status === "loading") return <LoadingState />;
  if (preview.status === "error") {
    return <ErrorState title={t.notFoundTitle} message={t.notFoundMessage} />;
  }

  return <JoinContent inviteCode={inviteCode} group={preview.data} />;
}

function JoinContent({
  inviteCode,
  group,
}: {
  inviteCode: string;
  group: GroupPreview;
}) {
  const navigate = useNavigate();
  const t = useCopy(copy);
  const [saved] = useState(() => findSavedByInvite(inviteCode));
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = personName.safeParse(name);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Nome inválido");
      return;
    }
    setError(null);
    setDuplicate(false);
    setSubmitting(true);
    try {
      const result = await api.joinGroup(inviteCode, parsed.data);
      saveGroup({
        name: group.name,
        role: "participant",
        token: result.participant_token,
        inviteCode,
      });
      navigate(paths.participant(result.participant_token), {
        replace: true,
        state: { justJoined: true },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Algo deu errado";
      setError(message);
      setDuplicate(message.includes("Já existe alguém com esse nome"));
      setSubmitting(false);
    }
  }

  const colors = group.game === "colors";
  const wheel = group.game === "wheel";
  const onca = group.game === "onca";
  const invitedBy = (
    wheel
      ? t.wheelInvitedBy
      : colors
        ? t.colorsInvitedBy
        : onca
          ? t.oncaInvitedBy
          : t.invitedBy
  )(group.organizer_name);
  const alreadyIn = saved.participant ?? saved.admin;

  return (
    <div className="flex flex-col gap-6">
      <section>
        <p className="text-subhead font-medium text-accent">{invitedBy}</p>
        <h1 className="mt-1 font-display text-large-title font-bold">
          {group.name}
        </h1>
        <div className="mt-4">
          <GroupSummary
            perGift={group.game === "colors"}
            eventDate={group.event_date}
            budgetCents={group.budget_cents}
            participantCount={group.participants.length}
          />
        </div>
        {group.participants.length > 0 && (
          <div className="mt-5 flex items-center gap-3">
            <AvatarStack names={group.participants} />
            <p className="text-subhead text-label-secondary">
              {t.alreadyMembers(group.participants)}
            </p>
          </div>
        )}
      </section>

      {alreadyIn ? (
        <Card title={t.alreadyInTitle} description={t.alreadyInDescription}>
          <Link
            to={
              saved.participant
                ? paths.participant(saved.participant.token)
                : paths.organizer(saved.admin?.token ?? "")
            }
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-button bg-accent px-5 text-headline font-semibold text-white hover:bg-accent-hover"
          >
            {saved.participant ? t.openParticipation : t.openAdminPanel}
            <ArrowRight className="size-5" aria-hidden />
          </Link>
        </Card>
      ) : group.status === "drawn" ? (
        <Card title={t.drawnTitle} description={t.drawnText}>
          <div className="rounded-field bg-field p-4 shadow-soft">
            <h3 className="text-headline font-semibold">{t.lostTitle}</h3>
            <ol className="mt-3 flex flex-col gap-2.5">
              {t.lostSteps(group.organizer_name).map((step, index) => (
                <li
                  key={step}
                  className="flex items-start gap-3 text-subhead text-label-secondary"
                >
                  <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-footnote font-semibold text-accent tabular-nums">
                    {index + 1}
                  </span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
          </div>
          <Link
            to={paths.recover(inviteCode)}
            className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-button bg-accent px-5 text-headline font-semibold text-white transition hover:bg-accent-hover active:scale-[0.98]"
          >
            <KeyRound className="size-5" aria-hidden />
            {t.recover}
          </Link>
        </Card>
      ) : (
        <Card title={t.joinTitle} description={t.joinDescription}>
          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-4"
            noValidate
          >
            <Input
              label={t.nameLabel}
              placeholder={
                colors || onca ? t.colorsNamePlaceholder : t.namePlaceholder
              }
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setError(null);
              }}
              error={error ?? undefined}
              hint={duplicate ? undefined : t.nameHint}
              maxLength={60}
              autoComplete="given-name"
              autoCapitalize="words"
              enterKeyHint="go"
              required
            />
            {duplicate && (
              <p className="rounded-field bg-fill px-4 py-3 text-subhead text-label-secondary">
                {t.duplicateHelp}
              </p>
            )}
            <Button type="submit" loading={submitting} block>
              {t.submit}
            </Button>
          </form>
        </Card>
      )}

      {!alreadyIn && (
        <section aria-labelledby="how-title" className="px-1">
          <h2 id="how-title" className="text-headline font-semibold">
            {t.howTitle}
          </h2>
          <ol className="mt-3 flex flex-col gap-3">
            {(wheel
              ? t.wheelHowItWorks
              : colors
                ? t.colorsHowItWorks
                : onca
                  ? t.oncaHowItWorks
                  : t.howItWorks
            ).map((text, index) => {
              const Icon = howItWorksIcons[index] ?? Gift;
              return (
                <li
                  key={text}
                  className="flex items-start gap-3 text-subhead text-label-secondary"
                >
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span className="pt-1.5">{text}</span>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}
