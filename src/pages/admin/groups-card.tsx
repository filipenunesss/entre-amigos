import { useEffect, useRef, useState } from "react";
import {
  CalendarCheck,
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  FlaskConical,
  Hourglass,
  LoaderCircle,
  RotateCw,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useFeedback } from "@/hooks/use-feedback";
import {
  deleteGroup,
  gameKeys,
  markAsTest,
  GROUPS_PAGE,
  listAllGroups,
  listGroups,
  type AdminGroup,
  type GameFilter,
  type GroupFilter,
  type GroupSort,
} from "@/lib/admin";
import { formatBudget, links } from "@/lib/format";
import { Segmented, Section } from "./ui";
import {
  number,
  formatDay,
  todayBr,
  daysUntil,
  relativeDays,
  games,
  brDate,
  formatDateTime,
  timeAgo,
} from "./utils";
import { pill } from "@/components/ui/pill";

const filters: { value: GroupFilter; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "open", label: "Abertos" },
  { value: "drawn", label: "Sorteados" },
  { value: "expiring", label: "Expirando" },
];

const sorts: { value: GroupSort; label: string }[] = [
  { value: "recent", label: "Mais recentes" },
  { value: "exchange", label: "Troca mais próxima" },
  { value: "size", label: "Mais participantes" },
  { value: "expiring", label: "Apagam primeiro" },
];

const gameFilters: { value: GameFilter; label: string }[] = [
  { value: "all", label: "Todos" },
  ...gameKeys.map((game) => ({ value: game, label: games[game].short })),
];

type GroupsResult = {
  key: string;
  groups: AdminGroup[];
  total: number;
  error: boolean;
};

