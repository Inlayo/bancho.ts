import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { Avatar } from "@/components/Avatar";
import { BeatmapThumb } from "@/components/BeatmapThumb";
import { ScrollingText } from "@/components/ScrollingText";
import { Flag } from "@/components/Flag";
import { ModBadges } from "@/components/ModBadges";
import { ModeSwitcher } from "@/components/ModeSwitcher";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { api } from "@/lib/api/client";
import { replayDownloadUrl } from "@/lib/assets";
import type { ScoreDetail } from "@/lib/api/types";
import {
  formatAccuracy,
  formatNumber,
  formatPerformance,
  formatTimeAgo,
} from "@/lib/format";
import {
  isValidModeId,
  modeName,
  splitModeId,
  toModeId,
  type Submode,
} from "@/lib/gamemodes";
import { TOP_PLAY_MOD_FILTERS } from "@/lib/mods";
import { usePageTitle } from "@/lib/usePageTitle";

export function TopPlaysPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const modeParam = Number(searchParams.get("mode") ?? "0");
  const rxParam = Number(searchParams.get("rx") ?? "0");
  const baseMode =
    Number.isInteger(modeParam) && modeParam >= 0 && modeParam <= 3
      ? modeParam
      : 0;
  const submode: Submode =
    rxParam === 1 ? "relax" : rxParam === 2 ? "autopilot" : "vanilla";
  const requestedModeId = toModeId(baseMode, submode) ?? baseMode;
  const modeId = isValidModeId(requestedModeId) ? requestedModeId : 0;
  const requestedMods = searchParams.get("mods") ?? "any";
  const modsFilter = TOP_PLAY_MOD_FILTERS.some(
    (filter) => filter.value === requestedMods,
  )
    ? requestedMods
    : "any";
  const mods = TOP_PLAY_MOD_FILTERS.find(
    (filter) => filter.value === modsFilter,
  )?.mods ?? null;

  useEffect(() => {
    const { baseMode: canonicalMode, submode: canonicalSubmode } =
      splitModeId(modeId);
    const canonicalRx =
      canonicalSubmode === "relax"
        ? 1
        : canonicalSubmode === "autopilot"
          ? 2
          : 0;

    const hasCanonicalMods =
      modsFilter === "any"
        ? !searchParams.has("mods")
        : searchParams.get("mods") === modsFilter;
    if (
      searchParams.get("mode") === String(canonicalMode) &&
      searchParams.get("rx") === String(canonicalRx) &&
      hasCanonicalMods
    ) {
      return;
    }

    setSearchParams((current) => {
      current.set("mode", String(canonicalMode));
      current.set("rx", String(canonicalRx));
      if (modsFilter === "any") current.delete("mods");
      else current.set("mods", modsFilter);
      return current;
    }, { replace: true });
  }, [modeId, modsFilter, searchParams, setSearchParams]);

  const { data, isPending, error } = useQuery({
    queryKey: ["top-plays", modeId, modsFilter],
    queryFn: async () => {
      const response = await api.fetchTopPlays(modeId, { limit: 10, mods });
      return response.data.filter((score): score is ScoreDetail => !!score);
    },
    staleTime: 60 * 60 * 1000,
    refetchInterval: 60 * 60 * 1000,
  });

  usePageTitle(`${modeName(modeId)} Top Plays`, {
    description: `Browse the top ${modeName(modeId)} scores recently recorded on Inlayo, including players, PP, accuracy, mods, and beatmaps.`,
  });

  function setMode(nextModeId: number) {
    const { baseMode, submode } = splitModeId(nextModeId);
    const rx = submode === "relax" ? 1 : submode === "autopilot" ? 2 : 0;
    setSearchParams((current) => {
      current.set("mode", String(baseMode));
      current.set("rx", String(rx));
      return current;
    });
  }

  function setModsFilter(value: string) {
    setSearchParams((current) => {
      if (value === "any") current.delete("mods");
      else current.set("mods", value);
      return current;
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Top Plays"
        description="Browse standout scores from across the server."
      />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">
            Game mode
          </p>
          <ModeSwitcher modeId={modeId} onChange={setMode} />
        </div>
        <label className="grid min-w-48 gap-1.5">
          <span className="text-xs font-medium text-muted">Mods</span>
          <select
            value={modsFilter}
            onChange={(event) => setModsFilter(event.target.value)}
            aria-label="Filter top plays by mods"
            className="rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm"
          >
            {TOP_PLAY_MOD_FILTERS.map((filter) => (
              <option key={filter.value} value={filter.value}>
                {filter.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {isPending ? (
        <LoadingState label="Loading top plays..." />
      ) : error ? (
        <ErrorState error={error} />
      ) : data.length === 0 ? (
        <EmptyState label="No top plays found for these filters." />
      ) : (
        <div className="space-y-3">
          {data.map((score, index) => (
            <TopPlayRow key={score.id} rank={index + 1} score={score} />
          ))}
        </div>
      )}
    </div>
  );
}

function TopPlayRow({ rank, score }: { rank: number; score: ScoreDetail }) {
  const beatmap = score.beatmap;
  const player = score.player;
  const { baseMode, submode } = splitModeId(score.mode);
  const rx = submode === "relax" ? 1 : submode === "autopilot" ? 2 : 0;

  return (
    <Card padded={false} className="overflow-hidden">
      <div className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/15 text-sm font-bold text-accent">
            #{rank}
          </span>
          <Avatar
            playerId={player.id}
            className="h-11 w-11 rounded-lg border border-line bg-surface-2 object-cover"
          />
          <BeatmapThumb
            setId={beatmap.set_id}
            className="h-16 w-24 shrink-0 rounded-xl border border-line bg-surface-2"
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Flag countryCode={player.country} className="h-4 w-6" />
            <Link
              to={`/u/${player.id}?mode=${baseMode}&rx=${rx}`}
              className="font-semibold text-slate-100 hover:text-accent"
            >
              {player.name}
            </Link>
            {player.clan_tag && (
              <span className="text-xs font-semibold text-accent">
                [{player.clan_tag}]
              </span>
            )}
          </div>

          <Link
            to={`/b/${beatmap.id}?mode=${baseMode}&rx=${rx}`}
            className="mt-1 block min-w-0 font-medium hover:text-accent"
          >
            <ScrollingText
              text={`${beatmap.artist} - ${beatmap.title} [${beatmap.version}]`}
            />
          </Link>

          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
            <ModBadges mods={score.mods} />
            <span>{formatTimeAgo(score.play_time)}</span>
            <span>·</span>
            <span>{formatAccuracy(score.acc)}</span>
            <span>·</span>
            <span>{formatNumber(score.max_combo)}x</span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <div className="sm:text-right">
            <Link
              to={`/score/${score.id}`}
              className="block text-lg font-semibold text-accent hover:text-accent-hover"
            >
              {formatPerformance(score.pp)}
            </Link>
            <p className="text-sm text-muted">{formatNumber(score.score)} score</p>
          </div>
          {score.grade !== "F" && (
            <a
              href={replayDownloadUrl(score.id)}
              download
              aria-label={`Download replay for ${player.name}'s score`}
              title="Download replay"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-2 text-muted transition-colors hover:border-accent/50 hover:bg-surface-3 hover:text-slate-100"
            >
              <DownloadReplayIcon />
            </a>
          )}
        </div>
      </div>
    </Card>
  );
}

function DownloadReplayIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
      aria-hidden
    >
      <path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 20h14" />
    </svg>
  );
}
