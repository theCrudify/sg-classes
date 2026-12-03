-- Base seed: exactly what the brief asks for.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

select is((select count(*)::int from app.profiles where role = 'admin'), 1, 'one admin');
select is((select count(*)::int from app.profiles where role = 'tutor'), 2, 'two tutors');
select is((select count(*)::int from app.profiles where role = 'student'), 3, 'three students');
select is((select count(*)::int from app.classes), 1, 'one class');
select is((select capacity from app.classes), 2, 'the class has capacity 2');
select is((select student_rate from app.class_rates), 150000::bigint, 'student rate Rp150,000/h');
select is((select count(*)::int from auth.users
           where encrypted_password = extensions.crypt('StarGen#2026', encrypted_password)
             and email_confirmed_at is not null and confirmation_token = ''), 6,
  'six confirmed users with the documented password');
select is((select count(*)::int from auth.identities where provider = 'email'), 6, 'each user has an email identity');

select * from finish();
rollback;
