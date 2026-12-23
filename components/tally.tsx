"use client";

import { useEffect, useState } from "react";
import type { Live } from "@/lib/polls";
import { endText } from "@/lib/time";

function voters(count: number) {
  if (count === 0) return "No votes yet";
  return count === 1
    ? "1 person voted"
    : `${count.toLocaleString("en")} people voted`;
}

/** "Ends in 3 days", kept true while the page is open. `now` is the server's clock. */
export function Ends({ at, now }: { at: string; now: number }) {
  const [passed, setPassed] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const timer = setInterval(
      () => setPassed(performance.now() - start),
      10_000,
    );
    return () => clearInterval(timer);
  }, []);
  return endText(at, now + passed);
}

/** "21 people voted. Ends in 3 days." */
export function Tally({ live, offline }: { live: Live; offline: boolean }) {
  return (
    <>
      {voters(live.voters)}.{" "}
      <Ends key={live.now} at={live.endsAt} now={live.now} />.
      {offline && " Not updating right now. Trying again."}
    </>
  );
}
