-- 0051_launcher_views.sql
-- H4 (bàn giao Launcher 05/12, mục 2–4.A; bố mẹ duyệt 05/12 Q2–Q4 phương án A). Kế hoạch: docs/superpowers/plans/2026-12-05-b2-gop-tai-khoan.md.
--   1. activity_beats (chỉ thêm): "phút đang làm". Trang làm bài của con gửi một nhịp mỗi phút khi con có thao tác trong 5 phút trước đó
--      (gõ, bấm, chạm, lăn chuột) và trang đang hiện; máy chủ ghi PHÚT theo giờ máy chủ (không tin đồng hồ máy con), MỘT dòng mỗi
--      (em, phút) — hai bài mở cùng lúc không được tính hai lần (bài nào gửi trước giữ phút đó; review 05/12). Kèm mã
--      `nhiem_vu` khi con vào từ Launcher (?nhiem_vu=…). Không lưu nội dung bài. Con không đọc được; không ai ghi trực tiếp.
--   2. eng_beat(loại, bài, nhiem_vu): con (authenticated) gửi nhịp cho bài CỦA MÌNH đã mở (bài trên app) hoặc bài link / PDF chưa rút.
--   3. Hai "cửa sổ dữ liệu" Launcher đọc (đúng tên cột / kiểu mục 2 bàn giao), chỉ service_role:
--        english.launcher_work_items  — bài đang chờ (bài trên app Studio + bài link / PDF), kèm trạng thái do English quyết;
--        english.launcher_reports     — mỗi lần con tự nộp: phút đang làm (bài trên app), 0 phút cho bài giấy / link (Q3),
--                                       kết quả chỉ là chữ, không điểm (Q4), passed = null.
--      CHỈ em đã nối với tài khoản con của Launcher (B2, 0050) — trước khi gộp, hai view rỗng; em thử không bao giờ ra.
--      View (security_invoker) đọc qua hai hàm security definer chỉ service_role gọi được, nên luật nằm một chỗ.
--   4. eng_purge_learner / eng_purge_preview = thân 0043 + activity_beats.
-- Idempotent; chỉ thêm. Chỉ ĐỌC public.profiles (qua eng_launcher_role của 0050). Cần 0050.

-- 1. Nhịp ------------------------------------------------------------------------------------------------------------------------------
create table if not exists english.activity_beats (
  id bigint generated always as identity primary key,
  learner_id uuid not null references english.learners(id),
  -- 'activity' = một bước bài trên app (activity_instances.id); 'assignment' = bài link / PDF (assignments.id).
  work_kind text not null check (work_kind in ('activity', 'assignment')),
  work_id uuid not null,
  minute timestamptz not null,
  nhiem_vu text check (nhiem_vu is null or nhiem_vu ~ '^[A-Za-z0-9_-]{1,120}$'),
  created_at timestamptz not null default clock_timestamp(),
  constraint activity_beats_minute_whole check (minute = pg_catalog.date_trunc('minute', minute))
);
-- Một phút làm bài trên app của em chỉ tính cho MỘT bài; nhịp của trang nộp bài giấy / link (0 phút, chỉ giữ nhiem_vu) không lấy phút đó.
create unique index if not exists activity_beats_one_activity_per_minute on english.activity_beats(learner_id, minute) where work_kind = 'activity';
create unique index if not exists activity_beats_one_per_work_minute on english.activity_beats(learner_id, work_kind, work_id, minute);
create index if not exists activity_beats_work_idx on english.activity_beats(work_kind, work_id, minute);

do $$
declare
  t text := 'activity_beats';
begin
  execute pg_catalog.format('drop trigger if exists %I on english.%I', t || '_forbid_mutation', t);
  execute pg_catalog.format('create trigger %I before update or delete on english.%I for each row execute function english.eng_forbid_mutation(%L)', t || '_forbid_mutation', t, 'learner_id');
  execute pg_catalog.format('drop trigger if exists %I on english.%I', t || '_forbid_truncate', t);
  execute pg_catalog.format('create trigger %I before truncate on english.%I for each statement execute function english.eng_forbid_mutation()', t || '_forbid_truncate', t);
  execute pg_catalog.format('alter table english.%I enable row level security', t);
  -- Không policy: học sinh / người lớn không đọc qua API; chỉ hàm (security definer) ghi, máy chủ (service_role) đọc.
  execute pg_catalog.format('revoke all on english.%I from public, anon, authenticated, service_role', t);
  execute pg_catalog.format('grant select on english.%I to service_role', t);
end
$$;

-- 2. Con gửi nhịp ----------------------------------------------------------------------------------------------------------------------
-- Trả true khi phút này vừa được ghi, false khi phút này của em đã có (gửi lại, hai tab, bài khác đang mở). Bài không phải của con, chưa mở, đã gỡ → P0002.
create or replace function english.eng_beat(p_kind text, p_work uuid, p_nhiem_vu text default null) returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_learner uuid;
  v_nv text := nullif(pg_catalog.btrim(coalesce(p_nhiem_vu, '')), '');
  v_rows int;
begin
  select l.id into v_learner
  from english.members m join english.learners l on l.member_id = m.id
  where m.user_id = auth.uid() and m.role = 'student';
  if v_learner is null then
    raise exception 'eng_beat: only a student sends beats (not_student)' using errcode = '42501';
  end if;
  if p_kind is null or p_work is null or p_kind not in ('activity', 'assignment') then
    raise exception 'eng_beat: kind and work are required (bad_kind)' using errcode = '22023';
  end if;
  if v_nv is not null and v_nv !~ '^[A-Za-z0-9_-]{1,120}$' then
    raise exception 'eng_beat: bad nhiem_vu (bad_nhiem_vu)' using errcode = '22023';
  end if;
  if p_kind = 'activity' then
    if not exists (select 1 from english.activity_instances a where a.id = p_work and a.learner_id = v_learner and english.eng_activity_released(a.id)) then
      raise exception 'eng_beat: not found' using errcode = 'P0002';
    end if;
  else
    if not exists (
      select 1 from english.assignments g where g.id = p_work and g.learner_id = v_learner
        and not exists (select 1 from english.assignment_events e where e.assignment_id = g.id and e.kind = 'retracted')) then
      raise exception 'eng_beat: not found' using errcode = 'P0002';
    end if;
  end if;
  insert into english.activity_beats(learner_id, work_kind, work_id, minute, nhiem_vu)
  values (v_learner, p_kind, p_work, pg_catalog.date_trunc('minute', clock_timestamp()), v_nv)
  on conflict do nothing;
  get diagnostics v_rows = row_count;
  return v_rows > 0;
end
$$;
revoke execute on function english.eng_beat(text, uuid, text) from public, anon, service_role;
grant execute on function english.eng_beat(text, uuid, text) to authenticated;

