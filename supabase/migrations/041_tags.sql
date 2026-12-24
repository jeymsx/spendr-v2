-- 041 - Tags on transactions, and trips.
--
-- ── 1. Tags ──
--
-- transactions.tags: the words an entry is grouped by, across categories, as a
-- list of lower-case words without the # (src/shared/lib/tagWords.ts). Null for
-- none, so nothing existing is rewritten.
--
-- transactions.outside_limits: true on spending that belongs to a trip kept out
-- of the monthly category limits. The app works it out from the tags
-- (src/db/tags.ts); null otherwise.
--
-- ── 2. Trips ──
--
-- What a tag was given beyond its word: dates, a budget, or both. One row per
-- tag (src/features/tags/lib/tags.ts). It moves no money and is in no total.
--
--   starts_on, ends_on   'YYYY-MM-DD' in the person's own time, both or neither
--   budget, currency     what it was meant to cost, and in what
--   outside_limits       its spending stays out of the monthly category limits
--
-- Synced like the other small tables, with the same guards as 037's wishes.
--
-- The app works before this runs: tags are optional columns (OPTIONAL_COLS) and
-- trips an optional table (optionalSync), so both stay on the device they were
-- made on until it has. It can run at any time; best before the version that
-- has tags goes out, since a tag given before it runs is not sent again until
-- its entry is next changed.
--
-- Safe to run twice.

-- ── 1 ──

alter table public.transactions add column if not exists tags text[] null;
alter table public.transactions add column if not exists outside_limits boolean null;

do $$
begin
  -- Eight tags of 24 letters at most, with room to spare. Rows already here have none.
  if not exists (select 1 from pg_constraint where conname = 'transactions_tags_size') then
    alter table public.transactions add constraint transactions_tags_size
      check (tags is null or (cardinality(tags) <= 20 and octet_length(tags::text) <= 2000)) not valid;
  end if;
end
$$;

-- ── 2 ──

create table if not exists public.trips (
  id              uuid not null default gen_random_uuid (),
  user_id         uuid not null,
  sync_id         uuid null,

  tag             text not null default '',
  starts_on       text null,
  ends_on         text null,
  budget          numeric null,
  currency        text null,
  outside_limits  boolean not null default true,

  created_at      timestamp with time zone null default now(),
  -- Sent by the client, which compares it to decide which copy is newer.
  updated_at      timestamp with time zone null,

  constraint trips_pkey primary key (id),
  constraint trips_user_id_fkey foreign key (user_id) references auth.users (id) on delete cascade,
  constraint trips_size check (
    char_length(tag) <= 100
    and (starts_on is null or char_length(starts_on) <= 10)
    and (ends_on is null or char_length(ends_on) <= 10)
    and (currency is null or char_length(currency) <= 10)
  )
);

create unique index if not exists trips_user_sync_id_key on public.trips (user_id, sync_id);
create index if not exists trips_user_id_idx on public.trips (user_id);

-- Who can see a trip: only its owner, asked once per query (036).
alter table public.trips enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies
                  where schemaname = 'public' and tablename = 'trips'
                    and policyname = 'trips: own rows only') then
    create policy "trips: own rows only"
      on public.trips for all
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;
end
$$;

-- A deleted trip reaches the other devices (record_deletion, 019), its last
-- versions are kept for 30 days (record_history, 025), and an older copy
-- cannot overwrite a newer one (skip_stale_update, 032).
drop trigger if exists trips_record_deletion on public.trips;
create trigger trips_record_deletion
  after delete on public.trips
  for each row execute function public.record_deletion();

drop trigger if exists trips_record_history on public.trips;
create trigger trips_record_history
  after delete or update on public.trips
  for each row execute function public.record_history();

drop trigger if exists trips_skip_stale_update on public.trips;
create trigger trips_skip_stale_update
  before update on public.trips
  for each row execute function public.skip_stale_update();

-- At most 1,000 per account, counted once per insert statement (035).
drop trigger if exists trips_row_cap on public.trips;
create trigger trips_row_cap
  after insert on public.trips
  referencing new table as added
  for each statement execute function public.enforce_row_cap('1000');

-- Heard live on the other devices (030).
do $$
begin
  if not exists (select 1 from pg_publication_tables
                  where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'trips') then
    alter publication supabase_realtime add table public.trips;
  end if;
end
$$;
