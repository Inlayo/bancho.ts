import { usePageTitle } from "@/lib/usePageTitle";

export function DiscordNoticePage() {
  usePageTitle("Discord", {
    description: "Our Discord server is currently offline. We plan to bring it back in the future.",
  });

  return (
    <section className="mx-auto max-w-2xl py-24 text-center">
      <h1 className="text-3xl font-semibold">Discord</h1>
      <p className="mt-4 text-muted">
        Our Discord server is currently offline. We plan to bring it back in the future.
      </p>
    </section>
  );
}
