/**
 * B2 — gộp tài khoản English của con vào tài khoản Launcher (bố mẹ duyệt 05/12/2026). Chạy qua workflow "Merge child account".
 *
 *   MODE=list      (mặc định, chỉ đọc) các em + đang nối tài khoản nào; các tài khoản con trong Launcher; lịch sử gộp.
 *   MODE=rehearse  DIỄN TẬP trên gia đình THỬ: mỗi em thử → một tài khoản diễn tập (tạo nếu chưa có, không phải tài khoản Launcher)
 *                  → gộp → kiểm → hoàn tác → kiểm. Gia đình thử quay về như cũ. Không đụng em thật.
 *   MODE=merge     GỘP THẬT một em: LEARNER=An|Nguyên, CONFIRM=GOP. Tài khoản Launcher được chọn tự động: tài khoản con DUY NHẤT có tên
 *                  khớp tên em (SQL cũng chặn khác tên). Chỉ chạy khi ENGLISH_UNDER_LAUNCHER=true (English đã chạy dưới /tieng-anh và
 *                  Launcher đã mở cửa vào): gộp trước đó thì con không đăng nhập được English (Launcher dùng PIN).
 *   MODE=revert    HOÀN TÁC lần gộp mới nhất của một em: LEARNER=…, CONFIRM=HOANTAC.
 *
 * DIỄN TẬP dở dang (gộp xong nhưng chưa hoàn tác) được hoàn tác trước khi diễn tập lại.
 * Mỗi thay đổi chạy trong MỘT transaction: số dòng dữ liệu của em phải y nguyên, tài khoản mới phải thấy em, tài khoản cũ không thấy;
 * sai bất kỳ điều nào → hủy (không đổi gì). Không in email, mật khẩu hay mã tài khoản đầy đủ (log của repo công khai).
 *
 * Env: DATABASE_URL; chế độ rehearse thêm NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (tạo tài khoản diễn tập).
 *      `--auth=stub` (chỉ DB local/CI): tạo tài khoản diễn tập bằng cách chèn thẳng auth.users.
 */
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { Client } from "pg";
import { fetchAllAuthUsers } from "./lib/authUsers";
import {
  findLauncherChildFor,
  findLearner,
  listLauncherChildren,
  listLearners,
  runChange,
  short,
  type LearnerLink,
  type StepReport,
} from "./lib/accountMerge";
import { pgConfigFromUrl, requireEnv } from "./lib/pg";

const REHEARSAL_TAG = "learning-os-rehearsal";
const LINK_TEXT: Record<LearnerLink["link"], string> = {
  english: "tài khoản riêng của English",
  launcher: "tài khoản Launcher (đã gộp)",
  none: "chưa có tài khoản",
};

type EnsureUser = (email: string) => Promise<string>;

function stubEnsure(client: Client): EnsureUser {
  return async (email) => {
    const r = await client.query<{ id: string }>(
      "insert into auth.users(email) values ($1) on conflict (email) do update set email = excluded.email returning id",
      [email],
    );
    return (r.rows[0] as { id: string }).id;
  };
}

function supabaseEnsure(): EnsureUser {
  const admin = createClient(requireEnv("NEXT_PUBLIC_SUPABASE_URL"), requireEnv("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  let cache: Map<string, { id: string }> | null = null;
  return async (email) => {
    cache ??= await fetchAllAuthUsers((p) => admin.auth.admin.listUsers(p));
    const found = cache.get(email.toLowerCase());
    if (found) return found.id;
    // A throwaway sign-in for the rehearsal only: random password, never printed, never used to sign in.
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: randomBytes(24).toString("base64url"),
      email_confirm: true,
      user_metadata: { app: REHEARSAL_TAG },
    });
    if (error || !data.user) throw new Error(`Không tạo được tài khoản diễn tập: ${error?.message ?? "không có kết quả"}`);
    return data.user.id;
  };
}

function printReport(title: string, r: StepReport) {
  console.log(`  ${title} — ${r.learner}: tài khoản ${r.from}… → ${r.to}…`);
  for (const c of r.checks) console.log(`    ✓ ${c}`);
}

async function list(client: Client) {
  const learners = await listLearners(client);
  console.log("Các em trong English:");
  for (const l of learners) {
    console.log(`  - ${l.alias}${l.is_test ? " (gia đình thử)" : ""}, Track ${l.track_id}: ${LINK_TEXT[l.link]}; đã gộp ${l.merges} lần, hoàn tác ${l.reverts} lần`);
  }
  const kids = await listLauncherChildren(client);
  console.log("Tài khoản con trong Launcher:");
  if (kids.length === 0) console.log("  (không có)");
  for (const k of kids) {
    const name = k.matches.length === 1 ? `tên khớp ${k.matches[0]}` : k.matches.length === 0 ? "tên không khớp em nào" : `tên khớp nhiều em (${k.matches.join(", ")})`;
    console.log(`  - Tài khoản con số ${k.n}: ${name}; ${k.linkedTo ? `đang nối với ${k.linkedTo}` : "chưa nối với em nào"}`);
  }
}

