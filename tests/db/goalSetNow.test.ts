import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildWeekView } from "../../lib/student/weekView";
import { parseWeekFacts } from "../../lib/student/weekShape";
import { as, asCommit, createTestDb, migrate, seed, type Seeded, type TestDb } from "./helpers";

type S = { id: string; pieces: number; applies_from: string; answered: string | null; replayed: boolean };

/** Đợt 3 (D2, migration 0048): the child's tutor or a parent sets the weekly goal, counting from THIS week's Monday. One database. */
describe("an adult sets the weekly goal now (migration 0048)", () => {
  let db: TestDb;
  let s: Seeded;
  const M = () => s.members;
  const U = () => s.users;
  const NG = () => s.learners.nguyen;
  const AN = () => s.learners.an;
  const q1 = async <R extends Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.client.query<R>(sql, params)).rows;
  const svc = <T = unknown>(sql: string, params: unknown[] = []) =>
    asCommit(db.client, "service_role", null, async (q) => ((await q(sql, params)).rows[0] as { r: T }).r);
  const student = <T = unknown>(user: string, sql: string, params: unknown[] = []) =>
    asCommit(db.client, "authenticated", user, async (q) => ((await q(sql, params)).rows[0] as { r: T }).r);
  const fail = async (p: Promise<unknown>, code: string, re?: RegExp) => {
    const err = await p.then(() => null, (e: unknown) => e as { code?: string; message?: string });
    expect(err, "expected an error").not.toBeNull();
    expect(err?.code, err?.message).toBe(code);
    if (re) expect(err?.message).toMatch(re);
  };
  const setGoal = (learner: string, pieces: number, by: string, clientId: string = randomUUID(), next = false) =>
    svc<S>("select english.eng_set_goal($1, $2, $3, $4, $5) as r", [learner, pieces, by, clientId, next]);
  const thisMonday = async () => (await q1<{ d: string }>("select english.eng_week_start(now())::text as d"))[0]!.d;

  beforeAll(async () => {
    db = await createTestDb();
    await migrate(db.client);
    s = await seed(db.client);
  });
  afterAll(async () => {
    await db?.drop();
  });

  it("service_role only; never anon, a student or an adult's own session", async () => {
    const sql = "select english.eng_set_goal(gen_random_uuid(), 3, gen_random_uuid(), 'abcdefgh1', false)";
    await fail(as(db.client, "anon", null, async (q) => q(sql)), "42501");
    await fail(as(db.client, "authenticated", U().studentNguyen, async (q) => q(sql)), "42501");
    await fail(as(db.client, "authenticated", U().parent, async (q) => q(sql)), "42501");
  });

  it("the parent and the child's tutor set; another child's tutor and a student are refused (adults_only)", async () => {
    await fail(setGoal(NG(), 3, M().tutorAn), "42501", /adults_only/);
    await fail(setGoal(NG(), 3, M().studentNguyen), "42501", /adults_only/);
    await fail(setGoal(NG(), 0, M().parent), "22023", /bad_pieces/);
    await fail(setGoal(NG(), 15, M().parent), "22023", /bad_pieces/);
    const monday = await thisMonday();
    const p = await setGoal(AN(), 3, M().parent);
    expect(p).toMatchObject({ pieces: 3, applies_from: monday, answered: null, replayed: false });
    const t = await setGoal(NG(), 3, M().tutorNguyen);
    expect(t).toMatchObject({ pieces: 3, applies_from: monday, replayed: false });
    const rows = await q1<{ kind: string; by_role: string; responds_to: string | null }>("select kind, by_role, responds_to from english.weekly_goals where id = any($1::uuid[]) order by by_role", [[p.id, t.id]]);
    expect(rows).toEqual([{ kind: "set", by_role: "parent", responds_to: null }, { kind: "set", by_role: "tutor", responds_to: null }]);
    expect(await q1("select action from english.audit_log where action = 'goal.set'")).toHaveLength(2);
  });

  it("counts THIS week: eng_week_facts → buildWeekView gives the goal now", async () => {
    const facts = parseWeekFacts(await svc("select english.eng_week_facts($1) as r", [AN()]))!;
    const view = buildWeekView(facts);
    expect(view.goal).toBe(3);
    expect(view.upcoming).toBeNull();
  });

  it("idempotent by client id: the same goal replays; another number with the same id is refused", async () => {
    const id = randomUUID();
    const a = await setGoal(AN(), 4, M().parent, id);
    const b = await setGoal(AN(), 4, M().parent, id);
    expect(b).toMatchObject({ id: a.id, replayed: true });
    await fail(setGoal(AN(), 5, M().parent, id), "23505", /client_id_reused/);
  });

  it("answers the child's waiting proposal: the proposal is closed for the tutor and for the child", async () => {
    const prop = await student<{ id: string }>(U().studentNguyen, "select english.eng_my_propose_goal($1, $2) as r", [5, randomUUID()]);
    const r = await setGoal(NG(), 4, M().parent);
    expect(r.answered).toBe(prop.id);
    await fail(svc("select english.eng_decide_goal($1, 'accept', null, $2, $3, $4) as r", [prop.id, M().tutorNguyen, randomUUID(), NG()]), "23505", /already_answered/);
    await fail(student(U().studentNguyen, "select english.eng_my_withdraw_goal($1, $2) as r", [prop.id, randomUUID()]), "22023", /bad_ref/);
    const view = buildWeekView(parseWeekFacts(await svc("select english.eng_week_facts($1) as r", [NG()]))!);
    expect(view.pending).toBeNull();
    expect(view.goal).toBe(4);
    // the child may propose again afterwards (the slot is free)
    await student(U().studentNguyen, "select english.eng_my_propose_goal($1, $2) as r", [6, randomUUID()]);
  });

  it("the ledger stays append-only and a 'set' row has the right shape", async () => {
    const r = await setGoal(AN(), 2, M().tutorAn);
    await fail(q1("update english.weekly_goals set pieces = 9 where id = $1", [r.id]), "42501");
    await fail(q1("delete from english.weekly_goals where id = $1", [r.id]), "42501");
    // a 'set' without a start day, or by the child, breaks the shape check
    await fail(q1("insert into english.weekly_goals(learner_id, kind, pieces, by_member, by_role, client_id) values ($1, 'set', 3, $2, 'parent', 'abcdefgh9')", [AN(), M().parent]), "23514");
    await fail(q1("insert into english.weekly_goals(learner_id, kind, pieces, applies_from, by_member, by_role, client_id) values ($1, 'set', 3, english.eng_week_start(now()), $2, 'student', 'abcdefgh8')", [AN(), M().studentAn]), "23514");
  });

  it("p_next (the route keeps a week already met): counts from next Monday and is announced as upcoming", async () => {
    const monday = await thisMonday();
    const r = await setGoal(AN(), 6, M().parent, randomUUID(), true);
    const next = (await q1<{ d: string }>("select ($1::date + 7)::text as d", [monday]))[0]!.d;
    expect(r.applies_from).toBe(next);
    const view = buildWeekView(parseWeekFacts(await svc("select english.eng_week_facts($1) as r", [AN()]))!);
    expect(view.goal).not.toBe(6);
    expect(view.upcoming).toMatchObject({ pieces: 6, from: next, kind: "set" });
    // the same client id by another adult is refused (never someone else's result)
    const id = randomUUID();
    await setGoal(AN(), 4, M().parent, id);
    await fail(setGoal(AN(), 4, M().tutorAn, id), "23505", /client_id_reused/);
  });
});
