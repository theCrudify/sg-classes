-- Lesson invariants (A3.2, D3, D9; scenarios 4, 5).
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

-- A second class for Ayu, so overlap is checked across classes.
insert into app.classes (id, name, tutor_id, capacity, package_hours)
  values ('00000000-0000-4000-8000-000000001002', 'Physics — Group B', '00000000-0000-4000-8000-0000000000b1', 3, 12);

prepare lesson(uuid, uuid, timestamptz, timestamptz) as
  insert into app.lessons (id, class_id, tutor_id, starts_at, ends_at, tutor_rate_snapshot)
  values ($1, $2, '00000000-0000-4000-8000-0000000000b1', $3, $4, 100000);

select throws_like($$execute lesson(gen_random_uuid(), '00000000-0000-4000-8000-000000001001',
  '2026-01-05 14:00+07', '2026-01-05 14:00+07')$$, 'INVALID_LESSON_TIME:%', 'end equal to start is refused');
select throws_like($$execute lesson(gen_random_uuid(), '00000000-0000-4000-8000-000000001001',
  '2026-01-05 14:00+07', '2026-01-05 13:00+07')$$, 'INVALID_LESSON_TIME:%', 'end before start is refused');
select throws_like($$execute lesson(gen_random_uuid(), '00000000-0000-4000-8000-000000001001',
  '2026-01-05 14:00+07', '2026-01-05 14:50+07')$$, 'INVALID_LESSON_TIME:%', 'a 50-minute lesson is refused (15-minute steps)');
select lives_ok($$execute lesson('00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-000000001001',
  '2026-01-05 14:00+07', '2026-01-05 15:30+07')$$, 'a 90-minute lesson is accepted');
select throws_ok($$execute lesson(gen_random_uuid(), '00000000-0000-4000-8000-000000001002',
  '2026-01-05 15:00+07', '2026-01-05 16:00+07')$$, '23P01', null,
  'the same tutor cannot teach overlapping lessons in two classes');
select lives_ok($$execute lesson('00000000-0000-4000-8000-00000000a002', '00000000-0000-4000-8000-000000001002',
  '2026-01-05 15:30+07', '2026-01-05 16:30+07')$$, 'a back-to-back lesson is accepted');

update app.lessons set status = 'cancelled', status_reason = 'test' where id = '00000000-0000-4000-8000-00000000a002';
select lives_ok($$execute lesson(gen_random_uuid(), '00000000-0000-4000-8000-000000001002',
  '2026-01-05 15:30+07', '2026-01-05 16:30+07')$$, 'a cancelled lesson frees its time slot');

select lives_ok($$execute lesson('00000000-0000-4000-8000-00000000a003', '00000000-0000-4000-8000-000000001001',
  '2026-02-01 06:00+07', '2026-02-01 07:00+07')$$, 'lesson at 06:00 WIB on 1 Feb (23:00 UTC on 31 Jan)');
select is((select month from app.lessons where id = '00000000-0000-4000-8000-00000000a003'), '2026-02-01'::date,
  'the month key is computed in WIB, not UTC');

insert into app.logbooks (class_id, month, status) values ('00000000-0000-4000-8000-000000001001', '2026-01-01', 'submitted');
select throws_like($$execute lesson(gen_random_uuid(), '00000000-0000-4000-8000-000000001001',
  '2026-01-20 14:00+07', '2026-01-20 15:00+07')$$, 'LOGBOOK_LOCKED:%', 'cannot schedule into a submitted month');
select throws_like($$update app.lessons set status = 'voided' where id = '00000000-0000-4000-8000-00000000a001'$$,
  'LOGBOOK_LOCKED:%', 'cannot void a lesson in a submitted month');

select * from finish();
rollback;
