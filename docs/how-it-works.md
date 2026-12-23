# How it works

Browsers only talk to your Openpoll server. The server talks to Supabase with the secret key. The publishable key is not used, and the migration gives it no rights: it cannot list polls, votes or results.

## Votes

One vote is one row, however many answers it picks. Its key is the poll and the voter's ID, so the database itself refuses a second one, even if two arrive at the same moment. The function `cast_vote` checks that the poll is open and that the answers belong to it, and stores the vote in the same step.

`count_votes` counts inside the database. Supabase hands out 1,000 rows at a time, so counting anywhere else would get bigger polls wrong.

## Results

An open result asks the server for new numbers every 4 seconds, and pauses while its tab is hidden. It does not use Supabase Realtime.

If the result is private, the server only sends it to the poll's owner. Voters are told that their vote is counted.

## The admin link and password

The admin link holds a random key. Without a password, whoever has the link can manage the poll. With a password, they need that too.

After 5 wrong passwords, a poll refuses more for up to 15 minutes. People without the admin link are counted apart, so they cannot lock you out. The count is kept in the server's memory: a restart clears it, and each server process counts on its own.

There is no way to recover a lost link or password. You can still delete the poll in Supabase, in the table `polls`. Its votes go with it.

## Hosting

Openpoll runs anywhere that runs Node.js. Set the same values there as in `.env.local`, plus `SITE_URL`, the address people will use. Link previews need it.

- **Behind a proxy,** pass on the `Host` and `X-Forwarded-Proto` headers. Without the right host, Next.js refuses to create polls and take votes.
- **Limits:** Openpoll does not limit how often one address can vote, because a whole office or classroom can share one. If you need a limit, set it in your proxy.
- **Privacy policy and terms** are up to whoever runs the copy.