-- 3. Hai cửa sổ dữ liệu cho Launcher -----------------------------------------------------------------------------------------------------
-- Em nào ra Launcher: em có tài khoản học sinh là tài khoản CON của Launcher (đã gộp, 0050). child_id = public.profiles.id.
-- Bài đang chờ: bài trên app (Studio, đã tới ngày mở) + bài link / PDF. Còn mở → luôn có; đã xong / đã gỡ → giữ 14 ngày kể từ việc
-- cuối cùng (giao, nộp, chấm, góp ý, gỡ) rồi thôi.
-- "Xong" ở đây là phía CON (đã nộp → submitted; app hay người lớn đã chấm / góp ý → graded), khác tab "Cần chấm" của người lớn
-- (lib/assigned/board.ts: còn cần cả kết quả lẫn góp ý mới sang "Đã xong").
--   Studio:  gỡ (skip mới nhất) → cancelled; lần làm mới nhất đã có kết quả → graded; đã nộp, chờ thầy/cô → submitted;
--            có bản nháp hoặc nhịp → in_progress; còn lại → assigned.
--   Link/PDF: đã rút → cancelled; bài nộp hiện hành có kết quả hoặc góp ý (hoặc người lớn ghi kết quả khi chưa nộp) → graded;
--            đã nộp → submitted; còn lại → assigned.
-- open_url là đường dẫn trong địa chỉ Launcher (English chạy dưới /tieng-anh, Q1); Launcher thêm ?nhiem_vu=<mã>.
create or replace function english.eng_launcher_work_items()
returns table (source text, external_id text, child_id uuid, title text, subject text, due_on date, est_minutes int, open_url text, status text)
language sql stable security definer set search_path = ''
as $$
  with kids as (
    select l.id as learner_id, m.user_id as child_id
    from english.learners l
    join english.members m on m.id = l.member_id and m.role = 'student'
    where not l.is_test and english.eng_launcher_role(m.user_id) = 'child'
  ),
  today as (select (pg_catalog.now() at time zone 'Asia/Ho_Chi_Minh')::date as d),
  st as (
    select k.child_id, i.id as iid, a.id as aid, i.due_on, i.assigned_at,
      coalesce(nullif(pg_catalog.btrim(i.snapshot -> 'template' ->> 'title_vi'), ''), 'Bài tiếng Anh') as title,
      english.eng_step_effective_date(a.id) as eff,
      sk.kind = 'skip' as skipped, sk.at as skip_at,
      lt.id as last_attempt, lt.submitted_at as last_at,
      exists (select 1 from english.results r where r.attempt_id = lt.id) as last_checked,
      (select pg_catalog.max(r.created_at) from english.results r where r.attempt_id = lt.id) as checked_at,
      exists (select 1 from english.working_drafts d where d.activity_instance_id = a.id)
        or exists (select 1 from english.activity_beats b where b.work_kind = 'activity' and b.work_id = a.id) as started
    from kids k
    join english.inquiry_instances i on i.learner_id = k.learner_id
    join english.inquiry_templates tp on tp.id = i.template_id and tp.version = i.template_version and tp.kind = 'studio'
    join english.activity_instances a on a.inquiry_instance_id = i.id and a.step_no = 1
    left join lateral (
      select e.kind, e.at from english.activity_instance_events e
      where e.activity_instance_id = a.id and e.kind in ('skip', 'unskip') order by e.at desc, e.id desc limit 1) sk on true
    left join lateral (
      select t.id, t.submitted_at from english.attempts t where t.activity_instance_id = a.id order by t.attempt_no desc limit 1) lt on true
  ),
  st_rows as (
    select st.*,
      case when coalesce(st.skipped, false) then 'cancelled'
           when st.last_attempt is not null then case when st.last_checked then 'graded' else 'submitted' end
           when st.started then 'in_progress'
           else 'assigned' end as status,
      greatest(st.assigned_at, st.last_at, st.skip_at, st.checked_at) as touched
    from st
  ),
  pr as (
    select k.child_id, g.id as gid, g.title, g.due_on, g.created_at,
      (select e.created_at from english.assignment_events e where e.assignment_id = g.id and e.kind = 'retracted' limit 1) as retracted_at,
      cs.id as sub_id, cs.created_at as sub_at,
      exists (select 1 from english.results r where r.assignment_id = g.id and (cs.id is null or r.created_at >= cs.created_at)) as has_result,
      exists (select 1 from english.submission_feedback f where f.submission_id = cs.id) as has_feedback,
      greatest(
        (select pg_catalog.max(r.created_at) from english.results r where r.assignment_id = g.id),
        (select pg_catalog.max(f.created_at) from english.submission_feedback f where f.submission_id = cs.id)) as checked_at
    from kids k
    join english.assignments g on g.learner_id = k.learner_id
    left join lateral (
      select s.id, s.created_at from english.submissions s
      where s.assignment_id = g.id and not exists (select 1 from english.submissions s2 where s2.supersedes_id = s.id)
      order by s.created_at desc limit 1) cs on true
  ),
  pr_rows as (
    select pr.*,
      case when pr.retracted_at is not null then 'cancelled'
           when pr.sub_id is null then case when pr.has_result then 'graded' else 'assigned' end
           when pr.has_result or pr.has_feedback then 'graded'
           else 'submitted' end as status,
      greatest(pr.created_at, pr.sub_at, pr.retracted_at, pr.checked_at) as touched
    from pr
  )
  select 'english'::text, 'studio:' || s.iid::text, s.child_id, pg_catalog.left(s.title, 160), 'Tiếng Anh'::text, s.due_on, null::int,
         '/tieng-anh/activities/' || s.aid::text, s.status
  from st_rows s, today
  where (s.status = 'cancelled' or (s.eff is not null and s.eff <= today.d))
    and (s.status in ('assigned', 'in_progress', 'submitted') or s.touched >= pg_catalog.now() - interval '14 days')
  union all
  select 'english'::text, 'assignment:' || p.gid::text, p.child_id,
         pg_catalog.left(coalesce(nullif(pg_catalog.btrim(p.title), ''), 'Bài tiếng Anh'), 160), 'Tiếng Anh'::text, p.due_on, null::int,
         '/tieng-anh/submit/' || p.gid::text, p.status
  from pr_rows p
  where p.status in ('assigned', 'submitted') or p.touched >= pg_catalog.now() - interval '14 days'
$$;

-- Mỗi lần con tự nộp trong 30 ngày qua (Launcher nhận báo trễ ≤ 48 giờ và tự chống trùng theo report_key).
--   Bài trên app: phút đang làm = số phút có nhịp của bước đó, sau lần nộp trước của cùng bước (và trong 2 ngày trước lúc nộp) tới lúc
--   nộp lần này; trần 180. Một phút của em chỉ thuộc một bài (activity_beats).
--   Bài link / PDF (Q3): 0 phút. Không lấy lần người lớn nộp thay / nhập bài cho con.
--   result chỉ là chữ, không điểm, không đổi theo thời gian (Q4); passed = null.
create or replace function english.eng_launcher_reports()
returns table (source text, report_key text, child_id uuid, work_ref text, title text, subject text, active_minutes int, result text,
               passed boolean, occurred_at timestamptz, nhiem_vu text)
