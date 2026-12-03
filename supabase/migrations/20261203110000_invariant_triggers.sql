-- Database invariants that hold whoever writes (SPEC A7 triggers).
-- Custom errors use '<CODE>: <message>' with ERRCODE P0001 so the API maps them to A8 codes.
-- BEFORE triggers on one table fire in name order, so no trigger relies on another's output.

-- The WIB month key of a timestamp: first day of the month in Asia/Jakarta.
create function app.wib_month(ts timestamptz) returns date
language sql stable as $$
  select date_trunc('month', ts at time zone 'Asia/Jakarta')::date
$$;

-- Whether an enrollment in this status holds a seat right now (A7 capacity rule).
create function app.holds_seat(p_status text, p_held_until timestamptz) returns boolean
language sql stable as $$
  select s.is_live and (not s.seat_expires or coalesce(p_held_until > now(), false))
  from app.enrollment_statuses s where s.code = p_status
$$;

-- ---------------------------------------------------------------------------
-- Flag sync: copy is_live / is_open / is_active from the status row, because a
-- partial index or exclusion constraint can only test the row's own columns.
-- coalesce keeps the old value for an unknown code so the foreign key refuses it.
-- ---------------------------------------------------------------------------

create function app.enrollments_sync_flags() returns trigger
language plpgsql as $$
begin
  new.is_live := coalesce((select is_live from app.enrollment_statuses where code = new.status), new.is_live);
  return new;
end $$;
create trigger enrollments_sync_flags before insert or update of status on app.enrollments
  for each row execute function app.enrollments_sync_flags();

create function app.invoices_sync_flags() returns trigger
language plpgsql as $$
begin
  new.is_open := coalesce((select is_open from app.invoice_statuses where code = new.status), new.is_open);
  return new;
end $$;
create trigger invoices_sync_flags before insert or update of status on app.invoices
  for each row execute function app.invoices_sync_flags();

create function app.lessons_sync_flags() returns trigger
language plpgsql as $$
begin
  new.is_active := coalesce((select is_active from app.lesson_statuses where code = new.status), new.is_active);
  return new;
end $$;
create trigger lessons_sync_flags before insert or update of status on app.lessons
  for each row execute function app.lessons_sync_flags();

-- If a flag on a reference row ever changes, re-sync the rows that use it.
create function app.enrollment_statuses_resync() returns trigger
language plpgsql as $$
begin
  update app.enrollments set is_live = new.is_live where status = new.code and is_live <> new.is_live;
  return null;
end $$;
create trigger enrollment_statuses_resync after update of is_live on app.enrollment_statuses
  for each row execute function app.enrollment_statuses_resync();

create function app.invoice_statuses_resync() returns trigger
language plpgsql as $$
begin
  update app.invoices set is_open = new.is_open where status = new.code and is_open <> new.is_open;
  return null;
end $$;
create trigger invoice_statuses_resync after update of is_open on app.invoice_statuses
  for each row execute function app.invoice_statuses_resync();

create function app.lesson_statuses_resync() returns trigger
language plpgsql as $$
begin
  update app.lessons set is_active = new.is_active where status = new.code and is_active <> new.is_active;
  return null;
end $$;
create trigger lesson_statuses_resync after update of is_active on app.lesson_statuses
  for each row execute function app.lesson_statuses_resync();

-- ---------------------------------------------------------------------------
-- Capacity: lock the class, count seats held now, refuse the one too many.
-- Runs whenever a row starts holding a seat (insert, reactivation after an expired hold).
-- ---------------------------------------------------------------------------

create function app.enrollments_capacity_guard() returns trigger
language plpgsql as $$
declare
  v_capacity int;
  v_taken int;
begin
  if not coalesce(app.holds_seat(new.status, new.seat_held_until), false) then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.class_id = new.class_id
     and coalesce(app.holds_seat(old.status, old.seat_held_until), false) then
    return new;
  end if;

  -- The row lock serialises concurrent enrollments in one class.
  select capacity into v_capacity from app.classes where id = new.class_id for update;

  select count(*) into v_taken
  from app.enrollments e
  join app.enrollment_statuses s on s.code = e.status
  where e.class_id = new.class_id
    and e.id <> new.id
    and s.is_live
    and (not s.seat_expires or e.seat_held_until > now());

  if v_taken >= v_capacity then
    raise exception 'CAPACITY_FULL: This class is full.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger enrollments_capacity_guard before insert or update of status, seat_held_until, class_id
  on app.enrollments for each row execute function app.enrollments_capacity_guard();

-- ---------------------------------------------------------------------------
-- Lessons
-- ---------------------------------------------------------------------------

create function app.lessons_set_month() returns trigger
language plpgsql as $$
begin
  -- Not a generated column: AT TIME ZONE is not immutable.
  new.month := app.wib_month(new.starts_at);
  return new;
end $$;
create trigger lessons_set_month before insert or update of starts_at on app.lessons
  for each row execute function app.lessons_set_month();

create function app.lessons_duration_guard() returns trigger
language plpgsql as $$
declare
  v_seconds numeric := extract(epoch from (new.ends_at - new.starts_at));
  v_minutes numeric := v_seconds / 60;
begin
  if new.ends_at <= new.starts_at then
    raise exception 'INVALID_LESSON_TIME: The end time must be after the start time.' using errcode = 'P0001';
  end if;
  if v_seconds % 60 <> 0
     or v_minutes < app.setting_int('lesson_min_minutes')
     or v_minutes > app.setting_int('lesson_max_minutes')
     or v_minutes::int % app.setting_int('lesson_step_minutes') <> 0 then
    raise exception 'INVALID_LESSON_TIME: A lesson must last % to % minutes in steps of % minutes.',
      app.setting_int('lesson_min_minutes'), app.setting_int('lesson_max_minutes'),
      app.setting_int('lesson_step_minutes') using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger lessons_duration_guard before insert or update of starts_at, ends_at on app.lessons
  for each row execute function app.lessons_duration_guard();

