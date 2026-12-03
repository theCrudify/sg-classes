-- Core schema for Star Generation Classes (SPEC A7).
-- Everything lives in schema `app`, which the Supabase Data API does not expose.
-- No ENUM types: statuses, roles and kinds are reference tables; rules test their flags.

create extension if not exists btree_gist with schema extensions;

create schema if not exists app;

-- ---------------------------------------------------------------------------
-- Reference tables
-- ---------------------------------------------------------------------------

create table app.badge_tones (
  code text primary key
);
insert into app.badge_tones (code) values ('neutral'), ('accent'), ('success'), ('danger'), ('muted');

-- Every reference table shares this shape; behaviour flags are added per table.
create table app.roles (
  code text primary key,
  label_en text not null,
  label_id text not null,
  sort_order int not null default 0,
  tone text not null default 'neutral' references app.badge_tones
);

create table app.locales (like app.roles including all);
create table app.class_statuses (like app.roles including all, accepts_enrollment boolean not null);
create table app.enrollment_statuses (
  like app.roles including all,
  is_live boolean not null,        -- counts towards the one-live-enrollment rule
  seat_expires boolean not null,   -- holds a seat only while seat_held_until > now()
  grants_access boolean not null,  -- may read the class schedule and ledger
  debits_hours boolean not null    -- settlement debits ended lessons
);
create table app.invoice_kinds (like app.roles including all);
create table app.invoice_statuses (like app.roles including all, is_open boolean not null, is_paid boolean not null);
create table app.ledger_kinds (like app.roles including all);
create table app.lesson_statuses (like app.roles including all, is_active boolean not null);
create table app.logbook_statuses (
  like app.roles including all,
  tutor_can_edit boolean not null,
  locks_schedule boolean not null,
  visible_to_students boolean not null,
  is_final boolean not null
);
create table app.review_actions (like app.roles including all);
create table app.payment_methods (like app.roles including all, is_enabled boolean not null default true);
create table app.setting_value_types (code text primary key);

-- `like ... including all` copies the tone default but not the foreign key.
alter table app.locales add foreign key (tone) references app.badge_tones;
alter table app.class_statuses add foreign key (tone) references app.badge_tones;
alter table app.enrollment_statuses add foreign key (tone) references app.badge_tones;
alter table app.invoice_kinds add foreign key (tone) references app.badge_tones;
alter table app.invoice_statuses add foreign key (tone) references app.badge_tones;
alter table app.ledger_kinds add foreign key (tone) references app.badge_tones;
alter table app.lesson_statuses add foreign key (tone) references app.badge_tones;
alter table app.logbook_statuses add foreign key (tone) references app.badge_tones;
alter table app.review_actions add foreign key (tone) references app.badge_tones;
alter table app.payment_methods add foreign key (tone) references app.badge_tones;

insert into app.roles (code, label_en, label_id, sort_order) values
  ('admin', 'Admin', 'Admin', 1),
  ('tutor', 'Tutor', 'Tutor', 2),
  ('student', 'Student', 'Siswa', 3);

insert into app.locales (code, label_en, label_id, sort_order) values
  ('en', 'English', 'Inggris', 1),
  ('id', 'Bahasa Indonesia', 'Bahasa Indonesia', 2);

insert into app.class_statuses (code, label_en, label_id, sort_order, tone, accepts_enrollment) values
  ('active', 'Active', 'Aktif', 1, 'success', true),
  ('archived', 'Archived', 'Diarsipkan', 2, 'muted', false);

insert into app.enrollment_statuses
  (code, label_en, label_id, sort_order, tone, is_live, seat_expires, grants_access, debits_hours) values
  ('pending', 'Awaiting payment', 'Menunggu pembayaran', 1, 'accent', true, true, false, false),
  ('active', 'Active', 'Aktif', 2, 'success', true, false, true, true),
  ('exhausted', 'Out of hours', 'Jam habis', 3, 'danger', true, true, true, false),
  ('ended', 'Ended', 'Selesai', 4, 'muted', false, false, false, false);

