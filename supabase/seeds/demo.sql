-- Demo seed (B6). Never runs on `supabase db reset`, CI or deploy: only `npm run seed:demo -w api`.
-- Idempotent (fixed UUIDs, skipped when already present) and every date is computed from now() in WIB,
-- so it is valid whenever it runs. Remove it with `npm run seed:demo:reset -w api`.

-- A second class for Bima with no students, so tutor scoping is visible.
insert into app.classes (id, name, description, tutor_id, capacity, package_hours)
values ('00000000-0000-4000-8000-000000002001', 'Science Club — Group B',
        'Hands-on experiments in physics and chemistry for grades 5–6.',
        '00000000-0000-4000-8000-0000000000b2', 3, app.setting_int('default_package_hours'))
on conflict (id) do nothing;
insert into app.class_rates (class_id, student_rate, tutor_rate, updated_by)
values ('00000000-0000-4000-8000-000000002001', 120000, 80000, '00000000-0000-4000-8000-0000000000a1')
on conflict (class_id) do nothing;
insert into app.class_packages (class_id, hours)
values ('00000000-0000-4000-8000-000000002001', 12), ('00000000-0000-4000-8000-000000001001', 24)
on conflict (class_id, hours) do nothing;

do $$
declare
  c_admin constant uuid := '00000000-0000-4000-8000-0000000000a1';
  c_ayu constant uuid := '00000000-0000-4000-8000-0000000000b1';
  c_citra constant uuid := '00000000-0000-4000-8000-0000000000c1';
  c_class constant uuid := '00000000-0000-4000-8000-000000001001';
  c_enrollment constant uuid := '00000000-0000-4000-8000-00000000e101';
  c_invoice constant uuid := '00000000-0000-4000-8000-00000000f101';
  c_logbook_last constant uuid := '00000000-0000-4000-8000-00000000b101';
  c_logbook_this constant uuid := '00000000-0000-4000-8000-00000000b102';
  v_now_wib timestamp := now() at time zone 'Asia/Jakarta';
  v_this_month date := date_trunc('month', v_now_wib)::date;
  v_last_month date := (date_trunc('month', v_now_wib) - interval '1 month')::date;
  v_activated timestamptz := ((v_last_month - 1) + time '10:00') at time zone 'Asia/Jakarta';
  v_has_this_month boolean := v_now_wib - v_this_month >= interval '2 days';
  v_package_rate bigint := 150000;
  v_tutor_rate bigint := 100000;
  -- (id, starts_at in WIB): two lessons last month, two this month, one upcoming
  v_lessons jsonb;
  r record;
