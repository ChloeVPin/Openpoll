import { useEffect, useState } from "react";
import type { Live } from "@/lib/polls";

const EVERY = 4_000;

/**
 * Keeps a result current by asking the server every few seconds while the page
 * is visible. Starts once there is a result to show, and stops when the poll
 * has ended. `token` is the admin link's, for private results.
 */
export function useLive(
  slug: string,
  start: Live | undefined,
  token?: string | null,
) {
  const [latest, setLatest] = useState<Live>();
  const [offline, setOffline] = useState(false);

  const live = latest ?? start;
  const watching = live !== undefined && !live.ended;

  useEffect(() => {
    if (!watching) return;
    let asking = false;

    const ask = async () => {
      if (asking || document.hidden) return;
      asking = true;
      try {
        const query = token ? `?token=${encodeURIComponent(token)}` : "";
        const response = await fetch(`/p/${slug}/live${query}`, {
          signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) throw new Error(`Status ${response.status}`);
        setLatest(await response.json());
        setOffline(false);
      } catch {
        setOffline(true);
      }
      asking = false;
    };

    const timer = setInterval(ask, EVERY);
    document.addEventListener("visibilitychange", ask);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", ask);
    };
  }, [watching, slug, token]);

  return { live, offline, setLive: setLatest };
}