insert into app.invoice_kinds (code, label_en, label_id, sort_order) values
  ('initial', 'Initial package', 'Paket awal', 1),
  ('top_up', 'Top-up', 'Isi ulang', 2);

insert into app.invoice_statuses (code, label_en, label_id, sort_order, tone, is_open, is_paid) values
  ('unpaid', 'Unpaid', 'Belum dibayar', 1, 'accent', true, false),
  ('paid', 'Paid', 'Lunas', 2, 'success', false, true),
  ('void', 'Void', 'Batal', 3, 'muted', false, false);

insert into app.ledger_kinds (code, label_en, label_id, sort_order, tone) values
  ('purchase', 'Package purchased', 'Pembelian paket', 1, 'success'),
  ('lesson', 'Lesson', 'Pertemuan', 2, 'neutral'),
  ('lesson_reversal', 'Lesson reversed', 'Pertemuan dibatalkan', 3, 'accent'),
  ('purchase_reversal', 'Purchase reversed', 'Pembelian dibatalkan', 4, 'danger'),
  ('adjustment', 'Adjustment', 'Penyesuaian', 5, 'accent');

insert into app.lesson_statuses (code, label_en, label_id, sort_order, tone, is_active) values
  ('scheduled', 'Scheduled', 'Terjadwal', 1, 'neutral', true),
  ('cancelled', 'Cancelled', 'Dibatalkan', 2, 'muted', false),
  ('voided', 'Voided', 'Dihapus', 3, 'danger', false);

insert into app.logbook_statuses
  (code, label_en, label_id, sort_order, tone, tutor_can_edit, locks_schedule, visible_to_students, is_final) values
  ('draft', 'Draft', 'Draf', 1, 'neutral', true, false, false, false),
  ('submitted', 'Submitted', 'Diajukan', 2, 'accent', false, true, false, false),
  ('changes_requested', 'Changes requested', 'Perlu revisi', 3, 'danger', true, false, false, false),
  ('approved', 'Approved', 'Disetujui', 4, 'success', false, true, true, true);

insert into app.review_actions (code, label_en, label_id, sort_order, tone) values
  ('request_changes', 'Changes requested', 'Minta revisi', 1, 'danger'),
  ('approve', 'Approved', 'Disetujui', 2, 'success');

insert into app.payment_methods (code, label_en, label_id, sort_order) values
  ('bank_transfer', 'Bank transfer', 'Transfer bank', 1),
  ('cash', 'Cash', 'Tunai', 2),
  ('other', 'Other', 'Lainnya', 3);

insert into app.setting_value_types (code) values ('int'), ('text'), ('bool');

-- ---------------------------------------------------------------------------
-- Settings (A7.1): every tunable number, with its type and allowed range
-- ---------------------------------------------------------------------------

create table app.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (length(trim(full_name)) > 0),
  email text not null unique,
  role text not null references app.roles,
  preferred_locale text references app.locales,
  created_at timestamptz not null default now()
);

create table app.app_settings (
  key text primary key,
  value jsonb not null,
  value_type text not null references app.setting_value_types,
  min_value numeric,
  max_value numeric,
  description text not null,
  updated_by uuid references app.profiles,
  updated_at timestamptz not null default now()
);

