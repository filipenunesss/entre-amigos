import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { FormError } from "@/components/ui/states";
import { Emoji } from "@/components/ui/emoji";
import { pill } from "@/components/ui/pill";
import {
  GroupFormFields,
  type GroupFormValues,
} from "@/components/features/group-form-fields";
import { defineCopy } from "@/i18n/locale";
import { useCopy } from "@/i18n/use-locale";
import { gameEmoji, preset, type Game } from "@/lib/colors";
import { focusFirstInvalid } from "@/lib/dom";
import { paths } from "@/lib/routes";
import { saveGroup } from "@/lib/saved-groups";
import { api } from "@/services/api";
import {
  collectErrors,
  createGroupForm,
  type FieldErrors,
} from "@/validation/forms";

const gradients = [
  "from-[#ff5c5c] to-[#ff9f0a]",
  "from-[#0a84ff] to-[#5e5ce6]",
  "from-[#bf5af2] to-[#ff375f]",
];

const copy = defineCopy({
  pt: {
    back: "Jogos",
    games: {
      secret: {
        title: "Amigo secreto",
        text: "Cada um tira uma pessoa e só descobre quem tirou pelo próprio link.",
        steps: [
          {
            word: "Crie",
            text: "Dê um nome ao grupo, escolha a data da troca e combine o valor do presente.",
          },
          {
            word: "Convide",
            text: "Mande o link para a turma. Cada um entra com o nome e conta o que gostaria de ganhar.",
          },
          {
            word: "Sorteie",
            text: "Você sorteia em um toque. Cada um descobre só quem tirou, e nem você fica sabendo.",
          },
        ],
      },
      colors: {
        title: "Amigo das cores",
        text: "Cada um tira uma cor e leva um presente dessa cor para cada colega.",
        steps: [
          {
            word: "Crie",
            text: "Dê um nome ao grupo e combine o valor de cada presente. A paleta já vem pronta, e dá para mudar depois.",
          },
          {
            word: "Convide",
            text: "Mande o link para a turma. Cada um entra só com o nome.",
          },
          {
            word: "Sorteie",
            text: "Cada pessoa tira uma cor diferente. Na troca, todo mundo ganha um presente de cada cor.",
          },
        ],
      },
      wheel: {
        title: "Roleta de jogos",
        text: "Coloque as ideias do grupo na roleta e deixe a sorte decidir o que vocês vão jogar.",
        steps: [
          {
            word: "Crie",
            text: "Dê um nome ao grupo e escolha a data do encontro. As opções da roleta você coloca no painel.",
          },
          {
            word: "Convide",
            text: "Mande o link para a turma. Quem estiver com a página aberta vê a roleta girar ao vivo.",
          },
          {
            word: "Gire",
            text: "Se cair em amigo secreto ou amigo das cores, o grupo já segue nele com as mesmas pessoas.",
          },
        ],
      },
      onca: {
        title: "Amigo da onça",
        text: "Cada um leva um presente e tira um número. Na sua vez, abre um presente da pilha ou rouba o de alguém.",
        steps: [
          {
            word: "Crie",
            text: "Dê um nome ao grupo, escolha a data da troca e combine o valor do presente.",
          },
          {
            word: "Convide",
            text: "Mande o link para a turma ou adicione os nomes você mesmo no painel.",
          },
          {
            word: "Sorteie",
            text: "Cada um recebe a sua posição na fila. Quem tira o 1º começa e ganha a última chance de troca.",
          },
        ],
      },
    },
    howItWorks: "Como funciona",
    createTitle: "Criar o grupo",
    createDescription: "É rapidinho. Depois é só chamar a turma.",
    yourName: "Seu nome",
    yourNamePlaceholder: "Exemplo: Sarah",
    colorsNamePlaceholder: "Exemplo: Levi",
    yourNameHint:
      "Você será o organizador responsável pelo grupo e também participa do sorteio.",
    createButton: "Criar grupo",
  },
  en: {
    back: "Games",
    games: {
      secret: {
        title: "Secret santa",
        text: "Everyone draws a person and finds out who through their own link.",
        steps: [
          {
            word: "Create",
            text: "Name the group, pick the exchange date and agree on a gift budget.",
          },
          {
            word: "Invite",
            text: "Send the link to everyone. Each person joins with their name and says what they’d like to get.",
          },
          {
            word: "Draw",
            text: "Run the draw in one tap. Each person finds out only who they drew, and not even you know.",
          },
        ],
      },
      colors: {
        title: "Color exchange",
        text: "Everyone draws a color and brings a gift in that color for each person.",
        steps: [
          {
            word: "Create",
            text: "Name the group and agree on a budget per gift. The palette comes ready, and you can change it later.",
          },
          {
            word: "Invite",
            text: "Send the link to everyone. Each person joins with just their name.",
          },
          {
            word: "Draw",
            text: "Everyone draws a different color. At the exchange, each person gets one gift of every color.",
          },
        ],
      },
      wheel: {
        title: "Game wheel",
        text: "Put the group's ideas on the wheel and let luck pick what you'll play.",
        steps: [
          {
            word: "Create",
            text: "Name the group and pick the meetup date. You add the wheel options in the panel.",
          },
          {
            word: "Invite",
            text: "Send the link to everyone. Whoever has the page open watches the wheel spin live.",
          },
          {
            word: "Spin",
            text: "If it lands on secret santa or color exchange, the group carries on in it with the same people.",
          },
        ],
      },
      onca: {
        title: "White elephant",
        text: "Everyone brings a gift and draws a number. On your turn, open a gift from the pile or steal one.",
        steps: [
          {
            word: "Create",
            text: "Name the group, pick the exchange date and agree on a gift budget.",
          },
          {
            word: "Invite",
            text: "Send the link to everyone or add the names yourself in the panel.",
          },
          {
            word: "Draw",
            text: "Everyone gets their place in line. Number 1 starts and gets the last chance to swap.",
          },
        ],
      },
    },
    howItWorks: "How it works",
    createTitle: "Create the group",
    createDescription: "It's quick. Then just invite everyone.",
    yourName: "Your name",
    yourNamePlaceholder: "Example: Sarah",
    colorsNamePlaceholder: "Example: Levi",
    yourNameHint:
      "You’ll be the organizer in charge of the group and also take part in the draw.",
    createButton: "Create group",
  },
});

