-- 0050_account_merge.sql
-- B2 (bàn giao Launcher 05/12, bố mẹ duyệt 05/12): mỗi con MỘT tài khoản = tài khoản Launcher. Bài, lịch sử, tiến độ của con gắn với
-- learner (english.learners.id), không gắn với tài khoản đăng nhập; tài khoản chỉ nối với em qua english.members.user_id. Vì vậy "gộp"
-- = đổi đúng MỘT ô members.user_id của em sang tài khoản Launcher của con. Không chép, không chuyển, không xóa dòng bài nào.
-- Kế hoạch: docs/superpowers/plans/2026-12-05-b2-gop-tai-khoan.md.
--   1. account_merges (chỉ thêm): mỗi lần gộp / hoàn tác một dòng (tài khoản cũ → mới, tên đăng nhập ngắn đã tắt). Giữ cả sau khi xóa dữ
--      liệu một em (giống audit_log: không khóa ngoại, purge không xóa). Không ai đọc / ghi qua API (kể cả service_role): chỉ chủ sở hữu
--      (công cụ scripts/merge-child-account.ts chạy bằng DATABASE_URL, qua workflow "Merge child account").
--   2. eng_merge_student_account(learner, tài khoản mới, ghi chú): kiểm tra rồi đổi members.user_id, tắt tên đăng nhập ngắn của tài khoản
--      cũ (con vào English từ Launcher), ghi account_merges + audit_log. Luật:
--        * em thật (is_test = false): tài khoản mới PHẢI là tài khoản con trong Launcher (public.profiles, role 'child'), cùng gia đình
--          Launcher với một phụ huynh của em ở English (phụ huynh đang dùng chung tài khoản) → không gộp nhầm sang nhà khác; và tên
--          Launcher của con phải có đúng chữ tên của em (An ↔ "… An", Nguyên ↔ "… Nguyen"; bỏ dấu, không phân biệt hoa thường)
--          → không gộp nhầm An vào tài khoản của Nguyên (review 05/12);
--        * em thử (is_test = true, diễn tập): tài khoản mới KHÔNG được là tài khoản Launcher → dữ liệu thử không bao giờ lên Launcher;
--        * tài khoản mới chưa là thành viên nào của English; khác tài khoản hiện tại.
--   3. eng_revert_student_account(learner, ghi chú): quay lại đúng lần gộp mới nhất (tài khoản cũ + bật lại đúng các tên đã tắt).
--   4. eng_learner_link(learner): đọc nhanh em đang nối tài khoản nào (riêng English / Launcher / thử) cho công cụ.
--   5. members.user_id → auth.users: "on delete cascade" đổi thành "on delete restrict". Tài khoản con giờ do Launcher quản: xóa tài khoản
--      đó (trên Dashboard hay một tính năng của Launcher) trước đây sẽ âm thầm xóa dòng thành viên của em và cắt em khỏi bài của mình.
--      Nay việc xóa bị từ chối cho tới khi em được nối sang tài khoản khác (review 05/12).
-- Tài khoản cũ KHÔNG bị xóa (giữ ≥ 30 ngày để hoàn tác).
-- Idempotent; chỉ thêm. Chỉ ĐỌC public.profiles của Launcher (không tạo / sửa gì trong schema public). Cần 0013 (login_names).

-- 1. Bảng ------------------------------------------------------------------------------------------------------------------------------
create table if not exists english.account_merges (
  id bigint generated always as identity primary key,
  -- Không khóa ngoại (như audit_log): biên nhận phải còn sau khi xóa dữ liệu của em.
  learner_id uuid not null,
  member_id uuid not null,
  kind text not null check (kind in ('merge', 'revert')),
  from_user uuid not null,
  to_user uuid not null,
  rehearsal boolean not null,
  login_names_off text[] not null default '{}',
  note text check (note is null or pg_catalog.length(pg_catalog.btrim(note)) between 1 and 300),
  at timestamptz not null default clock_timestamp(),
  constraint account_merges_users_differ check (from_user <> to_user)
);
create index if not exists account_merges_learner_idx on english.account_merges(learner_id, id desc);

do $$
declare
  t text := 'account_merges';
