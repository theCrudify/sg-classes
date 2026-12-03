-- Base seed: exactly what the brief asks for (1 admin, 2 tutors, 3 students, 1 class of capacity 2).
-- Runs on `supabase db reset`. Fixed UUIDs so tests and docs can refer to them.
-- All passwords: StarGen#2026

-- Seeding auth.users by SQL fails quietly unless instance_id is the zero UUID, aud/role are
-- 'authenticated', token columns are '' (not NULL) and a matching email identity exists.
with seed_users (id, email, full_name, role) as (
  values
    ('00000000-0000-4000-8000-0000000000a1'::uuid, 'admin@sg.test', 'Nadia Admin', 'admin'),
    ('00000000-0000-4000-8000-0000000000b1'::uuid, 'tutor.ayu@sg.test', 'Ayu Lestari', 'tutor'),
    ('00000000-0000-4000-8000-0000000000b2'::uuid, 'tutor.bima@sg.test', 'Bima Pratama', 'tutor'),
    ('00000000-0000-4000-8000-0000000000c1'::uuid, 'student.citra@sg.test', 'Citra Dewi', 'student'),
    ('00000000-0000-4000-8000-0000000000c2'::uuid, 'student.dimas@sg.test', 'Dimas Saputra', 'student'),
    ('00000000-0000-4000-8000-0000000000c3'::uuid, 'student.eka@sg.test', 'Eka Wijaya', 'student')
),
users as (
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token
  )
  select
    '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email,
    extensions.crypt('StarGen#2026', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', full_name), now(), now(),
    '', '', '', '', '', '', '', ''
  from seed_users
  on conflict (id) do nothing
  returning id
),
identities as (
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  select gen_random_uuid(), s.id, s.id::text,
         jsonb_build_object('sub', s.id::text, 'email', s.email, 'email_verified', true),
         'email', now(), now(), now()
  from seed_users s
  on conflict (provider_id, provider) do nothing
  returning user_id
)
insert into app.profiles (id, full_name, email, role)
select id, full_name, email, role from seed_users
on conflict (id) do nothing;

insert into app.classes (id, name, description, tutor_id, capacity, package_hours)
values (
  '00000000-0000-4000-8000-000000001001',
  'Math Olympiad — Group A',
  'Competition maths for grades 7–9: number theory, combinatorics and geometry, solved together as a group.',
  '00000000-0000-4000-8000-0000000000b1',
  2,
  app.setting_int('default_package_hours')
)
on conflict (id) do nothing;

insert into app.class_rates (class_id, student_rate, tutor_rate, updated_by)
values ('00000000-0000-4000-8000-000000001001', 150000, 100000, '00000000-0000-4000-8000-0000000000a1')
on conflict (class_id) do nothing;

-- The class offers its default package (I1 package sizes).
insert into app.class_packages (class_id, hours)
values ('00000000-0000-4000-8000-000000001001', app.setting_int('default_package_hours'))
on conflict (class_id, hours) do nothing;

-- Phone numbers for the WhatsApp channel (fictional, +62 Indonesia).
update app.profiles set phone = v.phone
from (values
  ('00000000-0000-4000-8000-0000000000b1'::uuid, '+6281200000001'),
  ('00000000-0000-4000-8000-0000000000b2'::uuid, '+6281200000002'),
  ('00000000-0000-4000-8000-0000000000c1'::uuid, '+6281200000011'),
  ('00000000-0000-4000-8000-0000000000c2'::uuid, '+6281200000012'),
  ('00000000-0000-4000-8000-0000000000c3'::uuid, '+6281200000013')
) as v(id, phone)
where app.profiles.id = v.id and app.profiles.phone is null;
