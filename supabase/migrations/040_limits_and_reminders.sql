-- 040 - What a budget limit used to be, reminders that cannot be lost, and
-- limits on the tables 035 missed.
--
-- ── 1. What a limit used to be ──
--
-- A category that carries its budget over measures each past month against its
-- limit. It only had today's, so raising one credited every month since the
-- carry began. past_limits keeps the earlier ones: a jsonb list of
-- { before: 'YYYY-MM', limit }, each holding for the months before its own
-- (features/budget/lib/rollover.ts). Nullable, so nothing existing is rewritten.
--
-- ── 2. Reminders ──
--
-- send-reminders marked a reminder sent when it took it, before it went out, so
-- a run that stopped halfway lost the rest. It now takes one by stamping
-- claimed_at, and marks sent_at once it has gone. RUN THIS BEFORE DEPLOYING
-- that version of the function, which needs the column; the version before it
-- ignores it.
--
-- ── 3. Limits ──
--
-- 035 capped the tables that existed as features and missed four. The most any
-- account has today: 47 reminders, 3 devices, 28 badges.
--
--   counts   reminders 2,000   push_subscriptions 50   badges 1,000
--   sizes    checked on every new write (NOT VALID: rows already here are not
--            re-checked), far above anything real
--
-- deletions gets no count. Its rows are written by record_deletion (014), one
-- for each row deleted, so a cap would refuse the delete itself, and counting on
-- each one would make a big delete crawl. What was open is that anyone signed in
-- could also write to it directly. The app never does - it reads them, and
-- removes one when something is restored - so that right is taken away.
-- record_deletion runs with its owner's rights and is not affected.
--
-- ── 4. Row-level security, written down ──
--
-- templates and user_preferences have had it since the beginning, switched on by
-- hand in the dashboard, and no migration said so: a database built from these
-- files alone would have left both open. 001 does say it for the five tables it
-- creates, but 003 writes those out again without it, so all seven are here.
-- This changes nothing where it is on.
--
-- The app works before this runs: past_limits is optional (OPTIONAL_COLS), so
-- what a limit used to be stays on the device that changed it.
--
-- Safe to run twice.

-- ── 1 ──

alter table public.categories add column if not exists past_limits jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'categories_past_limits_size') then
    alter table public.categories add constraint categories_past_limits_size
      check (past_limits is null or octet_length(past_limits::text) <= 20000) not valid;
  end if;
end
$$;

-- ── 2 ──

alter table public.reminders add column if not exists claimed_at timestamptz;

-- ── 3 ── counts

do $$
declare
  caps constant jsonb := '{ "reminders": 2000, "push_subscriptions": 50, "badges": 1000 }';
  t text;
begin
  for t in select jsonb_object_keys(caps)
  loop
    execute format('drop trigger if exists %I on public.%I', t || '_row_cap', t);
    execute format(
      'create trigger %I after insert on public.%I
         referencing new table as added
         for each statement execute function public.enforce_row_cap(%L)',
      t || '_row_cap', t, caps ->> t);
  end loop;
end
$$;

-- ── 3 ── sizes

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'reminders_size') then
    alter table public.reminders add constraint reminders_size
      check (char_length(tag) <= 1000 and char_length(title) <= 1000
             and char_length(body) <= 4000 and char_length(url) <= 2000) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'push_subscriptions_size') then
    alter table public.push_subscriptions add constraint push_subscriptions_size
      check (char_length(endpoint) <= 4000 and char_length(p256dh) <= 500 and char_length(auth) <= 500
             and (user_agent is null or char_length(user_agent) <= 2000)) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'badges_size') then
    alter table public.badges add constraint badges_size
      check (char_length(key) <= 500) not valid;
  end if;
end
$$;

-- ── 3 ── deletions

revoke insert, update on public.deletions from anon, authenticated;

-- ── 4 ──

do $$
declare
  t text;
begin
  foreach t in array array[
    'accounts', 'categories', 'debts', 'recurring', 'templates', 'transactions', 'user_preferences'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    -- By table, not by name: the live ones were named by hand.
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t) then
      execute format(
        'create policy %I on public.%I for all
           using ((select auth.uid()) = user_id)
           with check ((select auth.uid()) = user_id)',
        t || ': own rows only', t);
    end if;
  end loop;
end
$$;
