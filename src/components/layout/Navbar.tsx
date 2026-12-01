import { Link, NavLink } from "react-router-dom";

import { PlayerSearch } from "@/components/PlayerSearch";
import { UserMenu } from "@/components/layout/UserMenu";
import { useAuth } from "@/lib/auth";
import { env } from "@/lib/env";
import { discordInviteUrl } from "@/lib/links";

const NAV_LINKS = [
  { to: "/", label: "Home" },
  { to: "/leaderboard", label: "Leaderboard" },
  { to: "/topplays", label: "Top Plays" },
];

function NavigationLinks({ mobile = false }: { mobile?: boolean }) {
  const linkClass = `whitespace-nowrap rounded-full px-3.5 ${
    mobile ? "py-1.5" : "py-2"
  } text-sm font-medium transition-colors`;

  return (
    <>
      {NAV_LINKS.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          className={({ isActive }) =>
            `${linkClass} ${
              isActive
                ? "bg-accent/10 text-accent"
                : "text-muted hover:bg-surface-2 hover:text-slate-100"
            }`
          }
        >
          {link.label}
        </NavLink>
      ))}
      <a
        href={discordInviteUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`${linkClass} text-muted hover:bg-surface-2 hover:text-slate-100`}
      >
        Discord
      </a>
    </>
  );
}

export function Navbar() {
  const { player, isLoading } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-canvas/85 backdrop-blur-xl">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center gap-6">
          <Link to="/" className="flex shrink-0 items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-sm font-bold text-canvas shadow-sm shadow-accent/10">
              {env.appName.slice(0, 1).toUpperCase()}
            </span>
            <span className="text-[15px] font-semibold tracking-tight">
              {env.appName}
            </span>
          </Link>

          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-1 lg:flex"
          >
            <NavigationLinks />
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
            <div className="hidden w-52 md:block lg:w-60">
              <PlayerSearch />
            </div>

            <Link
              to={player ? "/chat" : "/login"}
              aria-label="Chat"
              aria-disabled={!player || isLoading}
              title={player ? "Chat" : "Sign in to use chat"}
              onClick={(event) => {
                if (!player || isLoading) event.preventDefault();
              }}
              className={`hidden h-10 w-10 place-items-center rounded-xl border border-line/80 transition-colors sm:grid ${
                player && !isLoading
                  ? "bg-surface text-slate-100 hover:border-accent/40 hover:bg-surface-2"
                  : "cursor-not-allowed bg-surface/60 text-muted opacity-50"
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
                aria-hidden
              >
                <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z" />
              </svg>
            </Link>

            <UserMenu />
          </div>
        </div>

        <nav
          aria-label="Mobile navigation"
          className="nav-scrollbar -mx-1 flex gap-1 overflow-x-auto pb-3 lg:hidden"
        >
          <NavigationLinks mobile />
        </nav>
      </div>
    </header>
  );
}
