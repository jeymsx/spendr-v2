-- 038 — The year's game plan follows you.
--
-- One nullable jsonb column on user_preferences: the game plan taken at the
-- end of the yearly Wrapped - which moves were kept, and what each set up.
-- See src/lib/yearPlanStore.js. The budget and the goals a plan writes are
-- ordinary categories and goals, which already sync; this only remembers
-- the plan itself, so each month of the new year can show how it is going
-- on every device.
--
-- Until it is applied, lib/sync.js leaves the column out of the preferences
-- push and retries (OPTIONAL_COLS), so everything else in the row still
-- syncs - the plan simply stays on the device it was taken on.
--
-- Needs 003 (user_preferences). Safe to run twice: it adds one column if it
-- is not there, and touches nothing else.

alter table public.user_preferences
  add column if not exists year_plan jsonb;

-- Check (read-only): expect one row, jsonb.
-- select column_name, data_type
-- from information_schema.columns
-- where table_schema = 'public' and table_name = 'user_preferences'
--   and column_name = 'year_plan';
