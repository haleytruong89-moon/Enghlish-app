-- 0048_goal_set_now.sql
-- Đợt 3 sau audit 01/12 (CL1; phụ huynh chọn D2 ngày 01/12: "người lớn đặt sẵn, áp ngay"):
--   1. weekly_goals nhận thêm một loại dòng 'set': THẦY/CÔ của em hoặc PHỤ HUYNH đặt số bài mỗi tuần, ÁP NGAY từ thứ Hai của TUẦN NÀY (giờ Việt Nam).
--      Luật cũ của W4d vẫn giữ: con đề xuất → thầy/cô đồng ý / điều chỉnh → áp từ thứ Hai tuần sau. Mục tiêu của một tuần = quyết định MỚI NHẤT
--      (theo lúc ghi) có applies_from không sau tuần đó (luật ở TypeScript, lib/student/goal.ts).
--      Đặt khi con đang có đề xuất chờ: dòng 'set' TRẢ LỜI luôn đề xuất đó (responds_to) — đề xuất không còn chờ, thầy/cô không phải đồng ý nữa.
--   2. eng_set_goal (service_role, sau requireAccess "goals:set"): người thao tác là thầy/cô (quan hệ còn hiệu lực) hoặc phụ huynh của gia đình em
--      (eng_actor_may_manage); số bài 1–14; idempotent theo client_id (khác nội dung → 23505 client_id_reused).
--      p_next = true → áp từ thứ Hai TUẦN SAU: route đặt khi NÂNG mục tiêu mà tuần này con ĐÃ ĐẠT (phụ huynh chọn 03/12 "đã đạt thì giữ";
--      luật "đạt" nằm ở TypeScript, nên route quyết, hàm chỉ ghi).
--   3. eng_week_facts_of: tuần đầu của mục tiêu tính cả dòng 'set' (chép NGUYÊN thân 0035, chỉ đổi một dòng).
-- Chỉ thêm: không xóa / sửa dòng nào (bảng vẫn chỉ thêm, trigger 0035 giữ nguyên); chỉ nới ba ràng buộc CHECK. Không đụng schema public.
-- Xóa dữ liệu một em: eng_purge_learner (0043) đã xóa mọi dòng weekly_goals của em, gồm dòng 'set' — không cần đổi. Cần 0035 đã áp.

-- 1. Nới ràng buộc: thêm loại 'set' và vai 'parent' --------------------------------------------------------------------------------
alter table english.weekly_goals drop constraint if exists weekly_goals_kind_check;
alter table english.weekly_goals add constraint weekly_goals_kind_check check (kind in ('propose', 'accept', 'adjust', 'withdraw', 'set'));
alter table english.weekly_goals drop constraint if exists weekly_goals_by_role_check;
alter table english.weekly_goals add constraint weekly_goals_by_role_check check (by_role in ('student', 'tutor', 'parent'));
alter table english.weekly_goals drop constraint if exists weekly_goals_shape;
alter table english.weekly_goals add constraint weekly_goals_shape check (
  (kind = 'propose' and pieces is not null and applies_from is null and responds_to is null and by_role = 'student')
  or (kind in ('accept', 'adjust') and pieces is not null and applies_from is not null and responds_to is not null and by_role = 'tutor')
  or (kind = 'withdraw' and pieces is null and applies_from is null and responds_to is not null and by_role = 'student')
  or (kind = 'set' and pieces is not null and applies_from is not null and by_role in ('tutor', 'parent')));   -- responds_to: the proposal it answers, or null

