/**
 * B2 (0050): merge a child's English account into the child's Launcher account, or undo it. The SQL functions do the checks and the
 * change; this module wraps each change in ONE transaction with proof that nothing else moved:
 *   - every count of the child's data (english.eng_purge_preview) is the same before and after, except the two the change is meant to
 *     touch (its audit line, the short login names of the old account) → otherwise ROLLBACK;
 *   - signed in as the new account (role authenticated, RLS on) the child's learner is visible, and the old account sees nothing.
 * Output never contains an email, a password or a full account id (the repo and its Actions logs are public).
 */
import type { ClientBase } from "pg";

export type LearnerLink = {
  learner_id: string;
  alias: string;
  track_id: string;
  is_test: boolean;
  member_id: string | null;
  user_id: string | null;
  link: "english" | "launcher" | "none";
  last_kind: "merge" | "revert" | null;
  merges: number;
  reverts: number;
};

/** A Launcher child account, named only by its number and the English learner(s) whose name it carries (no login, no full name). */
export type LauncherChild = { userId: string; n: number; matches: string[]; linkedTo: string | null };

/** "Nguyên", "nguyen", " NGUYEN " → the same key. */
export function aliasKey(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").trim().toLowerCase();
}

export const short = (id: string | null | undefined) => (id ? id.slice(0, 8) : "—");

const IGNORED_COUNTS = new Set(["audit_log", "login_names"]);

export async function workCounts(client: ClientBase, learnerId: string): Promise<Record<string, number>> {
  const r = await client.query<{ r: { counts: Record<string, number> } }>("select english.eng_purge_preview($1) as r", [learnerId]);
  const all = r.rows[0]?.r.counts ?? {};
  return Object.fromEntries(Object.entries(all).filter(([k]) => !IGNORED_COUNTS.has(k)));
}

/** Tables whose count differs (empty = identical). */
export function countDiff(a: Record<string, number>, b: Record<string, number>): string[] {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].filter((k) => (a[k] ?? 0) !== (b[k] ?? 0)).sort();
}

export async function listLearners(client: ClientBase): Promise<LearnerLink[]> {
  const r = await client.query<{ r: LearnerLink }>(
    "select english.eng_learner_link(l.id) as r from english.learners l order by l.is_test, l.alias",
  );
  return r.rows.map((x) => ({ ...x.r, last_kind: x.r.last_kind ?? null, merges: Number(x.r.merges), reverts: Number(x.r.reverts) }));
}

/** Launcher child accounts (public.profiles role child) and which real learners' names they carry (english.eng_launcher_name_matches). */
export async function listLauncherChildren(client: ClientBase): Promise<LauncherChild[]> {
  const has = await client.query<{ ok: boolean }>("select to_regclass('public.profiles') is not null as ok");
  if (!has.rows[0]?.ok) return [];
  const r = await client.query<{ id: string; matches: string[] | null; linked: string | null }>(
    `select p.id,
            (select array_agg(l.alias order by l.alias) from english.learners l
              where not l.is_test and english.eng_launcher_name_matches(p.id, l.alias)
                -- same family as the SQL rule: a parent of this English family is a parent of this Launcher family
                and exists (select 1 from english.members pm join public.profiles pp on pp.id = pm.user_id
                            where pm.family_id = l.family_id and pm.role = 'parent' and pp.role::text = 'parent' and pp.family_id = p.family_id)) as matches,
            (select l.alias from english.members m join english.learners l on l.member_id = m.id where m.user_id = p.id) as linked
     from public.profiles p
     where p.role::text = 'child' order by p.id`,
  );
  return r.rows.map((x, i) => ({ userId: x.id, n: i + 1, matches: x.matches ?? [], linkedTo: x.linked }));
}

