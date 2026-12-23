"use client";

import Link from "next/link";
import { Options } from "@/components/options";
import { Asked, Foot, Question, Sheet } from "@/components/sheet";
import { Tally } from "@/components/tally";
import { useLive } from "@/components/use-live";
import type { Live, Poll } from "@/lib/polls";

type Props = {
  poll: Poll;
  result?: Live;
  voted: number[] | null;
  ended: boolean;
};

/** The result on its own page, most votes first. */
export function Result({ poll, result, voted, ended }: Props) {
  const { live, offline } = useLive(poll.slug, result);

  return (
    <Sheet>
      <Asked question={poll.question}>
        <Question>{poll.question}</Question>
        <Options poll={poll} live={live} mine={voted} ranked />
      </Asked>
      <Foot>
        <p className="mr-auto">
          {live ? (
            <Tally live={live} offline={offline} />
          ) : (
            "Only the person who made this poll can see the result."
          )}
        </p>
        {!voted && !(live?.ended ?? ended) && (
          <Link href={`/p/${poll.slug}`} className="button button-quiet">
            Vote
          </Link>
        )}
      </Foot>
    </Sheet>
  );
}
