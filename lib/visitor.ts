import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { z } from "zod";
import type { StoredPoll } from "@/lib/polls";

/**
 * Two cookies, both only sent to the pages of one poll:
 * - the voter cookie is a random ID, set when you vote
 * - the admin cookie remembers a correct admin password until the browser closes
 */
const VOTER = "openpoll_voter";
const ADMIN = "openpoll_admin";

const YEAR = 60 * 60 * 24 * 365;

const options = async (slug: string) => ({
  path: `/p/${slug}`,
  httpOnly: true,
  sameSite: "lax" as const,
  secure: (await headers()).get("x-forwarded-proto") === "https",
});

export async function readVoter(): Promise<string | null> {
  const value = (await cookies()).get(VOTER)?.value;
  return z.uuid().safeParse(value).data ?? null;
}

export async function rememberVoter(slug: string, voter: string) {
  (await cookies()).set(VOTER, voter, {
    ...(await options(slug)),
    maxAge: YEAR,
  });
}

/** Only the server can work this out, and it changes with the password. */
const adminPass = (poll: StoredPoll) =>
  createHash("sha256")
    .update(`${poll.admin_token}:${poll.admin_password}`)
    .digest("hex");

export async function rememberAdmin(poll: StoredPoll) {
  (await cookies()).set(ADMIN, adminPass(poll), await options(poll.slug));
}

/** Without a password the admin link is the key. With one, the link is not enough. */
export async function isAdmin(
  poll: StoredPoll,
  token?: string | null,
): Promise<boolean> {
  if (!poll.admin_password) return poll.admin_token === token;
  return (await cookies()).get(ADMIN)?.value === adminPass(poll);
}
