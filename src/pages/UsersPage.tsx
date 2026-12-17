import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";

import { Avatar } from "@/components/Avatar";
import { Flag } from "@/components/Flag";
import { FriendButton } from "@/components/FriendButton";
import { Pagination } from "@/components/Pagination";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { api } from "@/lib/api/client";
import type { Player } from "@/lib/api/types";
import { useAuth } from "@/lib/auth";
import { formatTimeAgo } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";

const PAGE_SIZE = 15;

export function UsersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { player, isLoading } = useAuth();
  const isAdmin = player !== null && (player.priv & (1 << 13)) !== 0;
  const onlineOnly = searchParams.get("online") === "1";
  const showAllUsers =
    isAdmin && !onlineOnly && searchParams.get("all") !== "0";
  const pageParam = Number(searchParams.get("page") ?? "1");
  const page = Number.isInteger(pageParam) && pageParam >= 1 ? pageParam : 1;
  usePageTitle(onlineOnly ? "Online players" : "Users", {
    description: onlineOnly
      ? "View players currently connected to Inlayo."
      : "Browse registered Inlayo accounts, player profiles, and online status.",
  });

  const usersQuery = useQuery({
    queryKey: ["users-list", onlineOnly, showAllUsers, page],
    queryFn: async () => {
      if (isAdmin && !onlineOnly) {
        const response = await api.fetchAdminUsers({
          page,
          pageSize: PAGE_SIZE,
          includeHidden: showAllUsers,
        });
        return response.data;
      }

      const response = await api.fetchPlayers({
        online: onlineOnly,
        page,
        pageSize: PAGE_SIZE,
      });
      return response.data;
    },
    enabled: !isLoading,
  });

  function toggleUserVisibility() {
    setSearchParams((current) => {
      if (showAllUsers) {
        current.set("all", "0");
      } else {
        current.delete("all");
      }
      current.delete("page");
      return current;
    });
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title={onlineOnly ? "Online players" : "Users"}
        description={
          onlineOnly
            ? "Players currently online right now."
            : "Browse registered players a page at a time."
        }
      />

      {isAdmin && !onlineOnly && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">
            {showAllUsers
              ? "Including users hidden from the public list."
              : "Showing users visible to regular players."}
          </p>
          <button
            type="button"
            onClick={toggleUserVisibility}
            className="rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm font-medium transition-colors hover:bg-surface-3"
          >
            {showAllUsers
              ? "Show public users only"
              : "Show all users, including hidden"}
          </button>
        </div>
      )}

      {usersQuery.isPending && (
        <LoadingState label={onlineOnly ? "Loading online players..." : "Loading players..."} />
      )}
      {usersQuery.error && <ErrorState error={usersQuery.error} />}
      {usersQuery.isSuccess &&
        (usersQuery.data.length === 0 ? (
          <EmptyState
            label={
              onlineOnly ? "No players are online right now." : "No players found."
            }
          />
        ) : (
          <ul className="space-y-1.5">
            {usersQuery.data.map((player) => (
              <UserRow key={player.id} player={player} online={onlineOnly} />
            ))}
          </ul>
        ))}
      {usersQuery.isSuccess && usersQuery.data.length > 0 && (
        <Pagination
          page={page}
          hasNextPage={usersQuery.data.length === PAGE_SIZE}
          onPageChange={(nextPage) =>
            setSearchParams((current) => {
              current.set("page", String(nextPage));
              return current;
            })
          }
        />
      )}
    </div>
  );
}

function UserRow({
  player,
  online,
}: {
  player: Pick<Player, "id" | "name" | "country" | "latest_activity" | "priv">;
  online: boolean;
}) {
  const restricted = (player.priv & 1) === 0;

  return (
    <li>
      <Card
        className={`flex items-center gap-3.5 ${
          restricted ? "border-red-500/40 bg-red-950/25" : ""
        }`}
      >
        <Link
          to={`/u/${player.id}`}
          aria-label={`View ${player.name}'s profile`}
          className="shrink-0 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Avatar
            playerId={player.id}
            className="h-10 w-10 rounded-lg bg-surface-2 object-cover"
          />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Flag countryCode={player.country} />
            <Link
              to={`/u/${player.id}`}
              className="truncate font-medium hover:text-accent"
            >
              {player.name}
            </Link>
          </div>
          <p className="mt-0.5 text-xs text-muted">
            {online ? "Online now" : `Last seen ${formatTimeAgo(player.latest_activity)}`}
          </p>
        </div>
        <FriendButton playerId={player.id} />
      </Card>
    </li>
  );
}