begin
  execute pg_catalog.format('drop trigger if exists %I on english.%I', t || '_forbid_mutation', t);
  execute pg_catalog.format('create trigger %I before update or delete on english.%I for each row execute function english.eng_forbid_mutation(%L)', t || '_forbid_mutation', t, 'learner_id');
  execute pg_catalog.format('drop trigger if exists %I on english.%I', t || '_forbid_truncate', t);
  execute pg_catalog.format('create trigger %I before truncate on english.%I for each statement execute function english.eng_forbid_mutation()', t || '_forbid_truncate', t);
  execute pg_catalog.format('alter table english.%I enable row level security', t);
  -- Không policy, không grant: như login_names (0013), chỉ chủ sở hữu đọc / ghi.
  execute pg_catalog.format('revoke all on english.%I from public, anon, authenticated, service_role', t);
end
$$;

-- 2. Tài khoản Launcher (chỉ đọc; Launcher chưa có thì NULL) ---------------------------------------------------------------------------
-- Trả role trong public.profiles của tài khoản ('child' / 'parent'), NULL khi không phải tài khoản Launcher hoặc DB không có Launcher.
create or replace function english.eng_launcher_role(p_user uuid) returns text
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_role text;
begin
  if p_user is null or pg_catalog.to_regclass('public.profiles') is null then return null; end if;
  execute 'select p.role::text from public.profiles p where p.id = $1' into v_role using p_user;
  return v_role;
end
$$;

create or replace function english.eng_launcher_family(p_user uuid) returns uuid
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_family uuid;
begin
  if p_user is null or pg_catalog.to_regclass('public.profiles') is null then return null; end if;
  execute 'select p.family_id from public.profiles p where p.id = $1' into v_family using p_user;
  return v_family;
end
$$;

-- Khóa so tên: chữ thường, bỏ dấu tiếng Việt, chỉ chữ / số / khoảng trắng.
create or replace function english.eng_name_key(p text) returns text
language sql immutable set search_path = ''
as $$
  select pg_catalog.btrim(pg_catalog.regexp_replace(
    pg_catalog.translate(pg_catalog.lower(coalesce(p, '')), 'àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ', 'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd'), '[^a-z0-9]+', ' ', 'g'))
$$;

-- Tên Launcher của con có đúng chữ tên của em không ("Dang An" ↔ "An", "Hanh Nguyen" ↔ "Nguyên"; "Anh" không khớp "An").
create or replace function english.eng_launcher_name_matches(p_user uuid, p_alias text) returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_name text;
  v_alias text := english.eng_name_key(p_alias);
begin
  if p_user is null or v_alias = '' or pg_catalog.to_regclass('public.profiles') is null then return false; end if;
  execute 'select p.display_name::text from public.profiles p where p.id = $1' into v_name using p_user;
  return v_alias = any(pg_catalog.string_to_array(english.eng_name_key(v_name), ' '))
      or v_alias = english.eng_name_key(v_name);
end
$$;

-- Em đang nối với tài khoản nào: 'english' (tài khoản riêng của English), 'launcher' (tài khoản con của Launcher), 'none' (chưa có).
create or replace function english.eng_learner_link(p_learner uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'learner_id', l.id, 'alias', l.alias, 'track_id', l.track_id, 'is_test', l.is_test,
    'member_id', m.id, 'user_id', m.user_id,
    'link', case when m.id is null then 'none'
                 when english.eng_launcher_role(m.user_id) = 'child' then 'launcher'
                 else 'english' end,
    'last_kind', (select am.kind from english.account_merges am where am.learner_id = l.id order by am.id desc limit 1),
    'merges', (select pg_catalog.count(*) from english.account_merges am where am.learner_id = l.id and am.kind = 'merge'),
    'reverts', (select pg_catalog.count(*) from english.account_merges am where am.learner_id = l.id and am.kind = 'revert'))
  from english.learners l
  left join english.members m on m.id = l.member_id
  where l.id = p_learner
$$;

-- 3. Gộp ---------------------------------------------------------------------------------------------------------------------------------
create or replace function english.eng_merge_student_account(p_learner uuid, p_new_user uuid, p_note text default null)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_learner english.learners%rowtype;
  v_member english.members%rowtype;
  v_new_role text;
  v_new_family uuid;
  v_names text[];
  v_note text := nullif(pg_catalog.btrim(coalesce(p_note, '')), '');