export function findLearner(learners: readonly LearnerLink[], alias: string, wantTest: boolean): LearnerLink {
  const hits = learners.filter((l) => l.is_test === wantTest && aliasKey(l.alias).startsWith(aliasKey(alias)) && aliasKey(alias).length > 0);
  const exact = hits.filter((l) => aliasKey(l.alias) === aliasKey(alias));
  const pick = exact.length === 1 ? exact : hits;
  if (pick.length !== 1) {
    const names = learners.filter((l) => l.is_test === wantTest).map((l) => l.alias).join(", ");
    throw new Error(`Không tìm thấy đúng một em tên "${alias}" (${wantTest ? "gia đình thử" : "gia đình thật"}: ${names || "không có em nào"}).`);
  }
  return pick[0] as LearnerLink;
}

/** The ONE Launcher child account whose name carries this learner's name; anything else stops the run (no guessing). */
export function findLauncherChildFor(children: readonly LauncherChild[], learner: LearnerLink): LauncherChild {
  const hit = children.filter((c) => c.matches.includes(learner.alias));
  if (hit.length !== 1) {
    throw new Error(
      `Cần đúng một tài khoản con trong Launcher có tên khớp "${learner.alias}", đang có ${hit.length}. Sửa tên con trong Launcher (Trang phụ huynh) rồi chạy lại.`,
    );
  }
  return hit[0] as LauncherChild;
}

/** As `userId` with RLS on (role authenticated): which learners can this account read? Rolled back by the caller's transaction. */
async function learnersSeenBy(client: ClientBase, userId: string): Promise<string[]> {
  await client.query("savepoint seen");
  try {
    await client.query("select set_config('request.jwt.claim.sub', $1, true)", [userId]);
    await client.query("set local role authenticated");
    const r = await client.query<{ id: string }>("select id from english.learners order by id");
    return r.rows.map((x) => x.id);
  } finally {
    await client.query("rollback to savepoint seen");
  }
}

export type StepReport = { learner: string; from: string; to: string; checks: string[] };

/**
 * One merge (or undo) in one transaction, with the checks above. Throws (after ROLLBACK) when any check fails, so the database is
 * either fully changed and verified, or not changed at all.
 */
export async function runChange(
  client: ClientBase,
  kind: "merge" | "revert",
  learner: LearnerLink,
  newUser: string | null,
  note: string | null,
): Promise<StepReport> {
  await client.query("begin");
  try {
    const before = await workCounts(client, learner.learner_id);
    const r =
      kind === "merge"
        ? await client.query<{ r: { from_user: string; to_user: string } }>("select english.eng_merge_student_account($1, $2, $3) as r", [learner.learner_id, newUser, note])
        : await client.query<{ r: { from_user: string; to_user: string } }>("select english.eng_revert_student_account($1, $2) as r", [learner.learner_id, note]);
    const res = r.rows[0]?.r;
    if (!res) throw new Error("no result from the database");
    const after = await workCounts(client, learner.learner_id);
    const diff = countDiff(before, after);
    if (diff.length > 0) throw new Error(`Số dòng dữ liệu của em bị đổi (${diff.join(", ")}) — đã hủy, không đổi gì.`);
    const total = Object.values(after).reduce((s, n) => s + n, 0);
    const seenNew = await learnersSeenBy(client, res.to_user);
    if (!seenNew.includes(learner.learner_id)) throw new Error("Tài khoản mới không thấy em — đã hủy, không đổi gì.");
    const seenOld = await learnersSeenBy(client, res.from_user);
    if (seenOld.includes(learner.learner_id)) throw new Error("Tài khoản cũ vẫn thấy em — đã hủy, không đổi gì.");
    await client.query("commit");
    return {
      learner: learner.alias,
      from: short(res.from_user),
      to: short(res.to_user),
      checks: [
        `Dữ liệu của em giữ nguyên: ${Object.keys(after).length} bảng, ${total} dòng, trước = sau`,
        "Tài khoản mới thấy em; tài khoản cũ không thấy",
      ],
    };
  } catch (err) {
    await client.query("rollback");
    throw err;
  }
}
