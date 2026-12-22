import bcrypt from "bcryptjs";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  deletePollAction,
  endPollAction,
  extendPollAction,
  verifyPasswordAction,
} from "@/app/actions";

type Row = {
  slug: string;
  admin_token: string;
  admin_password: string | null;
  expires_at: string | null;
};

const db = vi.hoisted(() => ({ polls: [] as unknown[] }));
const polls = db.polls as Row[];

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

// Stands in for the few Supabase calls the admin actions make
vi.mock("@/lib/supabase/server", () => ({
  createServiceClient: () => ({
    from: () => {
      const rows = db.polls as Row[];
      const find = (slug: string) => rows.find((row) => row.slug === slug);
      return {
        select: () => ({
          eq: (_: string, slug: string) => ({
            single: async () => ({ data: find(slug) ?? null, error: null }),
          }),
        }),
        update: (values: Partial<Row>) => ({
          eq: async (_: string, slug: string) => {
            Object.assign(find(slug) ?? {}, values);
            return { error: null };
          },
        }),
        delete: () => ({
          eq: async (_: string, slug: string) => {
            rows.splice(rows.findIndex((row) => row.slug === slug), 1);
            return { error: null };
          },
        }),
      };
    },
  }),
}));

const NOW = new Date("2026-03-10T12:00:00Z");
const TOKEN = "the-admin-token";
const PASSWORD = "correct horse";
const TOO_MANY = "Too many password attempts. Try again in 15 minutes.";

const daysFromNow = (days: number) =>
  new Date(NOW.getTime() + days * 24 * 60 * 60 * 1000).toISOString();

let nextSlug = 0;

/** Adds a poll with its own slug, so attempts in one test do not count in another. */
function addPoll(values: Partial<Row> = {}) {
  const poll: Row = {
    slug: `poll-${nextSlug++}`,
    admin_token: TOKEN,
    admin_password: null,
    expires_at: daysFromNow(1),
    ...values,
  };
  polls.push(poll);
  return poll;
}

const addLockedPoll = () =>
  addPoll({ admin_password: bcrypt.hashSync(PASSWORD, 4) });

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  polls.length = 0;
});

afterEach(() => {
  vi.useRealTimers();
});

test("without a password, the admin link is enough", async () => {
  const poll = addPoll();

  expect(await endPollAction(poll.slug, TOKEN)).toEqual({ success: true });
  expect(poll.expires_at).toBe(NOW.toISOString());
});

test("without a password, a wrong or missing token is refused", async () => {
  const poll = addPoll();

  for (const token of ["wrong", "", null]) {
    expect(await deletePollAction(poll.slug, token)).toEqual({
      error: "Unauthorized",
    });
  }
  expect(polls).toHaveLength(1);
});

test("with a password, the admin link alone is refused by every action", async () => {
  const poll = addLockedPoll();
  const before = { ...poll };
  const refused = { error: "Unauthorized" };

  expect(await endPollAction(poll.slug, TOKEN)).toEqual(refused);
  expect(await extendPollAction(poll.slug, 1, TOKEN)).toEqual(refused);
  expect(await deletePollAction(poll.slug, TOKEN)).toEqual(refused);
  expect(polls).toEqual([before]);
});

test("the right password is accepted, with or without the admin link", async () => {
  const poll = addLockedPoll();

  expect(await verifyPasswordAction(poll.slug, null, PASSWORD)).toEqual({
    success: true,
  });
  expect(await deletePollAction(poll.slug, TOKEN, PASSWORD)).toEqual({
    success: true,
  });
  expect(polls).toHaveLength(0);
});

test("after five wrong passwords, even the right one waits 15 minutes", async () => {
  const { slug } = addLockedPoll();

  for (let i = 0; i < 5; i++) {
    expect(await verifyPasswordAction(slug, null, `guess ${i}`)).toEqual({
      error: "Incorrect password",
    });
  }
  expect(await verifyPasswordAction(slug, null, PASSWORD)).toEqual({
    error: TOO_MANY,
  });
  expect(await deletePollAction(slug, null, PASSWORD)).toEqual({
    error: TOO_MANY,
  });

  vi.setSystemTime(NOW.getTime() + 15 * 60 * 1000);
  expect(await verifyPasswordAction(slug, null, PASSWORD)).toEqual({
    success: true,
  });
});

test("guesses sent at the same time are limited too", async () => {
  const { slug } = addLockedPoll();

  const results = await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      verifyPasswordAction(slug, null, `guess ${i}`),
    ),
  );

  expect(results.filter((r) => r.error === "Incorrect password")).toHaveLength(
    5,
  );
  expect(results.filter((r) => r.error === TOO_MANY)).toHaveLength(15);
});

test("a stranger's guesses do not lock out the owner's admin link", async () => {
  const { slug } = addLockedPoll();

  for (let i = 0; i < 6; i++) {
    await verifyPasswordAction(slug, "wrong token", `guess ${i}`);
  }

  expect(await verifyPasswordAction(slug, null, PASSWORD)).toEqual({
    error: TOO_MANY,
  });
  expect(await verifyPasswordAction(slug, TOKEN, PASSWORD)).toEqual({
    success: true,
  });
});

test("the right password clears the count", async () => {
  const { slug } = addLockedPoll();

  for (let round = 0; round < 3; round++) {
    for (let i = 0; i < 4; i++) {
      await verifyPasswordAction(slug, TOKEN, `guess ${i}`);
    }
    expect(await verifyPasswordAction(slug, TOKEN, PASSWORD)).toEqual({
      success: true,
    });
  }
});

test("extending an ended poll reopens it from now", async () => {
  const poll = addPoll({ expires_at: daysFromNow(-5) });

  expect(await extendPollAction(poll.slug, 1, TOKEN)).toEqual({
    success: true,
    expires_at: daysFromNow(1),
  });
  expect(poll.expires_at).toBe(daysFromNow(1));
});

test("extending an open poll adds to the time it has left", async () => {
  const poll = addPoll({ expires_at: daysFromNow(2) });

  await extendPollAction(poll.slug, 7, TOKEN);
  expect(poll.expires_at).toBe(daysFromNow(9));
});

test("a poll cannot be extended past 14 days from now", async () => {
  const poll = addPoll({ expires_at: daysFromNow(10) });

  await extendPollAction(poll.slug, 7, TOKEN);
  expect(poll.expires_at).toBe(daysFromNow(14));
});
