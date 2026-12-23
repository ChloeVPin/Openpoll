"use server";

import bcrypt from "bcryptjs";
import { nanoid } from "nanoid";
import { z } from "zod";
import { database, explain } from "@/lib/database";
import {
  TOO_MANY_ATTEMPTS,
  clearPasswordAttempts,
  takePasswordAttempt,
} from "@/lib/password-attempts";
import {
  castVote,
  countVotes,
  findPoll,
  findVote,
  type Live,
  type StoredPoll,
} from "@/lib/polls";
import {
  isAdmin,
  readVoter,
  rememberAdmin,
  rememberVoter,
} from "@/lib/visitor";

const HOUR = 60 * 60 * 1000;
const LONGEST = 14 * 24 * HOUR;

const oneLine = z
  .string()
  .transform((text) => text.replace(/\s+/g, " ").trim());

const NewPoll = z.object({
  question: oneLine.pipe(
    z
      .string()
      .min(1, "Write a question first.")
      .max(255, "The question is too long."),
  ),
  options: z
    .array(
      oneLine.pipe(
        z.string().min(1).max(100, "One of the answers is too long."),
      ),
    )
    .min(2, "Add at least two answers.")
    .max(50, "A poll can have up to 50 answers.")
    .refine(
      (options) => new Set(options).size === options.length,
      "Two answers are the same.",
    ),
  isPublic: z.boolean(),
  allowMultiple: z.boolean(),
  hours: z
    .number()
    .int()
    .min(1)
    .max(LONGEST / HOUR),
  password: z
    .string()
    .refine(
      (password) => !bcrypt.truncates(password),
      "Use a shorter password.",
    ),
});

export type NewPoll = z.input<typeof NewPoll>;

type Failure = { error: string };

export async function createPoll(
  input: NewPoll,
): Promise<Failure | { adminPath: string }> {
  const { data, error: invalid } = NewPoll.safeParse(input);
  if (invalid) return { error: invalid.issues[0].message };

  const { data: poll, error } = await database()
    .from("polls")
    .insert({
      slug: nanoid(8),
      question: data.question,
      options: data.options,
      is_public: data.isPublic,
      allow_multiple: data.allowMultiple,
      admin_token: nanoid(16),
      admin_password: data.password
        ? await bcrypt.hash(data.password, 10)
        : null,
      expires_at: new Date(Date.now() + data.hours * HOUR).toISOString(),
    })
    .select()
    .single<StoredPoll>();
  if (error) return { error: explain(error) };

  if (poll.admin_password) await rememberAdmin(poll);
  return { adminPath: `/p/${poll.slug}/admin?token=${poll.admin_token}` };
}

export type VoteAnswer = {
  error?: string;
  /** The options that count for this browser. */
  choices?: number[];
  /** The result, when the voter may see it. */
  live?: Live;
  ended?: boolean;
};

const Ballot = z.uuid();
const Choices = z.array(z.number().int().min(0).max(49)).max(50);

/**
 * `ballot` is a random ID that comes with the page and becomes the voter's
 * cookie, so sending one page twice at the same moment is still one voter.
 */
export async function vote(
  slug: string,
  ballot: string,
  choices: number[],
): Promise<VoteAnswer> {
  if (
    !Ballot.safeParse(ballot).success ||
    !Choices.safeParse(choices).success
  ) {
    return {
      error: "That vote could not be read. Reload the page and try again.",
    };
  }
  if (choices.length === 0) return { error: "Pick an answer first." };

  const poll = await findPoll(slug);
  if (!poll) return { error: "This poll was deleted." };

  const voter = (await readVoter()) ?? ballot;
  const outcome = await castVote(slug, voter, choices);
  const live = poll.is_public ? await countVotes(poll) : undefined;

  switch (outcome) {
    case "counted":
      await rememberVoter(slug, voter);
      return { choices, live };
    case "already_voted":
      await rememberVoter(slug, voter);
      return {
        choices: (await findVote(poll, voter)) ?? [],
        live,
        error: "This browser already voted. The first vote counts.",
      };
    case "ended":
      return {
        ended: true,
        live,
        error: "This poll ended before your vote arrived.",
      };
    case "not_found":
      return { error: "This poll was deleted." };
    case "invalid":
      return {
        error:
          "Those answers do not fit this poll. Reload the page and try again.",
      };
  }
}

export async function unlock(
  slug: string,
  token: string | null,
  password: string,
): Promise<Failure | { ok: true }> {
  const poll = await findPoll(slug);
  if (!poll?.admin_password) return { error: "This poll has no password." };

  // Attempts without the admin link are counted apart, so someone who only
  // knows the poll cannot lock out the owner who has the link
  const attempts = `${poll.slug}:${poll.admin_token === token ? "link" : "no-link"}`;
  if (!takePasswordAttempt(attempts)) return { error: TOO_MANY_ATTEMPTS };
  if (!(await bcrypt.compare(password, poll.admin_password)))
    return { error: "That is not the password." };

  clearPasswordAttempts(attempts);
  await rememberAdmin(poll);
  return { ok: true };
}

const NOT_ALLOWED = "You need this poll's admin link or password to do that.";

/** Moves the end of a poll. An ended poll opens again from now. */
export async function extendPoll(
  slug: string,
  token: string | null,
  days: 1 | 7,
): Promise<Failure | Live> {
  const poll = await findPoll(slug);
  if (!poll || !(await isAdmin(poll, token))) return { error: NOT_ALLOWED };
  if (days !== 1 && days !== 7)
    return { error: "A poll can be extended by 1 or 7 days." };

  const now = Date.now();
  const from = Math.max(now, new Date(poll.expires_at).getTime());
  return moveEnd(poll, Math.min(from + days * 24 * HOUR, now + LONGEST));
}

export async function endPoll(
  slug: string,
  token: string | null,
): Promise<Failure | Live> {
  const poll = await findPoll(slug);
  if (!poll || !(await isAdmin(poll, token))) return { error: NOT_ALLOWED };
  return moveEnd(poll, Date.now());
}

async function moveEnd(
  poll: StoredPoll,
  time: number,
): Promise<Failure | Live> {
  const endsAt = new Date(time).toISOString();
  const { error } = await database()
    .from("polls")
    .update({ expires_at: endsAt })
    .eq("id", poll.id);
  return error
    ? { error: explain(error) }
    : countVotes({ ...poll, expires_at: endsAt });
}

/** Deletes the poll and, with it, every vote. */
export async function deletePoll(
  slug: string,
  token: string | null,
): Promise<Failure | { ok: true }> {
  const poll = await findPoll(slug);
  if (!poll || !(await isAdmin(poll, token))) return { error: NOT_ALLOWED };
  const { error } = await database().from("polls").delete().eq("id", poll.id);
  return error ? { error: explain(error) } : { ok: true };
}