function parseGame(value: string | null): Game {
  return value === "colors" || value === "wheel" || value === "onca"
    ? value
    : "secret";
}

export function CreatePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const game = parseGame(params.get("game"));
  const t = useCopy(copy);
  const info = t.games[game];
  const [values, setValues] = useState<GroupFormValues>({
    name: "",
    eventDate: "",
    budget: "",
    notes: "",
  });
  const [organizerName, setOrganizerName] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function clearError(field: string) {
    setErrors((current) =>
      current[field] ? { ...current, [field]: undefined } : current,
    );
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const parsed = createGroupForm.safeParse({ ...values, organizerName });
    if (!parsed.success) {
      setErrors(collectErrors(parsed.error));
      focusFirstInvalid(form);
      return;
    }
    setErrors({});
    setFormError(null);
    setSubmitting(true);
    try {
      const result = await api.createGroup({
        name: parsed.data.name,
        organizerName: parsed.data.organizerName,
        eventDate: parsed.data.eventDate,
        budgetCents: game === "wheel" ? null : parsed.data.budget,
        notes: parsed.data.notes,
        game,
        colors: game === "colors" ? preset("rainbow") : undefined,
      });
      saveGroup({
        name: parsed.data.name,
        role: "participant",
        token: result.participant_token,
        inviteCode: result.invite_code,
      });
      saveGroup({
        name: parsed.data.name,
        role: "admin",
        token: result.admin_token,
        inviteCode: result.invite_code,
      });
      navigate(paths.organizer(result.admin_token), {
        state: { justCreated: true },
      });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Algo deu errado");
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <section>
        <Link to={paths.home} className={pill}>
          <ArrowLeft className="size-4" aria-hidden />
          {t.back}
        </Link>
        <h1 className="mt-4 flex items-center gap-3 font-display text-large-title font-bold">
          <Emoji name={gameEmoji[game]} />
          {info.title}
        </h1>
        <p className="mt-2 max-w-xl text-body text-label-secondary">
          {info.text}
        </p>
      </section>

      <section
        aria-labelledby="how-it-works"
        className="rounded-card bg-bg-secondary px-6 py-7 sm:px-8"
      >
        <h2 id="how-it-works" className="sr-only">
          {t.howItWorks}
        </h2>
        <ol className="grid gap-6 sm:grid-cols-3 sm:gap-8">
          {info.steps.map(({ word, text }, index) => (
            <li key={word}>
              <div aria-hidden className="flex items-center gap-3">
                <span
                  className={`bg-gradient-to-r ${gradients[index]} bg-clip-text font-display text-title-2 font-bold text-transparent tabular-nums`}
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span
                  className={`h-1 w-10 rounded-full bg-gradient-to-r ${gradients[index]}`}
                />
              </div>
              <h3 className="mt-3 text-headline font-semibold">{word}</h3>
              <p className="mt-1 text-subhead text-label-secondary">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <Card title={t.createTitle} description={t.createDescription}>
        <form
          onSubmit={handleCreate}
          className="flex flex-col gap-5"
          noValidate
        >
          <GroupFormFields
            game={game}
            values={values}
            errors={errors}
            onChange={(next, field) => {
              setValues(next);
              clearError(field);
            }}
            afterName={
              <Input
                label={t.yourName}
                placeholder={
                  game === "secret"
                    ? t.yourNamePlaceholder
                    : t.colorsNamePlaceholder
                }
                value={organizerName}
                onChange={(event) => {
                  setOrganizerName(event.target.value);
                  clearError("organizerName");
                }}
                error={errors.organizerName}
                hint={t.yourNameHint}
                maxLength={60}
                autoComplete="given-name"
                autoCapitalize="words"
                enterKeyHint="next"
                required
              />
            }
          />
          <FormError message={formError} />
          {values.name.trim() && organizerName.trim() && (
            <div className="animate-reveal">
              <Button type="submit" loading={submitting} block>
                {t.createButton}
              </Button>
            </div>
          )}
        </form>
      </Card>
    </div>
  );
}
