import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parseActivityFacts } from "../../lib/activity/shape";
import { as, asCommit, createTestDb, migrate, seed, type Seeded, type TestDb } from "./helpers";

const jpg = () => ({ id: randomUUID(), mime: "image/jpeg", bytes: 80_000 });

/** Đợt 4 (migration 0049): eng_activity_of — read-only, service role only, a bounded range of VN days. One database. */
describe("eng_activity_of (migration 0049)", () => {
  let db: TestDb;
  let s: Seeded;
  const M = () => s.members;
  const U = () => s.users;
  const NG = () => s.learners.nguyen;
  const svc = <T = unknown>(sql: string, params: unknown[] = []) =>
    asCommit(db.client, "service_role", null, async (q) => ((await q(sql, params)).rows[0] as { r: T }).r);
  const fail = async (p: Promise<unknown>, code: string, re?: RegExp) => {
    const err = await p.then(() => null, (e: unknown) => e as { code?: string; message?: string });
    expect(err, "expected an error").not.toBeNull();
    expect(err?.code, err?.message).toBe(code);
    if (re) expect(err?.message).toMatch(re);
  };
  const today = async () => ((await db.client.query<{ d: string }>("select ((now() at time zone 'Asia/Ho_Chi_Minh')::date)::text as d")).rows[0]!.d);

  beforeAll(async () => {
    db = await createTestDb();
    await migrate(db.client);
    s = await seed(db.client);
  });
  afterAll(async () => {
    await db?.drop();
  });

  it("service_role only; never anon, a student or an adult's own session", async () => {
    const sql = "select english.eng_activity_of(gen_random_uuid(), current_date, current_date)";
    await fail(as(db.client, "anon", null, async (q) => q(sql)), "42501");
    await fail(as(db.client, "authenticated", U().studentNguyen, async (q) => q(sql)), "42501");
    await fail(as(db.client, "authenticated", U().parent, async (q) => q(sql)), "42501");
  });

  it("a range of 1..63 days only", async () => {
    await fail(svc("select english.eng_activity_of($1, '2026-12-02', '2026-12-01') as r", [NG()]), "22023", /bad_range/);
    await fail(svc("select english.eng_activity_of($1, '2026-10-01', '2026-12-31') as r", [NG()]), "22023", /bad_range/);
    expect(await svc("select english.eng_activity_of($1, '2026-12-01', '2026-12-01') as r", [NG()])).toEqual({ done: [], drafts: [] });
  });

  it("lists the child's own send and an adult's upload (flagged offline), in the range only", async () => {
    const mk = () =>
      svc<{ id: string }>("select english.eng_create_assignment($1, 'link', 'https://example.org/a', 'Link task', '{}'::text[], null, null, null, $2, $3) as r", [NG(), M().tutorNguyen, randomUUID()]);
    const a1 = await mk();
    const a2 = await mk();
    await svc("select english.eng_submit_practice_v2($1, $2, $3, 'first', false, null, $4::jsonb) as r", [a1.id, M().studentNguyen, randomUUID(), JSON.stringify([jpg()])]);
    await svc("select english.eng_submit_practice_v2($1, $2, $3, 'first', false, null, $4::jsonb) as r", [a2.id, M().parent, randomUUID(), JSON.stringify([jpg()])]);
    const d = await today();
    const facts = parseActivityFacts(await svc("select english.eng_activity_of($1, $2::date - 6, $2::date) as r", [NG(), d]))!;
    expect(facts.done).toHaveLength(2);
    expect(facts.done.map((x) => [x.title, x.kind, x.offline]).sort()).toEqual([["Link task", "link", false], ["Link task", "link", true]]);
    const old = parseActivityFacts(await svc("select english.eng_activity_of($1, $2::date - 30, $2::date - 20) as r", [NG(), d]))!;
    expect(old.done).toHaveLength(0);
    // the other child sees nothing of it
    expect(await svc("select english.eng_activity_of($1, $2::date - 6, $2::date) as r", [s.learners.an, d])).toEqual({ done: [], drafts: [] });
  });
});
