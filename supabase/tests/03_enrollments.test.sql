-- Enrollment, invoice and ledger invariants (A3.1, A7; scenarios 1, 2, 34).
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

-- c1, c2, c3 = Citra, Dimas, Eka; class 1001 has capacity 2.
select lives_ok($$insert into app.enrollments (id, class_id, student_id, seat_held_until) values
  ('00000000-0000-4000-8000-00000000e001', '00000000-0000-4000-8000-000000001001',
   '00000000-0000-4000-8000-0000000000c1', now() + interval '48 hours')$$, 'first student enrolls');
select throws_ok($$insert into app.enrollments (class_id, student_id, seat_held_until) values
  ('00000000-0000-4000-8000-000000001001', '00000000-0000-4000-8000-0000000000c1', now() + interval '48 hours')$$,
  '23505', null, 'duplicate live enrollment is refused');
select lives_ok($$insert into app.enrollments (id, class_id, student_id, seat_held_until) values
  ('00000000-0000-4000-8000-00000000e002', '00000000-0000-4000-8000-000000001001',
   '00000000-0000-4000-8000-0000000000c2', now() + interval '48 hours')$$, 'second student takes the last seat');
select throws_like($$insert into app.enrollments (class_id, student_id, seat_held_until) values
  ('00000000-0000-4000-8000-000000001001', '00000000-0000-4000-8000-0000000000c3', now() + interval '48 hours')$$,
  'CAPACITY_FULL:%', 'third student is refused: capacity is never exceeded');

update app.enrollments set seat_held_until = now() - interval '1 hour' where id = '00000000-0000-4000-8000-00000000e002';
select lives_ok($$insert into app.enrollments (id, class_id, student_id, seat_held_until) values
  ('00000000-0000-4000-8000-00000000e003', '00000000-0000-4000-8000-000000001001',
   '00000000-0000-4000-8000-0000000000c3', now() + interval '48 hours')$$, 'an expired hold frees its seat');
select throws_like($$update app.enrollments set seat_held_until = now() + interval '1 day'
  where id = '00000000-0000-4000-8000-00000000e002'$$, 'CAPACITY_FULL:%',
  'renewing an expired hold re-checks capacity');

select throws_ok($$update app.enrollments set status = 'bogus' where id = '00000000-0000-4000-8000-00000000e002'$$,
  '23503', null, 'an unknown status code is refused by the foreign key');

update app.enrollments set status = 'ended' where id = '00000000-0000-4000-8000-00000000e002';
select is((select is_live from app.enrollments where id = '00000000-0000-4000-8000-00000000e002'), false,
  'is_live follows the status row');

select throws_ok($$insert into app.invoices (enrollment_id, student_id, class_id, kind, hours, rate_snapshot, amount, due_at)
  values ('00000000-0000-4000-8000-00000000e001', '00000000-0000-4000-8000-0000000000c1',
          '00000000-0000-4000-8000-000000001001', 'initial', 12, 150000, 1, now())$$,
  '23514', null, 'invoice amount must equal hours x rate');
insert into app.invoices (id, enrollment_id, student_id, class_id, kind, hours, rate_snapshot, amount, due_at)
  values ('00000000-0000-4000-8000-00000000f001', '00000000-0000-4000-8000-00000000e001',
          '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000001001',
          'initial', 12, 150000, 1800000, now() + interval '48 hours');
select ok((select number ~ '^INV-\d{4}-\d{5}$' from app.invoices where id = '00000000-0000-4000-8000-00000000f001'),
  'invoice numbers follow INV-YYYY-NNNNN');
select throws_ok($$insert into app.invoices (enrollment_id, student_id, class_id, kind, hours, rate_snapshot, amount, due_at)
  values ('00000000-0000-4000-8000-00000000e001', '00000000-0000-4000-8000-0000000000c1',
          '00000000-0000-4000-8000-000000001001', 'top_up', 12, 150000, 1800000, now())$$,
  '23505', null, 'an enrollment has at most one open invoice');

select throws_like($$insert into app.hour_ledger (enrollment_id, kind, delta_minutes, rate_snapshot)
  values ('00000000-0000-4000-8000-00000000e001', 'adjustment', -60, 0)$$,
  'VALIDATION_FAILED:%', 'the balance never goes below zero');
insert into app.hour_ledger (id, enrollment_id, kind, delta_minutes, rate_snapshot, invoice_id)
  values ('00000000-0000-4000-8000-00000000d001', '00000000-0000-4000-8000-00000000e001', 'purchase', 720, 150000,
          '00000000-0000-4000-8000-00000000f001');
select throws_ok($$insert into app.hour_ledger (enrollment_id, kind, delta_minutes, rate_snapshot, invoice_id)
  values ('00000000-0000-4000-8000-00000000e001', 'purchase', 720, 150000, '00000000-0000-4000-8000-00000000f001')$$,
  '23505', null, 'a purchase posts once per invoice');
select throws_like($$update app.hour_ledger set delta_minutes = 1 where id = '00000000-0000-4000-8000-00000000d001'$$,
  'FORBIDDEN:%', 'ledger rows cannot be edited');
select throws_like($$delete from app.hour_ledger where id = '00000000-0000-4000-8000-00000000d001'$$,
  'FORBIDDEN:%', 'ledger rows cannot be deleted');
select throws_ok($$update app.invoices set status = 'refunded' where id = '00000000-0000-4000-8000-00000000f001'$$,
  '23503', null, 'an unknown invoice status is refused by the foreign key');

select * from finish();
rollback;
