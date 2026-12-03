-- D5 lets an admin revert a payment (invoice back to unpaid) and mark it paid again later.
-- Each payment of an invoice is one "posting": its purchase credit and any reversal share the
-- posting number, so posting stays idempotent while a re-payment can post again.
alter table app.hour_ledger add column posting int not null default 1 check (posting > 0);
drop index app.hour_ledger_invoice_once;
create unique index hour_ledger_invoice_once on app.hour_ledger (invoice_id, kind, posting)
  where invoice_id is not null;

-- Invoice numbers move from a BEFORE INSERT trigger to a column default, so clients
-- (and Prisma's generated types) see `number` as database-assigned. Still one sequence,
-- so a number is never reused.
create function app.next_invoice_number() returns text
language sql volatile as $$
  select app.setting_text('invoice_number_prefix') || '-'
    || to_char(now() at time zone 'Asia/Jakarta', 'YYYY') || '-'
    || lpad(nextval('app.invoice_number_seq')::text, 5, '0')
$$;
revoke all on function app.next_invoice_number() from public, anon, authenticated;
alter table app.invoices alter column number set default app.next_invoice_number();
drop trigger invoices_set_number on app.invoices;
drop function app.invoices_set_number();
