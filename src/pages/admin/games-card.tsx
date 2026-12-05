import { Emoji } from "@/components/ui/emoji";
import type { GameStats } from "@/lib/admin";
import { Delta, Section, Stat, StatGrid } from "./ui";
import { decimal, formatDay, games, number, percentOf } from "./utils";

export function GamesCard({
  stats,
  days,
  since,
}: {
  stats: GameStats[];
  days: number;
  since: string | null;
}) {
  const created = stats.reduce(
    (sum, game) => sum + game.period.groups_created,
    0,
  );

  return (
    <Section
      title="Jogos"
      description={`Últimos ${days} dias, comparado aos ${days} anteriores.${since ? ` Separação por jogo desde ${formatDay(since, { day: "numeric", month: "short" }).replace(/\.$/, "")}.` : ""}`}
    >
      {created > 0 && (
        <div className="mb-6">
          <div
            className="flex h-2 gap-0.5 overflow-hidden rounded-full"
            role="img"
            aria-label={stats
              .map(
                (g) =>
                  `${games[g.game].label}: ${percentOf(g.period.groups_created, created)}%`,
              )
              .join(", ")}
          >
            {stats.map((game) =>
              game.period.groups_created ? (
                <div
                  key={game.game}
                  className="h-full first:rounded-l-full last:rounded-r-full"
                  style={{
                    width: `${(game.period.groups_created / created) * 100}%`,
                    background: games[game.game].color,
                  }}
                />
              ) : null,
            )}
          </div>
          <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-footnote text-label-secondary tabular-nums">
            {stats.map((game) => (
              <li key={game.game} className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden
                  className="size-2 rounded-full"
                  style={{ background: games[game.game].color }}
                />
                {games[game.game].short}
                <span className="font-semibold text-label">
                  {percentOf(game.period.groups_created, created)}%
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-4 xl:gap-0 xl:divide-x xl:divide-separator/60">
        {stats.map((game, index) => {
          const meta = games[game.game];
          const wheel = game.game === "wheel";
          return (
            <article
              key={game.game}
              className={`min-w-0 xl:px-6 xl:first:pl-0 xl:last:pr-0 ${index > 0 ? "border-t border-separator/60 pt-6 xl:border-t-0 xl:pt-0" : ""}`}
            >
              <h3 className="flex items-center gap-2 text-subhead font-semibold">
                <Emoji name={meta.emoji} className="text-[1.15rem]" />
                {meta.label}
              </h3>
              <div className="mt-3 flex items-end gap-3">
                <p className="font-display text-large-title leading-none font-semibold tracking-tight tabular-nums">
                  {number.format(game.period.groups_created)}
                </p>
                <p className="pb-0.5 text-footnote text-label-secondary">
                  grupos
                </p>
                <p className="ml-auto pb-0.5">
                  <Delta
                    current={game.period.groups_created}
                    previous={game.previous.groups_created}
                  />
                </p>
              </div>
              <div className="mt-5">
                <StatGrid>
                  <Stat
                    label="Pessoas"
                    value={number.format(game.period.participants_joined)}
                  />
                  {wheel ? (
                    <>
                      <Stat
                        label="Giros"
                        value={number.format(game.period.spins)}
                      />
                      <Stat
                        label="Lendárias"
                        value={number.format(game.period.legendary_hits)}
                        hint={`${number.format(game.period.hard_hits)} difíceis`}
                      />
                    </>
                  ) : (
                    <>
                      <Stat
                        label="Sorteios"
                        value={number.format(game.period.draws)}
                      />
                      <Stat
                        label="Resultados vistos"
                        value={number.format(game.period.reveals)}
                      />
                    </>
                  )}
                  <Stat
                    label="Ativos agora"
                    value={number.format(game.active.groups)}
                    hint={`${decimal.format(game.active.avg_group_size)} pessoas por grupo`}
                  />
                  {!wheel && (
                    <Stat
                      label="Já viram"
                      value={`${percentOf(game.active.revealed, game.active.drawn_participants)}%`}
                      hint="nos grupos ativos"
                    />
                  )}
                  {!wheel && (
                    <Stat
                      label="Vieram da roleta"
                      value={number.format(game.period.from_wheel)}
                    />
                  )}
                </StatGrid>
              </div>
              <p className="mt-5 text-footnote text-label-tertiary">
                {number.format(game.total.groups_created)} grupos desde o início
              </p>
            </article>
          );
        })}
      </div>
    </Section>
  );
}