language sql stable security definer set search_path = ''
as $$
  with kids as (
    select l.id as learner_id, m.user_id as child_id
    from english.learners l
    join english.members m on m.id = l.member_id and m.role = 'student'
    where not l.is_test and english.eng_launcher_role(m.user_id) = 'child'
  ),
  att as (
    select k.child_id, t.id, t.learner_id, t.activity_instance_id as aid, t.submitted_at, i.id as iid, tp.kind as tkind,
      (t.revises_attempt_id is not null or a.mode = 'REVISION') as is_revision,
      coalesce(nullif(pg_catalog.btrim(i.snapshot -> 'template' ->> 'title_vi'), ''), 'Bài tiếng Anh') as title,
      coalesce((select pg_catalog.max(p.submitted_at) from english.attempts p
                where p.activity_instance_id = t.activity_instance_id and p.submitted_at < t.submitted_at), '-infinity'::timestamptz)
        -- không lấy phút quá 2 ngày trước lúc nộp (Launcher nhận báo trễ ≤ 48 giờ)
        as since0
    from kids k
    join english.attempts t on t.learner_id = k.learner_id and t.provenance in ('in_app', 'pasted')
    join english.activity_instances a on a.id = t.activity_instance_id
    join english.inquiry_instances i on i.id = a.inquiry_instance_id
    join english.inquiry_templates tp on tp.id = i.template_id and tp.version = i.template_version
    where t.submitted_at >= pg_catalog.now() - interval '30 days'
  ),
  sub as (
    select k.child_id, s.id, s.learner_id, s.assignment_id as gid, s.created_at, g.kind, g.title,
      coalesce((select pg_catalog.max(p.created_at) from english.submissions p
                where p.assignment_id = s.assignment_id and p.created_at < s.created_at), '-infinity'::timestamptz) as since0
    from kids k
    join english.submissions s on s.learner_id = k.learner_id and s.submitted_by_role = 'student'
    join english.assignments g on g.id = s.assignment_id
    where s.created_at >= pg_catalog.now() - interval '30 days'
  )
  select 'english'::text, 'attempt:' || a.id::text, a.child_id,
         case when a.tkind = 'studio' then 'studio:' || a.iid::text end,
         pg_catalog.left(a.title, 160), 'Tiếng Anh'::text,
         least(180, (select pg_catalog.count(*) from english.activity_beats b
                     where b.learner_id = a.learner_id and b.work_kind = 'activity' and b.work_id = a.aid
                       and b.minute > greatest(a.since0, a.submitted_at - interval '2 days') and b.minute <= a.submitted_at))::int,
         case when a.is_revision then 'Đã nộp bài sửa' else 'Đã nộp bài trên app' end,
         null::boolean, a.submitted_at,
         (select b.nhiem_vu from english.activity_beats b
          where b.learner_id = a.learner_id and b.work_kind = 'activity' and b.work_id = a.aid
            and b.minute > greatest(a.since0, a.submitted_at - interval '2 days') and b.minute <= a.submitted_at and b.nhiem_vu is not null
          order by b.minute desc limit 1)
  from att a
  union all
  select 'english'::text, 'submission:' || s.id::text, s.child_id, 'assignment:' || s.gid::text,
         pg_catalog.left(coalesce(nullif(pg_catalog.btrim(s.title), ''), 'Bài tiếng Anh'), 160), 'Tiếng Anh'::text,
         0, case when s.kind = 'link' then 'Đã nộp bài link' else 'Đã nộp ảnh bài giấy' end,
         null::boolean, s.created_at,
         (select b.nhiem_vu from english.activity_beats b
          where b.learner_id = s.learner_id and b.work_kind = 'assignment' and b.work_id = s.gid
            and b.minute > greatest(s.since0, s.created_at - interval '2 days') and b.minute <= s.created_at and b.nhiem_vu is not null
          order by b.minute desc limit 1)
  from sub s
$$;

revoke execute on function english.eng_launcher_work_items() from public, anon, authenticated;
revoke execute on function english.eng_launcher_reports() from public, anon, authenticated;
grant execute on function english.eng_launcher_work_items() to service_role;
grant execute on function english.eng_launcher_reports() to service_role;

create or replace view english.launcher_work_items with (security_invoker = true) as
  select w.source, w.external_id, w.child_id, w.title, w.subject, w.due_on, w.est_minutes, w.open_url, w.status
  from english.eng_launcher_work_items() w;
create or replace view english.launcher_reports with (security_invoker = true) as
  select r.source, r.report_key, r.child_id, r.work_ref, r.title, r.subject, r.active_minutes, r.result, r.passed, r.occurred_at, r.nhiem_vu
  from english.eng_launcher_reports() r;

-- Đúng như bàn giao: chỉ service_role đọc.
revoke all on english.launcher_work_items, english.launcher_reports from public, anon, authenticated;
grant select on english.launcher_work_items, english.launcher_reports to service_role;

-- 4. Xóa dữ liệu một em = bản 0043 + activity_beats ---------------------------
create or replace function english.eng_purge_learner(
  p_learner_id uuid,
  p_actor_user_id uuid default null
) returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_family uuid;
  v_member uuid;
  v_is_test boolean;
  v_actor_role text;
  n_audit int := 0;
  n_auto_checks int := 0;
  n_decisions int := 0;
  n_observations int := 0;
  n_notes int := 0;
  n_episodes int := 0;
  n_exposure int := 0;
  n_assistance int := 0;
  n_artifacts int := 0;
  n_attempts int := 0;
  n_drafts int := 0;
  n_events int := 0;
  n_instance_keys int := 0;
  n_activities int := 0;
  n_instances int := 0;
  n_target_sets int := 0;
  n_consents int := 0;
  n_relationships int := 0;
  n_members int := 0;
  n_tag_marks int := 0;
  n_rechecks int := 0;
  n_results int := 0;
  n_login_names int := 0;
  n_submissions int := 0;
  n_assignment_events int := 0;
  n_assignments int := 0;
  n_assignment_units int := 0;
  n_session_marks int := 0;
  n_session_absences int := 0;
  n_roadmap_milestones int := 0;
  n_roadmap_main_curriculum int := 0;
  n_submission_feedback int := 0;
  n_item_retries int := 0;
  n_retry_seen int := 0;
  n_item_reveals int := 0;
  n_work_test_marks int := 0;
  n_weekly_goals int := 0;
  n_submission_work_weeks int := 0;
  n_then_now_picks int := 0;
  n_studio_feedback int := 0;
  n_studio_assignment_units int := 0;
  n_tutor_turns int := 0;
  n_tutor_ask_ratings int := 0;
  n_notebook_item_events int := 0;
  n_action_card_decisions int := 0;
  n_activity_beats int := 0;
  n_notebook_items int := 0;
  n_tutor_asks int := 0;
  n_tutor_asks_again int := 0;
  n_files int := 0;
  n_upload_tickets int := 0;
  n_reading_reports int := 0;
  n_level_decisions int := 0;
  n_external_results int := 0;
  n_feedback_notes int := 0;
  n_revision_marks int := 0;
  n_revision_checks int := 0;
  n_mastery_decisions int := 0;
  n_competency_state int := 0;
  n_episode_marks int := 0;
  n_item_decisions int := 0;
  n_accepted_additions int := 0;
  n_studio_item_meta int := 0;
  n_studio_drafts int := 0;
  n_studio_step_sources int := 0;
  n_studio_sources int := 0;
  n_studio_template_keys int := 0;
  n_studio_templates int := 0;
  n_studio_frames int := 0;
  n_teaching_notes int := 0;
  n_learner_intake int := 0;
  n_curricula int := 0;
  n_curriculum_versions int := 0;
  n_curriculum_units int := 0;
  n_curriculum_unit_points int := 0;
  n_curriculum_unit_events int := 0;
  n_lesson_note_units int := 0;
  n_point_state int := 0;
  n_point_decisions int := 0;
  n_import_batches int := 0;
  v_receipt jsonb;
