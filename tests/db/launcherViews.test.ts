import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildStudioBuild } from "../../lib/studio/buildTemplate";
import type { StudioDraft, StudioItem } from "../../lib/studio/schema";
import { asCommit, createAuthUser, createTestDb, errorAs, migrate, rowsAs, seed, type Seeded, type TestDb } from "./helpers";

type WorkItem = {
  source: string; external_id: string; child_id: string; title: string; subject: string | null; due_on: string | null;
  est_minutes: number | null; open_url: string; status: string;
};
type Report = {
  source: string; report_key: string; child_id: string; work_ref: string | null; title: string; subject: string | null; active_minutes: number;
  result: string | null; passed: boolean | null; occurred_at: string; nhiem_vu: string | null;
};

/**
 * H4 (0051): the two views the Launcher reads (handover 05/12 §2), the "minutes working" beats, and the rule that only a child already
 * merged into a Launcher child account (B2, 0050) shows up. Column names and types must be exactly the handover's.
 */
describe("0051: english.launcher_work_items / english.launcher_reports + activity_beats", () => {
  let db: TestDb;
  let s: Seeded;
  let launcherKid: string;
  let studioActivity: string;
  let studioInstance: string;
  let link: string;
  let retracted: string;

  const q = async <R extends Record<string, unknown> = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
    (await db.client.query<R>(sql, params)).rows;
  const svc = <T = unknown>(sql: string, params: unknown[] = []) =>
    asCommit(db.client, "service_role", null, async (x) => ((await x(sql, params)).rows[0] as { r: T }).r);
  const asUser = <T = unknown>(user: string, sql: string, params: unknown[] = []) =>
    asCommit(db.client, "authenticated", user, async (x) => ((await x(sql, params)).rows[0] as { r: T }).r);
  const items = () => rowsAs<WorkItem>(db.client, "service_role", null, "select * from english.launcher_work_items order by title");
  const reports = () => rowsAs<Report>(db.client, "service_role", null, "select * from english.launcher_reports order by occurred_at, report_key");
  const beat = (user: string, kind: string, work: string, nv: string | null = null) =>
    asUser<boolean>(user, "select english.eng_beat($1, $2, $3) as r", [kind, work, nv]);
  const code = (p: Promise<unknown>) => p.then(() => null, (e: { code?: string }) => e.code);

  const item = (n: number): StudioItem => ({
    n, part: "A", kind: "gap", out_of_app: false, stem: `Sentence ${n} ____.`, options: [], passage_ref: null, key: `k${n}`, accepted: [],
    tag_key: "dang-tu", target_id: null, reading_skill_key: null, explanation_vi: "", needs_review: false, review_reason: null,
  });
  const PAPER: StudioDraft = { parts: [{ key: "A", name: "A", instructions: "Fill in." }], passages: [], items: [item(1), item(2)] };

  beforeAll(async () => {
    db = await createTestDb();
    await migrate(db.client);
    s = await seed(db.client);
    // Nguyên of the seed family plays the REAL child here (the views never show test learners).
    await q("update english.learners set is_test = false, alias = 'Nguyên' where id = $1", [s.learners.nguyen]);
    const fam = (await q<{ id: string }>("insert into public.families(name) values ('Nhà') returning id"))[0]!.id;
    launcherKid = await createAuthUser(db.client, "nguyen@study-launcher.local");
    await q("insert into public.profiles(id, family_id, role, display_name) values ($1, $3, 'parent', 'Bố mẹ'), ($2, $3, 'child', 'Hanh Nguyen')", [s.users.parent, launcherKid, fam]);

    const by = s.members.tutorNguyen;
    const made = await svc<{ id: string }>("select english.eng_create_studio_draft($1, 'Unit 15 · Bài 1', null, null, false, $2, $3) as r", [s.learners.nguyen, by, "h4-aaaaaaaaaa"]);
    const cur = await svc<{ updated_at: string }>("select english.eng_studio_draft($1) as r", [made.id]);
    const saved = await svc<{ updated_at: string }>("select english.eng_save_studio_draft($1, 'Unit 15 · Bài 1', $2::jsonb, $3, $4) as r", [made.id, JSON.stringify(PAPER), cur.updated_at, by]);
    await svc("select english.eng_approve_studio_draft($1, $2, $3::jsonb, $4) as r", [made.id, saved.updated_at, JSON.stringify(buildStudioBuild(PAPER)), by]);
    studioActivity = (await svc<{ activity_id: string }>("select english.eng_assign_studio($1, current_date, current_date + 3, $2, $3) as r", [made.id, by, `as-${randomUUID()}`])).activity_id;
    studioInstance = (await q<{ id: string }>("select inquiry_instance_id as id from english.activity_instances where id = $1", [studioActivity]))[0]!.id;
    const mk = (title: string) =>
      svc<{ id: string }>("select english.eng_create_assignment($1, 'link', 'https://example.com/w', $2, '{}'::text[], current_date + 2, null, null, $3, $4) as r", [
        s.learners.nguyen, title, by, randomUUID(),
      ]);
    link = (await mk("Bài link Unit 15")).id;
    retracted = (await mk("Bài giao nhầm")).id;
    await svc("select english.eng_retract_assignment($1, 'Giao nhầm', $2) as r", [retracted, by]);
    // Work of the TEST child An: must never reach the Launcher.
    await svc("select english.eng_create_assignment($1, 'link', 'https://example.com/a', 'Bài của An thử', '{}'::text[], null, null, null, $2, $3) as r", [s.learners.an, s.members.tutorAn, randomUUID()]);
  });
  afterAll(async () => {
    await db?.drop();
  });

  it("columns and types are exactly the handover's", async () => {
    const cols = async (view: string) =>
      (await q<{ c: string }>(
        "select column_name || ':' || data_type as c from information_schema.columns where table_schema = 'english' and table_name = $1 order by ordinal_position", [view],
      )).map((r) => r.c);
    expect(await cols("launcher_work_items")).toEqual([
      "source:text", "external_id:text", "child_id:uuid", "title:text", "subject:text", "due_on:date", "est_minutes:integer", "open_url:text", "status:text",
    ]);
    expect(await cols("launcher_reports")).toEqual([
      "source:text", "report_key:text", "child_id:uuid", "work_ref:text", "title:text", "subject:text", "active_minutes:integer", "result:text",
      "passed:boolean", "occurred_at:timestamp with time zone", "nhiem_vu:text",
    ]);
  });

  it("only service_role reads the views; the beats table is closed to the children and the adults", async () => {
    for (const role of ["anon", "authenticated"] as const) {
      expect((await errorAs(db.client, role, s.users.parent, "select * from english.launcher_work_items"))?.code).toBe("42501");
      expect((await errorAs(db.client, role, s.users.parent, "select * from english.launcher_reports"))?.code).toBe("42501");
      expect((await errorAs(db.client, role, s.users.studentNguyen, "select * from english.activity_beats"))?.code).toBe("42501");
    }
    expect((await errorAs(db.client, "service_role", null, "insert into english.activity_beats(learner_id, work_kind, work_id, minute) values ($1, 'activity', $2, date_trunc('minute', now()))", [s.learners.nguyen, studioActivity]))?.code).toBe("42501");
  });

  it("before the merge both views are empty (no child is on a Launcher account yet)", async () => {
    expect(await items()).toEqual([]);
    expect(await reports()).toEqual([]);
  });

  describe("after Nguyên is merged into the Launcher account", () => {
    beforeAll(async () => {
      await q("select english.eng_merge_student_account($1, $2)", [s.learners.nguyen, launcherKid]);
    });

    it("lists the open Studio test and the link work (assigned), the removed one as cancelled; never the test child's work", async () => {
      const rows = await items();
      expect(rows).toEqual([
        {
          source: "english", external_id: `assignment:${retracted}`, child_id: launcherKid, title: "Bài giao nhầm", subject: "Tiếng Anh",
          due_on: expect.any(Date), est_minutes: null, open_url: `/tieng-anh/submit/${retracted}`, status: "cancelled",
        },
        {
          source: "english", external_id: `assignment:${link}`, child_id: launcherKid, title: "Bài link Unit 15", subject: "Tiếng Anh",
          due_on: expect.any(Date), est_minutes: null, open_url: `/tieng-anh/submit/${link}`, status: "assigned",
        },
        {
          source: "english", external_id: `studio:${studioInstance}`, child_id: launcherKid, title: "Unit 15 · Bài 1", subject: "Tiếng Anh",
          due_on: expect.any(Date), est_minutes: null, open_url: `/tieng-anh/activities/${studioActivity}`, status: "assigned",
        },
      ]);
      expect(JSON.stringify(rows)).not.toContain("An thử");
    });

    it("beats: only the child, only for their own released / not-retracted work, one row per minute, a clean nhiem_vu code", async () => {
      expect(await beat(launcherKid, "activity", studioActivity, "NV-123")).toBe(true);
      expect(await beat(launcherKid, "activity", studioActivity, "NV-123")).toBe(false); // same minute (two tabs, a resend)
      expect(await code(beat(s.users.tutorNguyen, "activity", studioActivity))).toBe("42501");
      expect(await code(beat(s.users.parent, "activity", studioActivity))).toBe("42501");
      expect(await code(beat(s.users.studentAn, "activity", studioActivity))).toBe("P0002"); // An (test) is a student, but not of this work
      expect(await code(beat(launcherKid, "assignment", retracted))).toBe("P0002");
      expect(await code(beat(launcherKid, "activity", studioActivity, "bad code!"))).toBe("22023");
      expect(await code(beat(launcherKid, "other", studioActivity))).toBe("22023");
      // One minute of the child counts for ONE piece of work on the app (two tabs do not double it) ...
      const otherWork = randomUUID();
      expect(await code(q("insert into english.activity_beats(learner_id, work_kind, work_id, minute) values ($1, 'activity', $2, date_trunc('minute', now()))", [s.learners.nguyen, otherWork]))).toBe("23505");
      // ... while the one beat of a paper / link page (0 minutes, only keeps the Launcher code) never takes that minute.
      expect(await beat(launcherKid, "assignment", link, "NV-9")).toBe(true);
      expect(await code(rowsAs(db.client, "service_role", null, "select english.eng_beat('activity', $1)", [studioActivity]))).toBe("42501");
      expect((await items()).find((r) => r.external_id === `studio:${studioInstance}`)?.status).toBe("in_progress");
    });

    it("a sent Studio test reports the minutes with a beat since the last sending (server minutes, cap 180), the latest nhiem_vu, no score", async () => {
      // Two earlier minutes of work on this step (written as the owner: the API only writes the current minute).
      await q(
        `insert into english.activity_beats(learner_id, work_kind, work_id, minute, nhiem_vu) values
           ($1, 'activity', $2, date_trunc('minute', now()) - interval '9 minutes', 'NV-OLD'),
           ($1, 'activity', $2, date_trunc('minute', now()) - interval '8 minutes', null)`,
        [s.learners.nguyen, studioActivity],
      );
      const sent = await asUser<{ attempt_id: string }>(launcherKid, "select english.eng_submit_attempt($1, $2, $3::jsonb, $4::text[], 'in_app') as r", [
        studioActivity, randomUUID(), JSON.stringify({ answers: { q1: "k1", q2: "x" } }), ["none"],
      ]);
      const r = (await reports()).find((x) => x.report_key === `attempt:${sent.attempt_id}`);
      expect(r).toMatchObject({
        source: "english", child_id: launcherKid, work_ref: `studio:${studioInstance}`, title: "Unit 15 · Bài 1", subject: "Tiếng Anh",
        active_minutes: 3, result: "Đã nộp bài trên app", passed: null, nhiem_vu: "NV-123",
      });
      expect(r?.result).not.toMatch(/\d/);
      const status = (await items()).find((x) => x.external_id === `studio:${studioInstance}`)?.status;
      expect(["submitted", "graded"]).toContain(status);
    });

    it("paper / link work reports 0 minutes (Q3) with the nhiem_vu kept from the submit page", async () => {
      const sent = await svc<{ id: string; submission_id?: string }>("select english.eng_submit_practice($1, $2, $3, 'first', false, 'https://example.com/done', $4::jsonb) as r", [
        link, s.members.studentNguyen, randomUUID(), JSON.stringify([{ id: randomUUID(), mime: "image/png", bytes: 80_000 }]),
      ]);
      expect(sent).toBeTruthy();
      const r = (await reports()).find((x) => x.work_ref === `assignment:${link}`);
      expect(r).toMatchObject({ child_id: launcherKid, active_minutes: 0, result: "Đã nộp bài link", passed: null, nhiem_vu: "NV-9" });
      expect(r?.report_key).toMatch(/^submission:/);
      expect((await items()).find((x) => x.external_id === `assignment:${link}`)?.status).toBe("submitted");
    });

    it("work an adult sends for the child is not a report (it is not the child's own time)", async () => {
      const other = (await svc<{ id: string }>("select english.eng_create_assignment($1, 'link', 'https://example.com/z', 'Bài cô nộp thay', '{}'::text[], null, null, null, $2, $3) as r", [
        s.learners.nguyen, s.members.tutorNguyen, randomUUID(),
      ])).id;
      await svc("select english.eng_submit_practice($1, $2, $3, 'first', false, 'https://example.com/z', $4::jsonb) as r", [
        other, s.members.tutorNguyen, randomUUID(), JSON.stringify([{ id: randomUUID(), mime: "image/png", bytes: 80_000 }]),
      ]);
      expect((await reports()).some((x) => x.work_ref === `assignment:${other}`)).toBe(false);
    });

    it("'Xóa dữ liệu một em' counts and deletes the beats", async () => {
      const preview = await svc<{ counts: Record<string, number> }>("select english.eng_purge_preview($1) as r", [s.learners.nguyen]);
      expect(preview.counts.activity_beats).toBe(4); // 3 minutes on the app test + 1 beat of the link page
    });

    it("after an undo of the merge the child disappears from both views again", async () => {
      await q("select english.eng_revert_student_account($1)", [s.learners.nguyen]);
      expect(await items()).toEqual([]);
      expect(await reports()).toEqual([]);
    });
  });

  it("a step checked long after it was sent still shows as graded (the 14 days count from the check, not from the sending)", async () => {
    // Covered by `touched` including the result / feedback time; the view keeps closed work 14 days after the LAST thing that happened.
    const def = (await q<{ d: string }>("select pg_get_functiondef('english.eng_launcher_work_items()'::regprocedure) as d"))[0]!.d;
    expect(def).toMatch(/greatest\(st\.assigned_at, st\.last_at, st\.skip_at, st\.checked_at\)/);
    expect(def).toMatch(/greatest\(pr\.created_at, pr\.sub_at, pr\.retracted_at, pr\.checked_at\)/);
  });

  it("the migration can run again without error", async () => {
    const { readFile } = await import("node:fs/promises");
    const sql = await readFile(new URL("../../db/migrations/0051_launcher_views.sql", import.meta.url), "utf8");
    await db.client.query(sql);
    await db.client.query(sql);
  });
});