function csvCell(value: string | number | null) {
  const raw = value === null ? "" : String(value);
  const text =
    typeof value === "string" && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function GroupsCard({
  onChange,
  refresh,
}: {
  onChange: () => void;
  refresh?: unknown;
}) {
  const { toast, confirm } = useFeedback();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<GroupFilter>("all");
  const [sort, setSort] = useState<GroupSort>("recent");
  const [game, setGame] = useState<GameFilter>("all");
  const [result, setResult] = useState<GroupsResult | null>(null);
  const cache = useRef(new Map<string, GroupsResult>());
  const [loadingMore, setLoadingMore] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const key = `${filter}:${sort}:${game}:${query}`;
  const keyRef = useRef(key);
  useEffect(() => {
    keyRef.current = key;
  });
  const loading = result === null;
  const searching = !loading && (result.key !== key || search.trim() !== query);
  const groups = result?.groups ?? [];
  const total = result?.total ?? 0;

  function store(next: GroupsResult) {
    if (!next.error) cache.current.set(next.key, next);
    setResult(next);
  }

  useEffect(() => {
    let active = true;
    const cached = cache.current.get(key);
    if (cached) setResult(cached);
    listGroups(query, filter, sort, game, 0).then(
      (page) =>
        active &&
        store({ key, groups: page.groups, total: page.total, error: false }),
      () => {
        if (!active) return;
        if (cached) return toast("Não foi possível atualizar os grupos.");
        store({ key, groups: [], total: 0, error: true });
      },
    );
    return () => {
      active = false;
    };
  }, [key, query, filter, sort, game, toast, refresh]);

  async function loadMore() {
    setLoadingMore(true);
    try {
      const requested = key;
      const page = await listGroups(query, filter, sort, game, groups.length);
      if (keyRef.current !== requested) return;
      setResult((current) => {
        if (!current || current.key !== requested) return current;
        const next = {
          ...current,
          groups: [...current.groups, ...page.groups],
          total: page.total,
        };
        cache.current.set(requested, next);
        return next;
      });
    } catch {
      toast("Não foi possível carregar mais grupos.");
    } finally {
      setLoadingMore(false);
    }
  }

  async function exportCsv() {
    setExporting(true);
    try {
      const { groups: all, total: available } = await listAllGroups(
        query,
        filter,
        sort,
        game,
      );
      const header = [
        "Nome",
        "Jogo",
        "Veio da roleta",
        "Organizador",
        "Participantes (nomes)",
        "Código",
        "Situação",
        "Criado em",
        "Sorteado em",
        "Troca",
        "Orçamento (R$)",
        "Participantes",
        "Com lista",
        "Já viram",
        "Com PIN",
        "Cores",
        "Opções da roleta",
        "Giros",
        "Apagado em",
        "Adicionados pelo organizador",
        "Regras de quem não tira quem",
        "Cores sorteadas",
        "Opções difíceis",
        "Opções lendárias",
        "Último resultado visto",
        "Última atividade",
      ];
      const rows = all.map((group) => [
        group.name,
        games[group.game].label,
        group.from_wheel ? "Sim" : "Não",
        group.organizer,
        group.participant_names.join(", "),
        group.invite_code,
        group.game === "wheel"
          ? "Roleta"
          : group.status === "drawn"
            ? "Sorteado"
            : "Aguardando sorteio",
        brDate(group.created_at),
        group.drawn_at ? brDate(group.drawn_at) : null,
        group.event_date,
        group.budget_cents === null
          ? null
          : (group.budget_cents / 100).toFixed(2).replace(".", ","),
        group.participants,
        group.wishlists,
        group.revealed,
        group.pins,
        group.game === "colors" ? group.colors : null,
        group.wheel_options || null,
        group.wheel_spins || null,
        group.expires_on,
        group.added_by_organizer,
        group.game === "wheel" ? null : group.exclusions,
        group.game === "colors" ? group.colors_drawn : null,
        group.game === "wheel" ? group.wheel_hard : null,
        group.game === "wheel" ? group.wheel_legendary : null,
        group.last_reveal_at ? brDate(group.last_reveal_at) : null,
        group.last_activity_at ? brDate(group.last_activity_at) : null,
      ]);
      const csv = [header, ...rows]
        .map((row) => row.map(csvCell).join(";"))
        .join("\n");
      const url = URL.createObjectURL(
        new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8" }),
      );
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `entramigos-grupos-${todayBr()}.csv`;
      anchor.click();
      URL.revokeObjectURL(url);
      toast(
        all.length < available
          ? `${number.format(all.length)} de ${number.format(available)} grupos exportados (limite do arquivo)`
          : `${number.format(all.length)} ${all.length === 1 ? "grupo exportado" : "grupos exportados"}`,
      );
    } catch {
      toast("Não foi possível exportar os grupos.");
    } finally {
      setExporting(false);
    }
  }

  async function handleDelete(group: AdminGroup) {
    const ok = await confirm({
      title: `Excluir "${group.name}"?`,
      message:
        "O grupo, os participantes e o sorteio são apagados para sempre, e os links deixam de funcionar. Os totais do painel continuam contando; se for um teste, use “É teste” antes.",
      confirmLabel: "Excluir grupo",
      tone: "danger",
    });
    if (!ok) return;
    setDeleting(group.id);
    try {
      await deleteGroup(group.id);
      cache.current.clear();
      setResult(
        (current) =>
          current && {
            ...current,
            groups: current.groups.filter((item) => item.id !== group.id),
            total: current.total - 1,
          },
      );
      toast("Grupo excluído");
      onChange();
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : "Não foi possível excluir o grupo.",
      );
    } finally {
      setDeleting(null);
    }
  }

  async function handleMarkTest(group: AdminGroup) {
    const ok = await confirm({
      title: `"${group.name}" é um teste?`,
      message:
        "O grupo sai da lista e de todos os números do painel. Ele continua funcionando para quem tem o link.",
      confirmLabel: "É teste",
    });
    if (!ok) return;
    setDeleting(group.id);
    try {
      await markAsTest(group.id);
      cache.current.clear();
      setResult(
        (current) =>
          current && {
            ...current,
            groups: current.groups.filter((item) => item.id !== group.id),
            total: current.total - 1,
          },
      );
      toast("Grupo marcado como teste");
      onChange();
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : "Não foi possível marcar o grupo como teste.",
      );
    } finally {
      setDeleting(null);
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

  return (
    <Section
      id="grupos"
      title="Grupos"
      description="Jogo, nome, código, organizador e participantes de cada grupo. Listas de desejos, cores sorteadas e opções da roleta não aparecem aqui."
      action={
        <button
          type="button"
          onClick={() => void exportCsv()}
          disabled={exporting || loading || total === 0}
          className={`shrink-0 ${pill}`}
        >
          {exporting ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden />
          ) : (
            <Download className="size-4" aria-hidden />
          )}
          <span className="max-sm:sr-only">Exportar</span>
        </button>
      }
    >
      <div className="flex flex-col gap-3">
        <label className="relative">
          <span className="sr-only">
            Buscar por grupo, organizador ou código
          </span>
          {searching ? (
            <LoaderCircle
              className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 animate-spin text-accent"
              aria-hidden
            />
          ) : (
            <Search
              className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-label-tertiary"
              aria-hidden
            />
          )}
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Grupo ou organizador"
            className="w-full rounded-field border border-transparent bg-field py-3 pr-4 pl-11 text-body shadow-soft placeholder:text-placeholder focus:border-accent focus:ring-4 focus:ring-accent-soft focus:outline-none"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            label="Jogo"
            options={gameFilters}
            value={game}
            onChange={(value) => setGame(value as GameFilter)}
            stretch
          />
          <Segmented
            label="Situação"
            options={filters}
            value={filter}
            onChange={(value) => setFilter(value as GroupFilter)}
            stretch
          />
          <label className="relative sm:ml-auto">
            <span className="sr-only">Ordenar</span>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as GroupSort)}
              className="min-h-10 appearance-none rounded-full bg-fill-strong/70 py-2 pr-9 pl-3.5 text-subhead font-medium text-label focus:ring-4 focus:ring-accent-soft focus:outline-none"
            >
              {sorts.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-label-secondary"
              aria-hidden
            />
          </label>
        </div>
      </div>

      <div className="mt-5" aria-busy={loading || searching}>
        {loading ? (
          <div className="flex justify-center py-10">
            <LoaderCircle
              className="size-6 animate-spin text-label-tertiary"
              aria-hidden
            />
          </div>
        ) : (
          <>
            <p
              className="mb-2 flex min-h-5 items-center gap-1.5 px-1 text-footnote text-label-tertiary"
              aria-live="polite"
            >
              {searching ? (
                <>
                  <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
                  Buscando…
                </>
              ) : result.error ? (
                "Não foi possível carregar os grupos."
              ) : (
                `${number.format(total)} ${total === 1 ? "grupo" : "grupos"}`
              )}
            </p>
            <div
              className={`transition-opacity duration-200 ease-standard ${searching ? "pointer-events-none opacity-50" : ""}`}
            >
              {groups.length === 0 ? (
                !result.error && (
                  <p className="rounded-field bg-field py-8 text-center text-subhead text-label-secondary shadow-soft">
                    Nenhum grupo encontrado.
                  </p>
                )
              ) : (
                <ul className="overflow-hidden rounded-field bg-field shadow-soft">
                  {groups.map((group) => (
                    <GroupRow
                      key={group.id}
                      group={group}
                      open={expanded.has(group.id)}
                      deleting={deleting === group.id}
                      onToggle={() =>
                        setExpanded((current) => {
                          const next = new Set(current);
                          if (!next.delete(group.id)) next.add(group.id);
                          return next;
                        })
                      }
                      onCopyCode={() =>
                        void copy(group.invite_code, "Código copiado")
                      }
                      onCopyLink={() =>
                        void copy(
                          links.invite(group.invite_code),
                          "Link do convite copiado",
                        )
                      }
                      onDelete={() => void handleDelete(group)}
                      onMarkTest={() => void handleMarkTest(group)}
                    />
                  ))}
                </ul>
              )}
              {groups.length < total && (
                <Button
                  variant="ghost"
                  block
                  onClick={() => void loadMore()}
                  loading={loadingMore}
                  className="mt-3"
                >
                  Carregar mais {Math.min(GROUPS_PAGE, total - groups.length)}
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </Section>
  );
}

interface GroupRowProps {
  group: AdminGroup;
  open: boolean;
  deleting: boolean;
  onToggle: () => void;
  onCopyCode: () => void;
  onCopyLink: () => void;
  onDelete: () => void;
  onMarkTest: () => void;
}

function GroupRow({
  group,
  open,
  deleting,
  onToggle,
  onCopyCode,
  onCopyLink,
  onDelete,
  onMarkTest,
}: GroupRowProps) {
  const drawn = group.status === "drawn";
  const wheel = group.game === "wheel";
  const secret = group.game === "secret";
  const expiresSoon = daysUntil(group.expires_on) <= 14;
  const detailId = `group-${group.id}`;
  const chip =
    "inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-footnote font-semibold transition active:scale-[0.97]";

  const fullDate = (iso: string) =>
    formatDay(
      iso,
      iso.slice(0, 4) === todayBr().slice(0, 4)
        ? { day: "numeric", month: "short" }
        : { day: "numeric", month: "short", year: "numeric" },
    );

  const pct = (part: number, whole: number) =>
    whole ? ` · ${Math.round((part / whole) * 100)}%` : "";
  const people = group.participants;
  const joinedByInvite = Math.max(
    0,
    people - group.added_by_organizer - (group.organizer ? 1 : 0),
  );
  const stamp = (iso: string) => `${formatDateTime(iso)}`;
  const spinResult =
    group.last_spin_game === "custom"
      ? "opção própria"
      : group.last_spin_game
        ? games[group.last_spin_game].label
        : null;
  const rarity =
    group.last_spin_rarity === "legendary"
      ? " · 💎 lendária"
      : group.last_spin_rarity === "hard"
        ? " · 🔥 difícil"
        : "";

  type Row = {
    label: string;
    value: string;
    hint?: string;
    tone?: "success" | "danger";
  };
  const sections: { title: string; rows: Row[] }[] = [
    {
      title: "Grupo",
      rows: [
        {
          label: "Jogo",
          value: games[group.game].label,
          hint: group.from_wheel ? "veio da roleta" : undefined,
        },
        { label: "Organizador", value: group.organizer ?? "—" },
        {
          label: "Pessoas",
          value: number.format(people),
          hint:
            people > 1
              ? `${joinedByInvite} pelo convite · ${group.added_by_organizer} ${group.added_by_organizer === 1 ? "adicionada" : "adicionadas"}`
              : undefined,
        },
        {
          label: "Última atividade",
          value: group.last_activity_at ? timeAgo(group.last_activity_at) : "—",
        },
        { label: "Observações", value: group.has_notes ? "Tem" : "Não tem" },
        {
          label: "Com PIN",
          value: `${group.pins} de ${people}`,
          hint: pct(group.pins, people).replace(" · ", "") || undefined,
        },
      ],
    },
    secret
      ? {
          title: "Amigo secreto",
          rows: [
            {
              label: "Orçamento",
              value: formatBudget(group.budget_cents) ?? "Livre",
            },
            {
              label: "Listas de desejos",
              value: `${group.wishlists} de ${people}`,
              hint:
                pct(group.wishlists, people).replace(" · ", "") || undefined,
            },
            {
              label: "Restrições",
              value: group.exclusions
                ? number.format(group.exclusions)
                : "Nenhuma",
              hint: group.exclusions ? "quem não tira quem" : undefined,
            },
            {
              label: "Situação",
              value: drawn ? "Sorteado" : "Aguardando sorteio",
              tone: drawn ? "success" : undefined,
            },
            ...(drawn
              ? [
                  {
                    label: "Já viram",
                    value: `${group.revealed} de ${people}`,
                    hint:
                      pct(group.revealed, people).replace(" · ", "") ||
                      undefined,
                  },
                ]
              : []),
          ],
        }
      : group.game === "onca"
        ? {
            title: "Amigo da onça",
            rows: [
              {
                label: "Valor do presente",
                value: formatBudget(group.budget_cents) ?? "Livre",
              },
              {
                label: "Situação",
                value: drawn ? "Fila sorteada" : "Aguardando sorteio",
                tone: drawn ? ("success" as const) : undefined,
              },
              ...(drawn
                ? [
                    {
                      label: "Já viram a posição",
                      value: `${group.revealed} de ${people}`,
                      hint:
                        pct(group.revealed, people).replace(" · ", "") ||
                        undefined,
                    },
                  ]
                : []),
            ],
          }
        : group.game === "colors"
          ? {
              title: "Amigo das cores",
              rows: [
                {
                  label: "Valor por presente",
                  value: formatBudget(group.budget_cents) ?? "Livre",
                },
                {
                  label: "Cores na paleta",
                  value: number.format(group.colors),
                },
                ...(drawn
                  ? [
                      {
                        label: "Cores sorteadas",
                        value: `${group.colors_drawn} diferentes`,
                        hint: `para ${people} pessoas`,
                      },
                    ]
                  : []),
                ...(group.exclusions
                  ? [
                      {
                        label: "Restrições",
                        value: number.format(group.exclusions),
                        hint: "quem não tira quem",
                      },
                    ]
                  : []),
                {
                  label: "Situação",
                  value: drawn ? "Sorteado" : "Aguardando sorteio",
                  tone: drawn ? ("success" as const) : undefined,
                },
                ...(drawn
                  ? [
                      {
                        label: "Já viram a cor",
                        value: `${group.revealed} de ${people}`,
                        hint:
                          pct(group.revealed, people).replace(" · ", "") ||
                          undefined,
                      },
                    ]
                  : []),
              ],
            }
          : {
              title: "Roleta",
              rows: [
                {
                  label: "Opções",
                  value: number.format(group.wheel_options),
                  hint: group.wheel_app_games
                    ? `${group.wheel_app_games} jogos do entramigos`
                    : undefined,
                },
                {
                  label: "Níveis de chance",
                  value:
                    group.wheel_hard || group.wheel_legendary
                      ? `🔥 ${group.wheel_hard} · 💎 ${group.wheel_legendary}`
                      : "Todas normais",
                },
                {
                  label: "Giros",
                  value: group.wheel_spins
                    ? number.format(group.wheel_spins)
                    : "Ainda não girou",
                },
                ...(group.last_spin_at
                  ? [
                      {
                        label: "Último giro",
                        value: timeAgo(group.last_spin_at),
                        hint: spinResult
                          ? `caiu em ${spinResult}${rarity}`
                          : undefined,
                      },
                    ]
                  : []),
              ],
            },
    {
      title: "Datas",
      rows: [
        { label: "Criado", value: stamp(group.created_at) },
        ...(wheel
          ? []
          : [
              {
                label: "Sorteado",
                value: group.drawn_at ? stamp(group.drawn_at) : "—",
              },
            ]),
        ...(!wheel && group.last_reveal_at
          ? [{ label: "Último visto", value: stamp(group.last_reveal_at) }]
          : []),
        ...(wheel
          ? []
          : [
              {
                label: "Troca",
                value: group.event_date
                  ? fullDate(group.event_date)
                  : "Sem data",
                hint: group.event_date
                  ? relativeDays(group.event_date)
                  : undefined,
              },
            ]),
        {
          label: "Apaga em",
          value: fullDate(group.expires_on),
          hint: relativeDays(group.expires_on),
          tone: expiresSoon ? "danger" : undefined,
        },
      ],
    },
  ];

  return (
    <li className="border-separator/60 not-first:border-t">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={detailId}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-fill/60"
      >
        <Avatar name={group.name} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-headline font-semibold">
            {group.name}
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-footnote text-label-secondary">
            {group.organizer && (
              <span className="max-w-40 truncate">por {group.organizer}</span>
            )}
            <span className="font-mono tracking-wide">{group.invite_code}</span>
            <span className="inline-flex items-center gap-1">
              <Users className="size-3.5" aria-hidden />
              {group.participants}
            </span>
            {wheel ? (
              <span className="inline-flex items-center gap-1">
                <RotateCw className="size-3.5" aria-hidden />
                {group.wheel_spins
                  ? `${number.format(group.wheel_spins)} ${group.wheel_spins === 1 ? "giro" : "giros"}`
                  : "Ainda não girou"}
              </span>
            ) : (
              <span
                className={`inline-flex items-center gap-1 ${drawn ? "text-success" : ""}`}
              >
                {drawn ? (
                  <Check className="size-3.5" aria-hidden />
                ) : (
                  <CalendarCheck className="size-3.5" aria-hidden />
                )}
                {drawn
                  ? `Sorteado · ${group.revealed}/${group.participants} viram`
                  : "Aguardando sorteio"}
              </span>
            )}
            {expiresSoon && (
              <span className="inline-flex items-center gap-1 text-danger">
                <Hourglass className="size-3.5" aria-hidden />
                apaga {relativeDays(group.expires_on)}
              </span>
            )}
          </span>
        </span>
        <ChevronDown
          className={`size-5 shrink-0 text-label-tertiary transition-transform duration-300 ease-standard ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>

      {open && (
        <div id={detailId} className="animate-toast-in px-4 pb-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {sections.map((section) => (
              <section
                key={section.title}
                className="rounded-field bg-bg-secondary px-4 py-3"
              >
                <h3 className="text-footnote font-semibold text-label-secondary">
                  {section.title}
                </h3>
                <dl className="mt-1">
                  {section.rows.map(({ label, value, hint, tone }) => (
                    <div
                      key={label}
                      className="flex items-baseline justify-between gap-3 border-separator/60 py-2 not-first:border-t"
                    >
                      <dt className="shrink-0 text-subhead text-label-secondary">
                        {label}
                      </dt>
                      <dd className="min-w-0 text-right">
                        <span
                          className={`block text-subhead font-semibold tabular-nums ${tone === "success" ? "text-success" : tone === "danger" ? "text-danger" : ""}`}
                        >
                          {value}
                        </span>
                        {hint && (
                          <span className="block text-footnote text-label-tertiary">
                            {hint}
                          </span>
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>
          {group.participant_names.length > 0 && (
            <div className="mt-3 rounded-field bg-bg-secondary p-4">
              <p className="text-footnote font-semibold text-label-secondary">
                Participantes
              </p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {group.participant_names.map((name, index) => (
                  <li
                    key={`${name}-${index}`}
                    className="max-w-full truncate rounded-full bg-field px-2.5 py-1 text-footnote font-medium shadow-soft"
                  >
                    {name}
                    {index === 0 && group.organizer === name && (
                      <span className="font-normal text-label-secondary">
                        {" "}
                        · organizador
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onCopyCode}
              className={`${chip} bg-accent-soft text-accent hover:bg-accent/15`}
            >
              <Copy className="size-4" aria-hidden />
              Copiar código
            </button>
            <button
              type="button"
              onClick={onCopyLink}
              className={`${chip} bg-accent-soft text-accent hover:bg-accent/15`}
            >
              <Copy className="size-4" aria-hidden />
              Copiar convite
            </button>
            {!drawn && (
              <a
                href={links.invite(group.invite_code)}
                target="_blank"
                rel="noreferrer"
                className={`${chip} bg-accent-soft text-accent hover:bg-accent/15`}
              >
                <ExternalLink className="size-4" aria-hidden />
                Abrir convite
              </a>
            )}
            <button
              type="button"
              onClick={onMarkTest}
              disabled={deleting}
              className={`${chip} bg-fill text-label-secondary hover:bg-fill-strong disabled:opacity-50 sm:ml-auto`}
            >
              <FlaskConical className="size-4" aria-hidden />É teste
            </button>
            <button
              type="button"
              onClick={onDelete}
              disabled={deleting}
              className={`${chip} bg-danger-soft text-danger hover:brightness-95 disabled:opacity-50`}
            >
              {deleting ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden />
              ) : (
                <Trash2 className="size-4" aria-hidden />
              )}
              Excluir
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