begin
  if p_learner is null or p_new_user is null then
    raise exception 'eng_merge_student_account: learner and new account are required' using errcode = '22004';
  end if;
  if v_note is not null and pg_catalog.length(v_note) > 300 then
    raise exception 'eng_merge_student_account: the note is at most 300 characters' using errcode = '22023';
  end if;
  select * into v_learner from english.learners l where l.id = p_learner for update;
  if not found then
    raise exception 'eng_merge_student_account: learner not found (not_found)' using errcode = 'P0002';
  end if;
  if v_learner.member_id is null then
    raise exception 'eng_merge_student_account: this learner has no account yet (no_member)' using errcode = '22023';
  end if;
  select * into v_member from english.members m where m.id = v_learner.member_id for update;
  if v_member.role <> 'student' then
    raise exception 'eng_merge_student_account: the learner''s member is not a student (bad_member)' using errcode = '22023';
  end if;
  if v_member.user_id = p_new_user then
    raise exception 'eng_merge_student_account: the learner already uses this account (already_linked)' using errcode = '22023';
  end if;
  if not exists (select 1 from auth.users u where u.id = p_new_user) then
    raise exception 'eng_merge_student_account: the new account does not exist (no_account)' using errcode = 'P0002';
  end if;
  if exists (select 1 from english.members m where m.user_id = p_new_user) then
    raise exception 'eng_merge_student_account: the new account already belongs to someone in English (account_taken)' using errcode = '23505';
  end if;

  v_new_role := english.eng_launcher_role(p_new_user);
  if v_learner.is_test then
    -- Diễn tập: dữ liệu thử không bao giờ được nối vào tài khoản Launcher (view cho Launcher chỉ đọc em có tài khoản con Launcher).
    if v_new_role is not null then
      raise exception 'eng_merge_student_account: a test learner cannot use a Launcher account (test_to_launcher)' using errcode = '22023';
    end if;
  else
    if v_new_role is distinct from 'child' then
      raise exception 'eng_merge_student_account: the new account is not a Launcher child account (not_launcher_child)' using errcode = '22023';
    end if;
    v_new_family := english.eng_launcher_family(p_new_user);
    -- Cùng nhà: một phụ huynh của gia đình English này phải là phụ huynh trong đúng gia đình Launcher của tài khoản con.
    if not exists (
      select 1 from english.members pm
      where pm.family_id = v_learner.family_id and pm.role = 'parent'
        and english.eng_launcher_role(pm.user_id) = 'parent'
        and english.eng_launcher_family(pm.user_id) = v_new_family) then
      raise exception 'eng_merge_student_account: the Launcher child is not in this family (other_family)' using errcode = '22023';
    end if;
    if not english.eng_launcher_name_matches(p_new_user, v_learner.alias) then
      raise exception 'eng_merge_student_account: the Launcher child''s name does not match this learner (other_child)' using errcode = '22023';
    end if;
  end if;

  select coalesce(pg_catalog.array_agg(n.login_name order by n.login_name), '{}') into v_names
  from english.login_names n where n.auth_user_id = v_member.user_id and n.active;

  update english.members set user_id = p_new_user where id = v_member.id;
  update english.login_names set active = false where auth_user_id = v_member.user_id and login_name = any(v_names);

  insert into english.account_merges(learner_id, member_id, kind, from_user, to_user, rehearsal, login_names_off, note)
  values (v_learner.id, v_member.id, 'merge', v_member.user_id, p_new_user, v_learner.is_test, v_names, v_note);

  insert into english.audit_log(actor_user_id, actor_role, action, family_id, learner_id, payload)
  values (null, 'owner', 'account.merged', v_learner.family_id, v_learner.id,
          pg_catalog.jsonb_build_object('member_id', v_member.id, 'rehearsal', v_learner.is_test, 'login_names_off', pg_catalog.cardinality(v_names)));

  return pg_catalog.jsonb_build_object(
    'learner_id', v_learner.id, 'member_id', v_member.id, 'from_user', v_member.user_id, 'to_user', p_new_user,
    'rehearsal', v_learner.is_test, 'login_names_off', pg_catalog.to_jsonb(v_names));
end
$$;

-- 4. Hoàn tác lần gộp mới nhất ------------------------------------------------------------------------------------------------------------
create or replace function english.eng_revert_student_account(p_learner uuid, p_note text default null)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_learner english.learners%rowtype;
  v_member english.members%rowtype;
  v_last english.account_merges%rowtype;
  v_note text := nullif(pg_catalog.btrim(coalesce(p_note, '')), '');