-- 2. Người lớn đặt mục tiêu, áp từ tuần này ---------------------------------------------------------------------------------------
create or replace function english.eng_set_goal(p_learner uuid, p_pieces int, p_by uuid, p_client_id text, p_next boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_m english.members%rowtype;
  v_l english.learners%rowtype;
  v_old english.weekly_goals%rowtype;
  v_pending uuid;
  v_from date;
  v_id uuid;
begin
  if p_learner is null or p_pieces is null or p_by is null or p_client_id is null or p_next is null then
    raise exception 'eng_set_goal: learner, pieces, actor and client id are required' using errcode = '22004';
  end if;
  select * into v_m from english.members m where m.id = p_by;
  -- The actor first: the child's tutor (relationship in force) or a parent of the child's family. Anyone else is refused like an unknown child.
  if not found or v_m.role not in ('tutor', 'parent') or not english.eng_actor_may_manage(p_by, p_learner) then
    raise exception 'eng_set_goal: only the tutor or a parent of this learner sets a weekly goal (adults_only)' using errcode = '42501';
  end if;
  if pg_catalog.length(pg_catalog.btrim(p_client_id)) not between 8 and 100 then
    raise exception 'eng_set_goal: client_id must be 8..100 characters' using errcode = '22023';
  end if;
  select * into v_l from english.learners l where l.id = p_learner for no key update;   -- one writer per child (a proposal / decision cannot race it)

  select * into v_old from english.weekly_goals g where g.learner_id = p_learner and g.client_id = p_client_id;
  if found then
    if v_old.kind is distinct from 'set' or v_old.pieces is distinct from p_pieces or v_old.by_member is distinct from p_by then
      raise exception 'eng_set_goal: client_id was already used for another goal (client_id_reused)' using errcode = '23505';
    end if;
    return pg_catalog.jsonb_build_object('id', v_old.id, 'pieces', v_old.pieces, 'applies_from', v_old.applies_from, 'answered', v_old.responds_to, 'replayed', true);
  end if;

  if p_pieces not between 1 and 14 then
    raise exception 'eng_set_goal: a weekly goal is 1..14 pieces (bad_pieces)' using errcode = '22023';
  end if;

  -- The proposal still waiting (at most one; the newest if the data ever has more): this goal answers it.
  select g.id into v_pending from english.weekly_goals g
  where g.learner_id = p_learner and g.kind = 'propose'
    and not exists (select 1 from english.weekly_goals r where r.responds_to = g.id)
  order by g.created_at desc, g.id desc limit 1;

  -- This week's Monday (Vietnam time): the goal counts NOW; or next Monday when the route keeps a week already met (p_next).
  v_from := english.eng_week_start(pg_catalog.now()) + (case when p_next then 7 else 0 end);
  insert into english.weekly_goals(learner_id, kind, pieces, applies_from, responds_to, by_member, by_role, client_id)
  values (p_learner, 'set', p_pieces, v_from, v_pending, p_by, v_m.role, p_client_id)
  returning id into v_id;
  insert into english.audit_log(actor_user_id, actor_role, action, family_id, learner_id, payload)
  values (v_m.user_id, v_m.role, 'goal.set', v_l.family_id, p_learner,
          pg_catalog.jsonb_build_object('goal', v_id, 'pieces', p_pieces, 'answered', v_pending, 'applies_from', v_from));          -- no text
  return pg_catalog.jsonb_build_object('id', v_id, 'pieces', p_pieces, 'applies_from', v_from, 'answered', v_pending, 'replayed', false);
end
$$;
revoke execute on function english.eng_set_goal(uuid, int, uuid, text, boolean) from public, anon, authenticated;
grant execute on function english.eng_set_goal(uuid, int, uuid, text, boolean) to service_role;

-- 3. Dữ kiện tuần: = bản 0035, chỉ thêm 'set' vào tuần đầu của mục tiêu ---------------------------------------------------------------
create or replace function english.eng_week_facts_of(p_learner uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_track text;
  v_now timestamptz := pg_catalog.now();
  v_first date;
  v_from date;
  v_main uuid;
begin
  select l.track_id into v_track from english.learners l where l.id = p_learner;
  select pg_catalog.min(g.applies_from) into v_first from english.weekly_goals g where g.learner_id = p_learner and g.kind in ('accept', 'adjust', 'set');
  v_from := least(coalesce(v_first, english.eng_week_start(v_now)), english.eng_week_start(v_now) - 28);
  v_main := english.eng_roadmap_main_id(p_learner);
  return pg_catalog.jsonb_build_object(
    'now', v_now,
    'range', english.eng_goal_range(v_track),
    'goals', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', g.id, 'kind', g.kind, 'pieces', g.pieces, 'applies_from', g.applies_from, 'responds_to', g.responds_to, 'by_role', g.by_role, 'created_at', g.created_at)
        order by g.created_at, g.id)
      from english.weekly_goals g where g.learner_id = p_learner), '[]'::jsonb),
    'works', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('k', x.k, 'w', x.wk) order by x.wk, x.k)
      from (select distinct w.k, english.eng_week_start(w.at) as wk from english.eng_week_work(p_learner) w) x
      where x.wk >= v_from), '[]'::jsonb),
    'first_work_at', (
      select pg_catalog.min(z.t) from (
        select w.at as t from english.eng_week_work(p_learner) w where w.k like 'a:%'
        union all
        select sb.created_at from english.submissions sb where sb.learner_id = p_learner and sb.submitted_by_role = 'student') z),   -- the child's OWN work only (an adult upload never opens "Bài đầu tiên")
    'writes', coalesce((
      select pg_catalog.jsonb_agg(f.at order by f.at)
      from (
        select pg_catalog.min(t.submitted_at) as at
        from english.attempts t join english.activity_instances a on a.id = t.activity_instance_id
        where t.learner_id = p_learner and t.provenance in ('in_app', 'pasted') and a.activity_type = 'ACT-WRITE' and a.mode <> 'REVISION'
        group by a.id order by 1 limit 25) f), '[]'::jsonb),
    'first_topic_at', (
      select pg_catalog.min(z.done_at) from (
        select pg_catalog.max(f.first_at) as done_at
        from english.inquiry_instances i
        join english.inquiry_templates tp on tp.id = i.template_id and tp.version = i.template_version and tp.kind = 'topic'
        join english.activity_instances a on a.inquiry_instance_id = i.id
          and english.eng_step_supported(a.activity_type, a.mode) and english.eng_step_effective_date(a.id) is not null
        left join lateral (select pg_catalog.min(t.submitted_at) as first_at from english.attempts t
                           where t.activity_instance_id = a.id and t.provenance in ('in_app', 'pasted')) f on true
        where i.learner_id = p_learner
        group by i.id
        having pg_catalog.bool_and(f.first_at is not null)) z),
    'first_revision_at', (
      select pg_catalog.min(t.submitted_at) from english.attempts t
      where t.learner_id = p_learner and t.revises_attempt_id is not null and t.provenance in ('in_app', 'pasted')),
    'unit_events', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('u', e.unit_code, 's', e.status, 'at', e.created_at) order by e.created_at, e.id)
      from english.curriculum_unit_events e where e.curriculum_id = v_main), '[]'::jsonb)
  );
end
$$;
revoke execute on function english.eng_week_facts_of(uuid) from public, anon, authenticated, service_role;

insert into english.schema_migrations(version) values ('0048') on conflict do nothing;
