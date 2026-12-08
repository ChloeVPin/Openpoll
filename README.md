<img src="public/logo.svg" alt="Open Poll" width="64">

# Open Poll

Self-hosted, open-source polling. Create a poll, share the link, and watch results update live. No account, no ads, no tracking.

There is no official hosted instance: run your own copy anywhere that runs Node.js.

## Install

```sh
npm install
cp .env.example .env.local
```

Set the Supabase values in `.env.local`. Upstash is optional and only used for vote rate limiting.

## Run

```sh
npm run dev     # development server
npm run build
npm run start   # production server
```

## Verify

```sh
npm run lint
npm run build
```

When changing poll creation, voting, or administration, check the server actions, database policies, and expiration together. A local UI run without Supabase does not prove the connected flow.

Terms of service and a privacy policy are the responsibility of each instance operator.

## License

[MIT](LICENSE)
