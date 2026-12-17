import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";

import { Avatar } from "@/components/Avatar";
import { BeatmapThumb } from "@/components/BeatmapThumb";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { GradeBadge } from "@/components/GradeBadge";
import { ModBadges } from "@/components/ModBadges";
import { PillTabs } from "@/components/ui/PillTabs";
import { api, type AdminTopPlayPeriod } from "@/lib/api/client";
import type {
  AdminMap,
  AdminUser,
  Clan,
  Player,
  PlayerScore,
  ScoreDetail,
} from "@/lib/api/types";
import { useAuth } from "@/lib/auth";
import { replayDownloadUrl } from "@/lib/assets";
import { TOP_PLAY_MOD_FILTERS } from "@/lib/mods";
import {
  formatDate,
  formatAccuracy,
  formatNumber,
  formatTimeAgo,
} from "@/lib/format";
import { splitModeId } from "@/lib/gamemodes";
import { usePageTitle } from "@/lib/usePageTitle";

const ADMINISTRATOR = 1 << 13;
const DEVELOPER = 1 << 14;
const UNRESTRICTED = 1;

const ROLE_OPTIONS = [
  { label: "Whitelisted", bit: 1 << 2 },
  { label: "Supporter", bit: 1 << 4 },
  { label: "Premium", bit: 1 << 5 },
  { label: "Alumni", bit: 1 << 7 },
  { label: "Tournament manager", bit: 1 << 10 },
  { label: "Nominator", bit: 1 << 11 },
  { label: "Moderator", bit: 1 << 12, staff: true },
  { label: "Administrator", bit: ADMINISTRATOR, staff: true },
  { label: "Developer", bit: DEVELOPER, staff: true },
];

const MODE_OPTIONS = [
  { id: 0, label: "osu!standard" },
  { id: 1, label: "osu!taiko" },
  { id: 2, label: "osu!catch" },
  { id: 3, label: "osu!mania" },
  { id: 4, label: "rx!standard" },
  { id: 5, label: "rx!taiko" },
  { id: 6, label: "rx!catch" },
  { id: 8, label: "ap!standard" },
];

const MAP_STATUSES = [
  { id: 0, label: "Pending / Unranked" },
  { id: 2, label: "Ranked" },
  { id: 3, label: "Approved" },
  { id: 4, label: "Qualified" },
  { id: 5, label: "Loved" },
];

const ADMIN_SECTIONS = [
  { id: "admin-overview", label: "Overview", group: "Server" },
  { id: "admin-players", label: "Players", group: "Community" },
  { id: "player-management", label: "Management", group: "Community" },
  { id: "admin-recent-plays", label: "Recent plays", group: "Activity" },
  { id: "admin-top-plays", label: "Top plays", group: "Activity" },
  { id: "admin-clans", label: "Clans", group: "Community" },
  { id: "admin-beatmaps", label: "Beatmap status", group: "Content" },
];

