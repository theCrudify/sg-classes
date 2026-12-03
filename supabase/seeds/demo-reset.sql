-- Removes only the demo rows, by their fixed UUIDs (and rows hanging off the demo enrollment).
-- Approved logbooks, earnings and the ledger are immutable by trigger, so user triggers are
-- switched off inside this one transaction; ALTER TABLE needs the table owner (postgres).
begin;

alter table app.tutor_earnings disable trigger user;
alter table app.logbook_entries disable trigger user;
alter table app.logbooks disable trigger user;
alter table app.hour_ledger disable trigger user;
alter table app.lessons disable trigger user;

create temp table demo_lessons on commit drop as
  select unnest(array[
    '00000000-0000-4000-8000-00000000a101', '00000000-0000-4000-8000-00000000a102',
    '00000000-0000-4000-8000-00000000a103', '00000000-0000-4000-8000-00000000a104',
    '00000000-0000-4000-8000-00000000a105']::uuid[]) as id;
create temp table demo_logbooks on commit drop as
  select unnest(array['00000000-0000-4000-8000-00000000b101', '00000000-0000-4000-8000-00000000b102']::uuid[]) as id;

delete from app.tutor_earnings where lesson_id in (select id from demo_lessons);
delete from app.logbook_reviews where logbook_id in (select id from demo_logbooks);
delete from app.logbook_entries where logbook_id in (select id from demo_logbooks)
                                   or lesson_id in (select id from demo_lessons);
delete from app.logbooks where id in (select id from demo_logbooks);
delete from app.hour_ledger where enrollment_id = '00000000-0000-4000-8000-00000000e101'
                               or lesson_id in (select id from demo_lessons);
delete from app.invoices where enrollment_id = '00000000-0000-4000-8000-00000000e101';
delete from app.lessons where id in (select id from demo_lessons);
delete from app.enrollments where id = '00000000-0000-4000-8000-00000000e101';
delete from app.class_packages where class_id = '00000000-0000-4000-8000-000000002001'
   or (class_id = '00000000-0000-4000-8000-000000001001' and hours = 24);
delete from app.class_rates where class_id = '00000000-0000-4000-8000-000000002001';
delete from app.classes where id = '00000000-0000-4000-8000-000000002001';

alter table app.tutor_earnings enable trigger user;
alter table app.logbook_entries enable trigger user;
alter table app.logbooks enable trigger user;
alter table app.hour_ledger enable trigger user;
alter table app.lessons enable trigger user;

commit;
