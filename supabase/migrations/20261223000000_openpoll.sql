-- Everything Openpoll needs in the database. Run it once, in an empty project.

create table public.polls (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  question text not null check (char_length(question) between 1 and 255),
  options text[] not null check (cardinality(options) between 2 and 50),
  is_public boolean not null,
  allow_multiple boolean not null,
  admin_token text not null,
  admin_password text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

-- One row is one voter's whole answer, however many options it picks. The
-- primary key is what stops a second vote, even two sent at the same moment.
create table public.votes (
  poll_id uuid not null references public.polls on delete cascade,
  voter uuid not null,
  choices smallint[] not null, -- positions in polls.options, from 0
  created_at timestamptz not null default now(),
  primary key (poll_id, voter)
);

-- Checks and stores one vote. Returns 'counted', or why it was not.
create function public.cast_vote(poll_slug text, voter_id uuid, picked smallint[])
returns text
language plpgsql
set search_path = ''
as $$
declare
  poll public.polls;
begin
  -- The lock makes a vote wait if the poll is being ended or deleted right now.
  select * into poll from public.polls where slug = poll_slug for share;

  if not found then
    return 'not_found';
  end if;

  if poll.expires_at <= clock_timestamp() then
    return 'ended';
  end if;

  if coalesce(cardinality(picked), 0) = 0
    or (cardinality(picked) > 1 and not poll.allow_multiple)
    or cardinality(picked) <> (
      select count(distinct choice)
      from unnest(picked) as choice
      where choice between 0 and cardinality(poll.options) - 1
    )
  then
    return 'invalid';
  end if;

  insert into public.votes (poll_id, voter, choices)
  values (poll.id, voter_id, picked)
  on conflict do nothing;

  if not found then
    return 'already_voted';
  end if;

  return 'counted';
end;
$$;

-- How many people voted, and how many picked each option, in the poll's order.
create function public.count_votes(poll uuid)
returns table (voters bigint, counts bigint[])
language sql
stable
set search_path = ''
as $$
  with picked as (
    select choice, count(*) as votes
    from public.votes, unnest(votes.choices) as choice
    where votes.poll_id = poll
    group by choice
  )
  select
    (select count(*) from public.votes where votes.poll_id = polls.id),
    array(
      select coalesce(picked.votes, 0)
      from generate_series(0, cardinality(polls.options) - 1) as position
      left join picked on picked.choice = position
      order by position
    )
  from public.polls
  where polls.id = poll;
$$;

-- Only Openpoll's server, which holds the secret key, may read or write.
-- The publishable key gets nothing: it cannot list polls, votes or results.
alter table public.polls enable row level security;
alter table public.votes enable row level security;

revoke all on public.polls, public.votes from anon, authenticated;
revoke all on function public.cast_vote, public.count_votes from public, anon, authenticated;

grant select, insert, update, delete on public.polls, public.votes to service_role;
grant execute on function public.cast_vote, public.count_votes to service_role;
