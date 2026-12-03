-- I1 extensions: package sizes per class, attendance, refunds as credit notes.

-- Package sizes a class offers; the student picks one on enroll and on top-up.
create table app.class_packages (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references app.classes on delete cascade,
  hours int not null check (hours > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint class_packages_unique unique (class_id, hours)
);
create index class_packages_class_idx on app.class_packages (class_id);
-- Every existing class offers its default package.
insert into app.class_packages (class_id, hours) select id, package_hours from app.classes;

-- Attendance per student per lesson: shown to the student and the admin, never changes debits (D1).
create table app.attendance (
  lesson_id uuid not null references app.lessons,
  enrollment_id uuid not null references app.enrollments,
  present boolean not null,
  note text,
  recorded_by uuid references app.profiles,
  updated_at timestamptz not null default now(),
  primary key (lesson_id, enrollment_id)
);
create index attendance_enrollment_idx on app.attendance (enrollment_id);

-- Refunds as credit notes CN-YYYY-NNNNN, simulated like payments.
create table app.refund_statuses (like app.roles including all, is_final boolean not null);
alter table app.refund_statuses add foreign key (tone) references app.badge_tones;
insert into app.refund_statuses (code, label_en, label_id, sort_order, tone, is_final) values
  ('pending', 'To pay out', 'Belum dibayarkan', 1, 'accent', false),
  ('paid', 'Paid out', 'Sudah dibayarkan', 2, 'success', true);

create sequence app.refund_number_seq;
create function app.next_refund_number() returns text
language sql volatile as $$
  select app.setting_text('refund_number_prefix') || '-'
    || to_char(now() at time zone 'Asia/Jakarta', 'YYYY') || '-'
    || lpad(nextval('app.refund_number_seq')::text, 5, '0')
$$;

create table app.refunds (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default app.next_refund_number(),
  enrollment_id uuid not null references app.enrollments,
  invoice_id uuid not null references app.invoices,
  minutes int not null check (minutes > 0),
  rate_snapshot bigint not null check (rate_snapshot > 0),
  amount bigint not null,
  reason text not null check (length(trim(reason)) > 0),
  status text not null default 'pending' references app.refund_statuses,
  created_by uuid references app.profiles,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  paid_by uuid references app.profiles,
  payment_ref text,
  constraint refunds_amount check (amount = round(minutes * rate_snapshot / 60.0))
);
create index refunds_enrollment_idx on app.refunds (enrollment_id);
create index refunds_invoice_idx on app.refunds (invoice_id);
create index refunds_created_idx on app.refunds (created_at, id);

-- A refund's ledger row points at its credit note, once.
alter table app.hour_ledger add column refund_id uuid references app.refunds;
create unique index hour_ledger_refund_once on app.hour_ledger (refund_id, kind) where refund_id is not null;
create index hour_ledger_refund_idx on app.hour_ledger (refund_id);

alter table app.class_packages enable row level security;
alter table app.attendance enable row level security;
alter table app.refund_statuses enable row level security;
alter table app.refunds enable row level security;
revoke all on app.class_packages, app.attendance, app.refund_statuses, app.refunds from public, anon, authenticated;
revoke all on function app.next_refund_number() from public, anon, authenticated;

-- Phase 14 scenarios (35, 36, 37) pass: open the extensions' routes and screens.
update app.app_settings set value = 'true' where key in ('feature_packages', 'feature_refunds');
