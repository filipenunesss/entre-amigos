import { useEffect, useRef, useState } from "react";
import {
  Check,
  Crown,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  LoaderCircle,
  Send,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { useFeedback } from "@/hooks/use-feedback";
import {
  getGroupResults,
  getParticipantLink,
  listParticipants,
  removeParticipant,
  transferOrganizer,
  type AdminGroup,
  type AdminParticipant,
  type AdminResult,
} from "@/lib/admin";
import { links } from "@/lib/format";

const action =
  "inline-flex size-9 shrink-0 items-center justify-center rounded-full transition duration-150 ease-out active:scale-[0.96]";

type Action = "link" | "transfer" | "remove";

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
  const [busy, setBusy] = useState<ReadonlySet<string>>(() => new Set());
  const running = useRef(new Set<string>());
  const [copied, setCopied] = useState<string | null>(null);
  const copiedTimer = useRef(0);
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

  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);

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

  async function copyLink(request: Promise<string>, message: string) {
    try {
      // O Safari só libera a cópia se ela começar no toque, antes da resposta do banco.
      if (typeof ClipboardItem === "undefined") {
        await navigator.clipboard.writeText(await request);
      } else {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/plain": request.then(
              (link) => new Blob([link], { type: "text/plain" }),
            ),
          }),
        ]);
      }
      toast(message);
      return true;
    } catch {
      window.prompt("Copie o link:", await request);
      return false;
    }
  }

  async function run(
    person: AdminParticipant,
    action: Action,
    task: () => Promise<void>,
  ) {
    const key = `${action}:${person.id}`;
    if (running.current.has(key)) return;
    running.current.add(key);
    setBusy(new Set(running.current));
    try {
      await task();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Algo deu errado.");
    } finally {
      running.current.delete(key);
      setBusy(new Set(running.current));
    }
  }

  async function handleLink(person: AdminParticipant) {
    await run(person, "link", async () => {
      const request = getParticipantLink(person.id).then(({ kind, token }) =>
        kind === "claim" ? links.claim(token) : links.participant(token),
      );
      if (!(await copyLink(request, "Link copiado"))) return;
      setCopied(person.id);
      window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => setCopied(null), 2000);
    });
  }

  async function handleTransfer(person: AdminParticipant) {
    const ok = await confirm({
      title: `${person.name} passa a organizar?`,
      message:
        "O link do painel atual para de funcionar e um novo é gerado. O novo link é copiado para você enviar a quem vai organizar.",
      confirmLabel: "Transferir",
    });
    if (!ok) return;
    await run(person, "transfer", async () => {
      const token = await transferOrganizer(person.id);
      setPeople(
        (list) =>
          list
            ?.map((item) => ({ ...item, is_organizer: item.id === person.id }))
            .sort((a, b) => Number(b.is_organizer) - Number(a.is_organizer)) ??
          null,
      );
      onChange();
      await copyLink(
        Promise.resolve(links.organizer(token)),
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
    await run(person, "remove", async () => {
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
        <div className="mb-2">
          <button
            type="button"
            onClick={() => void toggleResults()}
            disabled={loadingResults}
            aria-pressed={results !== null}
            className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full bg-accent-soft px-3 text-footnote font-semibold text-accent transition hover:bg-accent/15 active:scale-[0.97] disabled:opacity-50"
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
              return (
                <li
                  key={person.id}
                  className="flex items-center gap-2 border-separator/60 py-1.5 not-first:border-t"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-subhead font-medium wrap-anywhere">
                      {person.name}
                      {person.is_organizer && (
                        <Crown
                          className="ml-1.5 inline size-3.5 -translate-y-px align-middle text-label-secondary"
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
                  <div className="flex shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleLink(person)}
                      aria-busy={busy.has(`link:${person.id}`)}
                      className={`${action} text-label-secondary hover:bg-fill-strong`}
                      aria-label={`Copiar link de ${person.name}`}
                      title="Copiar link"
                    >
                      <ActionIcon
                        icon={Link2}
                        busy={busy.has(`link:${person.id}`)}
                        done={copied === person.id}
                      />
                    </button>
                    {person.is_organizer ? (
                      <span className="size-9 shrink-0" aria-hidden />
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleTransfer(person)}
                        aria-busy={busy.has(`transfer:${person.id}`)}
                        className={`${action} text-label-secondary hover:bg-fill-strong`}
                        aria-label={`Transferir organização para ${person.name}`}
                        title="Tornar organizador"
                      >
                        <ActionIcon
                          icon={Crown}
                          busy={busy.has(`transfer:${person.id}`)}
                        />
                      </button>
                    )}
                    {!drawn && person.is_organizer && (
                      <span className="size-9 shrink-0" aria-hidden />
                    )}
                    {!drawn && !person.is_organizer && (
                      <button
                        type="button"
                        onClick={() => void handleRemove(person)}
                        aria-busy={busy.has(`remove:${person.id}`)}
                        className={`${action} text-danger hover:bg-danger-soft`}
                        aria-label={`Excluir ${person.name}`}
                        title="Excluir"
                      >
                        <ActionIcon
                          icon={Trash2}
                          busy={busy.has(`remove:${person.id}`)}
                        />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function ActionIcon({
  icon: Icon,
  busy,
  done = false,
}: {
  icon: LucideIcon;
  busy: boolean;
  done?: boolean;
}) {
  if (busy) return <LoaderCircle className="size-4 animate-spin" aria-hidden />;
  if (done) return <Check className="size-4 text-success" aria-hidden />;
  return <Icon className="size-4" aria-hidden />;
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
    <p className="mt-0.5 flex min-w-0 items-start gap-1.5 text-footnote font-medium text-label">
      {result?.hex && (
        <span
          className="mt-0.5 size-3 shrink-0 rounded-full ring-1 ring-separator"
          style={{ backgroundColor: result.hex }}
          aria-hidden
        />
      )}
      <span className="min-w-0 wrap-anywhere">{text}</span>
    </p>
  );
}
