import { cache } from "react";
import { database, explain } from "@/lib/database";

/** A poll as stored. The admin fields must not reach the browser. */
export type StoredPoll = {
  id: string;
  slug: string;
  question: string;
  options: string[];
  is_public: boolean;
  allow_multiple: boolean;
  admin_token: string;
  admin_password: string | null;
  expires_at: string;
};

/** What everyone with the link may know. */
export type Poll = {
  slug: string;
  question: string;
  options: string[];
  isPublic: boolean;
  allowMultiple: boolean;
};

/** The part that changes while people look at it. */
export type Live = {
  /** The server's clock when it counted, so a wrong clock elsewhere does no harm. */
  now: number;
  endsAt: string;
  ended: boolean;
  /** How many people voted. */
  voters: number;
  /** How many people picked each option, in the poll's order. */
  counts: number[];
};

export type VoteOutcome =
  "counted" | "already_voted" | "ended" | "invalid" | "not_found";

export const findPoll = cache(
  async (slug: string): Promise<StoredPoll | null> => {
    const { data, error } = await database()
      .from("polls")
      .select("*")
      .eq("slug", slug)
      .maybeSingle();
    if (error) throw new Error(explain(error));
    return data;
  },
);

export function publicPoll(poll: StoredPoll): Poll {
  return {
    slug: poll.slug,
    question: poll.question,
    options: poll.options,
    isPublic: poll.is_public,
    allowMultiple: poll.allow_multiple,
  };
}

export const hasEnded = (poll: StoredPoll) =>
  new Date(poll.expires_at) <= new Date();

/** Counted by the database, so the size of the poll does not matter. */
export async function countVotes(poll: StoredPoll): Promise<Live> {
  const { data, error } = await database()
    .rpc("count_votes", { poll: poll.id })
    .single<{ voters: number; counts: number[] }>();
  if (error) throw new Error(explain(error));
  return {
    now: Date.now(),
    endsAt: poll.expires_at,
    ended: hasEnded(poll),
    ...data,
  };
}

/** The database checks the vote, so nothing can change between check and count. */
export async function castVote(
  slug: string,
  voter: string,
  choices: number[],
): Promise<VoteOutcome> {
  const { data, error } = await database().rpc("cast_vote", {
    poll_slug: slug,
    voter_id: voter,
    picked: choices,
  });
  if (error) throw new Error(explain(error));
  return data;
}

/** The options this voter picked, or null if they have not voted. */
export async function findVote(
  poll: StoredPoll,
  voter: string,
): Promise<number[] | null> {
  const { data, error } = await database()
    .from("votes")
    .select("choices")
    .eq("poll_id", poll.id)
    .eq("voter", voter)
    .maybeSingle();
  if (error) throw new Error(explain(error));
  return data?.choices ?? null;
}
