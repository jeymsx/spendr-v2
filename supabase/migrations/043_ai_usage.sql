-- 043 - Smart logging: a daily count for each person, and its switch.
--
-- ── 1. The count ──
--
-- spendr-ai (supabase/functions) asks Cloudflare to read a note's lines or a
-- recording. Its free plan has 10,000 units a day for everybody together, so
-- each person gets a number of goes a day and the count is kept here, where
-- only the server can write it: ai_usage has row-level security on and no
-- policy, and signed-in people have no rights to it at all.
--
-- count_ai_use adds one and says whether that was one too many, in one
-- statement, so two requests at the same moment cannot both take the last go.
-- The day is UTC, which starts at 8 AM in Manila: Cloudflare's own day, so
-- both limits start again together. The limit itself is sent by the function
-- (DAILY_LIMIT), the one place it is written down.
--
-- It holds a number for a day and nothing about what was asked. Rows older
-- than a week go when the same person next asks, and the rest with the account.
--
-- ── 2. The switch ──
--
-- One nullable column on user_preferences, {"on": true, "at": "..."}, so what
-- somebody chose holds on their other devices too. Null is never asked. It
-- keeps its own time because the row has only one: a device that changed its
-- currency would otherwise carry an old answer over a newer one, and turn on
-- something that was turned off.
--
-- ── Before it runs ──
--
-- The app works without it. The column is optional (OPTIONAL_COLS), so the
-- switch stays on the device it was turned on; and spendr-ai answers `off`
-- when it cannot count, so nothing is sent to Cloudflare. RUN THIS BEFORE
-- DEPLOYING spendr-ai, or smart logging will say it is not available.
--
-- Safe to run twice. Nothing existing is rewritten.

-- ── 1 ──

create table if not exists public.ai_usage (
  user_id  uuid not null references auth.users (id) on delete cascade,
  day      date not null,
  used     integer not null default 0,
  primary key (user_id, day)
);

-- On, with no policy: nobody reaches it through the API. The service role,
-- which the edge function uses, is not held by it.
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from public, anon, authenticated;

-- true: that was one too many, and it was not counted.
create or replace function public.count_ai_use(p_user_id uuid, p_limit integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'utc')::date;
begin
  delete from public.ai_usage where user_id = p_user_id and day < v_day - 7;

  if p_limit < 1 then
    return true;
  end if;

  insert into public.ai_usage as u (user_id, day, used)
  values (p_user_id, v_day, 1)
  on conflict (user_id, day) do update set used = u.used + 1 where u.used < p_limit;

  -- No row written: the update's own condition refused it.
  return not found;
end;
$$;

revoke execute on function public.count_ai_use(uuid, integer) from public, anon, authenticated;
grant execute on function public.count_ai_use(uuid, integer) to service_role;

-- ── 2 ──

alter table public.user_preferences add column if not exists smart_logging jsonb;

-- ── Check it applied ────────────────────────────────────────────────────────
-- Read-only. Expect: true, 0, false, false, true, 1.
--
--   select
--     (select relrowsecurity from pg_class where oid = 'public.ai_usage'::regclass) as rls,
--     (select count(*) from pg_policies where tablename = 'ai_usage') as policies,
--     has_function_privilege('anon', 'public.count_ai_use(uuid, integer)', 'execute') as anon,
--     has_function_privilege('authenticated', 'public.count_ai_use(uuid, integer)', 'execute') as signed_in,
--     has_function_privilege('service_role', 'public.count_ai_use(uuid, integer)', 'execute') as server,
--     (select count(*) from information_schema.columns
--       where table_name = 'user_preferences' and column_name = 'smart_logging') as switch;