-- Scheduling, rescheduling, cancelling, voiding or reassigning a lesson in a month whose
-- logbook locks the schedule (submitted, approved) is refused.
create function app.lessons_month_lock() returns trigger
language plpgsql as $$
begin
  if tg_op = 'UPDATE'
     and new.starts_at = old.starts_at and new.ends_at = old.ends_at
     and new.status = old.status and new.tutor_id = old.tutor_id then
    return new;
  end if;

  if exists (
    select 1 from app.logbooks l join app.logbook_statuses s on s.code = l.status
    where s.locks_schedule
      and ((l.class_id = new.class_id and l.month = app.wib_month(new.starts_at))
        or (tg_op = 'UPDATE' and l.class_id = old.class_id and l.month = app.wib_month(old.starts_at)))
  ) then
    raise exception 'LOGBOOK_LOCKED: This month''s logbook is submitted or approved, so its schedule is locked.'
      using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger lessons_month_lock before insert or update on app.lessons
  for each row execute function app.lessons_month_lock();

-- ---------------------------------------------------------------------------
-- Logbooks
-- ---------------------------------------------------------------------------

create function app.logbook_entries_guard() returns trigger
language plpgsql as $$
declare
  v_lesson record;
  v_logbook record;
begin
  select l.class_id, l.month, l.ends_at, l.is_active into v_lesson from app.lessons l where l.id = new.lesson_id;
  select b.class_id, b.month, s.tutor_can_edit into v_logbook
    from app.logbooks b join app.logbook_statuses s on s.code = b.status where b.id = new.logbook_id;

  if not v_lesson.is_active then
    raise exception 'NOT_FOUND: This lesson was cancelled or voided.' using errcode = 'P0001';
  end if;
  if v_lesson.ends_at > now() then
    raise exception 'LESSON_NOT_ENDED: You can write the entry once the lesson has ended.' using errcode = 'P0001';
  end if;
  if v_lesson.class_id <> v_logbook.class_id or v_lesson.month <> v_logbook.month then
    raise exception 'VALIDATION_FAILED: The lesson does not belong to this logbook''s class and month.'
      using errcode = 'P0001';
  end if;
  if not v_logbook.tutor_can_edit then
    raise exception 'LOGBOOK_LOCKED: This logbook is not open for editing.' using errcode = 'P0001';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger logbook_entries_guard before insert or update on app.logbook_entries
  for each row execute function app.logbook_entries_guard();

create function app.logbooks_immutable() returns trigger
language plpgsql as $$
begin
  if exists (select 1 from app.logbook_statuses where code = old.status and is_final) then
    raise exception 'LOGBOOK_LOCKED: An approved logbook is read-only.' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;
create trigger logbooks_immutable before update or delete on app.logbooks
  for each row execute function app.logbooks_immutable();

create function app.logbook_entries_immutable() returns trigger
language plpgsql as $$
begin
  if exists (
    select 1 from app.logbooks b join app.logbook_statuses s on s.code = b.status
    where b.id = old.logbook_id and s.is_final
  ) then
    raise exception 'LOGBOOK_LOCKED: Entries of an approved logbook are read-only.' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;
create trigger logbook_entries_immutable before update or delete on app.logbook_entries
  for each row execute function app.logbook_entries_immutable();

-- ---------------------------------------------------------------------------
-- Append-only records: earnings, the hour ledger and the audit log are corrected by
-- new rows (reversals, adjustments), never by editing history.
-- ---------------------------------------------------------------------------

create function app.append_only() returns trigger
language plpgsql as $$
begin
  raise exception 'FORBIDDEN: % rows are append-only.', tg_table_name using errcode = 'P0001';
end $$;
create trigger tutor_earnings_append_only before update or delete on app.tutor_earnings
  for each row execute function app.append_only();
create trigger hour_ledger_append_only before update or delete on app.hour_ledger
  for each row execute function app.append_only();
create trigger audit_log_append_only before update or delete on app.audit_log
  for each row execute function app.append_only();

-- A balance never goes negative (D1), whoever inserts the row.
create function app.hour_ledger_non_negative() returns trigger
language plpgsql as $$
begin
  if (select sum(delta_minutes) from app.hour_ledger where enrollment_id = new.enrollment_id) < 0 then
    raise exception 'VALIDATION_FAILED: An hour balance cannot go below zero.' using errcode = 'P0001';
  end if;
  return null;
end $$;
create trigger hour_ledger_non_negative after insert on app.hour_ledger
  for each row execute function app.hour_ledger_non_negative();

-- ---------------------------------------------------------------------------
-- Invoice numbers INV-YYYY-NNNNN from a sequence, so a number is never reused.
-- ---------------------------------------------------------------------------

create function app.invoices_set_number() returns trigger
language plpgsql as $$
begin
  if new.number is null then
    new.number := app.setting_text('invoice_number_prefix') || '-'
      || to_char(now() at time zone 'Asia/Jakarta', 'YYYY') || '-'
      || lpad(nextval('app.invoice_number_seq')::text, 5, '0');
  end if;
  return new;
end $$;
create trigger invoices_set_number before insert on app.invoices
  for each row execute function app.invoices_set_number();

create function app.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger classes_touch before update on app.classes
  for each row execute function app.touch_updated_at();
