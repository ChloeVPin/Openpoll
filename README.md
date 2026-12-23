<img src="app/icon.svg" alt="Openpoll" width="64">

# Openpoll

A self-hosted polling app with live results and no accounts.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/poll-dark.webp">
  <img src="docs/poll-light.webp" alt="The same sheet twice. On the left a question with four answers, one marked with a blue stroke, and a Vote button. On the right the answers have become the result, each with a bar, a percentage and a number of votes." width="720">
</picture>

## Set up

You need [Node.js](https://nodejs.org) 22.18 or newer and a new, empty [Supabase](https://supabase.com) project.

1. Get Openpoll.

   ```sh
   git clone https://github.com/ChloeVPin/Openpoll.git
   cd Openpoll
   npm install
   cp .env.example .env.local
   ```

2. In Supabase, open the **SQL Editor**, paste all of [`20261223000000_openpoll.sql`](supabase/migrations/20261223000000_openpoll.sql) and run it.
3. Fill in `.env.local`. `SUPABASE_URL` is the project URL in the **Connect** dialog. `SUPABASE_SECRET_KEY` is under **Settings > API Keys** and starts with `sb_secret_`.
4. Start it, then open <http://localhost:3000>. If something is missing, the page says what.

   ```sh
   npm run build
   npm run start
   ```

To put it online, see [Hosting](docs/how-it-works.md#hosting).

## Use

Write a question and its answers, then press **Create poll**. The next page has the link to share. Save that page's own address too: it is the only way back to add time, end the poll or delete it.

If you add a password, the saved address is not enough on its own.

## What is stored

- **Each poll:** the question, the answers, the settings, when it was made and when it ends. Also the key in its admin link and, if you set a password, a bcrypt hash of it.
- **Each vote:** the answers picked, the time, and a random ID. A cookie keeps the same ID in the voter's browser for a year. It is set when they vote, and every poll gets its own.

The cookie stops a second vote from the same browser. It cannot stop someone who clears it, opens another browser or writes a script, so don't use Openpoll where that would matter.

Pages load nothing from other sites, and Openpoll does not store IP addresses. Your host may log them. Polls stay until you delete them.

## Docs

[How it works](docs/how-it-works.md) · [Contributing](CONTRIBUTING.md)

## License

[MIT](LICENSE). The typeface is [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk), under the SIL Open Font License.
