# Contributing

You need Node.js 22.18 or newer, on macOS or Linux. You don't need Supabase or Docker.

## Run it

```sh
npm install
npm run db     # a throwaway database, and the two settings for .env.local
npm run dev    # in a second terminal
```

`npm run db` starts Postgres and PostgREST with the roles of a Supabase project and runs the migration. The first time, it downloads both into `node_modules/.cache` (about 380 MB on a Mac, less on Linux). Everything in the database is gone when you stop it.

## Check it

```sh
npm run types
npm run lint
npm test
npm run build
```

`npm test` starts its own throwaway database, so the tests cover the real SQL and its permissions.

## Change the database

Add a new file to `supabase/migrations` instead of editing an old one, since people have already run those. A new table or function needs its own `grant` to `service_role`, and nothing for `anon` or `authenticated`.