begin
  if p_learner_id is null then
    raise exception 'eng_purge_learner: learner id is required' using errcode = '22004';
  end if;

  select l.family_id, l.member_id, l.is_test into v_family, v_member, v_is_test
  from english.learners l where l.id = p_learner_id
  for update;

  if v_family is null then
    raise exception 'eng_purge_learner: learner % not found', p_learner_id using errcode = 'P0002';
  end if;

  select m.role into v_actor_role from english.members m where m.user_id = p_actor_user_id;

  -- Mở "cửa" purge chỉ trong transaction hiện tại.
  perform pg_catalog.set_config('app.purge_learner', p_learner_id::text, true);

  -- Thứ tự: bảng append-only của các lát sau được thêm VÀO ĐÂY (trước learners).
  -- S4 (bài làm của học sinh): con trước, cha sau. working_drafts không append-only nhưng trỏ tới activity_instances
  -- nên cũng xóa ở đây.
  -- S5 (điểm và ghi chú buổi học): con trước, cha sau — quyết định → quan sát; ghi chú buổi học sau exposure_log (khóa ngoại).
  -- S5b-1 (kết quả bài và nhãn): dấu nhãn, kiểm tra lại (trỏ tới ghi chú buổi học → xóa trước ghi chú), kết quả bài.
  -- S7a: trạng thái kỹ năng (bảng dẫn xuất, trỏ tới mastery_decisions) rồi sổ quyết định kỹ năng (tự trỏ responds_to: xóa một lệnh), rồi dấu "chủ đề mới" (trỏ episodes).
  -- W3: trạng thái điểm trước sổ điểm (khóa ngoại), cả hai trước attempts (bằng chứng chỉ là chữ, không khóa ngoại).
  delete from english.point_state ps where ps.learner_id = p_learner_id;
  get diagnostics n_point_state = row_count;

  delete from english.point_decisions pd where pd.learner_id = p_learner_id;
  get diagnostics n_point_decisions = row_count;

  delete from english.competency_state cs where cs.learner_id = p_learner_id;
  get diagnostics n_competency_state = row_count;

  delete from english.mastery_decisions md where md.learner_id = p_learner_id;
  get diagnostics n_mastery_decisions = row_count;

  delete from english.episode_marks em where em.learner_id = p_learner_id;
  get diagnostics n_episode_marks = row_count;

  -- W1: ghi chú dạy học và hồ sơ đầu vào (chỉ trỏ tới learners).
  delete from english.teaching_notes tn where tn.learner_id = p_learner_id;
  get diagnostics n_teaching_notes = row_count;

  delete from english.learner_intake li where li.learner_id = p_learner_id;
  get diagnostics n_learner_intake = row_count;

  -- 0037: Unit của bài Studio trỏ tới curriculum_units/curricula và activity_instances / inquiry_instances → trước giáo trình (và trước các bước).
  delete from english.studio_assignment_units sau where sau.learner_id = p_learner_id;
  get diagnostics n_studio_assignment_units = row_count;

  -- 0029: Unit của bài giao trỏ tới curriculum_units/curricula nên xóa TRƯỚC giáo trình (và trước assignments).
  delete from english.assignment_units au where au.learner_id = p_learner_id;
  get diagnostics n_assignment_units = row_count;

  -- 0031: mốc lộ trình (tự trỏ supersedes_id: một câu lệnh) và giáo trình chính trỏ tới giáo trình → TRƯỚC giáo trình.
  delete from english.roadmap_milestones rm where rm.learner_id = p_learner_id;
  get diagnostics n_roadmap_milestones = row_count;
  delete from english.roadmap_main_curriculum rc where rc.learner_id = p_learner_id;
  get diagnostics n_roadmap_main_curriculum = row_count;

  -- W2: giáo trình. Con trước, cha sau: Unit đã dạy và sự kiện Unit (trỏ tới lesson_notes → TRƯỚC lesson_notes), nối, Unit, phiên bản
  -- (trỏ tới files → TRƯỚC files), giáo trình.
  delete from english.lesson_note_units lnu where lnu.learner_id = p_learner_id;
  get diagnostics n_lesson_note_units = row_count;

  delete from english.curriculum_unit_events cue where cue.learner_id = p_learner_id;
  get diagnostics n_curriculum_unit_events = row_count;

  delete from english.curriculum_unit_points cup where cup.learner_id = p_learner_id;
  get diagnostics n_curriculum_unit_points = row_count;

  delete from english.curriculum_units cu where cu.learner_id = p_learner_id;
  get diagnostics n_curriculum_units = row_count;

  delete from english.curriculum_versions cv where cv.learner_id = p_learner_id;
  get diagnostics n_curriculum_versions = row_count;

  delete from english.curricula cc where cc.learner_id = p_learner_id;
  get diagnostics n_curricula = row_count;

  -- 0034: lần thử lại của con (trỏ tới attempts) và cờ "Bài kiểm tra" (trỏ tới activity_instances / assignments): xóa trước các bảng đó.
  delete from english.item_reveals ivl where ivl.learner_id = p_learner_id;
  get diagnostics n_item_reveals = row_count;

  delete from english.retry_seen rs where rs.learner_id = p_learner_id;
  get diagnostics n_retry_seen = row_count;

  delete from english.item_retries ir where ir.learner_id = p_learner_id;
  get diagnostics n_item_retries = row_count;

  delete from english.work_test_marks wtm where wtm.learner_id = p_learner_id;
  get diagnostics n_work_test_marks = row_count;

  -- 0035: mục tiêu tuần (chỉ trỏ tới learners và tới chính nó): xóa cả em một lượt.
  delete from english.weekly_goals wg where wg.learner_id = p_learner_id;
  get diagnostics n_weekly_goals = row_count;

  -- 0036: "Ngày ấy – bây giờ" trỏ tới attempts → trước attempts.
  delete from english.then_now_picks tnp where tnp.learner_id = p_learner_id;
  get diagnostics n_then_now_picks = row_count;

  -- 0037: góp ý Studio trỏ tới attempts / activity_instances → trước attempts.
  delete from english.studio_feedback stf where stf.learner_id = p_learner_id;
  get diagnostics n_studio_feedback = row_count;

  -- 0043: việc đã xử lý trên thẻ "Việc nên làm".
  delete from english.action_card_decisions acd where acd.learner_id = p_learner_id;
  get diagnostics n_action_card_decisions = row_count;

  -- 0051: nhịp "phút đang làm".
  delete from english.activity_beats acb where acb.learner_id = p_learner_id;
  get diagnostics n_activity_beats = row_count;

  -- 0041: Gia sư + Sổ tay (bảng con trước: chấm → lượt hỏi; sự kiện → mục). Thẻ dùng chung (vocab_cards) không có gì của em: giữ.
  delete from english.tutor_ask_ratings tar where tar.learner_id = p_learner_id;
  get diagnostics n_tutor_ask_ratings = row_count;

  delete from english.notebook_item_events nie where nie.learner_id = p_learner_id;
  get diagnostics n_notebook_item_events = row_count;

  delete from english.notebook_items nbi where nbi.learner_id = p_learner_id;
  get diagnostics n_notebook_items = row_count;

  -- "again" trỏ tới lượt gốc của cùng em: xóa lượt "again" trước.
  delete from english.tutor_asks tas where tas.learner_id = p_learner_id and tas.parent_ask is not null;
  get diagnostics n_tutor_asks_again = row_count;
  delete from english.tutor_asks tas where tas.learner_id = p_learner_id;
  get diagnostics n_tutor_asks = row_count;
  n_tutor_asks := n_tutor_asks + n_tutor_asks_again;

  -- 0039: lượt hỏi gia sư AI (trỏ tới activity_instances) → trước các bước.
  delete from english.tutor_turns ttn where ttn.learner_id = p_learner_id;
  get diagnostics n_tutor_turns = row_count;

  -- Studio B1: Đúng/Sai của người lớn và đáp án chấp nhận (trỏ tới attempts → trước attempts; đáp án chấp nhận trỏ tới nhãn câu),
  -- nhãn của từng câu, bản nháp đề (trỏ tới files và mẫu → trước files). Mẫu Studio của em: sau inquiry_instances (bên dưới).
  delete from english.item_decisions idc where idc.learner_id = p_learner_id;
  get diagnostics n_item_decisions = row_count;

  delete from english.accepted_additions aa where aa.learner_id = p_learner_id;
  get diagnostics n_accepted_additions = row_count;

  delete from english.studio_item_meta sim where sim.learner_id = p_learner_id;
  get diagnostics n_studio_item_meta = row_count;

  -- W3: bài nạp trỏ tới files, lần làm và mẫu 'imported' → trước cả ba.
  delete from english.import_batches ib where ib.learner_id = p_learner_id;
  get diagnostics n_import_batches = row_count;

  delete from english.studio_drafts sd where sd.learner_id = p_learner_id;
  get diagnostics n_studio_drafts = row_count;

  delete from english.validation_decisions vd where vd.learner_id = p_learner_id;
  get diagnostics n_decisions = row_count;

  delete from english.observations ob where ob.learner_id = p_learner_id;
  get diagnostics n_observations = row_count;

  delete from english.attempt_auto_checks c where c.learner_id = p_learner_id;
  get diagnostics n_auto_checks = row_count;

  delete from english.episodes e where e.learner_id = p_learner_id;
  get diagnostics n_episodes = row_count;

  delete from english.exposure_log x where x.learner_id = p_learner_id;
  get diagnostics n_exposure = row_count;

  delete from english.tag_marks tm where tm.learner_id = p_learner_id;
  get diagnostics n_tag_marks = row_count;

  delete from english.recheck_events re where re.learner_id = p_learner_id;
  get diagnostics n_rechecks = row_count;

  delete from english.results rs where rs.learner_id = p_learner_id;
  get diagnostics n_results = row_count;

  -- SM-2: sổ quyết định cấp và mốc thi ngoài (external_results trỏ tới files → xóa TRƯỚC files). File thật: deleteLearnerFolder.
  delete from english.level_decisions ld where ld.learner_id = p_learner_id;
  get diagnostics n_level_decisions = row_count;

  delete from english.external_results er where er.learner_id = p_learner_id;
  get diagnostics n_external_results = row_count;

  -- S6: đánh giá bài sửa, đánh dấu của em, góp ý (trỏ tới attempts / activity_instances → xóa TRƯỚC chúng; đánh dấu trỏ tới góp ý).
  delete from english.revision_checks rc where rc.learner_id = p_learner_id;
  get diagnostics n_revision_checks = row_count;

  delete from english.revision_marks rm where rm.learner_id = p_learner_id;
  get diagnostics n_revision_marks = row_count;

  delete from english.feedback_notes fn where fn.learner_id = p_learner_id;
  get diagnostics n_feedback_notes = row_count;

  -- S5b-1 PR B (bài luyện và file): bài nộp, sự kiện của bài giao, bài giao (kết quả trỏ tới bài giao nên đã xóa ở trên), rồi file.
  -- Các file thật nằm ở kho Storage, ngoài database: xóa bằng deleteLearnerFolder (lib/storage) - xem docs/PROGRESS.md.
  -- 0033: góp ý cho bài nộp trỏ tới submissions và assignments (tự trỏ supersedes_id: một câu lệnh) → TRƯỚC submissions.
  delete from english.submission_feedback sfb where sfb.learner_id = p_learner_id;
  get diagnostics n_submission_feedback = row_count;

  delete from english.submission_work_weeks sww where sww.learner_id = p_learner_id;   -- 0035: trỏ tới submissions → trước submissions
  get diagnostics n_submission_work_weeks = row_count;
  delete from english.submissions sb where sb.learner_id = p_learner_id;
  get diagnostics n_submissions = row_count;

  delete from english.assignment_events ae where ae.learner_id = p_learner_id;
  get diagnostics n_assignment_events = row_count;

  delete from english.assignments asg where asg.learner_id = p_learner_id;
  get diagnostics n_assignments = row_count;

  delete from english.files fl where fl.learner_id = p_learner_id;
  get diagnostics n_files = row_count;

  delete from english.upload_tickets ut where ut.learner_id = p_learner_id;
  get diagnostics n_upload_tickets = row_count;
  -- Studio 1A: báo cáo kỹ năng đọc tháng (không trỏ tới bảng nào khác của em ngoài learners).
  delete from english.reading_reports rr where rr.learner_id = p_learner_id;
  get diagnostics n_reading_reports = row_count;

  -- 0030: loại buổi trỏ tới ghi chú và buổi nghỉ → marks trước, absences sau (dòng "bỏ" trỏ tới dòng cùng em: một câu lệnh), cả hai trước lesson_notes.
  delete from english.session_marks sm where sm.learner_id = p_learner_id;
  get diagnostics n_session_marks = row_count;
  delete from english.session_absences sa where sa.learner_id = p_learner_id;
  get diagnostics n_session_absences = row_count;

  delete from english.lesson_notes ln where ln.learner_id = p_learner_id;
  get diagnostics n_notes = row_count;

  delete from english.assistance_events s where s.learner_id = p_learner_id;
  get diagnostics n_assistance = row_count;

  delete from english.artifact_versions v where v.learner_id = p_learner_id;
  get diagnostics n_artifacts = row_count;

  delete from english.attempts t where t.learner_id = p_learner_id;
  get diagnostics n_attempts = row_count;

  delete from english.working_drafts d where d.learner_id = p_learner_id;
  get diagnostics n_drafts = row_count;

  -- S2 (bài được giao): con trước, cha sau (khóa ngoại).
  delete from english.activity_instance_events e where e.learner_id = p_learner_id;
  get diagnostics n_events = row_count;

  delete from english.instance_item_keys k where k.learner_id = p_learner_id;
  get diagnostics n_instance_keys = row_count;

  delete from english.activity_instances a where a.learner_id = p_learner_id;
  get diagnostics n_activities = row_count;

  delete from english.inquiry_instances i where i.learner_id = p_learner_id;
  get diagnostics n_instances = row_count;

  -- Studio B1: mẫu Studio của em (đã công bố — chỉ xóa được ở đây, eng_purge_allows_studio): nối nguồn, bài đọc, khóa, rồi mẫu.
  delete from english.template_step_sources tss
  where exists (select 1 from english.inquiry_templates t
                where t.id = tss.template_id and t.version = tss.template_version and t.kind = 'studio' and t.learner_id = p_learner_id);
  get diagnostics n_studio_step_sources = row_count;

  delete from english.sources so
  where so.id like 'ST-%'
    and exists (select 1 from english.inquiry_templates t
                where t.kind = 'studio' and t.learner_id = p_learner_id and so.id like ('ST-' || t.id || '-%'));
  get diagnostics n_studio_sources = row_count;

  delete from english.template_item_keys tik
  where exists (select 1 from english.inquiry_templates t
                where t.id = tik.template_id and t.version = tik.template_version and t.kind in ('studio', 'imported') and t.learner_id = p_learner_id);
  get diagnostics n_studio_template_keys = row_count;

  delete from english.inquiry_templates it where it.kind in ('studio', 'imported') and it.learner_id = p_learner_id;
  get diagnostics n_studio_templates = row_count;

  -- Khung đề giấy của đề Studio (kết quả, bài giao và nháp trỏ tới khung đã xóa ở trên).
  delete from english.test_frames tf where tf.learner_id = p_learner_id;
  get diagnostics n_studio_frames = row_count;

  delete from english.target_sets ts where ts.learner_id = p_learner_id;
  get diagnostics n_target_sets = row_count;

  delete from english.audit_log a where a.learner_id = p_learner_id;
  get diagnostics n_audit = row_count;

  delete from english.consents c where c.learner_id = p_learner_id;
  get diagnostics n_consents = row_count;

  delete from english.relationships r where r.learner_id = p_learner_id;
  get diagnostics n_relationships = row_count;

  delete from english.learners l where l.id = p_learner_id;

  -- S5b-1: tên đăng nhập ngắn của tài khoản học sinh bị xóa (không đụng auth.users).
  if v_member is not null then
    delete from english.login_names ln
    where ln.auth_user_id = (select m.user_id from english.members m where m.id = v_member and m.role = 'student');
    get diagnostics n_login_names = row_count;
  end if;

  -- Tài khoản học sinh trong app này (không đụng auth.users).
  if v_member is not null then
    delete from english.members m where m.id = v_member and m.role = 'student';
    get diagnostics n_members = row_count;
  end if;

  -- Đóng "cửa" trước khi ghi biên nhận.
  perform pg_catalog.set_config('app.purge_learner', '', true);

  v_receipt := pg_catalog.jsonb_build_object(
    'learner_id', p_learner_id,
    'was_test', v_is_test,
    'deleted', pg_catalog.jsonb_build_object(
      'audit_log', n_audit,
      'target_sets', n_target_sets,
      'inquiry_instances', n_instances,
      'activity_instances', n_activities,
      'instance_item_keys', n_instance_keys,
      'activity_instance_events', n_events,
      'consents', n_consents,
      'relationships', n_relationships,
      'attempt_auto_checks', n_auto_checks,
      'episodes', n_episodes,
      'exposure_log', n_exposure,
      'assistance_events', n_assistance,
      'artifact_versions', n_artifacts,
      'attempts', n_attempts,
      'working_drafts', n_drafts,
      'validation_decisions', n_decisions,
      'observations', n_observations,
      'lesson_notes', n_notes,
      'tag_marks', n_tag_marks,
      'recheck_events', n_rechecks,
      'results', n_results,
      'submissions', n_submissions,
      'assignment_events', n_assignment_events,
      'assignments', n_assignments,
      'files', n_files,
      'upload_tickets', n_upload_tickets,
      'reading_reports', n_reading_reports,
      'level_decisions', n_level_decisions,
      'external_results', n_external_results,
      'feedback_notes', n_feedback_notes,
      'revision_marks', n_revision_marks,
      'revision_checks', n_revision_checks,
      'mastery_decisions', n_mastery_decisions,
      'competency_state', n_competency_state,
      'episode_marks', n_episode_marks,
      'item_decisions', n_item_decisions,
      'accepted_additions', n_accepted_additions,
      'studio_item_meta', n_studio_item_meta,
      'studio_drafts', n_studio_drafts,
      'studio_step_sources', n_studio_step_sources,
      'studio_sources', n_studio_sources,
      'studio_template_keys', n_studio_template_keys,
      'studio_templates', n_studio_templates,
      'studio_frames', n_studio_frames,
      'teaching_notes', n_teaching_notes,
      'learner_intake', n_learner_intake,
      'login_names', n_login_names,
      'learners', 1,
      'members', n_members
    -- jsonb_build_object takes at most 100 arguments: keys added from 0026 on go into a second object.
    ) || pg_catalog.jsonb_build_object(
      'curricula', n_curricula,
      'curriculum_versions', n_curriculum_versions,
      'curriculum_units', n_curriculum_units,
      'curriculum_unit_points', n_curriculum_unit_points,
      'curriculum_unit_events', n_curriculum_unit_events,
      'lesson_note_units', n_lesson_note_units
    ) || pg_catalog.jsonb_build_object(
      'point_decisions', n_point_decisions,
      'point_state', n_point_state,
      'import_batches', n_import_batches
    ) || pg_catalog.jsonb_build_object(
      'assignment_units', n_assignment_units
    ) || pg_catalog.jsonb_build_object(
      'session_marks', n_session_marks,
      'session_absences', n_session_absences
    ) || pg_catalog.jsonb_build_object(
      'roadmap_milestones', n_roadmap_milestones,
      'roadmap_main_curriculum', n_roadmap_main_curriculum
    ) || pg_catalog.jsonb_build_object(
      'submission_feedback', n_submission_feedback
    ) || pg_catalog.jsonb_build_object(
      'item_retries', n_item_retries,
      'retry_seen', n_retry_seen,
      'item_reveals', n_item_reveals,
      'work_test_marks', n_work_test_marks
    ) || pg_catalog.jsonb_build_object(
      'weekly_goals', n_weekly_goals,
      'submission_work_weeks', n_submission_work_weeks
    ) || pg_catalog.jsonb_build_object(
      'then_now_picks', n_then_now_picks
    ) || pg_catalog.jsonb_build_object(
      'studio_feedback', n_studio_feedback,
      'studio_assignment_units', n_studio_assignment_units
    ) || pg_catalog.jsonb_build_object(
      'tutor_turns', n_tutor_turns
    ) || pg_catalog.jsonb_build_object(
      'tutor_asks', n_tutor_asks,
      'tutor_ask_ratings', n_tutor_ask_ratings,
      'notebook_items', n_notebook_items,
      'notebook_item_events', n_notebook_item_events
    ) || pg_catalog.jsonb_build_object(
      'action_card_decisions', n_action_card_decisions
    ) || pg_catalog.jsonb_build_object(
      'activity_beats', n_activity_beats
    ),
    'note', 'Backups expire after 30 days.'
  );

  insert into english.audit_log(actor_user_id, actor_role, action, family_id, learner_id, payload)
  values (p_actor_user_id, v_actor_role, 'learner.purged', v_family, p_learner_id, v_receipt);

  return v_receipt;
