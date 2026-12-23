import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import {
  countVotes,
  findPoll,
  findVote,
  hasEnded,
  publicPoll,
} from "@/lib/polls";
import { readVoter } from "@/lib/visitor";

/** What a page needs to know when someone opens a poll. */
export async function visitPoll(slug: string) {
  const poll = await findPoll(slug);
  if (!poll) notFound();

  const voter = await readVoter();
  return {
    poll: publicPoll(poll),
    voted: voter ? await findVote(poll, voter) : null,
    endsAt: poll.expires_at,
    ended: hasEnded(poll),
    now: Date.now(),
    ballot: randomUUID(),
    /** The result, unless it is private. */
    count: async () => (poll.is_public ? countVotes(poll) : undefined),
  };
}
