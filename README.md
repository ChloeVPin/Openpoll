<img src="public/logo.svg" alt="Open Poll" width="64">

# Open Poll

Free, open-source polling. Create a poll, share the link, and watch results update live. No account, no ads, no tracking.

## Run

```sh
npm install
npm run dev
```

Set the Supabase values in `.env.local`:

```sh
cp .env.example .env.local
```

Upstash is optional and only used for vote rate limiting.

## Verify

```sh
npm run lint
npm run build
```

When changing poll creation, voting, or administration, check the server actions, database policies, and expiration together. A local UI run without Supabase does not prove the connected flow.

## License

[MIT](LICENSE)
