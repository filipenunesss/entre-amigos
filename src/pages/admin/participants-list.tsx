import { useEffect, useState } from "react";
import {
  Crown,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  LoaderCircle,
  Send,
  Trash2,
} from "lucide-react";
import { useFeedback } from "@/hooks/use-feedback";
import {
  getGroupResults,
  listParticipants,
  removeParticipant,
  resetParticipantLink,
  transferOrganizer,
  type AdminGroup,
  type AdminParticipant,
  type AdminResult,
} from "@/lib/admin";
import { shareMessages } from "@/lib/format";

const action =
  "inline-flex size-9 shrink-0 items-center justify-center rounded-full text-label-secondary transition hover:bg-fill active:scale-[0.94] disabled:opacity-40";

export function ParticipantsList({
  group,
  onChange,
}: {
  group: AdminGroup;
  onChange: () => void;
}) {
  const { toast, confirm } = useFeedback();
  const [people, setPeople] = useState<AdminParticipant[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [results, setResults] = useState<Map<string, AdminResult> | null>(null);
  const [loadingResults, setLoadingResults] = useState(false);
  const drawn = group.status === "drawn";
  const hasResults = drawn && group.game !== "wheel";
  const seenLabel =
    group.game === "colors"
      ? "Já viu a cor"
      : group.game === "onca"
        ? "Já viu a posição"
        : "Já viu quem tirou";
  const share = shareMessages("pt", group.game);

  useEffect(() => {
    let active = true;
    listParticipants(group.id).then(
      (list) => active && setPeople(list),
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
  }, [group.id]);

  async function toggleResults() {
    if (results) return setResults(null);
    setLoadingResults(true);
    try {
      const list = await getGroupResults(group.id);
      setResults(new Map(list.map((item) => [item.id, item])));
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : "Não foi possível carregar os resultados.",
      );
    } finally {
      setLoadingResults(false);
    }
  }

  async function copy(text: string, message: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast(message);
    } catch {
      window.prompt("Copie:", text);
    }
  }

  async function run(id: string, task: () => Promise<void>) {
    setBusy(id);
    try {
      await task();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Algo deu errado.");
    } finally {
      setBusy(null);
    }
  }

  async function handleLink(person: AdminParticipant) {
    const ok = await confirm({
      title: `Gerar novo link para ${person.name}?`,
      message:
        "O link atual de quem participa para de funcionar. O novo funciona uma única vez e depois vira o link pessoal. A mensagem com o link é copiada para você enviar.",
      confirmLabel: "Gerar e copiar",
    });
    if (!ok) return;
    await run(person.id, async () => {
      const token = await resetParticipantLink(person.id);
      setPeople(
        (list) =>
          list?.map((item) =>
            item.id === person.id ? { ...item, claimed: false } : item,
          ) ?? null,
      );
      await copy(
        share.claimLink(group.name, person.name, token, drawn),
        "Mensagem com o link copiada",
      );
    });
  }

  async function handleTransfer(person: AdminParticipant) {
    const ok = await confirm({
      title: `${person.name} passa a organizar?`,
      message:
        "O link do painel atual para de funcionar e um novo é gerado. A mensagem com o novo link é copiada para você enviar a quem vai organizar.",
      confirmLabel: "Transferir",
    });
    if (!ok) return;
    await run(person.id, async () => {
      const token = await transferOrganizer(person.id);
      setPeople(
        (list) =>
          list
            ?.map((item) => ({ ...item, is_organizer: item.id === person.id }))
            .sort((a, b) => Number(b.is_organizer) - Number(a.is_organizer)) ??
          null,
      );
      onChange();
      await copy(
        share.organizerLink(group.name, token),
        "Organização transferida. Link do painel copiado",
      );
    });
  }

  async function handleRemove(person: AdminParticipant) {
    const ok = await confirm({
      title: `Excluir ${person.name}?`,
      message:
        "A pessoa sai do grupo e o link dela deixa de funcionar. Não dá para desfazer.",
      confirmLabel: "Excluir",
      tone: "danger",
    });
    if (!ok) return;
    await run(person.id, async () => {
      await removeParticipant(person.id);
      setPeople(
        (list) => list?.filter((item) => item.id !== person.id) ?? null,
      );
      onChange();
      toast("Participante excluído");
    });
  }

  return (
    <div className="mt-3">
      {hasResults && people && people.length > 0 && (
        <div className="mb-2 flex justify-end">
          <button
            type="button"
            onClick={() => void toggleResults()}
            disabled={loadingResults}
            aria-pressed={results !== null}
            className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-footnote font-semibold text-accent transition hover:bg-accent-soft active:scale-[0.97] disabled:opacity-50 aria-pressed:bg-accent-soft"
          >
            {loadingResults ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden />
            ) : results ? (
              <EyeOff className="size-4" aria-hidden />
            ) : (
              <Eye className="size-4" aria-hidden />
            )}
            {results ? "Esconder" : "Ver resultados"}
          </button>
        </div>
      )}
      <div className="rounded-field bg-bg-secondary p-4">
        <p className="text-footnote font-semibold text-label-secondary">
          Participantes
        </p>
        {drawn && (
          <p className="text-footnote text-label-tertiary">
            Para excluir alguém, desfaça o sorteio.
          </p>
        )}
        {people === null ? (
          failed ? (
            <p className="mt-2 text-footnote text-label-tertiary">
              Não foi possível carregar os participantes.
            </p>
          ) : (
            <div className="flex justify-center py-4">
              <LoaderCircle
                className="size-5 animate-spin text-label-tertiary"
                aria-hidden
              />
            </div>
          )
        ) : people.length === 0 ? (
          <p className="mt-2 text-footnote text-label-tertiary">
            Ninguém no grupo.
          </p>
        ) : (
          <ul className="mt-1">
            {people.map((person) => {
              const working = busy === person.id;
              return (
                <li
                  key={person.id}
                  className="flex items-center gap-2 border-separator/60 py-1.5 not-first:border-t"
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex min-w-0 items-center gap-1.5 text-subhead font-medium">
                      <span className="truncate">{person.name}</span>
                      {person.is_organizer && (
                        <Crown
                          className="size-3.5 shrink-0 text-label-secondary"
                          aria-label="organiza"
                          role="img"
                        />
                      )}
                    </p>
                    <p className="flex flex-wrap gap-x-3 text-footnote text-label-secondary">
                      {!person.is_organizer && (
                        <span className="inline-flex items-center gap-1 whitespace-nowrap">
                          {person.claimed ? (
                            <KeyRound
                              className="size-3.5 text-success"
                              aria-hidden
                            />
                          ) : (
                            <Send className="size-3.5" aria-hidden />
                          )}
                          {person.claimed ? "Link ativo" : "Link não aberto"}
                        </span>
                      )}
                      {hasResults && (
                        <span className="inline-flex items-center gap-1 whitespace-nowrap">
                          {person.revealed ? (
                            <Eye
                              className="size-3.5 text-success"
                              aria-hidden
                            />
                          ) : (
                            <EyeOff className="size-3.5" aria-hidden />
                          )}
                          {person.revealed ? seenLabel : "Ainda não viu"}
                        </span>
                      )}
                    </p>
                    {results && <ResultLine result={results.get(person.id)} />}
                  </div>
                  {working ? (
                    <span className={action}>
                      <LoaderCircle
                        className="size-4 animate-spin"
                        aria-hidden
                      />
                    </span>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleLink(person)}
                        disabled={busy !== null}
                        className={action}
                        aria-label={`Gerar novo link para ${person.name}`}
                        title="Gerar novo link"
                      >
                        <Link2 className="size-4" aria-hidden />
                      </button>
                      {person.is_organizer ? (
                        <span className="size-9 shrink-0" aria-hidden />
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleTransfer(person)}
                          disabled={busy !== null}
                          className={action}
                          aria-label={`Transferir organização para ${person.name}`}
                          title="Tornar organizador"
                        >
                          <Crown className="size-4" aria-hidden />
                        </button>
                      )}
                      {!drawn && person.is_organizer && (
                        <span className="size-9 shrink-0" aria-hidden />
                      )}
                      {!drawn && !person.is_organizer && (
                        <button
                          type="button"
                          onClick={() => void handleRemove(person)}
                          disabled={busy !== null}
                          className={`${action} text-danger hover:bg-danger-soft`}
                          aria-label={`Excluir ${person.name}`}
                          title="Excluir"
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </button>
                      )}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function ResultLine({ result }: { result?: AdminResult }) {
  const text = result?.receiver
    ? `tirou ${result.receiver}`
    : result?.color
      ? `cor ${result.color}`
      : result?.position
        ? `${result.position}º na fila`
        : "sem resultado";
  return (
    <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-footnote font-medium text-label">
      {result?.hex && (
        <span
          className="size-3 shrink-0 rounded-full ring-1 ring-separator"
          style={{ backgroundColor: result.hex }}
          aria-hidden
        />
      )}
      <span className="truncate">{text}</span>
    </p>
  );
}
