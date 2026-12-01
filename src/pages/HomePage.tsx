import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { Card } from "@/components/ui/Card";
import { api } from "@/lib/api/client";
import { useAuth } from "@/lib/auth";
import { env } from "@/lib/env";
import { formatNumber } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";

export function HomePage() {
  const { isLoading: isRestoringSession } = useAuth();
  usePageTitle("Home", {
    description:
      "Connect the osu! client to Inlayo, create an account, set scores, and browse rankings, profiles, beatmaps, and top plays.",
  });

  const { data: stats } = useQuery({
    queryKey: ["server-stats"],
    queryFn: () => api.fetchServerStats(),
    refetchInterval: 60_000,
    staleTime: 60_000,
    enabled: !isRestoringSession,
    select: (envelope) => envelope.data,
  });

  return (
    <div className="space-y-8 sm:space-y-10">
      <section className="relative isolate overflow-hidden rounded-3xl border border-line/80 bg-surface shadow-xl shadow-black/20">
        <video
          aria-hidden
          autoPlay
          className="pointer-events-none absolute inset-0 -z-20 h-full w-full object-cover opacity-15 motion-reduce:hidden"
          loop
          muted
          playsInline
          preload="none"
          src={env.homeVideoUrl}
        />
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-gradient-to-r from-surface via-surface/95 to-surface/70"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-32 -z-10 h-80 w-80 rounded-full bg-accent/10 blur-3xl"
        />

        <div className="grid gap-10 p-6 sm:p-10 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-center lg:p-12">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-accent/20 bg-accent/10 px-3 py-1 text-xs font-medium text-accent">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              osu! private server
            </span>
            <h1 className="mt-5 text-4xl font-semibold tracking-tight sm:text-5xl">
              Play your way on <span className="text-accent">{env.appName}</span>
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-6 text-slate-300 sm:text-base sm:leading-7">
              Set scores, explore global rankings, and follow the players and
              beatmaps you care about.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/register"
                className="inline-flex items-center justify-center rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-canvas transition-colors hover:bg-accent-hover"
              >
                Create an account
              </Link>
              <Link
                to="/leaderboard?mode=0&rx=0"
                className="inline-flex items-center justify-center rounded-xl border border-line bg-surface-2/80 px-5 py-3 text-sm font-semibold text-slate-100 transition-colors hover:border-accent/30 hover:bg-surface-3"
              >
                Explore leaderboards
              </Link>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <Link
              to="/users?online=1"
              className="group rounded-2xl border border-line/80 bg-canvas/60 p-5 transition-colors hover:border-accent/30 hover:bg-canvas/80"
            >
              <span className="flex items-center gap-2 text-xs font-medium text-muted">
                <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.45)]" />
                Currently online
              </span>
              <span className="mt-3 block text-3xl font-semibold tracking-tight text-slate-100">
                {stats ? formatNumber(stats.online_players) : "—"}
              </span>
              <span className="mt-1 block text-sm text-muted transition-colors group-hover:text-slate-300">
                View online players <span aria-hidden>↗</span>
              </span>
            </Link>

            <Link
              to="/users"
              className="group rounded-2xl border border-line/80 bg-canvas/60 p-5 transition-colors hover:border-accent/30 hover:bg-canvas/80"
            >
              <span className="text-xs font-medium text-muted">
                Registered players
              </span>
              <span className="mt-3 block text-3xl font-semibold tracking-tight text-slate-100">
                {stats ? formatNumber(stats.total_players) : "—"}
              </span>
              <span className="mt-1 block text-sm text-muted transition-colors group-hover:text-slate-300">
                Meet the community <span aria-hidden>↗</span>
              </span>
            </Link>
          </div>
        </div>
      </section>

      <section id="how-to-connect" className="space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
            Get started
          </p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">
            Join the server in three steps
          </h2>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <Card className="h-full transition-colors hover:border-accent/25">
            <div className="flex items-start gap-4">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent/10 text-sm font-semibold text-accent">
                01
              </span>
              <div>
                <h3 className="font-semibold">Install osu!</h3>
                <p className="mt-2 text-sm leading-6 text-muted">
                  Get the game client from{" "}
                  <a
                    href="https://osu.ppy.sh/home/download"
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-accent transition-colors hover:text-accent-hover"
                  >
                    osu.ppy.sh
                  </a>
                  .
                </p>
              </div>
            </div>
          </Card>

          <Card className="h-full transition-colors hover:border-accent/25">
            <div className="flex items-start gap-4">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent/10 text-sm font-semibold text-accent">
                02
              </span>
              <div className="min-w-0">
                <h3 className="font-semibold">Connect to {env.appName}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">
                  Open the{" "}
                  <a
                    href="https://assets.inlayo.com/patcher/Inlayo-launcher.exe"
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-accent transition-colors hover:text-accent-hover"
                  >
                    Inlayo Launcher
                  </a>
                  . If needed, use this command:
                </p>
                <code className="mt-3 block break-all rounded-xl border border-line/70 bg-canvas/80 px-3 py-2.5 font-mono text-xs text-slate-200">
                  osu!.exe -devserver {env.banchoDomain}
                </code>
              </div>
            </div>
          </Card>

          <Card className="h-full transition-colors hover:border-accent/25">
            <div className="flex items-start gap-4">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent/10 text-sm font-semibold text-accent">
                03
              </span>
              <div>
                <h3 className="font-semibold">Create your account</h3>
                <p className="mt-2 text-sm leading-6 text-muted">
                  <Link
                    to="/register"
                    className="font-medium text-accent transition-colors hover:text-accent-hover"
                  >
                    Register here
                  </Link>{" "}
                  and use the same credentials in the game.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </section>
    </div>
  );
}