async function rehearse(client: Client, ensure: EnsureUser) {
  for (const l of (await listLearners(client)).filter((x) => x.is_test && x.last_kind === "merge")) {
    printReport("Hoàn tác lần diễn tập dở dang", await runChange(client, "revert", l, null, "Diễn tập B2: hoàn tác lần dở dang"));
  }
  const tests = (await listLearners(client)).filter((l) => l.is_test && l.link === "english");
  if (tests.length === 0) throw new Error("Gia đình thử không có em nào đang dùng tài khoản riêng của English để diễn tập.");
  console.log(`DIỄN TẬP trên gia đình thử (${tests.length} em):`);
  for (const l of tests) {
    const account = await ensure(`rehearsal-${l.learner_id.slice(0, 8)}@example.com`);
    printReport("Gộp", await runChange(client, "merge", l, account, "Diễn tập B2"));
    printReport("Hoàn tác", await runChange(client, "revert", l, null, "Diễn tập B2: hoàn tác"));
  }
  console.log("KẾT QUẢ: ĐẠT — gia đình thử đã gộp rồi hoàn tác, dữ liệu giữ nguyên, đang dùng lại tài khoản cũ.");
}

async function merge(client: Client) {
  if (process.env.CONFIRM !== "GOP") throw new Error("Chưa gộp: ô xác nhận phải là GOP.");
  if (process.env.ENGLISH_UNDER_LAUNCHER !== "true") {
    throw new Error(
      "Chưa gộp: English chưa chạy dưới địa chỉ Launcher (/tieng-anh). Gộp bây giờ thì con không đăng nhập được English. " +
        "Khi PR /tieng-anh và cửa vào của Launcher đã lên, đặt biến ENGLISH_UNDER_LAUNCHER=true (Settings → Variables) rồi chạy lại.",
    );
  }
  const learner = findLearner(await listLearners(client), requireEnv("LEARNER"), false);
  if (learner.link === "launcher") throw new Error(`${learner.alias} đã dùng tài khoản Launcher rồi — không làm gì.`);
  const kid = findLauncherChildFor(await listLauncherChildren(client), learner);
  if (kid.linkedTo) throw new Error(`Tài khoản con số ${kid.n} trong Launcher đã nối với ${kid.linkedTo}.`);
  console.log(`GỘP THẬT: ${learner.alias} → tài khoản con số ${kid.n} trong Launcher (${short(kid.userId)}…)`);
  printReport("Gộp", await runChange(client, "merge", learner, kid.userId, "Gộp vào tài khoản Launcher"));
  console.log("KẾT QUẢ: ĐÃ GỘP. Con đăng nhập Launcher rồi mở English; muốn quay lại: chạy chế độ revert.");
}

async function revert(client: Client) {
  if (process.env.CONFIRM !== "HOANTAC") throw new Error("Chưa hoàn tác: ô xác nhận phải là HOANTAC.");
  const learner = findLearner(await listLearners(client), requireEnv("LEARNER"), false);
  if (learner.link !== "launcher") throw new Error(`${learner.alias} chưa gộp vào tài khoản Launcher — không có gì để hoàn tác.`);
  printReport("Hoàn tác", await runChange(client, "revert", learner, null, "Hoàn tác gộp"));
  console.log("KẾT QUẢ: ĐÃ HOÀN TÁC. Con đăng nhập English bằng tài khoản cũ như trước.");
}

async function main() {
  const mode = (process.env.MODE ?? "list").trim();
  const auth = process.argv.find((a) => a.startsWith("--auth="))?.split("=")[1] ?? "supabase";
  const client = new Client(pgConfigFromUrl(requireEnv("DATABASE_URL")));
  await client.connect();
  try {
    if (mode === "list") await list(client);
    else if (mode === "rehearse") await rehearse(client, auth === "stub" ? stubEnsure(client) : supabaseEnsure());
    else if (mode === "merge") await merge(client);
    else if (mode === "revert") await revert(client);
    else throw new Error(`Chế độ không biết: ${mode} (list | rehearse | merge | revert)`);
    if (mode !== "list") {
      console.log("");
      await list(client);
    }
  } finally {
    await client.end();
  }
}

main().catch((err: unknown) => {
  console.error(`LỖI: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
