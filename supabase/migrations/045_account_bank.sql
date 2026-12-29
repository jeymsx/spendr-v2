-- 045 - Which bank an account is at, apart from what it is called.
--
-- An account's name was also its bank: the logo and the colours were read off
-- it, and since a name can only be used once, so could a bank. A second account
-- at the same bank had to be called something the logo could still be guessed
-- from.
--
-- accounts.bank: the bank, wallet or company, as the person picked or typed it
-- ("GoTyme"). Any number of accounts can have the same one. Null means it was
-- never said, and the app goes on reading it off the name as it always has, so
-- nothing here is filled in for the accounts there already are.
--
-- Not `design`: that holds the pattern on the card's face, one of a fixed list,
-- and anything else in it is drawn as the plain one.
--
-- Nothing else changes. The name is still what a transaction, a bill, a goal
-- and a sub-account find an account by, and still unique for each person.
--
-- The app works before this runs: bank is an optional column (OPTIONAL_COLS in
-- src/sync/columns.ts), so it stays on the device it was set on until it has.
-- And a version of the app from before it goes on working after: it does not
-- read the column and never sends it, so it cannot clear one either. Run it
-- before the version that has banks goes out, since one set before it runs is
-- not sent again until its account is next changed.
--
-- Adding an empty column rewrites no rows. Safe to run twice.

alter table public.accounts add column if not exists bank text null;

do $$
begin
  -- The app stops at 40 letters; this is room to spare. Rows already here have none.
  if not exists (select 1 from pg_constraint where conname = 'accounts_bank_size') then
    alter table public.accounts add constraint accounts_bank_size
      check (bank is null or char_length(bank) <= 200) not valid;
  end if;
end
$$;
