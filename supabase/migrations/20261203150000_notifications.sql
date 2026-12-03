-- I1 notifications through an outbox: rows are written in the business transaction and sent
-- after commit, so a rolled-back change never notifies and a failed send is retried.

create table app.notification_channels (like app.roles including all, is_enabled boolean not null default true);
alter table app.notification_channels add foreign key (tone) references app.badge_tones;
insert into app.notification_channels (code, label_en, label_id, sort_order) values
  ('in_app', 'In app', 'Di aplikasi', 1),
  ('email', 'Email', 'Email', 2),
  ('whatsapp', 'WhatsApp', 'WhatsApp', 3);

create table app.notification_kinds (like app.roles including all, default_channels text[] not null);
alter table app.notification_kinds add foreign key (tone) references app.badge_tones;
insert into app.notification_kinds (code, label_en, label_id, sort_order, default_channels) values
  ('invoice_issued', 'Invoice issued', 'Tagihan terbit', 1, '{in_app,email,whatsapp}'),
  ('invoice_due', 'Invoice due soon', 'Tagihan segera jatuh tempo', 2, '{in_app,email,whatsapp}'),
  ('low_balance', 'Hours running low', 'Jam hampir habis', 3, '{in_app,email,whatsapp}'),
  ('hours_exhausted', 'Out of hours', 'Jam habis', 4, '{in_app,email,whatsapp}'),
  ('lesson_tomorrow', 'Lesson tomorrow', 'Pertemuan besok', 5, '{in_app,whatsapp}'),
  ('lesson_changed', 'Lesson changed', 'Jadwal berubah', 6, '{in_app,email,whatsapp}'),
  ('logbook_approved', 'Logbook ready', 'Logbook tersedia', 7, '{in_app,email}'),
  ('changes_requested', 'Changes requested', 'Perlu revisi', 8, '{in_app,email}'),
  ('refund_issued', 'Credit note issued', 'Nota kredit terbit', 9, '{in_app,email}'),
  ('payout_paid', 'Payout paid', 'Honor dibayarkan', 10, '{in_app,email,whatsapp}');

create table app.notification_statuses (like app.roles including all);
alter table app.notification_statuses add foreign key (tone) references app.badge_tones;
insert into app.notification_statuses (code, label_en, label_id, sort_order, tone) values
  ('pending', 'Pending', 'Menunggu', 1, 'accent'),
  ('sent', 'Sent', 'Terkirim', 2, 'success'),
  ('failed', 'Failed', 'Gagal', 3, 'danger');

-- WhatsApp needs a number; email uses profiles.email.
alter table app.profiles add column phone text check (phone is null or phone ~ '^\+[1-9][0-9]{7,14}$');

create table app.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references app.profiles,
  kind text not null references app.notification_kinds,
  channel text not null references app.notification_channels,
  payload jsonb not null default '{}',
  status text not null default 'pending' references app.notification_statuses,
  attempts int not null default 0 check (attempts >= 0),
  send_after timestamptz not null default now(),
  sent_at timestamptz,
  read_at timestamptz,
  error text,
  -- Time-based reminders are queued once per subject (e.g. one due reminder per invoice).
  dedupe_key text,
  created_at timestamptz not null default now(),
  constraint notifications_dedupe unique (dedupe_key, channel)
);
create index notifications_pending_idx on app.notifications (send_after) where status = 'pending';
create index notifications_inbox_idx on app.notifications (recipient_id, created_at desc, id) where channel = 'in_app';
create index notifications_recipient_idx on app.notifications (recipient_id);

alter table app.notification_channels enable row level security;
alter table app.notification_kinds enable row level security;
alter table app.notification_statuses enable row level security;
alter table app.notifications enable row level security;
revoke all on app.notification_channels, app.notification_kinds, app.notification_statuses, app.notifications
  from public, anon, authenticated;

-- Phase 15 scenario 38 passes: open the bell and the outbox.
update app.app_settings set value = 'true' where key = 'feature_notifications';
