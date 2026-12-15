-- 039 - Recurring transfers.
--
-- A recurring item can now move money between two of your own accounts on a
-- schedule: 10,000 from the payroll account to BPI savings on every payday.
-- It is a row in public.recurring like a bill or pay, with type 'transfer'
-- (023's column, free text, so nothing changes there), the account it leaves
-- in `account`, and the account it goes to in this new column.
--
-- Until it is applied, the app leaves to_account out of the recurring push
-- and retries (OPTIONAL_COLS in src/sync/columns.ts), so everything else
-- still syncs. A transfer made before then keeps where it goes on the device
-- that made it; another device sees it without a destination and asks for
-- one before it can be moved.
--
-- Needs 003 (recurring) and 023 (recurring.type). Safe to run twice: it adds
-- one nullable column if it is not there and touches no existing row.

alter table public.recurring
  add column if not exists to_account text;

comment on column public.recurring.to_account is
  'For type = transfer: the account the money goes to. account is where it leaves.';

comment on column public.recurring.type is
  'inflow = scheduled income, transfer = a move between own accounts, expense or null = bill.';

-- Check (read-only): expect one row, text.
-- select column_name, data_type
-- from information_schema.columns
-- where table_schema = 'public' and table_name = 'recurring'
--   and column_name = 'to_account';