insert into app.app_settings (key, value, value_type, min_value, max_value, description) values
  ('invoice_hold_hours', '48', 'int', 1, 720, 'Hours an unpaid initial invoice holds the seat'),
  ('exhausted_hold_days', '7', 'int', 0, 90, 'Days the seat stays held after hours run out'),
  ('low_balance_minutes', '180', 'int', 0, 6000, 'Balance below which a top-up invoice is issued'),
  ('default_package_hours', '12', 'int', 1, 200, 'Package size for new classes'),
  ('lesson_min_minutes', '30', 'int', 5, 600, 'Shortest allowed lesson'),
  ('lesson_max_minutes', '240', 'int', 5, 600, 'Longest allowed lesson'),
  ('lesson_step_minutes', '15', 'int', 1, 60, 'Lesson length step'),
  ('invoice_number_prefix', '"INV"', 'text', null, null, 'Prefix of invoice numbers'),
  ('tutor_withholding_rate_bp', '0', 'int', 0, 5000, 'Tax withheld from tutor payouts, in basis points'),
  ('reminder_invoice_due_hours', '24', 'int', 1, 168, 'Hours before due date to remind about an invoice'),
  ('reminder_lesson_hours', '24', 'int', 1, 168, 'Hours before a lesson to remind students'),
  ('notification_max_attempts', '5', 'int', 1, 20, 'Delivery attempts before a notification fails'),
  ('refund_number_prefix', '"CN"', 'text', null, null, 'Prefix of credit note numbers'),
  ('trend_months', '6', 'int', 1, 24, 'Months shown in trend charts'),
  ('feature_packages', 'false', 'bool', null, null, 'Package sizes, attendance and refunds'),
  ('feature_refunds', 'false', 'bool', null, null, 'Refunds as credit notes'),
  ('feature_notifications', 'false', 'bool', null, null, 'Notification outbox and bell'),
  ('feature_payouts', 'false', 'bool', null, null, 'Tutor payouts and payslips'),
  ('feature_costs_forecast', 'false', 'bool', null, null, 'Overhead, forecast and trends');

