"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useSyncExternalStore, useTransition } from "react";
import { flushSync } from "react-dom";
import { deletePoll, endPoll, extendPoll, unlock } from "@/app/actions";
import { Options } from "@/components/options";
import { Asked, Foot, Question, Sheet } from "@/components/sheet";
import { Tally } from "@/components/tally";
import { useLive } from "@/components/use-live";
import type { Live, Poll } from "@/lib/polls";

/** The owner's view: the result, the link to share, and the poll's end. */
export function Manage({
  poll,
  result,
  token,
}: {
  poll: Poll;
  result: Live;
  token: string | null;
}) {
  const router = useRouter();
  const { live = result, offline, setLive } = useLive(poll.slug, result, token);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [working, startWorking] = useTransition();

  function run<Done extends object>(
    work: () => Promise<Done | { error: string }>,
    then: (done: Done) => void,
  ) {
    startWorking(async () => {
      try {
        const outcome = await work();
        if ("error" in outcome) return setError(String(outcome.error));
        setError("");
        then(outcome as Done);
      } catch {
        setError("That did not work. Check your connection and try again.");
      }
    });
  }

  const deleteButton = useRef<HTMLButtonElement>(null);
  function keep() {
    flushSync(() => setDeleting(false));
    deleteButton.current?.focus();
  }

  const extend = (days: 1 | 7) =>
    run(() => extendPoll(poll.slug, token, days), setLive);

  return (
    <>
      <Sheet>
        <Asked question={poll.question}>
          <Question>{poll.question}</Question>
          <Options poll={poll} live={live} />
        </Asked>
        <Foot>
          <p>
            <Tally live={live} offline={offline} />
            {!poll.isPublic && " Only you can see the result."}
          </p>
        </Foot>
      </Sheet>

      <section
        aria-label="Manage this poll"
        className="grid gap-4 px-5 sm:px-10"
      >
        <ShareLink path={`/p/${poll.slug}`} />
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
          {deleting ? (
            <>
              <p>Delete the poll and all its votes?</p>
              <button
                className="button button-quiet text-ink"
                disabled={working}
                onClick={() =>
                  run(
                    () => deletePoll(poll.slug, token),
                    () => router.push("/"),
                  )
                }
              >
                Delete
              </button>
              <button
                key="keep" // a new button, so it takes the focus
                className="button button-quiet"
                onClick={keep}
                autoFocus
              >
                Keep
              </button>
            </>
          ) : (
            <>
              <button
                className="button button-quiet"
                disabled={working}
                onClick={() => extend(1)}
              >
                {live.ended ? "Reopen for a day" : "Add a day"}
              </button>
              <button
                className="button button-quiet"
                disabled={working}
                onClick={() => extend(7)}
              >
                {live.ended ? "Reopen for a week" : "Add a week"}
              </button>
              {!live.ended && (
                <button
                  className="button button-quiet"
                  disabled={working}
                  onClick={() => run(() => endPoll(poll.slug, token), setLive)}
                >
                  End now
                </button>
              )}
              <button
                ref={deleteButton}
                className="button button-quiet"
                disabled={working}
                onClick={() => setDeleting(true)}
              >
                Delete
              </button>
            </>
          )}
        </div>
        <p role="alert" className="empty:hidden">
          {error}
        </p>
        {token && (
          <p className="text-muted">
            Save the address of this page. It is the way back here, so keep it
            to yourself.
          </p>
        )}
      </section>
    </>
  );
}

const never = () => () => {};

function ShareLink({ path }: { path: string }) {
  const address = useSyncExternalStore(
    never,
    () => location.origin + path,
    () => path,
  );
  const field = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);

  async function copy() {
    field.current!.select();
    let done = true;
    try {
      await navigator.clipboard.writeText(address);
    } catch {
      // Not on https, or not allowed. The older way copies what is selected.
      done = document.execCommand("copy");
    }
    setCopied(done);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex gap-2">
      <input
        ref={field}
        readOnly
        value={address}
        aria-label="Link to share"
        className="field min-w-0 flex-1 bg-sheet"
        onFocus={(event) => event.target.select()}
      />
      <button className="button button-main min-w-28" onClick={copy}>
        <span aria-live="polite">{copied ? "Copied" : "Copy link"}</span>
      </button>
    </div>
  );
}

export function Unlock({
  slug,
  token,
}: {
  slug: string;
  token: string | null;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [checking, startChecking] = useTransition();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password"));
    startChecking(async () => {
      try {
        const outcome = await unlock(slug, token, password);
        if ("error" in outcome) setError(outcome.error);
        else router.refresh();
      } catch {
        setError("That did not work. Check your connection and try again.");
      }
    });
  }

  return (
    <form
      onSubmit={submit}
      className="mt-1 flex w-full flex-wrap items-center gap-2 text-small"
    >
      <input
        type="password"
        name="password"
        autoComplete="current-password"
        aria-label="Password"
        required
        autoFocus
        className="field min-w-0 flex-1 bg-page"
      />
      <button className="button button-main" disabled={checking}>
        Open
      </button>
      <p role="alert" className="w-full text-ink empty:hidden">
        {error}
      </p>
    </form>
  );
}
