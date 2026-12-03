-- D10 accounts and corrections: admin-created accounts with a forced first password change,
-- deactivation that keeps history, account credit from refunds applied to the next invoice.

alter table app.profiles
  add column is_active boolean not null default true,
  add column must_change_password boolean not null default false;

-- A signed credit ledger per student: + when a refund is kept as credit, − when applied.
create table app.account_credits (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references app.profiles,
  amount bigint not null check (amount <> 0),
  refund_id uuid references app.refunds,
  applied_invoice_id uuid references app.invoices,
  created_at timestamptz not null default now(),
  -- + from a refund kept as credit, or returned when its invoice is voided; − when applied.
  constraint account_credits_source check (
    (amount > 0 and (refund_id is not null or applied_invoice_id is not null)) or (amount < 0 and applied_invoice_id is not null))
);
create index account_credits_student_idx on app.account_credits (student_id);
create unique index account_credits_refund_once on app.account_credits (refund_id) where refund_id is not null;
create trigger account_credits_append_only before update or delete on app.account_credits
  for each row execute function app.append_only();

-- Credit never goes negative, whoever writes.
create function app.account_credits_non_negative() returns trigger
language plpgsql as $$
begin
  if (select sum(amount) from app.account_credits where student_id = new.student_id) < 0 then
    raise exception 'VALIDATION_FAILED: Account credit cannot go below zero.' using errcode = 'P0001';
  end if;
  return null;
end $$;
create trigger account_credits_non_negative after insert on app.account_credits
  for each row execute function app.account_credits_non_negative();

-- Invoices record credit applied; the student pays the rest.
alter table app.invoices
  add column credit_applied bigint not null default 0 check (credit_applied >= 0),
  add column amount_due bigint generated always as (amount - credit_applied) stored;
alter table app.invoices add constraint invoices_credit_le_amount check (credit_applied <= amount);

-- Credit is applied automatically to the student's next invoice, whoever issues it (I1):
-- BEFORE INSERT sets credit_applied from the balance; AFTER INSERT writes the debit row.
create function app.invoices_apply_credit() returns trigger
language plpgsql as $$
declare v_balance bigint;
begin
  select coalesce(sum(amount), 0) into v_balance from app.account_credits where student_id = new.student_id;
  new.credit_applied := least(greatest(v_balance, 0), new.amount);
  return new;
end $$;
create trigger invoices_apply_credit before insert on app.invoices
  for each row execute function app.invoices_apply_credit();

create function app.invoices_record_credit() returns trigger
language plpgsql as $$
begin
  if new.credit_applied > 0 then
    insert into app.account_credits (student_id, amount, applied_invoice_id) values (new.student_id, -new.credit_applied, new.id);
  end if;
  return null;
end $$;
create trigger invoices_record_credit after insert on app.invoices
  for each row execute function app.invoices_record_credit();

alter table app.account_credits enable row level security;
revoke all on app.account_credits from public, anon, authenticated;