end
$$;

revoke execute on function english.eng_purge_learner(uuid, uuid) from public, anon, authenticated;
grant execute on function english.eng_purge_learner(uuid, uuid) to service_role;

-- Đếm trước khi xóa = bản 0043 + activity_beats.
create or replace function english.eng_purge_preview(p_learner uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_l english.learners%rowtype;
  v_user uuid;
begin
  if p_learner is null then
    raise exception 'eng_purge_preview: learner id is required' using errcode = '22004';
  end if;
  select * into v_l from english.learners l where l.id = p_learner;
  if not found then
    raise exception 'eng_purge_preview: learner not found' using errcode = 'P0002';
  end if;
  select m.user_id into v_user from english.members m where m.id = v_l.member_id and m.role = 'student';

  return pg_catalog.jsonb_build_object(
    'learner_id', p_learner,
    'alias', v_l.alias,
    'is_test', v_l.is_test,
    'counts', pg_catalog.jsonb_build_object(
      'audit_log', (select pg_catalog.count(*) from english.audit_log x where x.learner_id = p_learner),
      'target_sets', (select pg_catalog.count(*) from english.target_sets x where x.learner_id = p_learner),
      'inquiry_instances', (select pg_catalog.count(*) from english.inquiry_instances x where x.learner_id = p_learner),
      'activity_instances', (select pg_catalog.count(*) from english.activity_instances x where x.learner_id = p_learner),
      'instance_item_keys', (select pg_catalog.count(*) from english.instance_item_keys x where x.learner_id = p_learner),
      'activity_instance_events', (select pg_catalog.count(*) from english.activity_instance_events x where x.learner_id = p_learner),
      'consents', (select pg_catalog.count(*) from english.consents x where x.learner_id = p_learner),
      'relationships', (select pg_catalog.count(*) from english.relationships x where x.learner_id = p_learner),
      'attempt_auto_checks', (select pg_catalog.count(*) from english.attempt_auto_checks x where x.learner_id = p_learner),
      'episodes', (select pg_catalog.count(*) from english.episodes x where x.learner_id = p_learner),
      'exposure_log', (select pg_catalog.count(*) from english.exposure_log x where x.learner_id = p_learner),
      'assistance_events', (select pg_catalog.count(*) from english.assistance_events x where x.learner_id = p_learner),
      'artifact_versions', (select pg_catalog.count(*) from english.artifact_versions x where x.learner_id = p_learner),
      'attempts', (select pg_catalog.count(*) from english.attempts x where x.learner_id = p_learner),
      'working_drafts', (select pg_catalog.count(*) from english.working_drafts x where x.learner_id = p_learner),
      'validation_decisions', (select pg_catalog.count(*) from english.validation_decisions x where x.learner_id = p_learner),
      'observations', (select pg_catalog.count(*) from english.observations x where x.learner_id = p_learner),
      'lesson_notes', (select pg_catalog.count(*) from english.lesson_notes x where x.learner_id = p_learner),
      'tag_marks', (select pg_catalog.count(*) from english.tag_marks x where x.learner_id = p_learner),
      'recheck_events', (select pg_catalog.count(*) from english.recheck_events x where x.learner_id = p_learner),
      'results', (select pg_catalog.count(*) from english.results x where x.learner_id = p_learner),
      'submissions', (select pg_catalog.count(*) from english.submissions x where x.learner_id = p_learner),
      'assignment_events', (select pg_catalog.count(*) from english.assignment_events x where x.learner_id = p_learner),
      'assignments', (select pg_catalog.count(*) from english.assignments x where x.learner_id = p_learner),
      'files', (select pg_catalog.count(*) from english.files x where x.learner_id = p_learner),
      'upload_tickets', (select pg_catalog.count(*) from english.upload_tickets x where x.learner_id = p_learner),
      'reading_reports', (select pg_catalog.count(*) from english.reading_reports x where x.learner_id = p_learner),
      'level_decisions', (select pg_catalog.count(*) from english.level_decisions x where x.learner_id = p_learner),
      'external_results', (select pg_catalog.count(*) from english.external_results x where x.learner_id = p_learner),
      'feedback_notes', (select pg_catalog.count(*) from english.feedback_notes x where x.learner_id = p_learner),
      'revision_marks', (select pg_catalog.count(*) from english.revision_marks x where x.learner_id = p_learner),
      'revision_checks', (select pg_catalog.count(*) from english.revision_checks x where x.learner_id = p_learner),
      'mastery_decisions', (select pg_catalog.count(*) from english.mastery_decisions x where x.learner_id = p_learner),
      'competency_state', (select pg_catalog.count(*) from english.competency_state x where x.learner_id = p_learner),
      'episode_marks', (select pg_catalog.count(*) from english.episode_marks x where x.learner_id = p_learner),
      'item_decisions', (select pg_catalog.count(*) from english.item_decisions x where x.learner_id = p_learner),
      'accepted_additions', (select pg_catalog.count(*) from english.accepted_additions x where x.learner_id = p_learner),
      'studio_item_meta', (select pg_catalog.count(*) from english.studio_item_meta x where x.learner_id = p_learner),
      'studio_drafts', (select pg_catalog.count(*) from english.studio_drafts x where x.learner_id = p_learner),
      'studio_templates', (select pg_catalog.count(*) from english.inquiry_templates x where x.kind in ('studio', 'imported') and x.learner_id = p_learner),
      'studio_frames', (select pg_catalog.count(*) from english.test_frames x where x.learner_id = p_learner),
      'teaching_notes', (select pg_catalog.count(*) from english.teaching_notes x where x.learner_id = p_learner),
      'learner_intake', (select pg_catalog.count(*) from english.learner_intake x where x.learner_id = p_learner),
      -- (the receipt of the purge lists these three too, and the dry run must report exactly the same keys)
      'studio_step_sources', (select pg_catalog.count(*) from english.template_step_sources x
        where exists (select 1 from english.inquiry_templates t where t.id = x.template_id and t.version = x.template_version and t.kind = 'studio' and t.learner_id = p_learner)),
      'studio_sources', (select pg_catalog.count(*) from english.sources x
        where x.id like 'ST-%' and exists (select 1 from english.inquiry_templates t where t.kind = 'studio' and t.learner_id = p_learner and x.id like ('ST-' || t.id || '-%'))),
      'studio_template_keys', (select pg_catalog.count(*) from english.template_item_keys x
        where exists (select 1 from english.inquiry_templates t where t.id = x.template_id and t.version = x.template_version and t.kind in ('studio', 'imported') and t.learner_id = p_learner)),
      'login_names', (select pg_catalog.count(*) from english.login_names x where x.auth_user_id = v_user),
      'learners', 1,
      'members', (select pg_catalog.count(*) from english.members x where x.id = v_l.member_id and x.role = 'student'))
    -- jsonb_build_object takes at most 100 arguments: keys added from 0026 on go into a second object.
    || pg_catalog.jsonb_build_object(
      'curricula', (select pg_catalog.count(*) from english.curricula x where x.learner_id = p_learner),
      'curriculum_versions', (select pg_catalog.count(*) from english.curriculum_versions x where x.learner_id = p_learner),
      'curriculum_units', (select pg_catalog.count(*) from english.curriculum_units x where x.learner_id = p_learner),
      'curriculum_unit_points', (select pg_catalog.count(*) from english.curriculum_unit_points x where x.learner_id = p_learner),
      'curriculum_unit_events', (select pg_catalog.count(*) from english.curriculum_unit_events x where x.learner_id = p_learner),
      'lesson_note_units', (select pg_catalog.count(*) from english.lesson_note_units x where x.learner_id = p_learner))
    -- W3: keys added from 0027 on go into a third object.
    || pg_catalog.jsonb_build_object(
      'point_decisions', (select pg_catalog.count(*) from english.point_decisions x where x.learner_id = p_learner),
      'point_state', (select pg_catalog.count(*) from english.point_state x where x.learner_id = p_learner),
      'import_batches', (select pg_catalog.count(*) from english.import_batches x where x.learner_id = p_learner))
    -- 0029
    || pg_catalog.jsonb_build_object(
      'assignment_units', (select pg_catalog.count(*) from english.assignment_units x where x.learner_id = p_learner))
    -- 0030
    || pg_catalog.jsonb_build_object(
      'session_marks', (select pg_catalog.count(*) from english.session_marks x where x.learner_id = p_learner),
      'session_absences', (select pg_catalog.count(*) from english.session_absences x where x.learner_id = p_learner))
    -- 0031
    || pg_catalog.jsonb_build_object(
      'roadmap_milestones', (select pg_catalog.count(*) from english.roadmap_milestones x where x.learner_id = p_learner),
      'roadmap_main_curriculum', (select pg_catalog.count(*) from english.roadmap_main_curriculum x where x.learner_id = p_learner))
    -- 0033
    || pg_catalog.jsonb_build_object(
      'submission_feedback', (select pg_catalog.count(*) from english.submission_feedback x where x.learner_id = p_learner))
    -- 0034
    || pg_catalog.jsonb_build_object(
      'item_retries', (select pg_catalog.count(*) from english.item_retries x where x.learner_id = p_learner),
      'retry_seen', (select pg_catalog.count(*) from english.retry_seen x where x.learner_id = p_learner),
      'item_reveals', (select pg_catalog.count(*) from english.item_reveals x where x.learner_id = p_learner),
      'work_test_marks', (select pg_catalog.count(*) from english.work_test_marks x where x.learner_id = p_learner))
    -- 0035
    || pg_catalog.jsonb_build_object(
      'weekly_goals', (select pg_catalog.count(*) from english.weekly_goals x where x.learner_id = p_learner),
      'submission_work_weeks', (select pg_catalog.count(*) from english.submission_work_weeks x where x.learner_id = p_learner))
    -- 0036
    || pg_catalog.jsonb_build_object(
      'then_now_picks', (select pg_catalog.count(*) from english.then_now_picks x where x.learner_id = p_learner))
    -- 0037
    || pg_catalog.jsonb_build_object(
      'studio_feedback', (select pg_catalog.count(*) from english.studio_feedback x where x.learner_id = p_learner),
      'studio_assignment_units', (select pg_catalog.count(*) from english.studio_assignment_units x where x.learner_id = p_learner))
    -- 0039
    || pg_catalog.jsonb_build_object(
      'tutor_turns', (select pg_catalog.count(*) from english.tutor_turns x where x.learner_id = p_learner))
    -- 0041
    || pg_catalog.jsonb_build_object(
      'tutor_asks', (select pg_catalog.count(*) from english.tutor_asks x where x.learner_id = p_learner),
      'tutor_ask_ratings', (select pg_catalog.count(*) from english.tutor_ask_ratings x where x.learner_id = p_learner),
      'notebook_items', (select pg_catalog.count(*) from english.notebook_items x where x.learner_id = p_learner),
      'notebook_item_events', (select pg_catalog.count(*) from english.notebook_item_events x where x.learner_id = p_learner))
    -- 0043
    || pg_catalog.jsonb_build_object(
      'action_card_decisions', (select pg_catalog.count(*) from english.action_card_decisions x where x.learner_id = p_learner))
    -- 0051
    || pg_catalog.jsonb_build_object(
      'activity_beats', (select pg_catalog.count(*) from english.activity_beats x where x.learner_id = p_learner)));
end
$$;

revoke execute on function english.eng_purge_preview(uuid) from public, anon, authenticated;
grant execute on function english.eng_purge_preview(uuid) to service_role;

insert into english.schema_migrations(version) values ('0051') on conflict do nothing;