export function AdminPage() {
  usePageTitle("Administration", {
    description:
      "Manage Inlayo server activity, player accounts, moderation, clans, and beatmap status.",
  });
  const { player, isLoading } = useAuth();
  const queryClient = useQueryClient();
  const [userSearch, setUserSearch] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [playerListMode, setPlayerListMode] = useState<"online" | "offline">(
    "online",
  );
  const [topPlaysMode, setTopPlaysMode] = useState(0);
  const [topPlaysModsFilter, setTopPlaysModsFilter] = useState("any");
  const [topPlaysPeriod, setTopPlaysPeriod] =
    useState<AdminTopPlayPeriod>("1d");
  const [recentPlaysPeriod, setRecentPlaysPeriod] =
    useState<AdminTopPlayPeriod>("1d");
  const [selectedClanId, setSelectedClanId] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [wipeMode, setWipeMode] = useState("all");
  const [mapIdInput, setMapIdInput] = useState("");
  const [selectedMapId, setSelectedMapId] = useState<number | null>(null);
  const [mapStatus, setMapStatus] = useState<number | null>(null);
  const [mapScope, setMapScope] = useState<"map" | "set">("map");
  const [serverAlertDraft, setServerAlertDraft] = useState("");
  const [userAlertDraft, setUserAlertDraft] = useState("");
  const [activeSection, setActiveSection] = useState("admin-overview");

  const isAdmin =
    player !== null &&
    (player.priv & ADMINISTRATOR) !== 0;

  const userSearchQuery = useQuery({
    queryKey: ["admin-users", userSearch.trim()],
    queryFn: () => api.searchAdminUsers(userSearch.trim()).then((result) => result.data),
    enabled:
      (userSearch.trim().length >= 2 || /^\d+$/.test(userSearch.trim())) &&
      isAdmin,
  });

  const serverStatsQuery = useQuery({
    queryKey: ["server-stats"],
    queryFn: () => api.fetchServerStats(),
    select: (result) => result.data,
    enabled: isAdmin,
    refetchInterval: 60_000,
  });

  const topPlaysQuery = useQuery({
    queryKey: [
      "admin-server-top-plays",
      topPlaysMode,
      topPlaysPeriod,
      topPlaysModsFilter,
    ],
    queryFn: () =>
      api
        .fetchAdminTopPlays(
          topPlaysMode,
          topPlaysPeriod,
          10,
          TOP_PLAY_MOD_FILTERS.find(
            (filter) => filter.value === topPlaysModsFilter,
          )?.mods,
        )
        .then((result) => result.data),
    enabled: isAdmin,
    staleTime: 60_000,
  });

  const recentPlaysQuery = useQuery({
    queryKey: ["admin-recent-plays", recentPlaysPeriod],
    queryFn: () =>
      api.fetchAdminRecentPlays(recentPlaysPeriod, 20).then((result) => result.data),
    enabled: isAdmin,
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  const onlinePlayersQuery = useQuery({
    queryKey: ["admin-online-players"],
    queryFn: async () => {
      const players: Player[] = [];
      let page = 1;
      while (true) {
        const result = await api.fetchPlayers({
          online: true,
          page,
          pageSize: 100,
        });
        players.push(...result.data);
        if (result.data.length < 100) return players;
        page += 1;
      }
    },
    enabled: isAdmin,
    refetchInterval: 60_000,
  });

  const offlinePlayersQuery = useInfiniteQuery({
    queryKey: ["admin-offline-players"],
    queryFn: ({ pageParam }) =>
      api.fetchAdminUsers({
        page: pageParam,
        pageSize: 100,
        includeHidden: true,
      }).then((result) => result.data),
    initialPageParam: 1,
    getNextPageParam: (lastPage, _allPages, lastPageParam) =>
      lastPage.length === 100 ? lastPageParam + 1 : undefined,
    maxPages: 10,
    enabled: isAdmin && playerListMode === "offline",
    staleTime: 60_000,
  });

  const clansQuery = useQuery({
    queryKey: ["admin-clans"],
    queryFn: async () => {
      const clans: Clan[] = [];
      let page = 1;
      while (true) {
        const result = await api.fetchClans({ page, pageSize: 100 });
        clans.push(...result.data);
        if (result.data.length < 100) return clans;
        page += 1;
      }
    },
    enabled: isAdmin,
    staleTime: 5 * 60_000,
  });

  const selectedClanQuery = useQuery({
    queryKey: ["admin-clan", selectedClanId],
    queryFn: () => api.fetchClan(selectedClanId!).then((result) => result.data),
    enabled: selectedClanId !== null && isAdmin,
  });

  const clanMembersQuery = useQuery({
    queryKey: ["admin-clan-members", selectedClanId],
    queryFn: () =>
      api.fetchClanMembers(selectedClanId!).then((result) => result.data),
    enabled: selectedClanId !== null && isAdmin,
  });

  const userQuery = useQuery({
    queryKey: ["admin-user", selectedUserId],
    queryFn: () => api.fetchAdminUser(selectedUserId!).then((result) => result.data),
    enabled: selectedUserId !== null && isAdmin,
  });

  const mapQuery = useQuery({
    queryKey: ["admin-map", selectedMapId],
    queryFn: () => api.fetchAdminMap(selectedMapId!).then((result) => result.data),
    enabled: selectedMapId !== null && isAdmin,
  });

  useEffect(() => {
    if (selectedUserId === null) return;
    document.getElementById("player-management")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }, [selectedUserId]);

  const userMutation = useMutation({
    mutationFn: (operation: Promise<unknown>) => operation,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-user", selectedUserId] }),
        queryClient.invalidateQueries({ queryKey: ["admin-users"] }),
        queryClient.invalidateQueries({
          queryKey: ["admin-player-scores", selectedUserId],
        }),
      ]);
    },
  });

  const serverAlertMutation = useMutation({
    mutationFn: (message: string) => api.sendAdminAlert(message),
    onSuccess: () => setServerAlertDraft(""),
  });

  const userAlertMutation = useMutation({
    mutationFn: ({ userId, message }: { userId: number; message: string }) =>
      api.sendAdminUserAlert(userId, message),
    onSuccess: () => setUserAlertDraft(""),
  });

  const passwordResetMutation = useMutation({
    mutationFn: (userId: number) => api.sendAdminPasswordReset(userId),
  });

  const supporterMutation = useMutation({
    mutationFn: ({ userId, durationDays }: { userId: number; durationDays: number }) =>
      api.grantAdminUserSupporter(userId, durationDays),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-user", selectedUserId] }),
        queryClient.invalidateQueries({ queryKey: ["admin-users"] }),
      ]);
    },
  });

  useEffect(() => {
    setUserAlertDraft("");
    userAlertMutation.reset();
    passwordResetMutation.reset();
    supporterMutation.reset();
  }, [selectedUserId]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActiveSection(visible.target.id);
      },
      { rootMargin: "-120px 0px -65% 0px", threshold: [0, 0.25, 0.5] },
    );

    for (const section of ADMIN_SECTIONS) {
      const element = document.getElementById(section.id);
      if (element) observer.observe(element);
    }

    return () => observer.disconnect();
  }, []);

  const mapMutation = useMutation({
    mutationFn: (operation: Promise<unknown>) => operation,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin-map", selectedMapId] });
    },
  });

  if (isLoading) return <LoadingState label="Checking administrator access..." />;
  if (!player || !isAdmin) return <Navigate to="/" replace />;

  const selectedUser = userQuery.data;
  const selectedMap = mapQuery.data;
  const canManageStaff = (player.priv & DEVELOPER) !== 0;
  const onlinePlayerIds = new Set(
    (onlinePlayersQuery.data ?? []).map((onlinePlayer) => onlinePlayer.id),
  );
  const offlinePlayers = (offlinePlayersQuery.data?.pages.flat() ?? []).filter(
    (offlinePlayer) => !onlinePlayerIds.has(offlinePlayer.id),
  );

  return (
    <div className="-mx-4 -mt-8 sm:-mx-6">
      <div className="sticky top-14 z-30 border-b border-line bg-canvas/95 px-4 py-3 shadow-sm backdrop-blur sm:px-6">
        <nav
          aria-label="Admin sections"
          className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto overscroll-x-contain"
        >
          <span className="mr-2 hidden shrink-0 text-xs font-semibold uppercase tracking-wider text-muted md:block">
            Admin
          </span>
          {ADMIN_SECTIONS.map((section, index) => (
            <span key={section.id} className="flex shrink-0 items-center gap-1">
              {index > 0 && ADMIN_SECTIONS[index - 1].group !== section.group && (
                <span
                  aria-hidden="true"
                  className="mx-1 h-5 border-l border-line"
                />
              )}
              <a
                href={`#${section.id}`}
                aria-current={activeSection === section.id ? "location" : undefined}
                onClick={() => setActiveSection(section.id)}
                className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  activeSection === section.id
                    ? "bg-accent/15 text-accent"
                    : "text-muted hover:bg-surface-2 hover:text-slate-100"
                }`}
              >
                {section.label}
              </a>
            </span>
          ))}
        </nav>
      </div>
      <div className="mx-auto w-full max-w-6xl space-y-8 px-4 pb-10 pt-6 sm:px-6">
      <header className="relative isolate overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-surface via-surface to-surface-2 p-6 shadow-[0_22px_70px_-40px_rgba(184,196,255,0.28)] sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-accent/10 blur-3xl"
        />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-accent/20 bg-accent/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              Staff console
            </span>
            <span className="rounded-full border border-line bg-surface/70 px-3 py-1 text-xs text-muted">
              Signed in as {player.name}
            </span>
          </div>
          <div className="mt-5 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl space-y-2">
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                Administration
              </h1>
              <p className="text-sm leading-6 text-muted sm:text-base">
                A live workspace for server activity, player support, moderation,
                clans, and beatmap status.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href="#admin-players"
                className="inline-flex items-center rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-canvas transition-colors hover:bg-accent-hover"
              >
                Manage players
              </a>
              <a
                href="/phpmyadmin/"
                className="inline-flex items-center rounded-xl border border-line bg-surface/70 px-4 py-2.5 text-sm font-medium transition-colors hover:border-accent/40 hover:bg-surface-2"
              >
                Database tools
              </a>
            </div>
          </div>
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line/80 pt-4 text-xs text-muted">
            <span className="inline-flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Access verified
            </span>
            <span>Server metrics refresh every 60 seconds</span>
            <a href="#admin-recent-plays" className="font-medium text-slate-200 hover:text-accent">
              Review recent plays
            </a>
          </div>
        </div>
      </header>

      <section id="admin-overview" className="scroll-mt-32 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold">Server overview</h2>
            <p className="mt-1 text-sm text-muted">
              A quick snapshot of the Inlayo community.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-muted">
            <span
              className={`h-1.5 w-1.5 rounded-full ${serverStatsQuery.error ? "bg-red-400" : serverStatsQuery.isFetching ? "animate-pulse bg-amber-300" : "bg-emerald-400"}`}
            />
            {serverStatsQuery.error
              ? "Metrics unavailable"
              : serverStatsQuery.isFetching
                ? "Refreshing metrics"
                : "Metrics current"}
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="relative overflow-hidden rounded-2xl border border-accent/20 bg-surface p-5">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-5 -top-8 h-28 w-28 rounded-full bg-accent/10 blur-2xl"
            />
            <div className="relative flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-muted">Players online</p>
                <p className="mt-3 text-4xl font-semibold tracking-tight text-accent">
                  {formatAdminNumber(serverStatsQuery.data?.online_players)}
                </p>
              </div>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-accent/20 bg-accent/10 text-accent">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-5 w-5"
                  aria-hidden="true"
                >
                  <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="10" cy="7" r="4" />
                  <path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </span>
            </div>
            <div className="relative mt-4 flex items-center gap-2 border-t border-line pt-3 text-xs text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Connected right now
            </div>
          </div>
          <div className="relative overflow-hidden rounded-2xl border border-line bg-surface p-5">
            <div className="relative flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-muted">Registered players</p>
                <p className="mt-3 text-4xl font-semibold tracking-tight">
                  {formatAdminNumber(serverStatsQuery.data?.total_players)}
                </p>
              </div>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface-2 text-slate-200">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-5 w-5"
                  aria-hidden="true"
                >
                  <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="10" cy="7" r="4" />
                  <path d="M19 8v6m3-3h-6" />
                </svg>
              </span>
            </div>
            <div className="mt-4 border-t border-line pt-3 text-xs text-muted">
              Accounts across all game modes
            </div>
          </div>
        </div>
        {serverStatsQuery.error && <ErrorState error={serverStatsQuery.error} />}
        <Card className="space-y-3">
          <div>
            <h3 className="font-semibold">Alert all online players</h3>
            <p className="text-sm text-muted">
              Sends an in-game notification to every connected player.
            </p>
          </div>
          <form
            className="space-y-2"
            onSubmit={(event) => {
              event.preventDefault();
              const message = serverAlertDraft.trim();
              if (
                message &&
                window.confirm("Send this alert to all online players?")
              ) {
                serverAlertMutation.mutate(message);
              }
            }}
          >
            <textarea
              value={serverAlertDraft}
              onChange={(event) => setServerAlertDraft(event.target.value)}
              maxLength={500}
              rows={2}
              className="w-full rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm"
              placeholder="Server announcement..."
              aria-label="Alert message for all online players"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-muted">
                {serverAlertDraft.length}/500 characters
                {serverAlertMutation.isSuccess &&
                  ` · Delivered to ${serverAlertMutation.data.data.recipients} players`}
              </span>
              <button
                type="submit"
                disabled={serverAlertMutation.isPending || !serverAlertDraft.trim()}
                className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {serverAlertMutation.isPending ? "Sending..." : "Send alert"}
              </button>
            </div>
            {serverAlertMutation.error && (
              <ErrorState error={serverAlertMutation.error} />
            )}
          </form>
        </Card>
      </section>

      <section id="admin-players" className="scroll-mt-32 space-y-4">
        <div>
          <h2 className="text-xl font-semibold">Player workspace</h2>
          <p className="mt-1 text-sm text-muted">
            Choose a player and manage their account without leaving this workspace.
          </p>
        </div>
        <div className="grid gap-4 lg:grid-cols-[minmax(18rem,0.8fr)_minmax(0,1.5fr)] lg:items-start">
          <aside className="space-y-4 lg:sticky lg:top-32 lg:max-h-[calc(100vh-9rem)] lg:overflow-y-auto lg:pr-1">
            <Card className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Find a player</span>
                <input
                  value={userSearch}
                  onChange={(event) => setUserSearch(event.target.value)}
                  placeholder="Search by username or user ID"
                  className="w-full rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm"
                />
              </label>

              {userSearchQuery.error && <ErrorState error={userSearchQuery.error} />}
              {userSearchQuery.isSuccess && (
                <ul className="max-h-64 space-y-1 overflow-y-auto pr-1">
                  {userSearchQuery.data.map((user) => (
                    <li key={user.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedUserId(user.id);
                          setReason("");
                        }}
                        className={`w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-2 ${
                          selectedUserId === user.id ? "bg-surface-2" : ""
                        } ${
                          (user.priv & 1) === 0
                            ? "border border-red-500/40 bg-red-950/25"
                            : ""
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <Avatar
                            playerId={user.id}
                            alt={`${user.name}'s avatar`}
                            className="h-9 w-9 rounded-lg bg-surface-3 object-cover"
                          />
                          <span className="font-medium">
                            {displayUserName(user.name, user.id)}
                          </span>
                          <span className="text-muted">#{user.id}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                  {userSearchQuery.data.length === 0 && (
                    <li className="text-sm text-muted">No matching players.</li>
                  )}
                </ul>
              )}
            </Card>
            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-semibold">
                    {playerListMode === "online" ? "Online players" : "Offline players"}
                  </h3>
                  <p className="text-sm text-muted">
                    Select a player to open moderation and account controls.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={playerListMode === "online"}
                    onClick={() => setPlayerListMode("online")}
                    className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      playerListMode === "online"
                        ? "bg-accent text-white"
                        : "border border-line bg-surface-2 hover:bg-surface-3"
                    }`}
                  >
                    Online
                  </button>
                  <button
                    type="button"
                    aria-pressed={playerListMode === "offline"}
                    onClick={() => {
                      setPlayerListMode("offline");
                    }}
                    className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      playerListMode === "offline"
                        ? "bg-accent text-white"
                        : "border border-line bg-surface-2 hover:bg-surface-3"
                    }`}
                  >
                    Offline
                  </button>
                </div>
              </div>
              {playerListMode === "online" ? (
                <>
                  {onlinePlayersQuery.isPending && (
                    <LoadingState label="Loading online players..." />
                  )}
                  {onlinePlayersQuery.error && (
                    <ErrorState error={onlinePlayersQuery.error} />
                  )}
                  {onlinePlayersQuery.isSuccess &&
                    (onlinePlayersQuery.data.length === 0 ? (
                      <EmptyState label="No players are online right now." />
                    ) : (
                      <ul className="grid max-h-72 gap-1 overflow-y-auto pr-1">
                        {onlinePlayersQuery.data.slice(0, 20).map((onlinePlayer) => (
                          <li key={onlinePlayer.id}>
                            <OnlinePlayerButton
                              id={onlinePlayer.id}
                              name={onlinePlayer.name}
                              restricted={(onlinePlayer.priv & 1) === 0}
                              selected={selectedUserId === onlinePlayer.id}
                              onSelect={() => {
                                setSelectedUserId(onlinePlayer.id);
                                setReason("");
                              }}
                            />
                          </li>
                        ))}
                      </ul>
                    ))}
                  <Link
                    to="/users?online=1"
                    className="inline-flex w-fit rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm font-medium transition-colors hover:bg-surface-3"
                  >
                    Browse online players
                  </Link>
                </>
              ) : (
                <>
                  {onlinePlayersQuery.isPending && (
                    <LoadingState label="Checking online player status..." />
                  )}
                  {onlinePlayersQuery.error && (
                    <ErrorState error={onlinePlayersQuery.error} />
                  )}
                  {offlinePlayersQuery.isPending && (
                    <LoadingState label="Loading offline players..." />
                  )}
                  {offlinePlayersQuery.error && (
                    <ErrorState error={offlinePlayersQuery.error} />
                  )}
                  {onlinePlayersQuery.isSuccess &&
                    offlinePlayersQuery.isSuccess &&
                    (offlinePlayers.length === 0 ? (
                      <EmptyState label="No offline players found." />
                    ) : (
                      <>
                        <ul className="grid max-h-72 gap-1 overflow-y-auto pr-1">
                          {offlinePlayers.map((offlinePlayer) => (
                            <li key={offlinePlayer.id}>
                              <OnlinePlayerButton
                                id={offlinePlayer.id}
                                name={offlinePlayer.name}
                                restricted={(offlinePlayer.priv & 1) === 0}
                                selected={selectedUserId === offlinePlayer.id}
                                onSelect={() => {
                                  setSelectedUserId(offlinePlayer.id);
                                  setReason("");
                                }}
                              />
                            </li>
                          ))}
                        </ul>
                        {offlinePlayersQuery.hasNextPage && (
                          <button
                            type="button"
                            onClick={() => void offlinePlayersQuery.fetchNextPage()}
                            disabled={offlinePlayersQuery.isFetchingNextPage}
                            className="rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm font-medium transition-colors hover:bg-surface-3"
                          >
                            {offlinePlayersQuery.isFetchingNextPage
                              ? "Loading offline players..."
                              : "Load more offline players"}
                          </button>
                        )}
                      </>
                    ))}
                </>
              )}
            </Card>
          </aside>
          <div className="min-w-0">
            <section id="player-management" className="scroll-mt-32 space-y-4">
              <h2 className="text-xl font-semibold">Player management</h2>
              {userQuery.isPending && selectedUserId !== null && (
                <LoadingState label="Loading player..." />
              )}
              {userQuery.error && <ErrorState error={userQuery.error} />}
              {!selectedUser && selectedUserId === null && (
                <Card>
                  <EmptyState label="Choose an online, offline, or searched player to open their management tools." />
                </Card>
              )}
              {selectedUser && (
                <PlayerManagement
                  user={selectedUser}
                  reason={reason}
                  setReason={setReason}
                  wipeMode={wipeMode}
                  setWipeMode={setWipeMode}
                  canManageStaff={canManageStaff}
                  pending={userMutation.isPending}
                  error={userMutation.error}
                  alertDraft={userAlertDraft}
                  setAlertDraft={setUserAlertDraft}
                  alertPending={userAlertMutation.isPending}
                  alertError={userAlertMutation.error}
                  passwordResetPending={passwordResetMutation.isPending}
                  passwordResetSent={passwordResetMutation.isSuccess}
                  passwordResetError={passwordResetMutation.error}
                  supporterPending={supporterMutation.isPending}
                  supporterGranted={supporterMutation.isSuccess}
                  supporterError={supporterMutation.error}
                  onSendAlert={() => {
                    if (
                      userAlertDraft.trim() &&
                      window.confirm(`Send an in-game alert to ${selectedUser.name}?`)
                    ) {
                      userAlertMutation.mutate({
                        userId: selectedUser.id,
                        message: userAlertDraft.trim(),
                      });
                    }
                  }}
                  onSendPasswordReset={() => {
                    if (
                      selectedUser.email_available &&
                      window.confirm(`Send a password reset link to ${selectedUser.name}?`)
                    ) {
                      passwordResetMutation.mutate(selectedUser.id);
                    }
                  }}
                  onGrantSupporter={(durationDays) => {
                    if (
                      window.confirm(
                        `Grant or extend ${selectedUser.name}'s supporter status by ${durationDays} days?`,
                      )
                    ) {
                      supporterMutation.mutate({
                        userId: selectedUser.id,
                        durationDays,
                      });
                    }
                  }}
                  onUpdatePrivileges={(privileges) =>
                    userMutation.mutate(
                      api.updateAdminUserPrivileges(selectedUser.id, privileges),
                    )
                  }
                  onSaveMemo={(memo) =>
                    userMutation.mutate(api.updateAdminUserMemo(selectedUser.id, memo))
                  }
                  onRestrict={() =>
                    userMutation.mutate(api.restrictAdminUser(selectedUser.id, reason))
                  }
                  onUnrestrict={() =>
                    userMutation.mutate(api.unrestrictAdminUser(selectedUser.id, reason))
                  }
                  onSilence={(durationHours) =>
                    userMutation.mutate(
                      api.silenceAdminUser(selectedUser.id, durationHours, reason),
                    )
                  }
                  onUnsilence={() =>
                    userMutation.mutate(api.unsilenceAdminUser(selectedUser.id, reason))
                  }
                  onDeleteScore={(scoreId) => {
                    if (
                      window.confirm(
                        `Permanently delete score #${scoreId} for ${selectedUser.name}?`,
                      )
                    ) {
                      userMutation.mutate(
                        api.deleteAdminUserScore(selectedUser.id, scoreId, reason),
                      );
                    }
                  }}
                  onWipeScores={() => {
                    const label =
                      wipeMode === "all"
                        ? "all modes"
                        : MODE_OPTIONS.find((mode) => mode.id === Number(wipeMode))?.label;
                    if (!window.confirm(`Permanently wipe ${label} scores for ${selectedUser.name}?`)) {
                      return;
                    }
                    userMutation.mutate(
                      api.wipeAdminUserScores(
                        selectedUser.id,
                        wipeMode === "all" ? null : Number(wipeMode),
                      ),
                    );
                  }}
                />
              )}
            </section>
          </div>
        </div>
      </section>

      <section id="admin-recent-plays" className="scroll-mt-32 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold">Recent server plays</h2>
            <p className="text-sm text-muted">
              Latest submitted scores across game modes, refreshed every minute.
            </p>
          </div>
          <label className="grid gap-1.5 sm:min-w-44">
            <span className="text-xs font-medium text-muted">Time range</span>
            <select
              value={recentPlaysPeriod}
              onChange={(event) =>
                setRecentPlaysPeriod(event.target.value as AdminTopPlayPeriod)
              }
              aria-label="Recent plays time range"
              className="w-full rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm"
            >
              <option value="1h">Last hour</option>
              <option value="1d">Last 24 hours</option>
              <option value="1w">Last 7 days</option>
              <option value="1m">Last 30 days</option>
              <option value="3m">Last 90 days</option>
            </select>
          </label>
        </div>
        {recentPlaysQuery.isPending ? (
          <LoadingState label="Loading recent server plays..." />
        ) : recentPlaysQuery.error ? (
          <ErrorState error={recentPlaysQuery.error} />
        ) : recentPlaysQuery.data.length === 0 ? (
          <EmptyState label="No plays found in this time range." />
        ) : (
          <ul className="space-y-1.5">
            {recentPlaysQuery.data.map((score) => (
              <AdminScoreRow
                key={score.id}
                score={score}
                player={score.player}
              />
            ))}
          </ul>
        )}
      </section>

      <section id="admin-top-plays" className="scroll-mt-32 space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-xl font-semibold">Server top plays</h2>
            <p className="text-sm text-muted">
              Review standout scores and download available replays.
            </p>
          </div>
          <div className="grid gap-3 rounded-xl border border-line bg-surface-2/50 p-3 sm:grid-cols-2 lg:w-[38rem] lg:grid-cols-3">
            <label className="grid min-w-0 gap-1.5">
              <span className="text-xs font-medium text-muted">Game mode</span>
              <select
                value={topPlaysMode}
                onChange={(event) =>
                  setTopPlaysMode(Number(event.target.value))
                }
                aria-label="Server top plays game mode"
                className="w-full rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm"
              >
                {MODE_OPTIONS.map((mode) => (
                  <option key={mode.id} value={mode.id}>
                    {mode.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid min-w-0 gap-1.5">
              <span className="text-xs font-medium text-muted">Mods</span>
              <select
                value={topPlaysModsFilter}
                onChange={(event) => setTopPlaysModsFilter(event.target.value)}
                aria-label="Filter server top plays by mods"
                className="w-full rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm"
              >
                {TOP_PLAY_MOD_FILTERS.map((filter) => (
                  <option key={filter.value} value={filter.value}>
                    {filter.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid min-w-0 gap-1.5">
              <span className="text-xs font-medium text-muted">Time range</span>
              <select
                value={topPlaysPeriod}
                onChange={(event) =>
                  setTopPlaysPeriod(event.target.value as AdminTopPlayPeriod)
                }
                aria-label="Top plays time period"
                className="w-full rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm"
              >
                <option value="1h">Last hour</option>
                <option value="1d">Last 24 hours</option>
                <option value="1w">Last 7 days</option>
                <option value="1m">Last 30 days</option>
                <option value="3m">Last 90 days</option>
              </select>
            </label>
          </div>
        </div>
        {topPlaysQuery.isPending ? (
          <LoadingState label="Loading server top plays..." />
        ) : topPlaysQuery.error ? (
          <ErrorState error={topPlaysQuery.error} />
        ) : topPlaysQuery.data.length === 0 ? (
          <EmptyState label="No top plays found for these filters." />
        ) : (
          <ul className="space-y-1.5">
            {topPlaysQuery.data.map((score) => (
              <AdminScoreRow
                key={score.id}
                score={score}
                player={score.player}
              />
            ))}
          </ul>
        )}
      </section>

      <section id="admin-clans" className="scroll-mt-32 space-y-4">
        <div>
          <h2 className="text-xl font-semibold">Clan & member lookup</h2>
          <p className="text-sm text-muted">
            Inspect clan rosters and jump to a member&apos;s admin controls.
          </p>
        </div>
        <Card className="space-y-4">
          {clansQuery.error && <ErrorState error={clansQuery.error} />}
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Choose a clan</span>
            <select
              value={selectedClanId ?? ""}
              onChange={(event) =>
                setSelectedClanId(
                  event.target.value ? Number(event.target.value) : null,
                )
              }
              disabled={clansQuery.isPending || clansQuery.isError}
              className="w-full rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm disabled:opacity-50"
            >
              <option value="">
                {clansQuery.isPending ? "Loading clans..." : "Select a clan"}
              </option>
              {(clansQuery.data ?? []).map((clan) => (
                <option key={clan.id} value={clan.id}>
                  [{clan.tag}] {clan.name}
                </option>
              ))}
            </select>
          </label>

          {selectedClanQuery.error && (
            <ErrorState error={selectedClanQuery.error} />
          )}
          {clanMembersQuery.error && (
            <ErrorState error={clanMembersQuery.error} />
          )}
          {selectedClanQuery.data && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <div>
                <h3 className="font-semibold">
                  <span className="text-accent">
                    [{selectedClanQuery.data.tag}]
                  </span>{" "}
                  {selectedClanQuery.data.name}
                </h3>
                <p className="text-sm text-muted">
                  Founded {formatDate(selectedClanQuery.data.created_at)}
                  {clanMembersQuery.data &&
                    ` · ${clanMembersQuery.data.length} members`}
                </p>
              </div>
              <Link
                to={`/clan/${selectedClanQuery.data.id}`}
                className="rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm font-medium transition-colors hover:bg-surface-3"
              >
                View clan page
              </Link>
            </div>
          )}
          {clanMembersQuery.isPending && selectedClanId !== null && (
            <LoadingState label="Loading clan members..." />
          )}
          {clanMembersQuery.isSuccess &&
            (clanMembersQuery.data.length === 0 ? (
              <EmptyState label="This clan has no visible members." />
            ) : (
              <ul className="grid gap-1 sm:grid-cols-2">
                {[...clanMembersQuery.data]
                  .sort(
                    (a, b) =>
                      b.clan_priv - a.clan_priv || a.name.localeCompare(b.name),
                  )
                  .map((member) => (
                    <li key={member.id}>
                      <OnlinePlayerButton
                        id={member.id}
                        name={member.name}
                        restricted={(member.priv & 1) === 0}
                        selected={selectedUserId === member.id}
                        onSelect={() => {
                          setSelectedUserId(member.id);
                          setReason("");
                          document
                            .getElementById("player-management")
                            ?.scrollIntoView({ behavior: "smooth" });
                        }}
                      />
                      <span className="px-3 pb-2 text-xs text-muted">
                        {member.clan_priv === 3
                          ? "Owner"
                          : member.clan_priv === 2
                            ? "Officer"
                            : "Member"}
                      </span>
                    </li>
                  ))}
              </ul>
            ))}
        </Card>
      </section>

      <section id="admin-beatmaps" className="scroll-mt-32 space-y-4">
        <h2 className="text-xl font-semibold">Beatmap ranking status</h2>
        <Card className="space-y-4">
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(event) => {
              event.preventDefault();
              const id = Number(mapIdInput);
              if (!Number.isSafeInteger(id) || id < 1) return;
              setSelectedMapId(id);
              setMapStatus(null);
            }}
          >
            <input
              value={mapIdInput}
              onChange={(event) => setMapIdInput(event.target.value)}
              inputMode="numeric"
              placeholder="Beatmap ID"
              aria-label="Beatmap ID"
              className="min-w-0 flex-1 rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm"
            />
            <button type="submit" className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white">
              Load beatmap
            </button>
          </form>

          {mapQuery.error && <ErrorState error={mapQuery.error} />}
          {selectedMap && (
            <MapManagement
              map={selectedMap}
              status={mapStatus ?? selectedMap.status}
              setStatus={setMapStatus}
              scope={mapScope}
              setScope={setMapScope}
              pending={mapMutation.isPending}
              error={mapMutation.error}
              onUpdate={() => {
                const nextStatus = mapStatus ?? selectedMap.status;
                if (
                  !window.confirm(
                    `Set this ${mapScope === "set" ? "beatmap set" : "beatmap"} to ${MAP_STATUSES.find((item) => item.id === nextStatus)?.label ?? nextStatus}?`,
                  )
                ) {
                  return;
                }
                mapMutation.mutate(
                  api.updateAdminMapStatus(selectedMap.id, nextStatus, mapScope),
                );
              }}
            />
          )}
        </Card>
      </section>
      </div>
    </div>
  );
}

function OnlinePlayerButton({
  id,
  name,
  restricted,
  selected,
  onSelect,
}: {
  id: number;
  name: unknown;
  restricted: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-surface-2 ${
        selected ? "bg-surface-2" : ""
      } ${
        restricted ? "border border-red-500/40 bg-red-950/25" : ""
      }`}
    >
      <Avatar
        playerId={id}
        alt={`${displayUserName(name, id)}'s avatar`}
        className="h-9 w-9 rounded-lg bg-surface-3 object-cover"
      />
      <span className="min-w-0 flex-1 truncate text-sm font-medium">
        {displayUserName(name, id)}
      </span>
      <span className="shrink-0 text-xs text-muted">#{id}</span>
    </button>
  );
}

function AdminScoreRow({
  score,
  player,
  canDelete = false,
  onDelete,
}: {
  score: PlayerScore;
  player?: ScoreDetail["player"];
  canDelete?: boolean;
  onDelete?: () => void;
}) {
  const beatmap = score.beatmap;
  const { baseMode, submode } = splitModeId(score.mode);
  const rx = submode === "relax" ? 1 : submode === "autopilot" ? 2 : 0;

  return (
    <li className="flex items-center gap-3 overflow-hidden rounded-xl border border-line bg-surface px-3 py-2 transition-colors hover:bg-surface-2">
      {beatmap ? (
        <BeatmapThumb
          setId={beatmap.set_id}
          className="h-12 w-[5.25rem] shrink-0 rounded-lg"
        />
      ) : (
        <span className="block h-12 w-[5.25rem] shrink-0 rounded-lg bg-surface-3" />
      )}
      <GradeBadge grade={score.grade} />
      <div className="min-w-0 flex-1">
        {beatmap ? (
          <Link
            to={`/b/${beatmap.id}?mode=${baseMode}&rx=${rx}`}
            className="block truncate font-medium hover:text-accent"
          >
            {beatmap.artist} - {beatmap.title}{" "}
            <span className="text-muted">[{beatmap.version}]</span>
          </Link>
        ) : (
          <span className="block truncate font-medium text-muted">
            Unknown beatmap
          </span>
        )}
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
          {player && (
            <Link
              to={`/u/${player.id}`}
              className="font-medium text-slate-200 hover:text-accent"
            >
              {displayUserName(player.name, player.id)}
            </Link>
          )}
          <span>{formatTimeAgo(score.play_time)}</span>
          <ModBadges mods={score.mods} />
          <span>{formatAdminAccuracy(score.acc)}</span>
          <span>{formatAdminNumber(score.max_combo)}x</span>
        </div>
      </div>
      <div className="shrink-0 text-right">
        <p className="font-bold text-accent">
          {formatAdminNumber(score.pp)}pp
        </p>
        <p className="text-xs text-muted">{formatAdminNumber(score.score)}</p>
        <Link
          to={`/score/${score.id}`}
          className="text-xs text-accent hover:text-accent-hover"
        >
          View
        </Link>
      {onDelete && (
        <button
          type="button"
          disabled={!canDelete}
          onClick={onDelete}
          title={canDelete ? "Delete this score" : "Best or max-combo scores require a mode wipe"}
          className="ml-2 rounded-lg border border-red-500/40 px-2 py-1 text-xs text-red-300 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Delete
        </button>
      )}
      </div>
      {score.grade !== "F" && (
        <a
          href={replayDownloadUrl(score.id)}
          download
          aria-label={`Download replay for score ${score.id}`}
          title="Download replay to watch in osu!"
          className="shrink-0 rounded-lg p-2 text-muted transition-colors hover:bg-surface-3 hover:text-slate-100"
        >
          <DownloadIcon />
        </a>
      )}
    </li>
  );
}

function DownloadIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
      aria-hidden
    >
      <path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 20h14" />
    </svg>
  );
}

function displayUserName(name: unknown, userId: number): string {
  if (
    typeof name !== "string" ||
    name.trim().length === 0 ||
    name.trim().toLowerCase() === "nan"
  ) {
    return `User #${userId}`;
  }
  return name;
}

function formatAdminNumber(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? formatNumber(value)
    : "—";
}

function formatAdminAccuracy(value: number): string {
  return Number.isFinite(value) ? formatAccuracy(value) : "—";
}

function ModeStatChart({
  stats,
  metric,
  label,
}: {
  stats: AdminUser["stats"];
  metric: "pp" | "plays";
  label: string;
}) {
  const maxValue = Math.max(
    1,
    ...stats.map((stat) =>
      Number.isFinite(stat[metric]) ? stat[metric] : 0,
    ),
  );

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-2 p-4">
      <h4 className="text-sm font-semibold">{label}</h4>
      <ul className="space-y-2.5">
        {stats.map((stat) => {
          const value = Number.isFinite(stat[metric]) ? stat[metric] : 0;
          const width = Math.max(0, Math.min(100, (value / maxValue) * 100));
          const mode =
            MODE_OPTIONS.find((option) => option.id === stat.mode)?.label ??
            `Mode ${stat.mode}`;

          return (
            <li key={stat.mode} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate text-muted">{mode}</span>
                <span className="shrink-0 font-medium">
                  {formatAdminNumber(value)}
                </span>
              </div>
              <div
                role="img"
                aria-label={`${mode}: ${formatAdminNumber(value)} ${label.toLowerCase()}`}
                className="h-1.5 overflow-hidden rounded-full bg-surface-3"
              >
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${width}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function PlayerManagement({
  user,
  reason,
  setReason,
  wipeMode,
  setWipeMode,
  canManageStaff,
  pending,
  error,
  alertDraft,
  setAlertDraft,
  alertPending,
  alertError,
  passwordResetPending,
  passwordResetSent,
  passwordResetError,
  supporterPending,
  supporterGranted,
  supporterError,
  onSendAlert,
  onSendPasswordReset,
  onGrantSupporter,
  onUpdatePrivileges,
  onSaveMemo,
  onRestrict,
  onUnrestrict,
  onSilence,
  onUnsilence,
  onDeleteScore,
  onWipeScores,
}: {
  user: AdminUser;
  reason: string;
  setReason: (value: string) => void;
  wipeMode: string;
  setWipeMode: (value: string) => void;
  canManageStaff: boolean;
  pending: boolean;
  error: Error | null;
  alertDraft: string;
  setAlertDraft: (value: string) => void;
  alertPending: boolean;
  alertError: Error | null;
  passwordResetPending: boolean;
  passwordResetSent: boolean;
  passwordResetError: Error | null;
  supporterPending: boolean;
  supporterGranted: boolean;
  supporterError: Error | null;
  onSendAlert: () => void;
  onSendPasswordReset: () => void;
  onGrantSupporter: (durationDays: number) => void;
  onUpdatePrivileges: (privileges: number) => void;
  onSaveMemo: (memo: string) => void;
  onRestrict: () => void;
  onUnrestrict: () => void;
  onSilence: (durationHours: number) => void;
  onUnsilence: () => void;
  onDeleteScore: (scoreId: number) => void;
  onWipeScores: () => void;
}) {
  const [memoDraft, setMemoDraft] = useState(user.admin_note ?? "");
  const [supporterDurationDays, setSupporterDurationDays] = useState(30);
  const [silenceDurationHours, setSilenceDurationHours] = useState(24);
  useEffect(() => {
    setMemoDraft(user.admin_note ?? "");
  }, [user.id, user.admin_note]);

  const restricted = (user.priv & UNRESTRICTED) === 0;
  const hasStaffRole = (user.priv & (1 << 12 | ADMINISTRATOR | DEVELOPER)) !== 0;
  const canEditRoles = canManageStaff || !hasStaffRole;
  const roleMask = ROLE_OPTIONS.reduce((mask, role) => mask | role.bit, 0);
  const [scoreMode, setScoreMode] = useState(0);
  const [scoreScope, setScoreScope] = useState<"best" | "recent">("best");
  const scoresQuery = useInfiniteQuery({
    queryKey: ["admin-player-scores", user.id, scoreMode, scoreScope],
    queryFn: ({ pageParam }) =>
      api.fetchPlayerScores(user.id, {
        scope: scoreScope,
        mode: scoreMode,
        limit: 6,
        offset: pageParam,
        ppOnly: true,
        includeFailed: false,
      }).then((result) => result.data),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length > 5 ? allPages.length * 5 : undefined,
  });
  const playerScores =
    scoresQuery.data?.pages.flatMap((page) => page.slice(0, 5)) ?? [];
  const userName = displayUserName(user.name, user.id);

  function toggleRole(bit: number, enabled: boolean) {
    const newRoles = (user.priv & roleMask) & ~bit;
    onUpdatePrivileges(enabled ? newRoles | bit : newRoles);
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to={`/u/${user.id}`}
            aria-label={`View ${userName}'s profile`}
            className="rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <Avatar
              playerId={user.id}
              alt={`${userName}'s avatar`}
              className="h-12 w-12 rounded-xl bg-surface-2 object-cover"
            />
          </Link>
          <div>
            <h3 className="text-lg font-semibold">
              {userName} <span className="text-sm text-muted">#{user.id}</span>
            </h3>
            <p className="text-sm text-muted">
              {restricted ? "Restricted" : "Unrestricted"} · {user.country}
            </p>
          </div>
          <Link
            to={`/u/${user.id}`}
            className="ml-auto rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm font-medium transition-colors hover:bg-surface-3"
          >
            View public profile
          </Link>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {ROLE_OPTIONS.filter((role) => canManageStaff || !role.staff).map((role) => (
            <label key={role.bit} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={(user.priv & role.bit) !== 0}
                disabled={!canEditRoles || pending}
                onChange={(event) => toggleRole(role.bit, event.target.checked)}
              />
              {role.label}
            </label>
          ))}
        </div>
        {!canEditRoles && (
          <p className="text-sm text-muted">Only developers can modify staff accounts.</p>
        )}

        <div className="space-y-2">
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Moderation reason</span>
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={500}
              rows={2}
              className="w-full rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm"
              placeholder="Required for restricting or unrestricting"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {restricted ? (
              <button
                type="button"
                disabled={pending || reason.trim().length < 3}
                onClick={onUnrestrict}
                className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                Unrestrict
              </button>
            ) : (
              <button
                type="button"
                disabled={pending || reason.trim().length < 3}
                onClick={() => {
                  if (window.confirm(`Restrict ${userName}? A notice will be emailed.`)) {
                    onRestrict();
                  }
                }}
                className="rounded-lg border border-red-500/40 px-4 py-2 text-sm font-medium text-red-300 disabled:opacity-50"
              >
                Restrict and email
              </button>
            )}
          </div>
        </div>
      </Card>

      <Card className="space-y-3">
        <div>
          <h3 className="font-semibold">Send in-game alert</h3>
          <p className="text-sm text-muted">
            This notification is delivered only while the player is online.
          </p>
        </div>
        <textarea
          value={alertDraft}
          onChange={(event) => setAlertDraft(event.target.value)}
          maxLength={500}
          rows={2}
          className="w-full rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm"
          placeholder={`Message for ${userName}...`}
          aria-label={`In-game alert for ${userName}`}
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-muted">{alertDraft.length}/500 characters</span>
          <button
            type="button"
            disabled={alertPending || !alertDraft.trim()}
            onClick={onSendAlert}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {alertPending ? "Sending..." : "Send alert"}
          </button>
        </div>
        {alertError && <ErrorState error={alertError} />}
      </Card>

      <Card className="space-y-3">
        <div>
          <h3 className="font-semibold">Temporary chat silence</h3>
          <p className="text-sm text-muted">
            {user.silence_end > Date.now() / 1000
              ? `Silenced until ${formatDate(user.silence_end)}`
              : "This player is not silenced."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={silenceDurationHours}
            onChange={(event) => setSilenceDurationHours(Number(event.target.value))}
            aria-label="Chat silence duration"
            className="rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm"
          >
            <option value={1}>1 hour</option>
            <option value={6}>6 hours</option>
            <option value={24}>24 hours</option>
            <option value={168}>7 days</option>
            <option value={720}>30 days</option>
          </select>
          {user.silence_end > Date.now() / 1000 ? (
            <button
              type="button"
              disabled={pending || reason.trim().length < 3}
              onClick={onUnsilence}
              className="rounded-lg border border-line bg-surface-2 px-4 py-2 text-sm font-medium disabled:opacity-50"
            >
              Remove silence
            </button>
          ) : (
            <button
              type="button"
              disabled={pending || reason.trim().length < 3}
              onClick={() => onSilence(silenceDurationHours)}
              className="rounded-lg border border-amber-500/40 px-4 py-2 text-sm font-medium text-amber-200 disabled:opacity-50"
            >
              Silence player
            </button>
          )}
        </div>
        <p className="text-xs text-muted">Uses the moderation reason above.</p>
      </Card>

      <Card className="space-y-4">
        <div>
          <h3 className="text-lg font-semibold">Account support</h3>
          <p className="text-sm text-muted">
            Help with password recovery and time-limited supporter status.
          </p>
        </div>
        <div className="space-y-2 rounded-lg border border-line p-3">
          <div>
            <h4 className="font-medium">Supporter status</h4>
            <p className="text-sm text-muted">
              {user.donor_end > Date.now() / 1000
                ? `Active until ${formatDate(user.donor_end)}`
                : "Inactive"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={supporterDurationDays}
              onChange={(event) => setSupporterDurationDays(Number(event.target.value))}
              aria-label="Supporter grant duration"
              className="rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm"
            >
              <option value={7}>7 days</option>
              <option value={30}>30 days</option>
              <option value={90}>90 days</option>
              <option value={365}>1 year</option>
            </select>
            <button
              type="button"
              disabled={supporterPending}
              onClick={() => onGrantSupporter(supporterDurationDays)}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {supporterPending ? "Updating..." : "Grant / extend"}
            </button>
          </div>
          {supporterGranted && (
            <p className="text-sm text-emerald-400">Supporter status updated.</p>
          )}
          {supporterError && <ErrorState error={supporterError} />}
        </div>
        <div className="space-y-2 rounded-lg border border-line p-3">
          <div>
            <h4 className="font-medium">Password recovery</h4>
            <p className="text-sm text-muted">
              Send a one-time password reset link to the account email.
            </p>
          </div>
          <button
            type="button"
            disabled={passwordResetPending || !user.email_available}
            onClick={onSendPasswordReset}
            className="rounded-lg border border-line bg-surface-2 px-4 py-2 text-sm font-medium disabled:opacity-50"
          >
            {passwordResetPending ? "Sending..." : "Send reset link"}
          </button>
          {!user.email_available && (
            <p className="text-sm text-muted">This account has no email address.</p>
          )}
          {passwordResetSent && (
            <p className="text-sm text-emerald-400">Reset link sent.</p>
          )}
          {passwordResetError && <ErrorState error={passwordResetError} />}
        </div>
      </Card>

      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-semibold">User memo</h3>
          <span className="text-xs text-muted">For staff only</span>
        </div>
        <label className="block space-y-1.5">
          <textarea
            value={memoDraft}
            onChange={(event) => setMemoDraft(event.target.value)}
            rows={5}
            maxLength={2000}
            className="w-full rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm"
            placeholder="Leave a note for this user..."
            disabled={pending}
          />
        </label>
        <div className="flex justify-end">
          <button
            type="button"
            disabled={pending || memoDraft === (user.admin_note ?? "")}
            onClick={() => onSaveMemo(memoDraft)}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            Save memo
          </button>
        </div>
      </Card>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold">Player scores</h3>
            <p className="text-sm text-muted">
              Open score details or download a replay to watch in osu!.
            </p>
          </div>
          <select
            value={scoreMode}
            onChange={(event) => setScoreMode(Number(event.target.value))}
            aria-label="Score game mode"
            className="rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm"
          >
            {MODE_OPTIONS.map((mode) => (
              <option key={mode.id} value={mode.id}>
                {mode.label}
              </option>
            ))}
          </select>
        </div>
        <PillTabs
          tabs={[
            { value: "best", label: "Top Play" },
            { value: "recent", label: "Recent Play" },
          ]}
          value={scoreScope}
          onChange={setScoreScope}
          grow
        />
        {scoresQuery.isPending ? (
          <LoadingState label="Loading player scores..." />
        ) : scoresQuery.error ? (
          <ErrorState error={scoresQuery.error} />
        ) : playerScores.length === 0 ? (
          <EmptyState
            label={
              scoreScope === "best"
                ? "No top plays found for this mode."
                : "No recent plays found for this mode."
            }
          />
        ) : (
          <div className="space-y-4">
            <ul className="space-y-1.5">
              {playerScores.map((score) => (
                <AdminScoreRow
                  key={score.id}
                  score={score}
                  canDelete={
                    score.status !== 2 &&
                    (score.status === 0 ||
                      score.max_combo <
                        (user.stats.find((stat) => stat.mode === score.mode)?.max_combo ?? 0))
                  }
                  onDelete={() => onDeleteScore(score.id)}
                />
              ))}
            </ul>
            {scoresQuery.hasNextPage && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => void scoresQuery.fetchNextPage()}
                  disabled={scoresQuery.isFetchingNextPage}
                  className="rounded-xl border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-slate-100 transition-colors hover:bg-surface-2 disabled:cursor-wait disabled:opacity-60"
                >
                  {scoresQuery.isFetchingNextPage
                    ? "Loading scores..."
                    : "Load 5 more"}
                </button>
              </div>
            )}
          </div>
        )}
      </Card>

      <Card className="space-y-4">
        <h3 className="text-lg font-semibold">Player statistics</h3>
        {user.stats.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <ModeStatChart stats={user.stats} metric="pp" label="Performance points" />
            <ModeStatChart stats={user.stats} metric="plays" label="Plays" />
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-muted">
              <tr>
                <th className="py-2 pr-3">Mode</th>
                <th className="py-2 pr-3">PP</th>
                <th className="py-2 pr-3">Plays</th>
                <th className="py-2">Ranked score</th>
              </tr>
            </thead>
            <tbody>
              {user.stats.map((stat) => (
                <tr key={stat.mode} className="border-t border-line">
                  <td className="py-2 pr-3">{MODE_OPTIONS.find((mode) => mode.id === stat.mode)?.label ?? stat.mode}</td>
                  <td className="py-2 pr-3">{formatAdminNumber(stat.pp)}</td>
                  <td className="py-2 pr-3">{formatAdminNumber(stat.plays)}</td>
                  <td className="py-2">{formatAdminNumber(stat.rscore)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <select
            value={wipeMode}
            onChange={(event) => setWipeMode(event.target.value)}
            className="rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm"
          >
            <option value="all">All modes</option>
            {MODE_OPTIONS.map((mode) => (
              <option key={mode.id} value={mode.id}>
                {mode.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={pending}
            onClick={onWipeScores}
            className="rounded-lg border border-red-500/40 px-4 py-2 text-sm font-medium text-red-300 disabled:opacity-50"
          >
            Wipe scores and stats
          </button>
        </div>
      </Card>
      {error && <ErrorState error={error} />}
    </div>
  );
}

function MapManagement({
  map,
  status,
  setStatus,
  scope,
  setScope,
  pending,
  error,
  onUpdate,
}: {
  map: AdminMap;
  status: number;
  setStatus: (value: number) => void;
  scope: "map" | "set";
  setScope: (value: "map" | "set") => void;
  pending: boolean;
  error: Error | null;
  onUpdate: () => void;
}) {
  return (
    <div className="space-y-4 border-t border-line pt-4">
      <div className="flex items-center gap-3">
        <BeatmapThumb
          setId={map.set_id}
          className="h-16 w-24 shrink-0 rounded-xl border border-line bg-surface-2"
        />
        <div className="min-w-0">
          <p className="font-medium">
            {map.artist} - {map.title} [{map.version}]
          </p>
          <p className="text-sm text-muted">
            Map #{map.id} · Set #{map.set_id} · mapped by {map.creator}
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <select
          value={status}
          onChange={(event) => setStatus(Number(event.target.value))}
          className="rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm"
        >
          {MAP_STATUSES.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
        <select
          value={scope}
          onChange={(event) => setScope(event.target.value as "map" | "set")}
          className="rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm"
        >
          <option value="map">This map only</option>
          <option value="set">Entire set</option>
        </select>
        <button
          type="button"
          disabled={pending}
          onClick={onUpdate}
          className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          Update status
        </button>
      </div>
      {error && <ErrorState error={error} />}
    </div>
  );
}