begin
  if exists (select 1 from app.enrollments where id = c_enrollment) then
    raise notice 'demo seed already present; nothing to do';
    return;
  end if;

  -- Citra: enrolled and paid before last month began.
  insert into app.enrollments (id, class_id, student_id, status, activated_at, created_at)
  values (c_enrollment, c_class, c_citra, 'active', v_activated, v_activated - interval '1 day');

  insert into app.invoices (id, enrollment_id, student_id, class_id, kind, hours, rate_snapshot, amount, status,
                            issued_at, due_at, paid_at, paid_by, payment_method, payment_ref, created_at)
  values (c_invoice, c_enrollment, c_citra, c_class, 'initial', 12, v_package_rate, 12 * v_package_rate, 'paid',
          v_activated - interval '1 day', v_activated + interval '1 day', v_activated, c_admin,
          'bank_transfer', 'DEMO-TRF-0001', v_activated - interval '1 day');

  insert into app.hour_ledger (id, enrollment_id, kind, delta_minutes, rate_snapshot, invoice_id, note, created_at)
  values ('00000000-0000-4000-8000-00000000d101', c_enrollment, 'purchase', 720, v_package_rate, c_invoice,
          'Initial package', v_activated);

  v_lessons := jsonb_build_array(
    jsonb_build_object('id', '00000000-0000-4000-8000-00000000a101', 'at', (v_last_month + 9) + time '14:00'),
    jsonb_build_object('id', '00000000-0000-4000-8000-00000000a102', 'at', (v_last_month + 16) + time '14:00'));
  if v_has_this_month then
    -- Both end before the month is two days old, so they have ended whenever this runs.
    v_lessons := v_lessons
      || jsonb_build_object('id', '00000000-0000-4000-8000-00000000a103', 'at', v_this_month + time '08:00')
      || jsonb_build_object('id', '00000000-0000-4000-8000-00000000a104', 'at', (v_this_month + 1) + time '08:00');
  end if;

  for r in select (x ->> 'id')::uuid as id, ((x ->> 'at')::timestamp at time zone 'Asia/Jakarta') as starts_at
           from jsonb_array_elements(v_lessons) x loop
    insert into app.lessons (id, class_id, tutor_id, starts_at, ends_at, tutor_rate_snapshot, settled_at, created_by)
    values (r.id, c_class, c_ayu, r.starts_at, r.starts_at + interval '90 minutes', v_tutor_rate,
            r.starts_at + interval '90 minutes', c_ayu);
    -- Ledger debit for every ended lesson (what settlement would have posted).
    insert into app.hour_ledger (enrollment_id, kind, delta_minutes, rate_snapshot, lesson_id, created_at)
    values (c_enrollment, 'lesson', -90, v_package_rate, r.id, r.starts_at + interval '90 minutes');
  end loop;

  -- One upcoming lesson, on the next hour a day from now.
  insert into app.lessons (id, class_id, tutor_id, starts_at, ends_at, tutor_rate_snapshot, created_by)
  values ('00000000-0000-4000-8000-00000000a105', c_class, c_ayu,
          date_trunc('hour', now()) + interval '1 day', date_trunc('hour', now()) + interval '1 day 90 minutes',
          v_tutor_rate, c_ayu);

  -- Last month: both entries written, logbook submitted, then approved with earnings posted.
  insert into app.logbooks (id, class_id, month) values (c_logbook_last, c_class, v_last_month);
  insert into app.logbook_entries (logbook_id, lesson_id, author_id, topic, activities, observation, recommendation)
  values
    (c_logbook_last, '00000000-0000-4000-8000-00000000a101', c_ayu, 'Divisibility and primes',
     'Warm-up on divisibility rules, then the sieve of Eratosthenes up to 100 in pairs.',
     'The group found the sieve quickly; proofs that there are infinitely many primes need more practice.',
     'Next: modular arithmetic. Try problems 1–5 of set A before class.'),
    (c_logbook_last, '00000000-0000-4000-8000-00000000a102', c_ayu, 'Modular arithmetic',
     'Clock arithmetic, remainders of powers, and two olympiad problems solved on the board.',
     'Good energy; most of the class now checks answers with remainders.',
     'Next: pigeonhole principle. Review last week''s set A.');
  update app.logbooks set status = 'submitted', submitted_at = (v_this_month + time '09:00') at time zone 'Asia/Jakarta',
                          submitted_by = c_ayu
  where id = c_logbook_last;
  update app.logbooks set status = 'approved', approved_at = (v_this_month + time '13:00') at time zone 'Asia/Jakarta',
                          approved_by = c_admin
  where id = c_logbook_last;
  insert into app.logbook_reviews (logbook_id, admin_id, action, note, created_at)
  values (c_logbook_last, c_admin, 'approve', null, (v_this_month + time '13:00') at time zone 'Asia/Jakarta');
  insert into app.tutor_earnings (lesson_id, logbook_id, tutor_id, class_id, minutes, rate, amount, approved_at)
  select l.id, c_logbook_last, l.tutor_id, l.class_id, 90, l.tutor_rate_snapshot, 90 * l.tutor_rate_snapshot / 60,
         (v_this_month + time '13:00') at time zone 'Asia/Jakarta'
  from app.lessons l where l.class_id = c_class and l.month = v_last_month;

  -- This month: a draft with only the first lesson's entry, so one entry is still missing.
  if v_has_this_month then
    insert into app.logbooks (id, class_id, month) values (c_logbook_this, c_class, v_this_month);
    insert into app.logbook_entries (logbook_id, lesson_id, author_id, topic, activities, observation, recommendation)
    values (c_logbook_this, '00000000-0000-4000-8000-00000000a103', c_ayu, 'Pigeonhole principle',
            'Socks-and-drawers warm-up, then three classic pigeonhole proofs in small groups.',
            'Groups explained their proofs clearly; writing them up formally is the next step.',
            'Next: counting and combinations.');
  end if;
end $$;
