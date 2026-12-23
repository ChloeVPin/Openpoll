"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { vote, type VoteAnswer } from "@/app/actions";
import { Options } from "@/components/options";
import { Asked, Foot, Question, Sheet } from "@/components/sheet";
import { Ends, Tally } from "@/components/tally";
import { useLive } from "@/components/use-live";
import type { Live, Poll } from "@/lib/polls";

type Props = {
  poll: Poll;
  /** Sent back with the vote, so one page is one voter. */
  ballot: string;
  endsAt: string;
  ended: boolean;
  /** When the server made the page. */
  now: number;
  /** What this browser voted for before, or null. */
  voted: number[] | null;
  /** The result, when this visitor may see it now. */
  result?: Live;
};

export function Vote({ poll, ballot, endsAt, now, ...page }: Props) {
  const [answer, setAnswer] = useState<VoteAnswer>({});
  const [sending, startSending] = useTransition();

  const mine = answer.choices ?? page.voted;
  const ended = answer.ended ?? page.ended;
  const { live, offline } = useLive(poll.slug, answer.live ?? page.result);
  const open = !mine && !ended;

  function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const choices = new FormData(event.currentTarget)
      .getAll("choice")
      .map(Number);
    startSending(async () => {
      try {
        setAnswer(await vote(poll.slug, ballot, choices));
      } catch {
        setAnswer({
          error:
            "Your vote did not get through. Check your connection and try again.",
        });
      }
    });
  }

  // The button is gone after voting, so take the keyboard to what replaced it
  const outcome = useRef<HTMLParagraphElement>(null);
  const answered = answer.choices !== undefined || answer.ended;
  useEffect(() => {
    if (answered) outcome.current?.focus();
  }, [answered]);

  return (
    <>
      <Sheet>
        <form onSubmit={send} onChange={() => answer.error && setAnswer({})}>
          <Asked question={poll.question}>
            <Question>{poll.question}</Question>
            <fieldset disabled={sending} className="min-w-0">
              <legend className="sr-only">
                {poll.allowMultiple
                  ? "Pick one or more answers"
                  : "Pick one answer"}
              </legend>
              <Options
                poll={poll}
                live={open ? undefined : live}
                mine={mine}
                choice={
                  open
                    ? (text, index) => (
                        <label className="option-choice" dir="auto">
                          <input
                            type={poll.allowMultiple ? "checkbox" : "radio"}
                            name="choice"
                            value={index}
                            className="sr-only"
                          />
                          {text}
                        </label>
                      )
                    : undefined
                }
              />
            </fieldset>
          </Asked>
          <Foot>
            {open ? (
              <>
                <button className="button button-main" disabled={sending}>
                  {sending ? "Voting" : "Vote"}
                </button>
                <p className="mr-auto">
                  <span role="alert" className="text-ink">
                    {answer.error}
                  </span>
                  {!answer.error && (
                    <>
                      {poll.allowMultiple && "Pick as many as you like. "}
                      <Ends at={endsAt} now={now} />.
                    </>
                  )}
                </p>
                {poll.isPublic && (
                  <Link
                    href={`/p/${poll.slug}/results`}
                    className="button button-quiet"
                  >
                    See the result
                  </Link>
                )}
              </>
            ) : (
              <p ref={outcome} tabIndex={-1} className="outline-none">
                {answer.error && (
                  <span className="text-ink">{answer.error} </span>
                )}
                {live ? (
                  <>
                    {answered && !answer.error && (
                      <span className="sr-only">Your vote is counted. </span>
                    )}
                    <Tally live={live} offline={offline} />
                  </>
                ) : (
                  <>
                    {mine && !answer.error && "Your vote is counted. "}
                    {ended && !answer.error && "This poll has ended. "}
                    Only the person who made this poll can see the result.
                  </>
                )}
              </p>
            )}
          </Foot>
        </form>
      </Sheet>
      {open && (
        <p className="px-5 text-muted sm:px-10">
          Voting saves your answer, the time and a random ID. A cookie keeps the
          same ID in this browser, which stops a second vote from here. It
          cannot stop someone who clears the cookie and votes again.
        </p>
      )}
    </>
  );
}
