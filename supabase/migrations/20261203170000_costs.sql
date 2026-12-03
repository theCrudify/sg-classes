-- I3 overhead: monthly costs per class or shared; shared costs are allocated to classes by
-- hours taught that month, so margin can be shown before and after overhead.

create table app.cost_categories (like app.roles including all);
alter table app.cost_categories add foreign key (tone) references app.badge_tones;
insert into app.cost_categories (code, label_en, label_id, sort_order) values
  ('room', 'Room', 'Ruangan', 1),
  ('marketing', 'Marketing', 'Pemasaran', 2),
  ('admin', 'Administration', 'Administrasi', 3),
  ('other', 'Other', 'Lainnya', 4);

create table app.class_costs (
  id uuid primary key default gen_random_uuid(),
  class_id uuid references app.classes on delete cascade, -- null = shared overhead
  month date not null check (extract(day from month) = 1),
  category text not null references app.cost_categories,
  amount bigint not null check (amount > 0),
  note text,
  created_by uuid references app.profiles,
  created_at timestamptz not null default now()
);
create index class_costs_month_idx on app.class_costs (month);
create index class_costs_class_idx on app.class_costs (class_id);
create index class_costs_created_idx on app.class_costs (created_at, id);

alter table app.cost_categories enable row level security;
alter table app.class_costs enable row level security;
revoke all on app.cost_categories, app.class_costs from public, anon, authenticated;

-- Phase 17 scenarios (41, 42) pass: open overhead, forecast and trends.
update app.app_settings set value = 'true' where key = 'feature_costs_forecast';
