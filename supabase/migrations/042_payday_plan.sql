-- 042 — The plan for this payday follows you.
--
-- One nullable jsonb column on user_preferences: the answers given on "Plan
-- this payday" - how much of each card this salary pays, what goes to
-- savings, the lines added by hand, and any money kept out of it. See
-- src/features/payday/lib/paydayPlan.ts. No money moves and nothing is
-- logged by it: it only decides what is left to spend, and the next payday
-- starts from it.
--
-- Until it is applied, src/sync/preferences.ts leaves the column out of the
-- preferences push and retries (OPTIONAL_COLS), so everything else in the row
-- still syncs - the plan simply stays on the device it was made on.
--
-- Needs 003 (user_preferences). Safe to run twice: it adds one column if it
-- is not there, and touches nothing else.

alter table public.user_preferences
  add column if not exists payday_plan jsonb;

-- Check (read-only): expect one row, jsonb.
-- select column_name, data_type
-- from information_schema.columns
-- where table_schema = 'public' and table_name = 'user_preferences'
--   and column_name = 'payday_plan';
