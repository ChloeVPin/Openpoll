<img src="public/logo.svg" alt="Open Poll" width="64">

# Open Poll

Self-hosted, open-source polling. Create a poll, share the link, and watch results update live. No account, no ads.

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
npm test
npm run build
```

When changing poll creation, voting, or administration, check the server actions, database policies, and expiration together. A local UI run without Supabase does not prove the connected flow.

## Admin password

Every poll has an admin link. If you also set a password, the link alone is not enough. After 5 wrong passwords, that poll refuses more for up to 15 minutes. The count is kept in the server's memory, so a restart clears it and each server process counts on its own.

## What is stored

- **Each poll:** the question, options and settings, when it was made and when it ends, an admin token, and the admin password as a bcrypt hash if you set one.
- **Each vote:** the choice, the time, and an ID that FingerprintJS works out from the voter's browser. The ID is the same in every poll on your instance, so one browser's votes can be linked. It stops simple repeat votes, not a determined cheat.
- **In the voter's browser:** which polls it voted in.
- **With Upstash:** the voter's IP address, for about two minutes.

The app does not delete ended polls by itself. The browser contacts your server and your Supabase project, which both see the visitor's IP address.

Terms of service and a privacy policy are the responsibility of each instance operator.

## License

[MIT](LICENSE)
