<img src="public/logo.svg" alt="Open Poll" width="64">

# Open Poll

Free, open-source polling. Create a poll, share the link, and watch results update live. No account, no ads, no tracking.

## Run

```sh
npm install
npm run dev
```

Set the Supabase values in `.env.local` before using a connected database:

```sh
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
```

Optional rate limiting with Upstash Redis:

```sh
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
```

## Verify

```sh
npm run lint
npm run build
```

When changing poll creation, voting, or administration, check the server actions, database policies, and expiration together. A local UI run without Supabase does not prove the connected flow.

## License

[MIT](LICENSE)