-- SQL reads tunables through these, never through literals.
create function app.setting_int(p_key text) returns int
language sql stable as $$
  select (value #>> '{}')::int from app.app_settings where key = p_key
$$;

create function app.setting_text(p_key text) returns text
language sql stable as $$
  select value #>> '{}' from app.app_settings where key = p_key
$$;

-- ---------------------------------------------------------------------------
-- Domain tables
-- ---------------------------------------------------------------------------

create table app.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  description text not null default '',
  tutor_id uuid not null references app.profiles,
  capacity int not null check (capacity > 0),
  package_hours int not null check (package_hours > 0),
  status text not null default 'active' references app.class_statuses,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table app.class_rates (
  class_id uuid primary key references app.classes on delete cascade,
  student_rate bigint not null check (student_rate > 0),
  tutor_rate bigint not null check (tutor_rate > 0),
  updated_at timestamptz not null default now(),
  updated_by uuid references app.profiles
);

create table app.enrollments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references app.classes,
  student_id uuid not null references app.profiles,
  status text not null default 'pending' references app.enrollment_statuses,
  is_live boolean not null default true, -- copied from enrollment_statuses by trigger
  activated_at timestamptz,
  seat_held_until timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index enrollments_active_unique on app.enrollments (class_id, student_id) where is_live;

create sequence app.invoice_number_seq;

create table app.invoices (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  enrollment_id uuid not null references app.enrollments,
  student_id uuid not null references app.profiles,
  class_id uuid not null references app.classes,
  kind text not null references app.invoice_kinds,
  hours int not null check (hours > 0),
  rate_snapshot bigint not null check (rate_snapshot > 0),
  amount bigint not null,
  status text not null default 'unpaid' references app.invoice_statuses,
  is_open boolean not null default true, -- copied from invoice_statuses by trigger
  issued_at timestamptz not null default now(),
  due_at timestamptz not null,
  paid_at timestamptz,
  paid_by uuid references app.profiles,
  payment_method text references app.payment_methods,
  payment_ref text,
  claimed_at timestamptz,
  claim_ref text,
  voided_at timestamptz,
  void_reason text,
  created_at timestamptz not null default now(),
  constraint invoices_amount_matches check (amount = hours * rate_snapshot)
);
create unique index invoices_one_open on app.invoices (enrollment_id) where is_open;

create table app.lessons (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references app.classes,
  tutor_id uuid not null references app.profiles,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  month date not null, -- set from starts_at in WIB by trigger
  tutor_rate_snapshot bigint not null check (tutor_rate_snapshot > 0),
  status text not null default 'scheduled' references app.lesson_statuses,
  is_active boolean not null default true, -- copied from lesson_statuses by trigger
  status_reason text,
  settled_at timestamptz,
  created_by uuid references app.profiles,
  created_at timestamptz not null default now(),
  constraint lessons_time_order check (ends_at > starts_at),
  constraint lessons_no_tutor_overlap exclude using gist (
    tutor_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (is_active)
);

create table app.hour_ledger (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references app.enrollments,
  kind text not null references app.ledger_kinds,
  delta_minutes int not null check (delta_minutes <> 0),
  rate_snapshot bigint not null check (rate_snapshot >= 0),
  invoice_id uuid references app.invoices,
  lesson_id uuid references app.lessons,
  note text,
  created_by uuid references app.profiles,
  created_at timestamptz not null default now()
);
create unique index hour_ledger_lesson_once on app.hour_ledger (enrollment_id, lesson_id, kind)
  where lesson_id is not null;
create unique index hour_ledger_invoice_once on app.hour_ledger (invoice_id, kind)
  where invoice_id is not null;

create table app.logbooks (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references app.classes,
  month date not null check (extract(day from month) = 1),
  status text not null default 'draft' references app.logbook_statuses,
  submitted_at timestamptz,
  submitted_by uuid references app.profiles,
  approved_at timestamptz,
  approved_by uuid references app.profiles,
  created_at timestamptz not null default now(),
  constraint logbooks_one_per_month unique (class_id, month)
);

create table app.logbook_entries (
  id uuid primary key default gen_random_uuid(),
  logbook_id uuid not null references app.logbooks,
  lesson_id uuid not null unique references app.lessons,
  author_id uuid not null references app.profiles,
  topic text not null check (length(trim(topic)) > 0),
  activities text not null check (length(trim(activities)) > 0),
  observation text not null check (length(trim(observation)) > 0),
  recommendation text not null check (length(trim(recommendation)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table app.logbook_reviews (
  id uuid primary key default gen_random_uuid(),
  logbook_id uuid not null references app.logbooks,
  admin_id uuid not null references app.profiles,
  action text not null references app.review_actions,
  note text,
  entry_notes jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table app.tutor_earnings (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references app.lessons,
  logbook_id uuid not null references app.logbooks,
  tutor_id uuid not null references app.profiles,
  class_id uuid not null references app.classes,
  minutes int not null check (minutes > 0),
  rate bigint not null check (rate > 0),
  amount bigint not null,
  approved_at timestamptz not null default now(),
  constraint tutor_earnings_once unique (lesson_id),
  -- round() on numeric rounds half away from zero, i.e. half-up for positive amounts.
  constraint tutor_earnings_amount check (amount = round(minutes * rate / 60.0))
);

create table app.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references app.profiles,
  action text not null,
  entity text not null,
  entity_id uuid,
  before jsonb,
  after jsonb,
  reason text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Indexes: every foreign key and hot filter (B11)
-- ---------------------------------------------------------------------------

create index classes_tutor_idx on app.classes (tutor_id);
create index classes_created_idx on app.classes (created_at, id);
create index enrollments_class_status_idx on app.enrollments (class_id, status);
create index enrollments_student_idx on app.enrollments (student_id);
create index invoices_status_due_idx on app.invoices (status, due_at);
create index invoices_enrollment_idx on app.invoices (enrollment_id);
create index invoices_student_idx on app.invoices (student_id);
create index invoices_class_idx on app.invoices (class_id);
create index invoices_created_idx on app.invoices (created_at, id);
create index lessons_tutor_starts_idx on app.lessons (tutor_id, starts_at);
create index lessons_class_month_idx on app.lessons (class_id, month);
create index lessons_unsettled_idx on app.lessons (ends_at) where settled_at is null;
create index hour_ledger_enrollment_idx on app.hour_ledger (enrollment_id);
create index hour_ledger_lesson_idx on app.hour_ledger (lesson_id);
create index logbooks_status_idx on app.logbooks (status);
create index logbook_entries_logbook_idx on app.logbook_entries (logbook_id);
create index logbook_reviews_logbook_idx on app.logbook_reviews (logbook_id);
create index tutor_earnings_tutor_idx on app.tutor_earnings (tutor_id, approved_at);
create index tutor_earnings_logbook_idx on app.tutor_earnings (logbook_id);
create index tutor_earnings_class_idx on app.tutor_earnings (class_id);
create index audit_log_entity_idx on app.audit_log (entity, created_at desc, id);
create index audit_log_created_idx on app.audit_log (created_at desc, id);
