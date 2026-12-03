-- I2 payouts: one per tutor per month, gross = that month's approved earnings. The withholding
-- rate is copied onto each row, so a later settings change never alters a generated payout.

create table app.payout_statuses (like app.roles including all, is_final boolean not null);
alter table app.payout_statuses add foreign key (tone) references app.badge_tones;
insert into app.payout_statuses (code, label_en, label_id, sort_order, tone, is_final) values
  ('draft', 'To pay', 'Belum dibayar', 1, 'accent', false),
  ('paid', 'Paid', 'Dibayar', 2, 'success', true);

create table app.tutor_payouts (
  id uuid primary key default gen_random_uuid(),
  tutor_id uuid not null references app.profiles,
  month date not null check (extract(day from month) = 1),
  gross bigint not null check (gross >= 0),
  withholding_rate_bp int not null check (withholding_rate_bp between 0 and 10000),
  withholding bigint not null,
  net bigint not null,
  lessons int not null check (lessons >= 0),
  minutes int not null check (minutes >= 0),
  status text not null default 'draft' references app.payout_statuses,
  created_by uuid references app.profiles,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  paid_by uuid references app.profiles,
  payment_ref text,
  constraint tutor_payouts_once unique (tutor_id, month),
  constraint tutor_payouts_net check (net = gross - withholding),
  constraint tutor_payouts_withholding check (withholding = round(gross * withholding_rate_bp / 10000.0))
);
create index tutor_payouts_month_idx on app.tutor_payouts (month);
create index tutor_payouts_created_idx on app.tutor_payouts (created_at, id);

-- A paid payout is final, like an approved logbook.
create function app.tutor_payouts_immutable() returns trigger
language plpgsql as $$
begin
  if exists (select 1 from app.payout_statuses where code = old.status and is_final) then
    raise exception 'FORBIDDEN: A paid payout is read-only.' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;
create trigger tutor_payouts_immutable before update or delete on app.tutor_payouts
  for each row execute function app.tutor_payouts_immutable();

alter table app.payout_statuses enable row level security;
alter table app.tutor_payouts enable row level security;
revoke all on app.payout_statuses, app.tutor_payouts from public, anon, authenticated;

-- Phase 16 scenarios (39, 40) pass: open payouts and payslips.
update app.app_settings set value = 'true' where key = 'feature_payouts';
