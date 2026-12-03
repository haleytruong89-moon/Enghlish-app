-- 0049_activity_reads.sql
-- Đợt 4 sau audit 01/12 (PL2 "Hoạt động" của một con; PL3 "Tổng kết tuần"): một hàm CHỈ ĐỌC cho người lớn, gọi bằng service_role SAU requireAccess.
--   eng_activity_of(p_learner, p_from, p_to): trong các ngày p_from..p_to (giờ Việt Nam, gồm hai đầu; 1–63 ngày) —
--     • done: mỗi bài con đã nộp (cùng danh sách "Đã làm" của con: eng_student_done, 0037) có lúc nộp HOẶC lúc người lớn xem lần đầu nằm trong khoảng:
--       tên bài, loại, lúc nộp, lần đầu?, có dùng gợi ý?, người lớn nhập thay (offline)?, lúc được xem lần đầu, bài đã rút?
--       Thêm: các lần nộp bài giấy / link ĐÃ ĐƯỢC NỘP LẠI SAU (eng_student_done chỉ giữ lần mới nhất) — replaced = true, không có lúc xem,
--       để một lần con tự nộp không biến mất khỏi ngày của nó.
--     • drafts: bài trên app con đang làm dở (có bản nháp, chưa nộp lần nào, bước không đang bị gỡ), bản nháp lưu trong khoảng: tên bài, lúc lưu,
--       số câu ĐÃ TRẢ LỜI / số câu (không bao giờ số câu đúng).
--   Không ghi gì, không đổi quyền của hàm nào khác, không đụng schema public. Cần 0037.

create or replace function english.eng_activity_of(p_learner uuid, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_lo timestamptz;
  v_hi timestamptz;
begin
  if p_learner is null or p_from is null or p_to is null or p_to < p_from or p_to - p_from > 62 then
    raise exception 'eng_activity_of: a range of 1..63 days is required (bad_range)' using errcode = '22023';
  end if;
  v_lo := (p_from::timestamp) at time zone 'Asia/Ho_Chi_Minh';
  v_hi := ((p_to + 1)::timestamp) at time zone 'Asia/Ho_Chi_Minh';
  return pg_catalog.jsonb_build_object(
    'done', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'src', d.src, 'ref', d.ref, 'title', d.title, 'kind', d.kind, 'submitted_at', d.submitted_at, 'first', d.is_first,
        'used_hint', d.used_hint, 'offline', d.offline, 'seen_at', d.seen_at, 'retracted', d.retracted, 'replaced', d.replaced) order by d.submitted_at, d.ref)
      from (
        select x.*, false as replaced from english.eng_student_done(p_learner) x
        union all
        -- a paper / link send that a later send replaced (same shape; never "seen": the newest send carries the look)
        select 'submission'::text, sb.id, null::uuid, g.id, g.title, case g.kind when 'link' then 'link' else 'paper' end, null::int, null::text,
               sb.created_at, sb.attempt = 'first', sb.used_hint, sb.submitted_by_role <> 'student', null::timestamptz,
               exists (select 1 from english.assignment_events e where e.assignment_id = g.id and e.kind = 'retracted'), true
        from english.submissions sb
        join english.assignments g on g.id = sb.assignment_id
        where sb.learner_id = p_learner and exists (select 1 from english.submissions s2 where s2.supersedes_id = sb.id)
      ) d
      where (d.submitted_at >= v_lo and d.submitted_at < v_hi) or (d.seen_at >= v_lo and d.seen_at < v_hi)), '[]'::jsonb),
    'drafts', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'activity_id', a.id, 'title', i.snapshot -> 'template' ->> 'title_vi', 'saved_at', w.updated_at,
        'has_text', pg_catalog.btrim(coalesce(w.content ->> 'text', '')) <> '',
        'items_total', pg_catalog.jsonb_array_length(coalesce(st.step -> 'items', '[]'::jsonb)),
        'items_filled', case when pg_catalog.jsonb_typeof(w.content -> 'answers') = 'object' then (
          select pg_catalog.count(*)::int from pg_catalog.jsonb_each_text(w.content -> 'answers') e
          where pg_catalog.btrim(e.value) <> ''
            and exists (select 1 from pg_catalog.jsonb_array_elements(coalesce(st.step -> 'items', '[]'::jsonb)) it where it ->> 'id' = e.key)) else 0 end)
        order by w.updated_at, a.id)
      from english.working_drafts w
      join english.activity_instances a on a.id = w.activity_instance_id
      join english.inquiry_instances i on i.id = a.inquiry_instance_id
      left join lateral (select x as step from pg_catalog.jsonb_array_elements(i.snapshot -> 'steps') x where (x ->> 'step_no')::int = a.step_no limit 1) st on true
      where w.learner_id = p_learner and w.updated_at >= v_lo and w.updated_at < v_hi
        and a.mode <> 'REVISION'
        and not exists (select 1 from english.attempts t where t.activity_instance_id = a.id)
        -- a step an adult removed (newest skip / unskip event is skip) is not work in progress
        and coalesce((select e.kind = 'skip' from english.activity_instance_events e
                      where e.activity_instance_id = a.id and e.kind in ('skip', 'unskip') order by e.at desc, e.id desc limit 1), false) = false), '[]'::jsonb)
  );
end
$$;
revoke execute on function english.eng_activity_of(uuid, date, date) from public, anon, authenticated;
grant execute on function english.eng_activity_of(uuid, date, date) to service_role;

insert into english.schema_migrations(version) values ('0049') on conflict do nothing;
