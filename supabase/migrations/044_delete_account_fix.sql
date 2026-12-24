-- 044 - Delete account works for an account that has anything in it.
--
-- Deleting an account deletes its rows, and each row's delete fires the two
-- triggers that keep a note of it: record_deletion (014), for the other
-- devices, and record_history (025), for putting a change back. Both notes
-- belong to the account - and by then the account is gone. The note was
-- refused by its own foreign key, and the refusal undid the whole delete. So
-- delete_my_account() (035) failed for everybody with a transaction, an
-- account or a preference saved.
--
-- When the account itself is going there is nobody left to tell and nothing
-- to put back, so neither keeps a note then. Nothing else about them changes:
-- the rest of each function is 014's and 025's, as it was.
--
-- The app needs no change, and works as it does now before this runs.
--
-- Safe to run twice: it replaces two functions and touches no rows.

create or replace function public.record_deletion()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  rec jsonb := to_jsonb(old);
  key text;
begin
  -- The account is being deleted, and this row with it.
  if not exists (select 1 from auth.users where id = old.user_id) then
    return old;
  end if;

  -- Through jsonb, not old.<column>: the tables do not share a key column,
  -- and PL/pgSQL resolves every field an expression names (see 014).
  if tg_table_name = 'transactions' then
    key := rec ->> 'tx_id';
  else
    key := rec ->> 'sync_id';
  end if;

  -- Nothing stable to point at. Better silent than a tombstone under a key
  -- no client can match, which would never be applied and never expire.
  if key is null or key = '' then
    return old;
  end if;

  insert into public.deletions (user_id, table_name, row_key)
  values (old.user_id, tg_table_name, key)
  on conflict (user_id, table_name, row_key)
    do update set deleted_at = now();

  return old;
end;
$$;

create or replace function public.record_history()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  was jsonb := to_jsonb(old);
begin
  -- An update that changes nothing but its stamp is not a change.
  if tg_op = 'UPDATE' and (was - 'updated_at') = (to_jsonb(new) - 'updated_at') then
    return new;
  end if;

  -- The account is being deleted, and this row with it.
  if tg_op = 'DELETE' and not exists (select 1 from auth.users where id = old.user_id) then
    return old;
  end if;

  insert into public.row_history (user_id, table_name, row_id, row_key, op, old_row)
  values (
    old.user_id, tg_table_name, was ->> 'id',
    coalesce(was ->> 'tx_id', was ->> 'sync_id'), tg_op, was
  );

  -- Thirty days is long enough to notice. Older versions go as new ones come.
  delete from public.row_history
   where id in (
     select id from public.row_history
      where user_id = old.user_id and changed_at < now() - interval '30 days'
      order by changed_at
      limit 50
   );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

-- As 026 left them: triggers, and nothing anybody can call.
revoke execute on function public.record_deletion() from public, anon, authenticated;
revoke execute on function public.record_history() from public, anon, authenticated;

-- ── Check it applied ────────────────────────────────────────────────────────
-- Read-only. Expect two rows, both true.
--
--   select proname, prosrc like '%The account is being deleted%' as fixed
--     from pg_proc where proname in ('record_deletion', 'record_history');
