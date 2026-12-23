import { afterEach, expect, test, vi } from "vitest";
import { Browser } from "./browser";

const PASSWORD = "correct horse";
const TOO_MANY = {
  error: "Too many password attempts. Try again in 15 minutes.",
};
const WRONG = { error: "That is not the password." };
const NOT_ALLOWED = {
  error: expect.stringContaining("admin link or password"),
};
const OK = { ok: true };

const owner = new Browser();
const isOpen = async (slug: string) =>
  !(await new Browser().vote(slug, [0])).error;

/** Checks an end time, give or take the seconds a test needs. */
function expectDaysFromNow(result: object, days: number) {
  const { endsAt } = result as { endsAt: string };
  expect((new Date(endsAt).getTime() - Date.now()) / 86_400_000).toBeCloseTo(
    days,
    2,
  );
}

afterEach(() => {
  vi.useRealTimers();
});

test("without a password, the admin link is enough", async () => {
  const { slug, token } = await owner.create();

  expectDaysFromNow(await new Browser().end(slug, token), 0);
  expect(await isOpen(slug)).toBe(false);
  expect(await new Browser().delete(slug, token)).toEqual(OK);
  expect((await new Browser().live(slug)).status).toBe(404);
});

test("a wrong or missing token is refused", async () => {
  const { slug } = await owner.create();

  for (const token of ["wrong", "", null]) {
    expect(await owner.end(slug, token)).toEqual(NOT_ALLOWED);
    expect(await owner.extend(slug, token, 1)).toEqual(NOT_ALLOWED);
    expect(await owner.delete(slug, token)).toEqual(NOT_ALLOWED);
  }
  expect(await isOpen(slug)).toBe(true);
});

test("with a password, the admin link alone is refused", async () => {
  const { slug, token } = await owner.create({
    password: PASSWORD,
    isPublic: false,
  });
  const thief = new Browser();

  expect(await thief.end(slug, token)).toEqual(NOT_ALLOWED);
  expect(await thief.extend(slug, token, 1)).toEqual(NOT_ALLOWED);
  expect(await thief.delete(slug, token)).toEqual(NOT_ALLOWED);
  expect((await thief.live(slug, token)).status).toBe(403);
  expect(await isOpen(slug)).toBe(true);
});

test("the password opens the poll, with or without the admin link", async () => {
  const { slug, token } = await owner.create({
    password: PASSWORD,
    isPublic: false,
  });

  for (const link of [token, null]) {
    const browser = new Browser();
    expect(await browser.unlock(slug, link, PASSWORD)).toEqual(OK);
    expect((await browser.live(slug, link ?? undefined)).status).toBe(200);
    expectDaysFromNow(await browser.extend(slug, link, 1), link ? 2 : 3);
  }
});

test("whoever sets a password does not have to type it again right away", async () => {
  const { slug, token } = await owner.create({ password: PASSWORD });
  expectDaysFromNow(await owner.end(slug, token), 0);
});

test("one poll's password does not open another poll", async () => {
  const mine = await owner.create({ password: PASSWORD });
  const other = await new Browser().create({ password: "something else" });
  const browser = new Browser();
  await browser.unlock(mine.slug, mine.token, PASSWORD);

  expect(await browser.delete(other.slug, other.token)).toEqual(NOT_ALLOWED);
});

test("after five wrong passwords, even the right one waits 15 minutes", async () => {
  const { slug } = await owner.create({ password: PASSWORD });
  const guesser = new Browser();

  for (let i = 0; i < 5; i++)
    expect(await guesser.unlock(slug, null, `guess ${i}`)).toEqual(WRONG);
  expect(await guesser.unlock(slug, null, PASSWORD)).toEqual(TOO_MANY);

  vi.useFakeTimers({ now: Date.now() + 15 * 60 * 1000, toFake: ["Date"] });
  expect(await guesser.unlock(slug, null, PASSWORD)).toEqual(OK);
});

test("guesses sent at the same time are limited too", async () => {
  const { slug } = await owner.create({ password: PASSWORD });
  const results = await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      new Browser().unlock(slug, null, `guess ${i}`),
    ),
  );

  expect(
    results.filter(
      (result) => "error" in result && result.error === WRONG.error,
    ),
  ).toHaveLength(5);
  expect(
    results.filter(
      (result) => "error" in result && result.error === TOO_MANY.error,
    ),
  ).toHaveLength(15);
});

test("a stranger's guesses do not lock out the owner's admin link", async () => {
  const { slug, token } = await owner.create({ password: PASSWORD });
  for (let i = 0; i < 6; i++)
    await new Browser().unlock(slug, "wrong token", `guess ${i}`);

  expect(await new Browser().unlock(slug, null, PASSWORD)).toEqual(TOO_MANY);
  expect(await new Browser().unlock(slug, token, PASSWORD)).toEqual(OK);
});

test("extending an ended poll opens it again from now", async () => {
  const { slug, token } = await owner.create();
  await owner.end(slug, token);
  vi.useFakeTimers({ now: Date.now() + 5 * 86_400_000, toFake: ["Date"] }); // five days later

  expectDaysFromNow(await owner.extend(slug, token, 1), 1);
  expect(await isOpen(slug)).toBe(true);
});

test("extending an open poll adds to the time it has left, up to 14 days", async () => {
  const { slug, token } = await owner.create({ hours: 48 });

  expectDaysFromNow(await owner.extend(slug, token, 7), 9);
  expectDaysFromNow(await owner.extend(slug, token, 7), 14);
});

test("a poll can only be extended by the steps on the page", async () => {
  const { slug, token } = await owner.create();
  for (const days of [-1, 0, 365, NaN]) {
    expect(await owner.extend(slug, token, days as 1)).toEqual({
      error: expect.stringContaining("1 or 7"),
    });
  }
});

test("polls that make no sense are not created", async () => {
  expect(await owner.submit({ question: "  \n " })).toEqual({
    error: "Write a question first.",
  });
  expect(await owner.submit({ options: ["Only one"] })).toEqual({
    error: "Add at least two answers.",
  });
  expect(await owner.submit({ options: ["Same", " Same "] })).toEqual({
    error: "Two answers are the same.",
  });
  expect(await owner.submit({ options: ["Yes", "x".repeat(101)] })).toEqual({
    error: "One of the answers is too long.",
  });
  expect(await owner.submit({ password: "x".repeat(73) })).toEqual({
    error: "Use a shorter password.",
  });
  expect(await owner.submit({ hours: 24 * 15 })).toHaveProperty("error");
});
