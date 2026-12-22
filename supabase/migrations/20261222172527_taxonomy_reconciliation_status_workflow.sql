-- Production originally received an early version of the reconciliation table
-- whose status check only allowed `pending`.  Keep all rows and every other
-- constraint intact; replace only that status check with the workflow used by
-- the admin API and UI.
do $$
declare
  status_constraint_name text;
begin
  select constraint_record.conname
    into status_constraint_name
  from pg_constraint constraint_record
  join pg_class relation on relation.oid = constraint_record.conrelid
  join pg_namespace schema_name on schema_name.oid = relation.relnamespace
  where schema_name.nspname = 'public'
    and relation.relname = 'taxonomy_reconciliation_items'
    and constraint_record.contype = 'c'
    and pg_get_constraintdef(constraint_record.oid) ilike '%status%'
  order by constraint_record.conname
  limit 1;

  if status_constraint_name is not null then
    execute format(
      'alter table public.taxonomy_reconciliation_items drop constraint %I',
      status_constraint_name
    );
  end if;

  alter table public.taxonomy_reconciliation_items
    add constraint taxonomy_reconciliation_items_status_check
    check (status in ('pending', 'in_progress', 'ready_for_approval', 'needs_clarification'));
end $$;
