import { env } from "@/lib/env";

export function Footer() {
  return (
    <footer className="border-t border-line/70 bg-surface/50">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-6 text-xs leading-5 text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <span>
          {env.appName} — running on{" "}
          <a
            href="https://github.com/osuAkatsuki/bancho.py"
            target="_blank"
            rel="noreferrer"
            className="text-accent transition-colors hover:text-accent-hover"
          >
            Inlayo
          </a>
          {env.discordInviteUrl && (
            <>
              {" · "}
              <a
                href={env.discordInviteUrl}
                target="_blank"
                rel="noreferrer"
                className="text-accent transition-colors hover:text-accent-hover"
              >
                Discord
              </a>
            </>
          )}
        </span>
        <span>
          osu! is a trademark of ppy Pty Ltd. This server is not affiliated
          with osu!.
        </span>
      </div>
    </footer>
  );
}

