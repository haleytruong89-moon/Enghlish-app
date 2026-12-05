import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createRealFamily, REAL_LEARNER_AN_ID, REAL_LEARNER_NGUYEN_ID, type RealFamilyUsers } from "../../scripts/lib/realFamily";
import { createAuthUser, createTestDb, errorAs, migrate, rowsAs, seed, type Seeded, type TestDb } from "./helpers";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const TSX = `${ROOT}node_modules/.bin/tsx`;

/**
 * B2 (0050): one account per child = the Launcher account. Merging moves english.members.user_id only; every row of the child's work
 * stays where it is (same learner id), so the purge preview counts are identical before and after, and an undo brings back the old
 * account and the short login names it had.
 */
describe("0050: merge a child's English account into the Launcher account", () => {
  let db: TestDb;
  let test: Seeded;
  let users: RealFamilyUsers;
  let launcherAn: string;
  let launcherNguyen: string;
  let otherFamilyChild: string;
  let plainAccount: string;

  const q = async <R extends Record<string, unknown> = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
    (await db.client.query<R>(sql, params)).rows;
  const one = async <R extends Record<string, unknown>>(sql: string, params: unknown[] = []) => (await q<R>(sql, params))[0] as R;
  /** Every count of the child's data from the purge preview, minus the two the merge is meant to change (its own audit line, and the
   *  short login names of the old account, which are switched off). */
  const counts = async (learner: string) => {
    const all = (await one<{ r: { counts: Record<string, number> } }>("select english.eng_purge_preview($1) as r", [learner])).r.counts;
    return Object.fromEntries(Object.entries(all).filter(([k]) => k !== "audit_log" && k !== "login_names"));
  };
  const userOf = async (learner: string) =>
    (await one<{ user_id: string }>("select m.user_id from english.learners l join english.members m on m.id = l.member_id where l.id = $1", [learner])).user_id;
  const merge = (learner: string, to: string, note: string | null = null) =>
    one<{ r: Record<string, unknown> }>("select english.eng_merge_student_account($1, $2, $3) as r", [learner, to, note]);
  const revert = (learner: string) => one<{ r: Record<string, unknown> }>("select english.eng_revert_student_account($1) as r", [learner]);
  const code = async (p: Promise<unknown>) => {
    try {
      await p;
      return null;
    } catch (err) {
      return { code: (err as { code?: string }).code, message: (err as Error).message };
    }
  };

  beforeAll(async () => {
    db = await createTestDb();
    await migrate(db.client);
    test = await seed(db.client);
    users = {
      parent: await createAuthUser(db.client, "bo-me@example.com"),
      studentAn: await createAuthUser(db.client, "an@example.com"),
      studentNguyen: await createAuthUser(db.client, "nguyen@example.com"),
      tutorAn: await createAuthUser(db.client, "co-lan@example.com"),
      tutorNguyen: await createAuthUser(db.client, "thay-minh@example.com"),
    };
    await createRealFamily(db.client, users, { tutorAn: "Cô Lan", tutorNguyen: "Thầy Minh" });

    // Launcher (stub of schema public): the parent account is shared; each child has its own Launcher account.
    const fam = (await one<{ id: string }>("insert into public.families(name) values ('Nhà') returning id")).id;
    const other = (await one<{ id: string }>("insert into public.families(name) values ('Nhà khác') returning id")).id;
    launcherAn = await createAuthUser(db.client, "an@study-launcher.local");
    launcherNguyen = await createAuthUser(db.client, "nguyen@study-launcher.local");
    otherFamilyChild = await createAuthUser(db.client, "ban@study-launcher.local");
    plainAccount = await createAuthUser(db.client, "rehearsal-an@example.com");
    await q(
      `insert into public.profiles(id, family_id, role, display_name) values
         ($1, $4, 'parent', 'Bố mẹ'), ($2, $4, 'child', 'Dang An'), ($3, $4, 'child', 'Hanh Nguyễn'), ($5, $6, 'child', 'Ban An')`,
      [users.parent, launcherAn, launcherNguyen, fam, otherFamilyChild, other],
    );
    // Short login name of An's old English account (the real tool writes it with the family).
    await q("insert into english.login_names(login_name, auth_user_id) values ('an', $1)", [users.studentAn]);
    // Some of An's work, so "nothing moved" is checked on real rows.
    const parentMember = (await one<{ id: string }>("select id from english.members where user_id = $1", [users.parent])).id;
    await q("select english.eng_create_assignment($1, 'link', 'https://example.com/w', 'Bài link', '{}'::text[], null, null, null, $2, $3)", [
      REAL_LEARNER_AN_ID, parentMember, randomUUID(),
    ]);
  });
  afterAll(async () => {
    await db?.drop();
  });

  describe("refusals (nothing changes)", () => {
    it("a real child only goes to a Launcher CHILD account of the same Launcher family", async () => {
      expect((await code(merge(REAL_LEARNER_AN_ID, plainAccount)))?.message).toMatch(/not_launcher_child/);
      expect((await code(merge(REAL_LEARNER_AN_ID, users.parent)))?.message).toMatch(/account_taken/);
      expect((await code(merge(REAL_LEARNER_AN_ID, otherFamilyChild)))?.message).toMatch(/other_family/);
      // Review 05/12: the sibling's Launcher account is in the same family, so only the name tells them apart.
      expect((await code(merge(REAL_LEARNER_AN_ID, launcherNguyen)))?.message).toMatch(/other_child/);
      expect((await code(merge(REAL_LEARNER_NGUYEN_ID, launcherAn)))?.message).toMatch(/other_child/);
      expect((await code(merge(REAL_LEARNER_AN_ID, users.studentAn)))?.message).toMatch(/already_linked/);
      expect((await code(merge(REAL_LEARNER_AN_ID, randomUUID())))?.message).toMatch(/no_account/);
      expect((await code(merge(randomUUID(), launcherAn)))?.code).toBe("P0002");
      expect(await userOf(REAL_LEARNER_AN_ID)).toBe(users.studentAn);
      expect((await one<{ n: number }>("select count(*)::int as n from english.account_merges")).n).toBe(0);
    });

    it("a TEST child never goes to a Launcher account (test data must never reach the Launcher)", async () => {
      expect((await code(merge(test.learners.an, launcherAn)))?.message).toMatch(/test_to_launcher/);
    });

    it("nobody but the owner may call the tools or read the log (not even the app server)", async () => {
      for (const role of ["service_role", "authenticated", "anon"] as const) {
        const e = await errorAs(db.client, role, users.parent, "select english.eng_merge_student_account($1, $2)", [REAL_LEARNER_AN_ID, launcherAn]);
        expect(e?.code).toBe("42501");
        expect((await errorAs(db.client, role, users.parent, "select english.eng_revert_student_account($1)", [REAL_LEARNER_AN_ID]))?.code).toBe("42501");
        expect((await errorAs(db.client, role, users.parent, "select * from english.account_merges"))?.code).toBe("42501");
      }
    });

    it("names are compared word by word, without accents or case", async () => {
      const key = async (t: string) => (await one<{ k: string }>("select english.eng_name_key($1) as k", [t])).k;
      expect(await key("  Hạnh   NGUYỄN ")).toBe("hanh nguyen");
      expect(await key("Đặng An")).toBe("dang an");
      const m = async (user: string, alias: string) => (await one<{ m: boolean }>("select english.eng_launcher_name_matches($1, $2) as m", [user, alias])).m;
      expect(await m(launcherNguyen, "Nguyên")).toBe(true);
      expect(await m(launcherAn, "An")).toBe(true);
      expect(await m(launcherAn, "Nguyên")).toBe(false);
      await q("update public.profiles set display_name = 'Dang Anh' where id = $1", [launcherAn]);
      expect(await m(launcherAn, "An")).toBe(false); // "Anh" is not "An"
      await q("update public.profiles set display_name = 'Dang An' where id = $1", [launcherAn]);
      expect(await m(plainAccount, "An")).toBe(false);
    });

    it("undo with no merge is refused", async () => {
      expect((await code(revert(REAL_LEARNER_AN_ID)))?.message).toMatch(/nothing_to_revert/);
    });
  });

  describe("merge, then undo", () => {
    let before: Record<string, number>;

    it("moves only the account link: every count of An's data is the same, the old short name is off, a receipt is written", async () => {
      before = await counts(REAL_LEARNER_AN_ID);
      expect(before.assignments).toBe(1);
      const nguyenBefore = await counts(REAL_LEARNER_NGUYEN_ID);
      const r = (await merge(REAL_LEARNER_AN_ID, launcherAn, "Diễn tập test")).r;
      expect(r).toMatchObject({ learner_id: REAL_LEARNER_AN_ID, from_user: users.studentAn, to_user: launcherAn, rehearsal: false, login_names_off: ["an"] });
      expect(await userOf(REAL_LEARNER_AN_ID)).toBe(launcherAn);
      expect(await counts(REAL_LEARNER_AN_ID)).toEqual(before);
      expect(await counts(REAL_LEARNER_NGUYEN_ID)).toEqual(nguyenBefore);
      expect((await one<{ active: boolean }>("select active from english.login_names where login_name = 'an'")).active).toBe(false);
      const log = await q<{ kind: string; from_user: string; to_user: string }>("select kind, from_user, to_user from english.account_merges where learner_id = $1", [REAL_LEARNER_AN_ID]);
      expect(log).toEqual([{ kind: "merge", from_user: users.studentAn, to_user: launcherAn }]);
      expect((await one<{ n: number }>("select count(*)::int as n from english.audit_log where action = 'account.merged' and learner_id = $1", [REAL_LEARNER_AN_ID])).n).toBe(1);
      expect((await one<{ r: { link: string } }>("select english.eng_learner_link($1) as r", [REAL_LEARNER_AN_ID])).r.link).toBe("launcher");
    });

    it("the Launcher account now sees An's learner; the old English account sees nothing", async () => {
      const seenByNew = await rowsAs<{ id: string }>(db.client, "authenticated", launcherAn, "select id from english.learners");
      expect(seenByNew.map((r) => r.id)).toEqual([REAL_LEARNER_AN_ID]);
      const seenByOld = await rowsAs<{ id: string }>(db.client, "authenticated", users.studentAn, "select id from english.learners");
      expect(seenByOld).toEqual([]);
    });

    it("the Launcher account can no longer be deleted while it holds the child (it would cut the child off their work)", async () => {
      expect((await code(q("delete from auth.users where id = $1", [launcherAn])))?.code).toBe("23503");
      expect(await userOf(REAL_LEARNER_AN_ID)).toBe(launcherAn);
    });

    it("one Launcher account can hold only one child", async () => {
      expect((await code(merge(REAL_LEARNER_NGUYEN_ID, launcherAn)))?.message).toMatch(/account_taken/);
    });

    it("undo brings back the old account and its short name; counts still identical; a second undo is refused", async () => {
      const r = (await revert(REAL_LEARNER_AN_ID)).r;
      expect(r).toMatchObject({ from_user: launcherAn, to_user: users.studentAn, login_names_on: ["an"] });
      expect(await userOf(REAL_LEARNER_AN_ID)).toBe(users.studentAn);
      expect(await counts(REAL_LEARNER_AN_ID)).toEqual(before);
      expect((await one<{ active: boolean }>("select active from english.login_names where login_name = 'an'")).active).toBe(true);
      expect((await code(revert(REAL_LEARNER_AN_ID)))?.message).toMatch(/nothing_to_revert/);
      expect((await one<{ r: { link: string; merges: number; reverts: number } }>("select english.eng_learner_link($1) as r", [REAL_LEARNER_AN_ID])).r)
        .toMatchObject({ link: "english", merges: 1, reverts: 1 });
    });

    it("merging again after an undo works (the real run can follow a rehearsal)", async () => {
      await merge(REAL_LEARNER_AN_ID, launcherAn);
      expect(await userOf(REAL_LEARNER_AN_ID)).toBe(launcherAn);
    });
  });

  describe("rehearsal on the test family", () => {
    it("a test child moves to a plain (non-Launcher) account and back; the log marks it as a rehearsal", async () => {
      const before = await counts(test.learners.nguyen);
      const old = await userOf(test.learners.nguyen);
      const rehearsalAccount = await createAuthUser(db.client, "rehearsal-nguyen@example.com");
      expect((await merge(test.learners.nguyen, rehearsalAccount)).r).toMatchObject({ rehearsal: true });
      expect(await counts(test.learners.nguyen)).toEqual(before);
      await revert(test.learners.nguyen);
      expect(await userOf(test.learners.nguyen)).toBe(old);
      const kinds = await q<{ kind: string; rehearsal: boolean }>("select kind, rehearsal from english.account_merges where learner_id = $1 order by id", [test.learners.nguyen]);
      expect(kinds).toEqual([{ kind: "merge", rehearsal: true }, { kind: "revert", rehearsal: true }]);
    });
  });

  it("the log is append-only, even for the owner", async () => {
    expect((await code(q("update english.account_merges set note = 'x'")))?.code).toBe("42501");
    expect((await code(q("delete from english.account_merges")))?.code).toBe("42501");
  });

  describe("the tool (workflow \"Merge child account\")", () => {
    const run = (env: Record<string, string>) => {
      const r = spawnSync(TSX, [`${ROOT}scripts/merge-child-account.ts`, "--auth=stub"], {
        env: { ...process.env, DATABASE_URL: db.url, ...env },
        encoding: "utf8",
      });
      return { ok: r.status === 0, out: `${r.stdout}${r.stderr}` };
    };

    it("list is read-only and prints no email or full account id", async () => {
      const before = await q("select * from english.account_merges order by id");
      const r = run({ MODE: "list" });
      expect(r.ok).toBe(true);
      expect(r.out).toContain("An (thử)");
      expect(r.out).toMatch(/Tài khoản con số \d: tên khớp An; đang nối với An/);
      expect(r.out).toMatch(/Tài khoản con số \d: tên khớp Nguyên; chưa nối với em nào/);
      expect(r.out).not.toMatch(/Dang|Hanh|study-launcher/);
      expect(r.out).not.toContain("@");
      expect(r.out).not.toContain(launcherAn);
      expect(await q("select * from english.account_merges order by id")).toEqual(before);
    });

    it("rehearse: both test children go to a rehearsal account and back; the real family is not touched", async () => {
      const realBefore = await userOf(REAL_LEARNER_NGUYEN_ID);
      const testBefore = [await userOf(test.learners.an), await userOf(test.learners.nguyen)];
      const r = run({ MODE: "rehearse" });
      expect(r.out).toContain("KẾT QUẢ: ĐẠT");
      expect(r.ok).toBe(true);
      expect([await userOf(test.learners.an), await userOf(test.learners.nguyen)]).toEqual(testBefore);
      expect(await userOf(REAL_LEARNER_NGUYEN_ID)).toBe(realBefore);
      expect(r.out).not.toContain("@");
    });

    it("rehearse first undoes a rehearsal left half-done (merged, never reverted)", async () => {
      const old = await userOf(test.learners.an);
      await merge(test.learners.an, await createAuthUser(db.client, "rehearsal-left@example.com"));
      const r = run({ MODE: "rehearse" });
      expect(r.out).toContain("Hoàn tác lần diễn tập dở dang");
      expect(r.out).toContain("KẾT QUẢ: ĐẠT");
      expect(await userOf(test.learners.an)).toBe(old);
    });

    it("merge needs CONFIRM=GOP; revert needs CONFIRM=HOANTAC; then both work with names typed loosely", async () => {
      expect(run({ MODE: "revert", LEARNER: "an", CONFIRM: "yes" }).ok).toBe(false);
      const undo = run({ MODE: "revert", LEARNER: "an", CONFIRM: "HOANTAC" });
      expect(undo.out).toContain("ĐÃ HOÀN TÁC");
      expect(await userOf(REAL_LEARNER_AN_ID)).toBe(users.studentAn);

      expect(run({ MODE: "merge", LEARNER: "Nguyen", CONFIRM: "", ENGLISH_UNDER_LAUNCHER: "true" }).ok).toBe(false);
      const early = run({ MODE: "merge", LEARNER: "Nguyen", CONFIRM: "GOP" });
      expect(early.ok).toBe(false);
      expect(early.out).toContain("ENGLISH_UNDER_LAUNCHER");
      expect(await userOf(REAL_LEARNER_NGUYEN_ID)).toBe(users.studentNguyen);
      const m = run({ MODE: "merge", LEARNER: "Nguyen", CONFIRM: "GOP", ENGLISH_UNDER_LAUNCHER: "true" });
      expect(m.out).toContain("ĐÃ GỘP");
      expect(m.out).toContain("trước = sau");
      expect(await userOf(REAL_LEARNER_NGUYEN_ID)).toBe(launcherNguyen);
    });

    it("refuses a child already merged, and a name that two Launcher accounts carry (no guessing)", async () => {
      const r1 = run({ MODE: "merge", LEARNER: "Nguyên", CONFIRM: "GOP", ENGLISH_UNDER_LAUNCHER: "true" });
      expect(r1.ok).toBe(false);
      expect(r1.out).toContain("đã dùng tài khoản Launcher");
      const fam = (await one<{ f: string }>("select family_id as f from public.profiles where id = $1", [launcherAn])).f;
      const twin = await createAuthUser(db.client, "an-khang@study-launcher.local");
      await q("insert into public.profiles(id, family_id, role, display_name) values ($1, $2, 'child', 'An Khang')", [twin, fam]);
      const r2 = run({ MODE: "merge", LEARNER: "An", CONFIRM: "GOP", ENGLISH_UNDER_LAUNCHER: "true" });
      expect(r2.ok).toBe(false);
      expect(r2.out).toContain("đang có 2");
      expect(await userOf(REAL_LEARNER_AN_ID)).toBe(users.studentAn);
    });
  });
});
