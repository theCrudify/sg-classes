-- Logbook, entry and earnings invariants (A3.3, A3.4, A3.6; scenarios 8, 11, 12).
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into app.lessons (id, class_id, tutor_id, starts_at, ends_at, tutor_rate_snapshot) values
  ('00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-000000001001',
   '00000000-0000-4000-8000-0000000000b1', '2026-01-05 14:00+07', '2026-01-05 15:30+07', 100000),
  ('00000000-0000-4000-8000-00000000a002', '00000000-0000-4000-8000-000000001001',
   '00000000-0000-4000-8000-0000000000b1', date_trunc('hour', now()) + interval '1 day',
   date_trunc('hour', now()) + interval '1 day 90 minutes', 100000),
  ('00000000-0000-4000-8000-00000000a003', '00000000-0000-4000-8000-000000001001',
   '00000000-0000-4000-8000-0000000000b1', '2026-01-12 14:00+07', '2026-01-12 15:30+07', 100000);
update app.lessons set status = 'cancelled', status_reason = 'sick' where id = '00000000-0000-4000-8000-00000000a003';

insert into app.logbooks (id, class_id, month) values
  ('00000000-0000-4000-8000-00000000b001', '00000000-0000-4000-8000-000000001001', '2026-01-01'),
  ('00000000-0000-4000-8000-00000000b002', '00000000-0000-4000-8000-000000001001',
   app.wib_month(date_trunc('hour', now()) + interval '1 day'));

prepare entry(uuid, uuid, text) as
  insert into app.logbook_entries (logbook_id, lesson_id, author_id, topic, activities, observation, recommendation)
  values ($1, $2, '00000000-0000-4000-8000-0000000000b1', $3, 'Worked examples', 'Group kept pace', 'Practise set 3');

select throws_ok($$insert into app.logbooks (class_id, month) values ('00000000-0000-4000-8000-000000001001', '2026-01-01')$$,
  '23505', null, 'one logbook per class per month');
select throws_ok($$insert into app.logbooks (class_id, month) values ('00000000-0000-4000-8000-000000001001', '2026-03-15')$$,
  '23514', null, 'a month key is the first day of the month');
select throws_like($$execute entry('00000000-0000-4000-8000-00000000b002', '00000000-0000-4000-8000-00000000a002', 'Primes')$$,
  'LESSON_NOT_ENDED:%', 'no entry before the lesson has ended');
select throws_like($$execute entry('00000000-0000-4000-8000-00000000b001', '00000000-0000-4000-8000-00000000a003', 'Primes')$$,
  'NOT_FOUND:%', 'no entry for a cancelled lesson');
select throws_ok($$execute entry('00000000-0000-4000-8000-00000000b001', '00000000-0000-4000-8000-00000000a001', '  ')$$,
  '23514', null, 'every entry field is required');
select throws_like($$execute entry('00000000-0000-4000-8000-00000000b002', '00000000-0000-4000-8000-00000000a001', 'Primes')$$,
  'VALIDATION_FAILED:%', 'an entry must match its logbook''s class and month');
select lives_ok($$execute entry('00000000-0000-4000-8000-00000000b001', '00000000-0000-4000-8000-00000000a001', 'Primes')$$,
  'an entry for an ended lesson is accepted');
select throws_ok($$execute entry('00000000-0000-4000-8000-00000000b001', '00000000-0000-4000-8000-00000000a001', 'Again')$$,
  '23505', null, 'one entry per lesson');

update app.logbooks set status = 'submitted' where id = '00000000-0000-4000-8000-00000000b001';
select throws_like($$update app.logbook_entries set topic = 'Edited' where lesson_id = '00000000-0000-4000-8000-00000000a001'$$,
  'LOGBOOK_LOCKED:%', 'a submitted logbook cannot be edited by the tutor');

update app.logbooks set status = 'approved', approved_at = now() where id = '00000000-0000-4000-8000-00000000b001';
select throws_like($$update app.logbooks set status = 'draft' where id = '00000000-0000-4000-8000-00000000b001'$$,
  'LOGBOOK_LOCKED:%', 'an approved logbook is read-only');
select throws_like($$delete from app.logbook_entries where lesson_id = '00000000-0000-4000-8000-00000000a001'$$,
  'LOGBOOK_LOCKED:%', 'entries of an approved logbook cannot be deleted');

insert into app.tutor_earnings (lesson_id, logbook_id, tutor_id, class_id, minutes, rate, amount) values
  ('00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-00000000b001',
   '00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-000000001001', 90, 100000, 150000);
select throws_ok($$insert into app.tutor_earnings (lesson_id, logbook_id, tutor_id, class_id, minutes, rate, amount) values
  ('00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-00000000b001',
   '00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-000000001001', 90, 100000, 150000)$$,
  '23505', null, 'earnings post once per lesson, even by direct SQL');
select throws_like($$update app.tutor_earnings set amount = 1 where lesson_id = '00000000-0000-4000-8000-00000000a001'$$,
  'FORBIDDEN:%', 'earnings are append-only');
select throws_ok($$insert into app.tutor_earnings (lesson_id, logbook_id, tutor_id, class_id, minutes, rate, amount) values
  ('00000000-0000-4000-8000-00000000a002', '00000000-0000-4000-8000-00000000b001',
   '00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-000000001001', 90, 100000, 150001)$$,
  '23514', null, 'earnings amount = rate x minutes / 60');

select * from finish();
rollback;
