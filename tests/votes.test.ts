import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import pg from "pg";
import { afterAll, beforeAll, expect, test } from "vitest";
import { database } from "@/lib/database";
import { Browser } from "./browser";
import { PUBLISHABLE_KEY } from "./database.mts";

const owner = new Browser();
const sql = new pg.Client(JSON.parse(process.env.TEST_POSTGRES!));
beforeAll(() => sql.connect());
afterAll(() => sql.end());

const result = async (slug: string) => (await new Browser().live(slug)).body;

test("a vote is counted and the voter sees the result", async () => {
  const { slug } = await owner.create();
  const answer = await new Browser().vote(slug, [1]);

  expect(answer).toMatchObject({
    choices: [1],
    live: { voters: 1, counts: [0, 1, 0] },
  });
  expect(await result(slug)).toMatchObject({ voters: 1, counts: [0, 1, 0] });
});

test("a second vote from the same browser does not count", async () => {
  const { slug } = await owner.create();
  const voter = new Browser();
  await voter.vote(slug, [0]);
  const second = await voter.vote(slug, [2]);

  expect(second.error).toMatch("already voted");
  expect(second.choices).toEqual([0]);
  expect(await result(slug)).toMatchObject({ voters: 1, counts: [1, 0, 0] });
});

test("the same page sent many times at once counts once", async () => {
  const { slug } = await owner.create();
  const voter = new Browser();
  const ballot = randomUUID();
  const answers = await Promise.all(
    Array.from({ length: 20 }, () => voter.vote(slug, [1], ballot)),
  );

  expect(answers.filter((answer) => !answer.error)).toHaveLength(1);
  expect(await result(slug)).toMatchObject({ voters: 1, counts: [0, 1, 0] });
});

test("many people voting at once are all counted", async () => {
  const { slug } = await owner.create();
  const answers = await Promise.all(
    Array.from({ length: 60 }, (_, i) => new Browser().vote(slug, [i % 3])),
  );

  expect(answers.every((answer) => !answer.error)).toBe(true);
  expect(await result(slug)).toMatchObject({
    voters: 60,
    counts: [20, 20, 20],
  });
});

test("someone who clears the cookie can vote again, as the README says", async () => {
  const { slug } = await owner.create();
  const voter = new Browser();
  await voter.vote(slug, [0]);
  voter.cookies.clear();
  await voter.vote(slug, [0]);

  expect((await result(slug)).voters).toBe(2);
});

test("each poll gets its own voter ID", async () => {
  const [first, second] = [await owner.create(), await owner.create()];
  const voter = new Browser();
  await voter.vote(first.slug, [0]);
  await voter.vote(second.slug, [0]);

  const { rows } = await sql.query(
    "select distinct voter from votes join polls on polls.id = poll_id where slug = any($1)",
    [[first.slug, second.slug]],
  );
  expect(rows).toHaveLength(2);
});

test("a multiple choice vote counts every pick and one person", async () => {
  const { slug } = await owner.create({ allowMultiple: true });
  const voter = new Browser();
  expect(await voter.vote(slug, [0, 2])).toMatchObject({
    choices: [0, 2],
    live: { voters: 1, counts: [1, 0, 1] },
  });
  await new Browser().vote(slug, [2]);
  expect((await voter.vote(slug, [1])).error).toMatch("already voted");

  expect(await result(slug)).toMatchObject({ voters: 2, counts: [1, 0, 2] });
});

test("votes that do not fit the poll are refused", async () => {
  const single = await owner.create();
  const multiple = await owner.create({ allowMultiple: true });

  expect((await new Browser().vote(single.slug, [])).error).toBe(
    "Pick an answer first.",
  );
  expect((await new Browser().vote(single.slug, [0, 1])).error).toBeTruthy();
  expect((await new Browser().vote(single.slug, [3])).error).toBeTruthy();
  expect((await new Browser().vote(multiple.slug, [1, 1])).error).toBeTruthy();
  expect(
    (await new Browser().vote(single.slug, [0], "not an id")).error,
  ).toBeTruthy();
  expect((await new Browser().vote("no-such-poll", [0])).error).toBe(
    "This poll was deleted.",
  );

  expect((await result(single.slug)).voters).toBe(0);
  expect((await result(multiple.slug)).voters).toBe(0);
});

test("a late vote does not count, and the voter sees the final result", async () => {
  const { slug, token } = await owner.create();
  await new Browser().vote(slug, [0]);
  await owner.end(slug, token);

  expect(await new Browser().vote(slug, [1])).toMatchObject({
    ended: true,
    live: { voters: 1, counts: [1, 0, 0] },
    error: expect.stringContaining("ended"),
  });
  expect((await result(slug)).voters).toBe(1);
});

test("the database refuses a late vote by its own clock", async () => {
  const { slug } = await owner.create();
  await sql.query(
    "update polls set expires_at = now() - interval '1 second' where slug = $1",
    [slug],
  );
  const { data } = await database().rpc("cast_vote", {
    poll_slug: slug,
    voter_id: randomUUID(),
    picked: [0],
  });

  expect(data).toBe("ended");
});

test("a poll with 1,500 votes is counted in full", async () => {
  const { slug } = await owner.create();
  await sql.query(
    `insert into votes (poll_id, voter, choices)
     select id, gen_random_uuid(), array[n % 3] from polls, generate_series(1, 1499) as n where slug = $1`,
    [slug],
  );
  const { data: rows } = await database()
    .from("votes")
    .select("voter, polls!inner(slug)")
    .eq("polls.slug", slug);
  expect(rows).toHaveLength(1000); // Supabase hands out 1,000 rows at most

  const { live } = await new Browser().vote(slug, [0]);
  expect(live).toMatchObject({ voters: 1500, counts: [500, 500, 500] });
});

test("private results are only for the owner", async () => {
  const { slug, token } = await owner.create({ isPublic: false });
  const voter = new Browser();
  const answer = await voter.vote(slug, [0]);
  expect(answer.choices).toEqual([0]);
  expect(answer.live).toBeUndefined();
  expect((await voter.vote(slug, [0])).live).toBeUndefined();

  for (const guess of [undefined, "wrong"]) {
    const refused = await voter.live(slug, guess);
    expect(refused.status).toBe(403);
    expect(refused.body).toEqual({ error: "The result is private" });
  }
  expect((await owner.live(slug, token)).body).toMatchObject({ voters: 1 });

  await owner.end(slug, token);
  expect((await new Browser().vote(slug, [0])).live).toBeUndefined();
  expect((await voter.live(slug)).status).toBe(403);
});

test("the publishable key cannot read or write anything", async () => {
  const { slug } = await owner.create();
  await new Browser().vote(slug, [0]);
  const { rows } = await sql.query("select id from polls where slug = $1", [
    slug,
  ]);
  const stranger = createClient(process.env.SUPABASE_URL!, PUBLISHABLE_KEY);

  const attempts = [
    stranger.from("polls").select("slug"),
    stranger.from("votes").select("choices"),
    stranger.from("polls").delete().eq("slug", slug),
    stranger
      .from("votes")
      .insert({ poll_id: rows[0].id, voter: randomUUID(), choices: [0] }),
    stranger.rpc("count_votes", { poll: rows[0].id }),
    stranger.rpc("cast_vote", {
      poll_slug: slug,
      voter_id: randomUUID(),
      picked: [0],
    }),
  ];
  for (const { data, error } of await Promise.all(attempts)) {
    expect(data).toBeNull();
    expect(error?.code).toBe("42501"); // permission denied
  }
  expect((await result(slug)).voters).toBe(1);
});