begin
  if p_learner is null then
    raise exception 'eng_revert_student_account: learner is required' using errcode = '22004';
  end if;
  if v_note is not null and pg_catalog.length(v_note) > 300 then
    raise exception 'eng_revert_student_account: the note is at most 300 characters' using errcode = '22023';
  end if;
  select * into v_learner from english.learners l where l.id = p_learner for update;
  if not found then
    raise exception 'eng_revert_student_account: learner not found (not_found)' using errcode = 'P0002';
  end if;
  select * into v_last from english.account_merges am where am.learner_id = p_learner order by am.id desc limit 1;
  if not found or v_last.kind <> 'merge' then
    raise exception 'eng_revert_student_account: there is no merge to undo (nothing_to_revert)' using errcode = '22023';
  end if;
  select * into v_member from english.members m where m.id = v_last.member_id for update;
  if not found or v_learner.member_id is distinct from v_member.id or v_member.user_id <> v_last.to_user then
    raise exception 'eng_revert_student_account: the account changed since the merge (changed_since)' using errcode = '22023';
  end if;
  if not exists (select 1 from auth.users u where u.id = v_last.from_user) then
    raise exception 'eng_revert_student_account: the old account no longer exists (old_account_gone)' using errcode = 'P0002';
  end if;
  if exists (select 1 from english.members m where m.user_id = v_last.from_user) then
    raise exception 'eng_revert_student_account: the old account now belongs to someone else (account_taken)' using errcode = '23505';
  end if;

  update english.members set user_id = v_last.from_user where id = v_member.id;
  update english.login_names set active = true where auth_user_id = v_last.from_user and login_name = any(v_last.login_names_off);

  insert into english.account_merges(learner_id, member_id, kind, from_user, to_user, rehearsal, login_names_off, note)
  values (v_learner.id, v_member.id, 'revert', v_last.to_user, v_last.from_user, v_last.rehearsal, v_last.login_names_off, v_note);

  insert into english.audit_log(actor_user_id, actor_role, action, family_id, learner_id, payload)
  values (null, 'owner', 'account.merge_reverted', v_learner.family_id, v_learner.id,
          pg_catalog.jsonb_build_object('member_id', v_member.id, 'rehearsal', v_last.rehearsal));

  return pg_catalog.jsonb_build_object(
    'learner_id', v_learner.id, 'member_id', v_member.id, 'from_user', v_last.to_user, 'to_user', v_last.from_user,
    'rehearsal', v_last.rehearsal, 'login_names_on', pg_catalog.to_jsonb(v_last.login_names_off));
end
$$;

-- 5. Không để việc xóa tài khoản đăng nhập âm thầm xóa thành viên ------------------------------------------------------------------
do $$
declare
  v_name text;
begin
  for v_name in
    select c.conname from pg_catalog.pg_constraint c
    where c.conrelid = 'english.members'::regclass and c.contype = 'f' and c.confrelid = 'auth.users'::regclass and c.confdeltype <> 'r'
  loop
    execute pg_catalog.format('alter table english.members drop constraint %I', v_name);
  end loop;
  if not exists (
    select 1 from pg_catalog.pg_constraint c
    where c.conrelid = 'english.members'::regclass and c.contype = 'f' and c.confrelid = 'auth.users'::regclass) then
    alter table english.members add constraint members_user_id_fkey foreign key (user_id) references auth.users(id) on delete restrict;
  end if;
end
$$;

-- Chỉ chủ sở hữu (công cụ chạy bằng DATABASE_URL). Không ai khác, kể cả máy chủ app (service_role).
revoke execute on function english.eng_launcher_role(uuid) from public, anon, authenticated, service_role;
revoke execute on function english.eng_launcher_family(uuid) from public, anon, authenticated, service_role;
revoke execute on function english.eng_learner_link(uuid) from public, anon, authenticated, service_role;
revoke execute on function english.eng_launcher_name_matches(uuid, text) from public, anon, authenticated, service_role;
revoke execute on function english.eng_name_key(text) from public, anon, authenticated, service_role;
revoke execute on function english.eng_merge_student_account(uuid, uuid, text) from public, anon, authenticated, service_role;
revoke execute on function english.eng_revert_student_account(uuid, text) from public, anon, authenticated, service_role;

insert into english.schema_migrations(version) values ('0050') on conflict do nothing;
