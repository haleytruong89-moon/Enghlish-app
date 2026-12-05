# Tiến độ build — Learning OS (Family Edition)

## S0 — Nền (13/10/2026)

**Trạng thái:** phần code xong, test chạy xanh trên máy. **Chờ phụ huynh** làm các bước trên cloud (bên dưới) rồi mới ký cổng G0.

### Đã làm

| Việc | Ở đâu |
|---|---|
| Schema riêng `english` (không đụng `public` của Launcher), bảng theo dõi migration riêng | `db/migrations/0001_english_schema.sql` |
| Bảng: gia đình, thành viên (phụ huynh/gia sư/học sinh), learner (có `is_test`, `ai_enabled`, track A/B), quan hệ có thời hạn, consent có version, nhật ký `audit_log`, lỗi `app_errors` | `0002_identity.sql` |
| Hàm quyền `eng_*` + RLS mọi bảng: học sinh chỉ thấy mình; gia sư chỉ thấy em có quan hệ còn hạn; phụ huynh thấy cả nhà; consent chỉ phụ huynh; `anon` không thấy gì | `0003_access.sql` |
| Chống sửa/xóa lịch sử (`audit_log` không UPDATE/DELETE/TRUNCATE được) + hàm xóa dữ liệu một em `eng_purge_learner` (chỉ server gọi được, có biên nhận) | `0004_append_only.sql` |
| Script áp migration `npm run db:apply` (chỉ áp file chưa có, mỗi file một transaction) | `scripts/db-apply.ts` |
| Script tạo gia đình THỬ: "An (thử)" Track A, "Nguyên (thử)" Track B, 1 phụ huynh, 2 gia sư (mỗi cô một em) | `scripts/seed-dev.ts` |
| App: trang đăng nhập (tiếng Việt), đăng xuất, trang chủ theo vai trò (học sinh "Chào An!", gia sư thấy em của mình, phụ huynh thấy "An · Track A", "Nguyên · Track B") | `app/` |
| Cổng kiểm quyền `requireAccess` cho mọi route; route mẫu `GET /api/learners/:id` trả **404** khi hỏi em ngoài phạm vi | `lib/auth/`, `app/api/learners/[id]/` |
| `ALLOW_REAL_LEARNERS=false` → app chỉ hiện learner thử (dùng cho bản preview) | `lib/env.ts` |
| Mọi chữ giao diện theo UX_COPY_GUIDE v0.1 | `lib/copy/vi.ts` |
| CI (kiểm kiểu, lint, test, build, test DB), sao lưu mã hóa hằng tuần (sáng Chủ nhật), ping giữ project không ngủ | `.github/workflows/` |

**Test (chạy trên máy, Postgres 16 + bản giả lập Supabase/Launcher):** `npm run typecheck` ✓ · `npm run lint` ✓ · `npm test` ✓ (52 test). Có test: gia sư của An không đọc được Nguyên và ngược lại; học sinh không đọc được em kia; `anon` không đọc được gì; tài khoản chỉ có bên Launcher không thấy gì bên này (và ngược lại); `audit_log` chặn sửa/xóa/truncate; đường xóa chỉ đi qua hàm.

### Phụ huynh cần làm (theo thứ tự)

1. ~~**GitHub:** tạo repo riêng tư, push code.~~ ✓ 13/10 — `haleytruong89-moon/Enghlish-app`, CI chạy xanh. *Lưu ý: 2 job hằng ngày (sao lưu 02:17, ping 08:41) sẽ báo đỏ cho tới khi xong bước 11 — bình thường.*
2. **Supabase:** dùng **chung project với Study Launcher** (D14). Nếu chưa có project: tạo mới, chọn region **Singapore (ap-southeast-1)**. (Region chỉ chọn được lúc tạo.)
3. **Mở schema `english` cho API:** Supabase Dashboard → Project Settings → **Data API** → *Exposed schemas* → thêm `english` (giữ `public`). Bấm Save.
4. **Tắt tự đăng ký:** Authentication → Sign In / Providers → tắt *Allow new users to sign up*. Tài khoản do phụ huynh tạo.
5. **Lấy chuỗi kết nối:** Project Settings → Database → Connection string → **Session pooler** (cổng 5432). Chép vào file `.env.local` trên máy mình dòng `DATABASE_URL=...` (không gửi cho ai, không commit).
6. **Áp migration** (chọn 1 cách — **dễ nhất là cách GitHub**, không cài gì trên máy):
   - **Trên GitHub:** cần Secret `DATABASE_URL` (bước 11) → tab **Actions** → **Apply database migrations** → **Run workflow** → gõ `APPLY` → Run. Xem kết quả ở *Summary*; lần chạy tự kiểm tra chạy lại lần 2 là "không còn gì để áp".
   - Trên máy: `npm install` rồi `npm run db:apply`. Chạy lại lần 2 phải báo "nothing to apply".
   - Hoặc SQL Editor của Supabase: dán **lần lượt** từng file dưới đây, bấm Run từng file.
7. **Kiểm tra toàn bộ cài đặt bằng 1 thao tác** (làm sau bước 6; làm lại sau bước 11 để kiểm tra cả khóa sao lưu). Chọn 1 cách, rồi đọc bảng ✓/✗ — mỗi dòng ✗ có 1 câu chỉ cách sửa:
   - Trên máy: thêm vào `.env.local` các dòng `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Supabase → Project Settings → API Keys, khóa **anon/public**) và `DATABASE_URL`, rồi chạy `npm run doctor`.
   - Hoặc trên GitHub: trước hết thêm 2 **biến** (Variables, không phải Secrets — vì là giá trị công khai) tại repo → Settings → Secrets and variables → Actions → tab **Variables** → *New repository variable*: `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Rồi vào tab Actions → **Setup doctor** → Run workflow → mở lần chạy → xem bảng ở phần *Summary*. (Workflow này cũng cần Secrets `DATABASE_URL` và `BACKUP_AGE_RECIPIENT` ở bước 11.)
   - Doctor kiểm tra: đủ biến môi trường · kết nối database · đã áp đủ migration · mọi bảng bật RLS · không có gì của app nằm trong schema `public` của Launcher · phiên bản Postgres ≤ 17 · schema `english` đã mở trong Data API · đã tắt tự đăng ký · (trên GitHub) có khóa sao lưu `age1…`. Không in ra bất kỳ mật khẩu/khóa nào.
   - Mục "bỏ qua" (–) nghĩa là thiếu thông tin để kiểm tra, chưa phải lỗi. Kết quả cuối ghi "ĐẠT" là xong bước này.
8. **Tạo tài khoản THỬ** (để xem app) — **cách dễ nhất trên GitHub:** thêm Secrets `SUPABASE_SERVICE_ROLE_KEY` (khóa Secret `sb_secret_…`) và `SEED_DEV_PASSWORD` (≥ 12 ký tự, chữ + số) → Actions → **Seed test family** → Run workflow → gõ `SEED`. Summary in 5 email thử. Hoặc trên máy: thêm vào `.env.local` các dòng `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SEED_DEV_PASSWORD` (≥12 ký tự), rồi `npm run db:seed-dev`. Script in ra 5 email thử `eng-test-…@example.com`; mật khẩu là giá trị bạn đặt.
9. **Vercel:** Import repo → Environment Variables:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL`
   - `ALLOW_REAL_LEARNERS` = `false` cho **Preview**; cho Production cũng để `false` đến khi bắt đầu pilot thật.
   - **Không** đặt `DATABASE_URL` trên Vercel.
   - Supabase → Authentication → URL Configuration: **KHÔNG đổi Site URL** (project dùng chung — Site URL là của Launcher). Chỉ thêm địa chỉ Vercel của app này vào **Redirect URLs**.
   - Đừng bấm "Add" tích hợp Supabase trên Vercel (nó tạo DB mới / chèn `DATABASE_URL`).
10. **Khóa sao lưu:** trên máy mình chạy `age-keygen -o learning-os-backup.key`. Giữ file này **offline** (USB/giấy). Dòng `Public key: age1…` là khóa công khai.
11. **GitHub Secrets** (repo → Settings → Secrets and variables → Actions): `DATABASE_URL` (chuỗi Session pooler), `BACKUP_AGE_RECIPIENT` (khóa công khai `age1…`).
12. *(Cập nhật S5c 18/10: bước diễn tập khôi phục nay nằm trong workflow — xem mục "S5c" cuối file; chỉ còn việc giải mã thử bằng khóa offline.)* **Chạy thử sao lưu:** tab Actions → *Weekly backup (encrypted)* → Run workflow → thấy artifact `learning-os-…`. Diễn tập khôi phục (G0): tải artifact, `age -d -i learning-os-backup.key file.dump.age > file.dump`, rồi `pg_restore` vào một project thử, đối chiếu số dòng.

### File SQL cần áp (đúng thứ tự)

1. `db/migrations/0001_english_schema.sql`
2. `db/migrations/0002_identity.sql`
3. `db/migrations/0003_access.sql`
4. `db/migrations/0004_append_only.sql`

**Không áp** `db/stub/supabase_stub.sql` lên Supabase thật — file đó chỉ để test trên máy/CI.

### Cổng G0 — còn thiếu gì

| Điều kiện | Trạng thái |
|---|---|
| Test chéo ID 2 em đạt | ✓ trên máy/CI (test DB + test `requireAccess`) |
| Consent ghi được | Bảng có sẵn; màn/route ghi consent → làm cùng S1 hoặc lát quản trị |
| Backup + khôi phục thử OK | **S5c (18/10):** sao lưu nay gồm `auth.users` + `auth.identities` và tự khôi phục thử vào Postgres tạm trước khi mã hóa (xem mục S5c bên dưới). Còn chờ phụ huynh: chạy sao lưu tay 1 lần, đọc bảng "Restore check", và diễn tập giải mã bằng khóa offline 1 lần |
| Câu trả lời rollback trong `CLAUDE.md` | ✓ (đã gồm `auth.users` từ S5c; áp dụng sau khi phụ huynh chạy sao lưu mới) |
| Không có audio lên server | ✓ (chưa có tính năng nói; không có cột audio) |

### Ghi chú cho các lát sau

- Bảng append-only mới: gắn trigger `english.eng_forbid_mutation('learner_id')` theo hướng dẫn ở đầu `0004_append_only.sql`, và thêm lệnh xóa bảng đó vào `english.eng_purge_learner`.
- Migration mới **không** dùng `grant … on all tables` (sẽ cấp lại quyền sửa/xóa đã thu hồi); grant theo từng bảng.
- `track_id` đang là chữ `'A'|'B'`; S1 thêm bảng `english.tracks` và khóa ngoại.

## Quyết định đang chờ phụ huynh

| # | Việc | Hạn | Đề xuất |
|---|---|---|---|
| 1 | ~~Sao lưu có kèm `auth.users`~~ — **ĐÃ QUYẾT 18/10 (A3): có**, đã làm ở S5c | — | Xong (chờ phụ huynh chạy sao lưu thử) |
| 2 | ~~Xóa dữ liệu một em có xóa luôn tài khoản đăng nhập~~ — **ĐÃ QUYẾT 18/10 (A6): không**; màn xóa đã làm ở S5c | — | Xong |
| 3 | ~~O-F1 quy tắc video~~ — **ĐÃ QUYẾT 18/10 (C4)**: chỉ dùng link YouTube/nguồn mở, không tải video lên | — | Xong |
| 4 | ~~Ngày đề thử tuần 4 của Nguyên~~ — **ĐÃ QUYẾT 18/10 (C5): 21/11** | — | Xong |
| 5 | ~~B-W1…B-W4 còn nháp~~ — **ĐÃ QUYẾT 14/10, phương án (a)**: bước sửa bài → kỹ năng `B-A3-REVISE`; câu hỏi đánh giá độ tin cậy nguồn → loại `ACT-WRITE` với `B-T5-SOURCE` (B-W2 bước 4 tách đôi, B-W4 bước 9 đổi loại). 4 mẫu đã **công bố**, seed `0011`, nguồn của bước `0012` (chi tiết ở mục "Quyết định 14/10" trong phần S2). Còn lại: xác nhận bảng bước→bài đọc của `0012` | — | Đã xong; phụ huynh chỉ cần áp `0011`, `0012` sau `0010` |
| 6 | *(18/10: B7 — phụ huynh đồng ý giữ chặt.)* **Ghi bài ngoài app ở bài kiểm tra trong buổi và bài nói trực tiếp**: chỉ thầy/cô ghi; phụ huynh không ghi được (màn hình hiện "Chỉ thầy/cô ghi bài này"). Bài nói trực tiếp chỉ ghi dạng "thầy/cô nghe trực tiếp" | Khi nào cũng được | **Đang làm chặt — phụ huynh có thể nới**: nếu muốn phụ huynh ghi được bài giấy của bước kiểm tra, nói để nới sau |
| 7 | *(18/10: B8 — giữ chặt.)* **Bài do người lớn ghi giúp (bài giấy, bài nói trong buổi)**: học sinh không đọc được nội dung, người ghi hay gợi ý đi kèm; em chỉ thấy một dòng "bài này đã làm cùng thầy/cô hoặc trên giấy, đã ghi lại rồi" | Khi nào cũng được | **Đang làm chặt — phụ huynh có thể nới**: nếu muốn em xem lại chữ thầy/cô đã ghi, nói để nới sau |
| 8 | *(18/10: B9 — giữ; **ngoại lệ S5c**: bài nhập từ pilot giấy được lùi tới 14 ngày trước ngày giao nếu có lý do.)* **Ngày ghi bài ngoài app** không được sớm hơn lần làm gần nhất của bước đó (kể cả bài em nộp trong app), và bước phải đã mở vào ngày ghi | Khi nào cũng được | **Đang làm chặt — phụ huynh có thể nới**: nếu hay phải ghi bù theo thứ tự khác, nói để nới sau |
| 9 | *(18/10: B10 — giữ.)* **Tiêu chí "thầy/cô nghe trực tiếp"** (vd. nói trôi chảy): chỉ tick được khi bài là bài thầy/cô nghe trực tiếp; bài khác chấm theo các tiêu chí còn lại | Khi nào cũng được | **Đang làm chặt — phụ huynh có thể nới** |
| 10 | *(18/10: B11 — giữ.)* **Ghi chú gợi ý quan sát được** tối đa 300 ký tự (một giới hạn ở mọi lớp: ô nhập, API, cơ sở dữ liệu) | Khi nào cũng được | **Đang làm chặt — phụ huynh có thể nới** nếu thấy ngắn quá |
| 11 | Điểm "sửa bài" (`B-A3-REVISE`) của Nguyên được chấm nhưng chưa nằm trong bộ theo dõi B-v1 | Sau baseline | **Đã quyết 18/10 (C6)**: thêm vào bộ B-v2 sau baseline (S5c không làm — nội dung cấu hình mới đi qua `gen:config -- --new`) |
| 12 | *(Đã quyết 18/10, C7: KHÔNG tính kiểm tra trễ; tính là bài "chuyển sang nguồn mới".)* `B-T5-SOURCE` chỉ có 2 cơ hội: 28/10 (B-W2) và kiểm tra trễ 23/11 trên nguồn mới C. Có tính kiểm tra trễ trên **nguồn mới** không? (quy định: cùng chủ đề/nguồn) | Trước 23/11 | Chờ phụ huynh/gia sư quyết; cho đến lúc đó không tự tính là kiểm tra trễ hợp lệ |
| 13 | **(S5c: đã có BẢN NHÁP `docs/CONSENT_pilot-2026-10.md`, chờ phụ huynh duyệt — chưa nối vào giao diện.)** **Nội dung thông báo đồng ý (consent)**: app chưa có văn bản thông báo nào, bảng chỉ lưu *phiên bản*. Khi tạo gia đình thật, hệ thống ghi 1 bản đồng ý `data` cho mỗi em (do phụ huynh xác nhận) với phiên bản `pilot-2026-10`. Chưa ghi đồng ý `ai_text` (AI tắt cho cả hai em) | Trước khi bật AI | Soạn văn bản ngắn bằng tiếng Việt ứng với `pilot-2026-10`; khi đổi chữ thì đặt phiên bản mới và ghi dòng mới |

## Nền vận hành (13/10/2026, đêm)

| Việc | Kết quả |
|---|---|
| Lệnh tự kiểm tra cài đặt `npm run doctor` + workflow "Setup doctor" | ✓ — bảng ✓/✗ tiếng Việt, không in secret |
| Test giao diện tự động (Playwright) chạy trong CI trên **Supabase local thật** | ✓ — đăng nhập 5 vai, 2 em không xem chéo được (404), học sinh không thấy điểm, anon không đọc được, tắt tự đăng ký. Đồng thời chứng minh migration 0001–0004 áp được trên Postgres thật của Supabase (không chỉ bản giả lập) |
| CI ghim `ubuntu-24.04`, action lên Node 24 (`checkout@v5`, `setup-node@v5`) | ✓ (`upload-artifact` giữ v4 — chạy được, chỉ cảnh báo) |
| 3 vai model `.claude/agents/` + mục "Quay lại khi hỏng" | ✓ |

---

## S1 — Cấu hình: track, danh mục, thang chấm, bộ kỹ năng, ngưỡng (13/10/2026)

**Trạng thái:** phần code xong, test xanh trên máy. **Chờ phụ huynh** áp 2 file SQL mới (bên dưới) rồi mới thử trên preview.

### Đã làm

| Việc | Ở đâu |
|---|---|
| Bảng cấu hình trong schema `english`: `tracks`, `assessment_policies`, `catalogue_versions`, `dimensions`, `targets`, `aggregate_indicators`, `activity_templates`, `target_set_definitions`, `target_sets` | `db/migrations/0005_config.sql` |
| Đã công bố thì **không sửa/xóa/truncate được** (kể cả chủ DB): danh mục, ngưỡng, bộ kỹ năng. Muốn đổi = thêm version mới | trigger trong `0005` |
| `target_sets` (em nào đang theo bộ nào) chỉ thêm, không sửa; đã nằm trong đường xóa dữ liệu một em (`eng_purge_learner`) | `0005` |
| Quyền đọc: mọi thành viên app đọc được cấu hình đã công bố; `target_sets` chỉ đọc được theo em mình có quyền; `anon` không đọc gì; không ai ghi được từ app (kể cả service role) | RLS + grant trong `0005` |
| `learners.track_id` có khóa ngoại tới `tracks` | `0005` |
| Dữ liệu: danh mục 0.2.1 (18 chiều, 37 + 33 target, 21 chỉ số tổng hợp), ngưỡng `AP-0.2-pilot`, 8 loại hoạt động, bộ kỹ năng **A-v1** và **B-v1** (12 mỗi bộ) | `db/migrations/0006_seed_config_v0_2_1.sql` (file **sinh tự động**) |
| Sinh `0006` từ `content/*.json`. **Khóa phiên bản:** `content/config.lock.json` ghi mã băm (sha256) của từng bản đã công bố; sửa nội dung bản đã công bố hoặc sửa tay `0006` → CI báo đỏ. Bản mới → `npm run gen:config -- --new` ghi vào migration kế tiếp, không bao giờ ghi đè | `npm run gen:config` (= `--check`) · `npm run gen:config -- --new` |
| Gán bộ kỹ năng cho một em: hàm `english.eng_assign_target_set` (chỉ SQL Editor/service role; kiểm đúng track; ghi biên nhận; chạy lại không nhân đôi) | `0005` |
| Gia đình THỬ: `npm run db:seed-dev` gán A-v1 cho An (thử), B-v1 cho Nguyên (thử) | `scripts/lib/seed.ts` |
| Trang đọc-only **"Kỹ năng đang theo dõi"** cho phụ huynh và gia sư (link trên thẻ từng em): danh sách 12 kỹ năng, mỗi kỹ năng ghi "Chưa đủ bài để đánh giá"; mục "Theo dõi thêm (không tính vào đánh giá)" tách riêng. Học sinh không có trang này; ngoài phạm vi → 404 | `app/learners/[id]/targets/` |
| Zod cho danh mục/ngưỡng/bộ kỹ năng + hàm dựng `TargetKey` (target "any" tách theo kênh nói/viết) | `lib/config/` |

**Test:** `npm run typecheck` ✓ · `npm run lint` ✓ · `npm test` ✓ (203 test: 115 unit + 88 DB) · E2E trong CI: 28 test (thêm 6 test trang "Kỹ năng đang theo dõi"). Có test: khóa phiên bản (sửa bản đã công bố → đỏ; thêm `B-v2` → `0007` chỉ có B-v2, không ghi đè); số dòng khớp JSON; mọi target trong bộ có thật và đúng track; sửa/xóa/truncate dòng đã công bố bị chặn; em/gia sư này không đọc được bộ kỹ năng của em kia; `anon` không đọc gì; gán sai track bị từ chối; chạy lại migration không đổi gì; xóa dữ liệu một em kéo theo `target_sets` của em đó.

### Phụ huynh cần làm

1. **Áp 2 file SQL, đúng thứ tự** (cách nào cũng được, giống S0: `npm run db:apply`, hoặc dán từng file vào SQL Editor và bấm Run):
   1. `db/migrations/0005_config.sql`
   2. `db/migrations/0006_seed_config_v0_2_1.sql` (file lớn ~170 KB — nếu SQL Editor chậm, dùng `npm run db:apply`)
2. **Kiểm tra:** SQL Editor chạy `select version from english.schema_migrations order by 1;` → thấy thêm `0005`, `0006`. Rồi `select count(*) from english.targets;` → **70**.
3. **Xem thử trên preview:** đăng nhập bằng tài khoản phụ huynh thử → thẻ "An · Track A" có link "Kỹ năng đang theo dõi" → thấy 12 kỹ năng. Nếu chưa thấy gì ("Chưa chọn bộ kỹ năng…") thì chạy lại `npm run db:seed-dev` (gán bộ cho em THỬ). Đăng nhập gia sư của An: chỉ mở được trang của An; gõ địa chỉ trang của Nguyên → "Không tìm thấy". Học sinh: không có link.
4. **Khi bắt đầu pilot thật** (em thật đã có trong `english.learners`): gán bộ kỹ năng bằng **một dòng SQL** trong SQL Editor, cho từng em:
   ```sql
   select english.eng_assign_target_set('<id của em trong english.learners>', 'A-v1');  -- An
   select english.eng_assign_target_set('<id của em trong english.learners>', 'B-v1');  -- Nguyên
   ```
   Lấy id bằng `select id, alias, track_id from english.learners;`. Gán sai track (vd B-v1 cho An) sẽ bị từ chối. Sau buổi baseline của Nguyên (O-F7): thêm bộ mới `B-v2` = tạo **file mới** `content/target_sets_v2.json` (id `B-v2`, `version` 2; KHÔNG sửa `target_sets_v1.json`), chạy `npm run gen:config -- --new` → ra `db/migrations/0007_seed_b_v2.sql` (chỉ chứa B-v2) và tự thêm vào `content/config.lock.json`; commit cả hai, áp `0007`, rồi gán `B-v2` cho Nguyên; dòng cũ vẫn còn.

### Ghi chú cho G1 / các lát sau

- Ngưỡng `AP-0.2-pilot` đã nằm trong DB (provisional). Đổi ngưỡng = version mới (`AP-0.3-…`), **không** sửa dòng cũ (trigger sẽ từ chối).
- Mọi code đo lường phải đọc ngưỡng/target từ DB (hoặc `lib/config`), không hard-code. Mẫu số coverage = `target_ids` của bộ hiện hành; `tracking_only` **không** vào mẫu số.
- Chỉ số tổng hợp (`aggregate_indicators`) có ràng buộc `mastery_gate = false` ở mức DB.
- Chưa làm (đúng phạm vi S1): `inquiry_templates`, `sources` (S2); tính trạng thái (S7); sửa cấu hình trên giao diện; giao diện cho học sinh.
- `scaffold_level` của `tracks` để trống vì PRD/DESIGN chưa quy định giá trị; `canvas_template` lấy theo PRD §4 (A = ACT-CANVAS-BASIC, B = ACT-CANVAS-ADV). `activity_templates.schema` còn `{}` — S2/S4 điền.
- Cột `track_ids` của `activity_templates` lấy từ bảng PRD §4 (catalogue chỉ có id loại hoạt động): ACT-CANVAS-BASIC chỉ Track A, ACT-CANVAS-ADV chỉ Track B, 6 loại còn lại cả hai.

### Review Opus (14/10) — đã sửa

Reviewer (Opus) soát S1, đã sửa xong các điểm sau (chưa áp DB thật nên sửa thẳng `0005`; `0001`–`0004` không đụng):

1. **Khóa phiên bản nội dung.** `content/config.lock.json` ghi mã băm của danh mục `0.2.1-draft`, ngưỡng `AP-0.2-pilot`, bộ `A-v1`, `B-v1` và migration chứa chúng. `npm run gen:config -- --check` (chạy trong CI) báo đỏ khi: bản đã công bố bị sửa ("published version … changed — create a new version instead" / "hãy tạo phiên bản mới"), migration seed lệch nguồn, hoặc có nội dung mới chưa vào migration. Bản mới (vd `B-v2`) → `npm run gen:config -- --new` ghi vào số migration kế tiếp (`0007_seed_b_v2.sql`, chỉ chứa phần mới) và tự thêm vào lock; không bao giờ ghi đè file có sẵn. `0006` được sinh lại một lần cho khớp (mã băm theo từng bộ kỹ năng; danh mục công bố trước khi công bố bộ kỹ năng) — vì chưa áp ở đâu nên không ảnh hưởng ai.
2. **"Bộ hiện hành" xác định rõ ràng.** `target_sets` có cột `seq` (tự tăng); `eng_assign_target_set` dùng `clock_timestamp()`; chỗ nào chọn bộ hiện hành cũng xếp theo `effective_from` giảm dần rồi `seq` giảm dần (trong SQL và trong `pickCurrentAssignment`). Có test: hai lần gán trong CÙNG một transaction → lần sau là hiện hành.
3. **Chặt chẽ hơn ở DB.** Kiểm tra bộ kỹ năng chạy cả khi UPDATE; muốn công bố một bộ thì danh mục của nó phải đã công bố. Em đã được gán bộ kỹ năng thì **không đổi track được** (chưa hỗ trợ trong pilot; cần đổi thì tạo em mới đúng track). `dollarQuote` không còn bị lỗi khi chuỗi kết thúc bằng `$j`.
4. **Chữ trên giao diện.** Khi chưa gán bộ: "Chưa chọn bộ kỹ năng cho em này." (không chỉ việc cho ai). Hai mục chỉ-để-theo-dõi của Track B hiện tên ngắn: "Điểm đề thử tháng", "Lỗi ngữ pháp hay gặp".
5. **E2E** `tests/e2e/targets.spec.ts`: phụ huynh mở trang của An và Nguyên (12 dòng + mục theo dõi thêm); gia sư chỉ vào được trang của em mình, trang em kia 404; học sinh không có link, gõ địa chỉ trang của mình hoặc của em kia đều 404.

**Câu hỏi mở cho S7 (chưa quyết, cần phụ huynh/Opus):** mẫu số coverage đang tính theo **12 mã target** của bộ, nhưng target có kênh ra "any" sẽ giữ **một trạng thái cho mỗi kênh** (nói / viết). Khi tính "số kỹ năng đã Tự làm được / số đang theo dõi", một target "any" tính là 1 (khi cả hai kênh đạt? khi một kênh đạt?) hay là 2 ô? Cần quyết trước khi viết engine ở S7.

---

## S2 — Mẫu chủ đề, tài liệu, giao bài có "ảnh chụp" (14/10/2026)

**Trạng thái:** code xong và đã sửa theo review Opus (14/10/2026), test xanh (185 unit + 141 DB = 326; E2E chạy trong CI). **Chờ phụ huynh** áp 2 file SQL mới (bên dưới) rồi mới thử trên preview. Nhánh `feature/s2-inquiries`, chưa mở PR.

### Đã làm

| Việc | Ở đâu |
|---|---|
| 10 mẫu chủ đề (A-W0…W4, B-W0…W4) chuyển từ bản nháp của Pilot Kit thành file có kiểm tra bằng zod; bản nháp gốc giữ nguyên ở `drafts/` (không seed) | `content/inquiries/*.json` |
| Luật kiểm tra theo danh mục: mọi kỹ năng có thật và đúng track; loại hoạt động của bước phải nằm trong danh sách "bài được tính" của từng kỹ năng; câu đóng phải có đáp án; đáp án trắc nghiệm phải nằm trong phương án; id câu không trùng; bài đầu vào (baseline) mọi bước mang nhãn `baseline` | `lib/config/inquiries.ts`, `tests/unit/inquiries.test.ts` |
| Bảng mới trong schema `english`: `sources`, `source_transcripts`, `inquiry_templates`, `template_item_keys`, `inquiry_instances`, `activity_instances`, `instance_item_keys`, `activity_instance_events`. RLS bật hết; grant theo từng bảng; không ai ghi được từ app trừ qua 2 hàm bên dưới | `db/migrations/0007_inquiries.sql` |
| **Học sinh không đọc được đáp án, kể cả qua REST:** `steps`/`snapshot` không chứa đáp án/lời giải/kịch bản gia sư (CHECK ở DB chặn); đáp án, đáp án mẫu câu mở, kịch bản gia sư và lời thoại bài nghe nằm ở bảng riêng, chỉ phụ huynh/gia sư đọc được. (Sau review: học sinh còn không đọc trực tiếp mẫu/snapshot nữa — xem "Sau review Opus".) | `0007` |
| Mẫu đã công bố thì **không sửa được** (cùng mẫu khóa phiên bản của S1). Đổi mẫu = version mới | trigger trong `0007` |
| `english.eng_assign_inquiry`: giao bài trong **một transaction** — chụp ảnh (snapshot) mẫu, tạo từng bước, chụp khóa đáp án, ghi biên nhận; kiểm lại người giao (phụ huynh của gia đình hoặc gia sư còn quan hệ hiệu lực), đúng track, mẫu đã công bố; chạy lại cùng `client_request_id` không nhân đôi | `0007` |
| `english.eng_activity_event`: đổi ngày / bỏ bước / khôi phục bước — **bắt buộc có lý do** (≥ 3 ký tự); lịch hiệu lực = sự kiện mới nhất | `0007` |
| Bài đã giao, từng bước, khóa đáp án chụp và sự kiện: chỉ thêm, không sửa/xóa; nằm trong đường xóa dữ liệu một em (`eng_purge_learner`, giữ nguyên mọi câu lệnh của bản `0005`, chỉ thêm — có test chứng minh) | `0007` |
| Seed 6 mẫu đã công bố (A-W0…W4, B-W0) + tài liệu + khóa đáp án (file **sinh tự động**, vào khóa phiên bản như S1) | `db/migrations/0008_seed_inquiries_pilot_v1.sql`, `content/config.lock.json` |
| `npm run db:seed-dev` giao A-W1 cho An (thử) và B-W0 cho Nguyên (thử); chạy lại không nhân đôi | `scripts/lib/seed.ts` |
| 4 route cho phụ huynh/gia sư: `GET /api/learners/:id/templates`, `POST /api/learners/:id/inquiries`, `GET /api/learners/:id/inquiries`, `POST /api/activities/:id/events`. Ngoài phạm vi → 404, học sinh → 403, chưa đăng nhập → 401, body sai → 400. **Không route nào đọc được khóa đáp án** (có test quét mã nguồn) | `app/api/…`, `lib/inquiries/` |
| Trang **"Giao bài"** (link trên thẻ từng em, cho phụ huynh và gia sư): "Bài có thể giao" (chọn hạn, mặc định ngày kết thúc tuần) và "Đã giao" (từng bước: loại việc, kiểu bài, ngày làm, "Đổi ngày"/"Bỏ bước"/"Khôi phục bước" đều đòi lý do). Học sinh và người ngoài phạm vi → 404 | `app/learners/[id]/inquiries/` |

### Sau review Opus (14/10/2026) — đã sửa

`0007` được **sửa trực tiếp** (chưa áp ở đâu, chưa ai chạy). `0008` và `content/config.lock.json` **không đổi**: nội dung 6 mẫu và bộ sinh không đổi nên mã băm giữ nguyên, `npm run gen:config -- --check` xanh. (Nếu sau này phải đổi mẫu đã khóa mà `0008` vẫn chưa áp ở đâu, có thể sinh lại `0008` và băm lại 6 dòng khóa của mẫu — chỉ vì `0008` chưa từng được áp.)

| # | Lỗi review | Đã sửa thế nào |
|---|---|---|
| 1 | **Học sinh đọc trước:** lời nhắc / gợi ý tự kiểm của bước sau có thể lộ đáp án bước trước (bài kiểm tra tự làm) | Học sinh **không còn SELECT được** `inquiry_templates`, `sources`, `inquiry_instances` (kể cả `snapshot`), `activity_instances`, `activity_instance_events` (RLS chỉ phụ huynh/gia sư). Đường đọc duy nhất: `english.eng_my_released_steps(p_instance)` — chỉ cho học sinh sở hữu bài; trả tiêu đề, câu hỏi lớn, hạn và **chỉ các bước đã đến ngày** (ngày hiệu lực sau đổi ngày ≤ hôm nay giờ Việt Nam, không tính bước đã bỏ). Bước chưa có ngày thì chưa mở cho đến khi được xếp ngày. Người khác gọi (học sinh khác, phụ huynh, gia sư, id lạ) nhận `null`; `anon` bị từ chối |
| 2 | Khóa đáp án / lời thoại / bài đọc của mẫu chỉ kiểm "là nhân viên" | Chỉ đọc được khi người gọi là phụ huynh của gia đình, hoặc gia sư có quan hệ còn hiệu lực, của **ít nhất một em cùng track với mẫu** (`eng_staff_has_track`). Gia sư của An không đọc gì của Track B; phụ huynh gia đình khác không đọc gì |
| 3 | Luật "loại hoạt động phải nằm trong danh sách bài được tính" hiểu sai các dòng của danh mục | Dòng dạng chuỗi `ACT-SOURCE-QA -> ACT-WRITE` tính theo hoạt động **cuối**; bỏ chú thích trong ngoặc (`ACT-CANVAS-ADV (evidence table)`); dòng `any activity tagged as transfer check` khớp mọi loại hoạt động nếu bước có `purpose: transfer_check`. Cùng luật ở TypeScript và SQL (`0007`). 6 mẫu đã công bố vẫn hợp lệ; 4 mẫu nháp vẫn vi phạm đúng như bảng bên dưới |
| 4 | Giao muộn làm lệch lịch; hạn/ngày đổi không bị chặn | Khi giao, **mọi ngày kế hoạch dịch đi (hạn giao − ngày kết thúc của mẫu) ngày** (giữ lịch tương đối). Snapshot lưu cửa sổ ngày thực, kèm ngày gốc của mẫu và số ngày dịch. Hạn giao và ngày đổi phải nằm trong **[hôm nay − 7, hôm nay + 120]** (giờ Việt Nam) — kiểm ở SQL, zod, ô chọn ngày. Trang "Giao bài" gợi ý hạn = ngày kết thúc của mẫu, hoặc (nếu tuần của mẫu đã qua) một tuần cùng độ dài bắt đầu từ hôm nay |
| 5 | Hai mẫu có thể trùng id tài liệu | `loadContentItems` báo lỗi nêu tên **cả hai mẫu** (bộ sinh và CI dừng); id lặp trong một mẫu cũng lỗi. Các phiên bản của cùng một mẫu được giữ id |
| nit | Form giao bài | Mã yêu cầu (`client_request_id`) đổi mỗi khi đổi hạn và sau khi giao xong; giao xong thì hiện "Đã giao bài." và nút bị khóa cho tới khi đổi hạn |
| nit | Chữ giao diện | "Làm lại bước" → **"Khôi phục bước"**; "cô" cứng trong nhãn → hằng số `tutorHonorific` ("thầy/cô") ở `lib/copy/vi.ts` (UX guide §2 chưa có cài đặt theo gia đình) |
| nit | Snapshot | Thêm `descriptor_version` và `assessment_policy_version` (theo bộ kỹ năng hiện hành của em; nếu chưa có thì theo danh mục của mẫu) |

Thêm test: học sinh chỉ thấy bước N từ đúng ngày của nó (kể cả sau đổi ngày / bỏ / khôi phục); không SELECT được snapshot; học sinh khác nhận gì; nhân viên không bị ảnh hưởng; gia sư/phụ huynh đúng track; chuỗi / hậu tố / "any transfer" ở cả TypeScript và SQL; dịch lịch; cửa sổ ngày ở SQL, zod; 4 yêu cầu giao **đồng thời** cùng `client_request_id` chỉ tạo 1 dòng. Test DB dùng ngày tương đối so với hôm nay nên không hỏng theo thời gian.

### Giả định đã chọn (phụ huynh có thể đổi)

- **O-F1 — video chỉ là liên kết** (mặc định của PRD §6.3): tài liệu video chỉ hiện thành link "Mở video ở trang ngoài", app **không** nhúng trình phát, không tải video lên. Nếu muốn khác, nói lại trước S3 (trang học sinh).
- Mẫu chủ đề là **nội dung trong repo**, không soạn trên giao diện (Family Edition). Muốn mẫu mới/bản mới: thêm file trong `content/inquiries/`, `npm run gen:config -- --new`.
- Nhãn tiếng Việt cho 8 loại việc (`activityLabels` trong `lib/copy/vi.ts`) do builder đặt cùng giọng với UX guide §3.3 vì guide chưa có — nhờ phụ huynh/Opus xem lại câu chữ.

### Phụ huynh cần làm

1. **Áp 2 file SQL, đúng thứ tự** (`npm run db:apply`, hoặc dán từng file vào SQL Editor và bấm Run; `0008` lớn ~170 KB nên dùng `db:apply` nếu SQL Editor chậm):
   1. `db/migrations/0007_inquiries.sql`
   2. `db/migrations/0008_seed_inquiries_pilot_v1.sql`
2. **Kiểm tra:** `select version from english.schema_migrations order by 1;` → thêm `0007`, `0008`. `select id, version, status from english.inquiry_templates order by 1;` → **6 dòng** `published`.
3. **Xem thử trên preview:** chạy lại `npm run db:seed-dev` (giao bài mẫu cho em THỬ). Đăng nhập phụ huynh thử → thẻ từng em có link "Giao bài" → trang có "Bài có thể giao" và "Đã giao". Thử giao một mẫu khác, rồi "Đổi ngày" (để trống lý do → báo lỗi, không lưu). Gia sư của An: chỉ mở được trang của An. Học sinh: không có link; gõ địa chỉ trang → "Không tìm thấy".
4. **Giao bài cho em thật:** trang "Giao bài" của em đó (cần `ALLOW_REAL_LEARNERS=true`). Chọn mẫu, chọn hạn, bấm "Giao bài".

### Quyết định 14/10/2026 — B-W1…B-W4 đã công bố (phương án a)

Phụ huynh chọn **(a)**: đổi loại hoạt động / kỹ năng của bước cho khớp danh mục v0.2.1; **không đổi đề, lựa chọn, đáp án hay lời giải của câu nào** (có test so từng câu với bản nháp `drafts/inquiries_B_draft.json`). Lời nhắc chỉ đổi đúng ở B-W2 bước 4–5: xem mục "Cần phụ huynh biết" bên dưới; các mẫu và bước khác giữ nguyên chữ.

| Mẫu | Bước (số cũ → mới) | Đã đổi |
|---|---|---|
| B-W1-HOMEWORK | 8 | ACT-REVISE: kỹ năng → `B-A3-REVISE` |
| B-W2-PHONES | 4 | Tách đôi: bước 4 giữ ACT-SOURCE-QA với `B-T2-ASSUME-R` (câu 1–2, 15'); **bước 5 mới** = ACT-WRITE với `B-T5-SOURCE` (2 câu tin cậy nguồn, 15'; lời nhắc EN "Answer questions 1 and 2 about how far you can trust the sources. Follow the instructions in each question." — ghi "questions 1 and 2" vì màn hình em đánh số lại từ 1 trong mỗi bước, và không ghi số câu cần viết vì mỗi câu đã có hướng dẫn riêng). Các bước sau dời +1 (cũ 5–9 → mới 6–10) |
| B-W2-PHONES | 8 → 9 | ACT-REVISE → `B-A3-REVISE` |
| B-W3-TRANSPORT | 8 | ACT-REVISE → `B-A3-REVISE` |
| B-W4-AI-HOMEWORK | 7 | ACT-REVISE → `B-A3-REVISE` |
| B-W4-AI-HOMEWORK | 9 | Toàn bộ câu là `B-T5-SOURCE` → đổi loại sang ACT-WRITE (không đổi gì khác) |

Cả 4 mẫu: bỏ `status`/`review_note` ở bước, thêm `B-T5-SOURCE` (nếu thiếu) vào danh sách kỹ năng của mẫu (`B-A3-REVISE` chỉ nằm ở bước sửa bài, không nằm ở danh sách của mẫu — giống Track A với `A-A3-*`), `status: published`, version 1. Seed: `db/migrations/0011_seed_b_w1_homework_1_b_w2_phones_1_b_w3_trans.sql` (chỉ 4 mẫu này, sinh bằng `npm run gen:config -- --new`) + `content/config.lock.json`. Nguồn của bước: `db/migrations/0012_track_b_step_sources.sql` (31 dòng, chờ phụ huynh xác nhận như bảng của `0009`).

**Cần phụ huynh biết:** (1) **Lời nhắc đã đổi đúng 3 chỗ, đều ở B-W2** (còn lại giữ nguyên chữ; đề, lựa chọn, đáp án, lời giải không đổi): (a) bước 4, lời nhắc EN: thời gian "(10 minutes)… (20 minutes)" → "(10 minutes)… (5 minutes)" cho khớp bước 15'; (b) bước 5 mới, lời nhắc EN: "Answer questions 1 and 2 about how far you can trust the sources. Follow the instructions in each question."; (c) bước 5 mới, lời nhắc tiếng Việt (chỉ gia sư/phụ huynh thấy): nhận "Phụ huynh chấm; góp ý 29/10" và lưu ý về mốc `last_practice_date` của `B-T5-SOURCE` (8/11) chuyển từ bước 4 sang bước 5; bước 4 chỉ còn "Thứ Tư 28/10 · Câu hỏi về nguồn. Phụ huynh chấm; góp ý 29/10." (2) Phần tách đôi này dùng 15' + 15' như bước cũ 30'; chữ "5 minutes" của bước 4 chỉ là phần trả lời sau khi đọc 10'. (3) Pilot thủ công: cách ghi CSV đã cập nhật ở đầu Pilot Kit B v0.2.1 (bản em và bản gia sư). (4) `db:seed-dev` vẫn giao B-W0 (không B-W1) cho Nguyên (thử) để không làm vỡ test giao diện S4/S5.

**SQL phụ huynh áp (sau `0010`, đúng thứ tự):** `db/migrations/0011_seed_b_w1_homework_1_b_w2_phones_1_b_w3_trans.sql` rồi `db/migrations/0012_track_b_step_sources.sql` (`npm run db:apply`; `0012` tự báo lỗi và dừng nếu chưa có `0011` hoặc thiếu dòng nào trong 31 dòng, không bao giờ âm thầm chèn 0 dòng). Kiểm tra: `select id, version, status from english.inquiry_templates order by 1;` → **10 dòng** `published`; `select count(*) from english.template_step_sources;` → **47**.

### Ghi chú cho các lát sau

- **S3 (trang học sinh):** học sinh đọc bài **chỉ qua `english.eng_my_released_steps(instance_id)`** (không SELECT bảng). Còn thiếu cho S3: (a) hàm liệt kê bài của chính em (id + tiêu đề + hạn) — hiện học sinh chưa có cách biết `instance_id`; (b) đường phát bài đọc (`sources.body`) cho học sinh theo ngày bước tương ứng — bảng `sources` giờ chỉ nhân viên đọc được. Câu hỏi đóng tự chấm bằng `instance_item_keys` (kind `answer`) **ở server**, không bao giờ gửi khóa xuống trình duyệt học sinh.
- Khóa kind `sealed` (đáp án mẫu câu mở) và `note` (kịch bản gia sư): S2 chỉ lưu. S5 phải chỉ cho gia sư xem `sealed` **sau** khi em đã làm. **Lưu ý (Kit FIXLIST #1):** việc "gia sư chưa được xem ý chính / đáp án mẫu *trước khi em nói*" mới được **thực thi ở giao diện từ S5**; ở S2 phụ huynh/gia sư có thể đọc `sealed` và `note` ngay qua bảng (RLS chỉ chặn học sinh và người ngoài track/gia đình).
- Lịch hiệu lực của một bước = sự kiện mới nhất trong `activity_instance_events` (xếp theo `at`, `id`); bước "bỏ" vẫn còn trong lịch sử, không bị xóa.

## S4 (+ phần đọc/nghe/viết của S3) — Em làm bài trên app và nộp bài có biên nhận (14/10/2026)

**Trạng thái:** code xong và đã sửa theo review Opus (14/10), test xanh (230 unit + 179 DB = 409; E2E chạy trong CI trên nhánh). **Chờ phụ huynh** áp 1 file SQL mới (bên dưới) rồi mới thử trên preview. Nhánh `feature/s4-student-work`, chưa mở PR. Kế hoạch: `docs/plans/s4-student-work.md`.

### Em làm được gì bây giờ

An và Nguyên đăng nhập và thấy:

- **"Việc tiếp theo"** (việc đầu tiên đã đến ngày, chưa nộp, làm được trên app) và danh sách **"Chủ đề tuần này"** với 3 trạng thái: đã xong / bây giờ / chưa làm. Chỉ hiện các bước **đã đến ngày** (theo lịch sau khi đổi ngày/bỏ bước ở S2).
- **Đọc bài** (chữ hiện ngay trên trang) hoặc **bài nghe/video** (chỉ là đường dẫn mở trang mới; xem "Cần phụ huynh xác nhận" #2), **trả lời câu hỏi** (chọn đáp án / gõ chữ / ô viết dài) hoặc **viết đoạn văn** (đếm từ, tự lưu mỗi ~5 giây và khi rời ô gõ: "Đã tự lưu lúc 14:32"; mở lại trang vẫn còn bản nháp).
- **Khai báo gợi ý đã dùng** trước khi nộp (không dùng / xem ghi chép / tra từ điển hoặc dịch / hỏi người khác / hỏi AI ngoài app). Dán chữ từ chỗ khác vào ô gõ → app tự đánh dấu "dán" và không cho bỏ dấu; mỗi lựa chọn là một dòng "gợi ý đã khai báo" cho gia sư/phụ huynh.
- **Nộp bài** → màn hình "Đã nộp lúc HH:MM" + "Đã nộp! Cô sẽ xem và gửi góp ý cho bạn." **Không có điểm, không có đúng/sai, không có đáp án** trên màn hình, trong HTML hay trong API trả về cho em.
- **Bài luyện tập** có thể "Làm lại" (lần nộp thứ 2, 3… cùng một "gia đình học tập"); **bài tự làm** chỉ nộp được **một lần** (nộp lại → 409, trang không còn nút nộp).
- Bước app chưa làm được hiện nhãn trung tính, **không có nút nộp**: "Làm cùng thầy/cô trong buổi học" (nói trực tiếp) và "Sắp có trên app — làm theo phiếu" (sơ đồ ý, tự nói, tự xem lại, sửa bài).

### Còn trên giấy / chưa có (đúng phạm vi plan)

Xem điểm và góp ý (S5/S6), hộp duyệt và chấm của gia sư/phụ huynh (S5), sửa bài (S6, `REVISION` bị từ chối ở DB), sơ đồ ý (S3b), tự nói (S10), AI (S11+), mở lời thoại bài nghe (không có đường nào cho em), làm bài khi mất mạng.

### Đã làm

| Việc | Ở đâu |
|---|---|
| Bảng mới (schema `english`): `working_drafts` (bảng **duy nhất** được sửa đè), `attempts`, `artifact_versions`, `assistance_events`, `exposure_log`, `episodes`, `attempt_auto_checks`, `template_step_sources`. Mọi bảng bài nộp **chỉ thêm** (`eng_forbid_mutation` + chặn truncate) và có trong đường xóa dữ liệu một em | `db/migrations/0009_student_work.sql` |
| `eng_purge_learner` viết lại từ bản `0007`, **chỉ thêm** lệnh xóa (con trước, cha sau). Có test so từng dòng: mọi dòng của bản `0007` vẫn còn nguyên, đúng thứ tự | `tests/unit/migration0009.test.ts` |
| Hàm của học sinh (security definer, `search_path=''`, `auth.uid()` phải là chính em; chỉ `authenticated` chạy được): `eng_save_draft`, `eng_submit_attempt`, và 4 hàm đọc `eng_my_inquiries`, `eng_my_home`, `eng_my_activity`, `eng_my_step_sources`. Không ai (kể cả service role, phụ huynh, gia sư) ghi trực tiếp vào các bảng này | `0009` |
| **Nộp bài trong 1 transaction:** khóa dòng bước → kiểm hợp lệ → `attempts` (`attempt_no`, `learning_family_id` = lần đầu của bước, `mode`, hash sha256 của nội dung) → bản nội dung nguyên gốc → tự chấm → gợi ý đã khai báo → lần tiếp xúc (`practice`/`retry`) → episode → xóa nháp → ghi `audit_log` → trả biên nhận `{attempt_id, attempt_no, submitted_at, hash}`. Gửi lại **cùng** `client_submission_id` + cùng nội dung → **cùng biên nhận**, không tạo dòng mới (4 yêu cầu đồng thời chỉ ra 1 dòng); cùng id mà khác nội dung/khác bước → 409 | `0009` |
| Luật đếm theo DESIGN §8: `is_first_attempt = (attempt_no = 1) và mode ≠ REVISION`; facet `baseline`/`checkpoint`/`delayed_check`/`transfer_check` lấy từ `purpose` của bước; `observed_directly = false` cho bài làm trên app. Chưa chấm điểm gì ở lát này | `0009` |
| **Tự chấm câu đóng, phía server, chỉ gia sư/phụ huynh thấy** (bảng `attempt_auto_checks`): trắc nghiệm/điền chỗ trống có phương án = đúng phương án (chữ cái hoặc chữ, bỏ khoảng trắng/hoa thường — cùng luật với `resolveMcqAnswer` của TypeScript, có test đối chiếu trên **mọi** câu đóng thật của 6 mẫu); điền chữ tự do = khớp với một trong các đáp án cách nhau bởi " / " sau khi làm sạch chữ (không phân biệt hoa thường, gộp khoảng trắng, bỏ dấu . ! ? cuối câu, đổi nháy cong thành nháy thẳng, bỏ ký tự khoảng trắng không ngắt / rộng-0, Unicode NFC); **transform / short / open = "cần người chấm"**. Không bao giờ ra điểm 0–4 | `0009` |
| 4 route: `GET /api/student/home`, `GET /api/student/activities/:id`, `PUT /api/drafts/:activityId`, `POST /api/attempts`. Chưa đăng nhập 401; **gia sư/phụ huynh 403** (không nộp thay em được); em khác/ngoài phạm vi/chưa đến ngày 404; body sai 400; trùng id khác nội dung hoặc nộp lần 2 bài tự làm 409. Trả về chỉ qua danh sách trường cho phép (zod) — khóa, kết quả tự chấm, lời thoại, `prompt_vi`, ghi chú, mã kỹ năng không thể lọt ra | `lib/work/`, `app/api/` |
| Trang chủ của em (`/`) và trang làm bài (`/activities/[id]`), theo mockup Main/Studio: nền #F4F5F0, xanh #2B5D4F, thẻ trắng viền #D9DCD3 bo 16, ô bấm ≥ 44px, chạy tốt ở 390px. Mọi chữ qua `lib/copy/vi.ts` (mục `work`), xưng "bạn" | `app/page.tsx`, `app/activities/[id]/page.tsx`, `components/student/` |
| Dev seed bắt đầu tuần của em THỬ từ **3 ngày trước** → An có bước 1–7 của A-W1 đã mở, Nguyên có đủ 6 bước B-W0; để preview và CI có việc để làm | `scripts/lib/seed.ts` (`devDueOn`) |

### Đối chiếu với plan — chỗ khác và vì sao

| Plan nói | Đã làm | Lý do |
|---|---|---|
| `attempts.auto_checks jsonb`, học sinh không đọc cột này | Bảng riêng `attempt_auto_checks` (chỉ nhân viên đọc) | Postgres không cho "cột chỉ vai trò này đọc" khi cùng bảng mà học sinh vẫn SELECT được `attempts`; bảng riêng là cách duy nhất chắc chắn học sinh không đọc được qua REST |
| Học sinh SELECT được `assistance_events` của mình | `assistance_events` chỉ nhân viên đọc | Cột `affects_target_keys` chứa mã kỹ năng (học sinh không thấy mã). Học sinh chỉ đọc `attempts`/`artifact_versions` của mình, và hai bảng này không có kết quả nào |
| `client_submission_id` unique | Unique **theo từng em** `(learner_id, client_submission_id)` | Id do trình duyệt sinh; unique toàn cục cho phép em này "đốt" id của em kia hoặc đoán ra sự tồn tại |
| (không nói) | Bảng `template_step_sources` nối (mẫu, bước) → bài đọc/nghe | Mẫu chủ đề chỉ liệt kê nguồn của **cả tuần**, không ghi nguồn nào cho bước nào. Xem "Cần phụ huynh xác nhận" #1 |
| Route đọc dùng quyền gì | Cả 4 route dùng action `work:submit` của `requireAccess` | Các route này là của học sinh; gia sư/phụ huynh gọi nhầm nhận 403 thay vì nhìn thấy dữ liệu em qua đường này (xem dữ liệu em là việc của S5) |
| Nháp chỉ `text`/`answers` | Nháp còn nhớ ô "dán" và các gợi ý đã tick | Mở lại trang không mất khai báo |

### Sau review Opus (14/10/2026) — đã sửa (vẫn trong `0009`, chưa áp ở đâu nên sửa tại chỗ)

| # | Vấn đề | Cách sửa |
|---|---|---|
| 1 | Bước app chưa làm được (nói trực tiếp, sơ đồ ý, tự nói, tự xem lại, sửa bài) vẫn trao cho em đề, câu hỏi, gợi ý tự kiểm và nguồn (vd. B-W0 bước 6 = bài đọc lật lại) | `eng_my_activity` và `eng_my_step_sources` chỉ trả mã bước, loại, chế độ và **khóa nhãn trung tính** (`with_tutor` / `on_paper`) cho mọi bước không phải ACT-SOURCE-QA / ACT-WRITE (hoặc chế độ REVISION). API `GET /api/student/activities/:id` cũng không gọi hàm nguồn; trang chỉ hiện nhãn |
| 2 | `eng_my_released_steps` (0007) lộ `target_ids`, `target_id` của câu hỏi và `purpose` | `0009` thay hàm: chỉ trả đầu bài + các bước đã mở (mã bước, loại, chế độ, ngày hiệu lực, cờ `supported`); bước làm được kèm đề/câu hỏi đã lọc, bước không làm được không có chữ nào. Gia sư/phụ huynh đọc thẳng snapshot (RLS) nên không phụ thuộc hàm này |
| 3 | Chuẩn hóa chữ tự chấm thiếu NFC, khoảng trắng không ngắt, ký tự rộng-0, nháy cong, dấu câu cuối | `english.eng_clean_text` + `eng_norm_answer` (chỉ có ở SQL, không có bản TypeScript); áp cho cả đáp án và phần tách " / "; ô chỉ có ký tự vô hình tính là trống |
| 4 | Thiếu test 4 lần nộp đồng thời với `client_submission_id` KHÁC NHAU | Thêm: đúng 1 lần nộp, 3 lỗi 23505 (→ 409) |
| nit | Gửi lại cùng id nhưng khác hỗ trợ/nguồn gốc bài vẫn trả biên nhận cũ | Nay là 409 |
| nit | "Xong x/y" tính cả bước không làm được | y chỉ tính bước làm được trong app; các bước còn lại ghi riêng |
| nit | Ô tự kiểm 40px; chữ "Cô" viết cứng; cảnh báo hai tab không báo khi tab sau mở lúc chưa có nháp | 44px; hằng `tutorHonorific`; tab chưa có nháp báo base revision 0 |

Ghi chú cho S5 và các lát sau (đã biết, chủ ý):

- **(a) Giao lại cùng một mẫu cho cùng một em bắt đầu một "gia đình học tập" mới** (`learning_family_id` = lần nộp đầu của bước **trong instance mới**). S5 quyết cách đếm "lần đầu" khi một em làm lại cùng mẫu ở lần giao khác (DESIGN §8 nói theo gia đình học tập; hiện mỗi lần giao là một gia đình).
- **(b) Nguồn đã mở thì các bước sau vẫn đọc được** (theo thiết kế, xem lại bài là bình thường): khi bước đã đến ngày, nguồn của bước đó đọc được mãi, kể cả lúc em đang làm các bước sau của tuần. App không "đóng" nguồn lại, và không ghi lần mở nguồn (`source_open`) ở lát này.
- **(c) `template_step_sources` không nằm trong snapshot.** Thêm dòng mới về sau có thể đổi nguồn mà bài đã giao hiển thị (chỉ thêm, không sửa/xóa, nên chỉ *thêm* nguồn cho bước). Chấp nhận cho pilot; nếu cần cố định thì đưa vào snapshot ở lần giao.
- **(d) Ràng buộc `source_version = template_version`** trên `template_step_sources` hạn chế dùng lại nguồn khi mẫu lên v2 (nguồn v1 không nối được mẫu v2 mà không đổi nguồn). Cần nới ràng buộc bằng migration mới khi làm mẫu v2.
- Câu hỏi lớn của B-W0 ghi "B-v1" (nội dung mẫu, hiện cả trên trang chủ của em): nên đổi chữ ở lần soạn nội dung sau.

### Cần phụ huynh xác nhận (builder đã chọn mặc định an toàn — "đóng khi thiếu")

1. **Bước nào dùng bài đọc/nghe nào** (bảng `template_step_sources`, 16 dòng, seed trong `0009`). Mặc định builder suy ra từ chuỗi "Nghe…/Đọc…" của đề: A-W0 bước 1→bài đọc, 2→bài nghe; A-W1 bước 2→**nghe**, 3→**đọc** (bài nghe tự làm không kèm bài đọc); A-W2 2→nghe, 4→đọc; A-W3 2→đọc, 4→nghe; A-W4 2→nghe, 4→đọc; B-W0 1→2 bài (S1, S2), 2→S3, 3→S4, 4→S5, 6→S6. **Bước nào không có dòng → em không nhận nguồn nào.** B-W1…B-W4: 31 dòng trong `0012` (14/10): "Read Sources A and B" và bài viết "Sources A and B open" → Nguồn A + B; câu đọc hiểu kiểu đề → bài đọc S1; điền đoạn văn → S2; nói trực tiếp "Read Source X" → nguồn X; B-W4 bước 9 → Nguồn C; B-W2 bước 5 mới → Nguồn A + B. Xem lại bảng này trước khi cho em thật dùng; sửa = thêm migration mới (bảng chỉ thêm, không sửa).
2. **Bài nghe chưa có link/tệp** trong dữ liệu (`url = null` cho cả 5 bài nghe; tên tệp như `A_VOL_L` chỉ nằm trong tiêu đề). Hiện em thấy "Bài này chưa có đường dẫn trong app. Bạn nhờ thầy/cô mở giúp nhé." Quyết: (a) thầy/cô phát tệp trong buổi (như Pilot Kit), hoặc (b) đưa tệp lên một nơi riêng và điền `url` (nghĩa là có migration nội dung mới). **Âm thanh không đi qua app trong cả hai cách.**
3. **A-W0 bước 13, câu điền chữ tự do** (`BL-G1…`): tự chấm hiện so chữ không phân biệt hoa thường/khoảng trắng và đáp án nhiều cách cách nhau " / ". Câu cần người xem (đáp án mở) được đánh dấu "cần người chấm". Nếu kit muốn luật khác, nói trước S5.
4. **Tiêu đề bài đọc/nghe** trong nội dung có ghi chú nhân viên trong ngoặc ("(bài đọc VOL-R)", "(cloze passage, MINI-20 Q10-15)"): app cắt phần ngoặc đó khi hiện cho em. Nên chỉnh nội dung ở lần soạn sau.
5. **Nhãn chữ mới** (`work` trong `lib/copy/vi.ts`: "Bạn đã dùng gợi ý nào?", "Mình hỏi AI ngoài app"…) do builder đặt theo giọng UX guide — nhờ phụ huynh/Opus xem lại câu chữ.

### Sau review Opus (14/10/2026) — đã sửa

| Mục | Đã làm | Test |
|---|---|---|
| **Chặn:** ghi bài ngoài app ở bước kiểm tra trong buổi hoặc bước nói trực tiếp | Chỉ gia sư còn quan hệ hiệu lực; bước nói trực tiếp chỉ nhận "nghe trực tiếp". Kiểm trong `eng_record_offline_attempt`, route trả 403 `tutor_only`, phụ huynh thấy câu "Chỉ thầy/cô ghi bài này" thay cho form | A-W0 bước 8 và A-W1 bước 8: phụ huynh bị từ chối, gia sư ghi được |
| Hộp duyệt >500 bài | Lọc/sắp xếp/chia trang bằng con trỏ trong SQL; số đếm từ SQL; bài mới luôn hiện ở trang đầu của "Chưa duyệt xong" | 520 bài sinh bằng SQL: đi hết các trang không sót, không lặp; bài mới nằm ở trang đầu khi bài cũ đã duyệt |
| Ghi bài lùi ngày | Không sớm hơn lần làm gần nhất của bước (kể cả bài em nộp trong app); bước phải đã mở vào ngày ghi. Báo lỗi bằng câu rõ trong form | Có test cả hai luật |
| Học sinh đọc bài người lớn ghi | RLS `attempts` / `artifact_versions` (tạo lại trong `0010`): học sinh chỉ đọc `in_app`/`pasted` | SELECT trực tiếp bằng quyền học sinh; màn hình em chỉ nhận số lần, giờ và loại |
| Tiêu chí "nghe trực tiếp" | `eng_record_review` từ chối khi bài không quan sát trực tiếp; kỹ năng vẫn chấm được bằng tiêu chí còn lại; form không có ô tick cho tiêu chí đó | B-L4-EXPLAIN-S |
| Ghi chú hỗ trợ | Một giới hạn 300 ký tự ở ô nhập, API, cơ sở dữ liệu; câu báo lỗi riêng | 301 ký tự ở từng lớp |
| Danh sách tiêu chí | Chỉ gửi tiêu chí **người chấm đã chạm vào**: tick = đúng, tick rồi bỏ = sai (ghi rõ); chưa chạm = không ghi ("chưa đánh giá", không phải sai); không chạm gì = không ghi `criteria_results`. Ô tick cao ≥ 44px. Chọn 3–4 mà chưa tick đủ (hoặc ngược lại) → **cảnh báo, không chặn** | `tests/unit/reviewNits.test.ts` |
| Vặt khác | Sửa quyết định không biến "không có cơ hội" thành 0 và không chọn sẵn nút nào; ẩn "ghi thêm gợi ý" khi người xem không chấm được bài; "Sửa" ghi chú buổi học chỉ hiện cho gia sư đã viết; mọi nhãn lạ rơi về chữ trung tính ("Kỹ năng khác", "Hoạt động khác"…), không bao giờ hiện mã (có test quét mã nguồn); `eng_lesson_note_is_current` tự kiểm phạm vi và không còn mở cho service_role | |
| Đua nhau (2 kết nối thật) | Hai người chấm lần đầu cùng một kỹ năng → một người thắng, người kia nhận 409; học sinh nộp và người lớn ghi cùng lúc một bài một-lần → đúng 1 lần làm, 1 episode | `tests/db/reviewHardening.test.ts` |

**Việc phải xem lại ở S6/S7:** chỉ mục `validation_decisions_first_once` (mỗi bài, mỗi kỹ năng chỉ một quyết định đầu) đúng khi quyết định đầu luôn là AGREE. Khi thêm `INSUFFICIENT` / `REQUEST_MORE` ("chưa đủ bằng chứng", "xin thêm bài"), chúng cũng là quyết định không thay ai nên sẽ bị chỉ mục này chặn quyết định thứ hai. Phải thiết kế lại chuỗi quyết định **trước** khi thêm chúng (đã ghi chú ngay trong `0010`).

### Phụ huynh cần làm

1. **Áp 1 file SQL** (`npm run db:apply`, hoặc dán vào SQL Editor và bấm Run): `db/migrations/0009_student_work.sql`. (Chạy lại lần 2 không đổi gì.)
2. **Kiểm tra:** `select version from english.schema_migrations order by 1;` → thêm `0009`. `select count(*) from english.template_step_sources;` → **16**.
3. **Xem thử trên preview:** `npm run db:seed-dev` rồi đăng nhập An (thử): thấy "Việc tiếp theo". Mở bước đọc, trả lời, chọn "Mình không dùng gợi ý nào", bấm "Nộp bài" → "Đã nộp lúc …", không có điểm/đúng/sai. Về trang chủ → bước ấy "Đã xong". Gia sư/phụ huynh gọi các route của em nhận 403 (chưa có màn xem bài nộp — S5). Mở thẳng địa chỉ `/activities/<id>` của An bằng tài khoản Nguyên → "Không tìm thấy".
4. Dọn dữ liệu em THỬ khi cần: đường xóa dữ liệu một em (`english.eng_purge_learner`, S0) đã gồm các bảng mới của S4.

### Ghi chú cho S5 và các lát sau

- **Seed cấu hình kế tiếp là `0013`** (`0011` = 4 mẫu Track B, `0012` = nguồn của bước, đều 14/10).
- S5 (hộp duyệt/chấm): đọc `attempts` + `artifact_versions` + `attempt_auto_checks` + `assistance_events` + `episodes` của em. Bài nộp là bản **nguyên gốc** (`is_raw = true`); điểm AI / người chấm / quyết định là 3 lớp riêng, bảng mới (`reviews`…) — đừng thêm cột vào các bảng append-only. Chấm mù, `sealed`/`note` của khóa đáp án, tin nhắn "Đã nhận bài. Góp ý sẽ có sau." (`messages.aiPendingStudent`) đều là việc của S5.
- Câu `transform`/`short`/`open` đang là `needs_person`: S5 cần giao diện cho gia sư chấm.
- Episode đã có `is_first_attempt`, facet và `context_id` (id mẫu) nhưng **chưa có điểm**; "Bài làm được tính" (đủ điều kiện làm bằng chứng) và trạng thái dẫn xuất chưa tính — S5/S6.
- Mẫu B-W1…B-W4: dòng `template_step_sources` đã thêm ở `0012` (14/10).
- `exposure_log` đã ghi `source = 'practice' | 'retry'`; các nguồn khác (`delayed`, `transfer`…) thêm khi có các lát tương ứng.

## S5 — Hộp duyệt, chấm theo từng kỹ năng, ai được duyệt (D15), bài làm ngoài app, ghi chú buổi học (14/10/2026)

**Trạng thái:** code xong, đã sửa theo review của Opus (mục "Sau review Opus" bên dưới), test xanh (unit + DB = 527; E2E chạy trong CI trên nhánh). **Chờ phụ huynh** áp 1 file SQL mới (bên dưới) rồi mới thử trên preview. Nhánh `feature/s5-review`, chưa mở PR (cần review Opus trước). Kế hoạch: `docs/plans/s5-review.md`. **Học sinh không thấy gì mới ở lát này** (không điểm, không quyết định, không ghi chú, không khóa đáp án; bài do người lớn ghi giúp chỉ hiện là một dòng trạng thái).

### Gia sư và phụ huynh làm được gì bây giờ

- **Trang chủ** có nút **"Bài cần duyệt (n)"**; n = số bài còn kỹ năng chưa chấm mà người đang đăng nhập được phép chấm.
- **Hộp "Bài chờ xem"** (`/review`): lọc và chia trang **ngay trong cơ sở dữ liệu** (50 bài một trang, nút "Xem các bài tiếp theo"; số trên từng bộ lọc cũng do cơ sở dữ liệu đếm, nên bài mới nộp không bao giờ bị cắt mất dù có hàng trăm bài cũ): lọc "Chưa duyệt xong" (mặc định, bài cũ nhất lên đầu) / "Cần thầy/cô duyệt" / "Bài tự làm" / "Bài đầu vào" / "Bài luyện" / "Đã duyệt xong". Mỗi dòng: tên em, bước, giờ nộp, nộp trong app hay ghi ngoài app, "Đã chấm x/y kỹ năng".
- **Trang duyệt một bài** (`/review/<bài>`): bài làm của em ở trên/bên trái (câu đóng có "x/y câu đúng (máy chấm)" + ✓/✗ từng câu, chỉ nhân viên thấy), gợi ý em đã khai báo, khóa/ghi chú kín của bước **chỉ hiện sau khi em đã nộp**; bên cạnh là từng kỹ năng của bước với yêu cầu để đạt 3/4 và **6 nút có chữ**: "0/4 Chưa thể hiện" … "4/4 Vững, rõ ràng" và "Bài này không có cơ hội thể hiện" (không phải số 0). Nút Lưu chỉ sáng khi mọi kỹ năng đã chọn; ghi chú từng kỹ năng không bắt buộc.
- **Sửa quyết định:** bấm "Sửa quyết định" → chọn mức khác + **lý do (≥ 3 chữ)** → bản mới thay bản cũ, **bản cũ vẫn nằm trong "Lịch sử quyết định"** (ai, lúc nào, lý do). Không xóa, không ghi đè.
- **Hỗ trợ quan sát được:** trên trang duyệt, người duyệt có thể thêm "tôi thấy em được giúp thế này" (một dòng riêng, không đổi điểm).
- **"Ghi bài làm ngoài app"** (trang Giao bài của từng em, mỗi bước): gia sư ghi bài nói **nghe trực tiếp trong buổi**; phụ huynh hoặc gia sư ghi **bài trên giấy**. Chỉ gõ/dán chữ, **không âm thanh**. Bài ghi xong vào cùng hộp duyệt và được đếm đúng như bài nộp trong app (lần thứ mấy, "lần đầu", bài đầu vào/kiểm tra).
- **Ghi chú buổi học** (`/learners/<em>/notes`, link trên thẻ từng em): ngày, mục tiêu, điều thấy được, mức hỗ trợ, **tối đa 3 việc tiếp theo**, kỹ năng đã luyện trong buổi (mỗi kỹ năng thành một dòng "tiếp xúc" nguồn `lesson`), tick "Chia sẻ với bố mẹ". Chỉ gia sư viết; phụ huynh chỉ đọc ghi chú đã chia sẻ của con mình. Sửa = bản mới, bản cũ giữ.

### Ai được duyệt bài nào (D15), nói đơn giản

| Bài | Gia sư của em | Phụ huynh của em | Học sinh |
|---|---|---|---|
| Bài kiểm tra trong buổi (checkpoint) | Chấm | **Chỉ xem** ("Chờ thầy/cô duyệt") | Không thấy |
| Bài gia sư nghe/xem trực tiếp (ghi ngoài app, "trực tiếp") | Chấm | **Chỉ xem** | Không thấy |
| Mọi bài còn lại (luyện tập, bài đầu vào, bài tự làm, bài giấy ghi sau) | Chấm | Chấm | Không thấy |

Quy tắc nằm **trong cơ sở dữ liệu** (hàm `eng_review_role`), không chỉ ở màn hình: phụ huynh gọi thẳng API để chấm bài chỉ-gia-sư nhận 403 `tutor_only`; gia sư của em khác, gia sư hết hạn, học sinh đều bị từ chối. Điểm luôn hiện cho nhân viên dạng "3/4 · Đạt yêu cầu"; "không có cơ hội thể hiện" là câu riêng, **không bao giờ là 0**.

### Đã làm

| Việc | Ở đâu |
|---|---|
| Bảng mới (schema `english`, chỉ thêm): `observations` (một người chấm một kỹ năng của một bài: 0–4 **hoặc** không có cơ hội), `validation_decisions` (quyết định: AGREE, hoặc MODIFY có `supersedes_id` + lý do; quyết định hiện hành = bản không bị thay thế, có chỉ mục duy nhất để chuỗi không rẽ nhánh), `lesson_notes`. Mỗi bảng gắn `eng_forbid_mutation` + chặn truncate, SELECT chỉ cho nhân viên đúng phạm vi (RLS), học sinh 0 dòng | `db/migrations/0010_review.sql` |
| Hàm ghi (security definer, `search_path=''`, **chỉ service_role chạy được**, kiểm lại người ghi trong SQL): `eng_record_review(s)`, `eng_modify_decision`, `eng_record_observed_support`, `eng_record_offline_attempt`, `eng_write_lesson_note`; hàm đọc `eng_review_inbox`, `eng_review_episode` (cho `authenticated`, theo `auth.uid()`) | `0010` |
| **Dùng lại luật đếm của S4**: tách `eng_attempt_slot` và `eng_record_attempt_effects` ra khỏi `eng_submit_attempt`; bài ghi ngoài app đi qua đúng hai hàm này. Hành vi S4 không đổi (toàn bộ test S4 giữ nguyên và xanh) | `0010` |
| `eng_purge_learner` viết lại từ bản `0009`, **chỉ thêm** lệnh xóa (quyết định → quan sát → ghi chú, con trước cha sau). Test so từng dòng: mọi dòng của bản `0009` còn nguyên, đúng thứ tự; test xóa thật chứng minh biên lai đếm đủ | `tests/unit/migration0010.test.ts`, `tests/db/review.test.ts` |
| 7 route: `GET /api/review/inbox`, `GET /api/review/episodes/:id`, `POST /api/review/episodes/:id/decisions`, `POST /api/review/decisions/:id/modify`, `POST /api/review/attempts/:id/support`, `POST /api/learners/:id/offline-attempts`, `GET|POST /api/learners/:id/lesson-notes`. Chưa đăng nhập 401; ngoài phạm vi 404; học sinh 403/404; body sai 400; trùng id khác nội dung 409; bài chỉ-gia-sư với phụ huynh 403 `tutor_only`. Mọi POST có `client_id` nên gửi lại không tạo dòng mới | `lib/review/`, `app/api/review/`, `app/api/learners/[id]/` |
| Trang: hộp duyệt, trang duyệt, ghi ngoài app, ghi chú buổi học, nút trang chủ. Mọi chữ qua `lib/copy/vi.ts` (khối `reviewPage`, `offlineForm`, `notesPage`, nhãn nguồn bài/gợi ý/hỗ trợ). Mã kỹ năng/bước chỉ nằm trong khối "Thông tin kỹ thuật" gập | `app/review/`, `app/learners/[id]/notes/`, `components/review/` |
| Dữ liệu thử: `seed-dev` giao cho An chủ đề **A-W4-PLANETS** và để An nộp sẵn bước 7 (viết, luyện tập) → hộp duyệt của gia sư An có 1 bài ngay trên preview | `scripts/lib/seed.ts` (`seedDevReviewWork`) |

### Đối chiếu với plan — chỗ khác và vì sao

| Plan nói | Đã làm | Lý do |
|---|---|---|
| Seed hộp duyệt: "nộp sẵn một bài A-W1 của An" | Giao thêm **A-W4-PLANETS** cho An và nộp bước 7 | Test S2/S4 (đếm bài giao, và spec học sinh nộp bước 3, 6 của A-W1) sẽ vỡ nếu seed A-W1 đổi; cách này không đụng gì của S2/S4 |
| Bài ghi ngoài app chỉ `tutor_live` / `manual_import` | Thêm giá trị khai báo gợi ý **`unknown`** ("không rõ") cho bài giấy ghi sau | Phụ huynh ghi bài giấy thường không biết em đã dùng gợi ý gì; ép chọn "không dùng" là ghi sai bằng chứng. Vẫn là một dòng hỗ trợ riêng, không đổi điểm |
| Học sinh không thấy gì mới | Học sinh thấy bài ghi ngoài app chỉ như một dòng trạng thái trung tính ("đã làm cùng thầy/cô hoặc trên giấy, đã ghi lại rồi"; số lần và giờ), bước một-lần chuyển sang "Đã xong". Gọi thẳng REST, học sinh **không đọc được** dòng `attempts`/`artifact_versions` loại `tutor_live`/`manual_import` (chữ, người ghi, gợi ý) | Cùng luật đếm với bài nộp trong app (đúng tinh thần S4); không có điểm/nội dung/ghi chú nào đi kèm |
| Hàm `eng_record_review(…)` 1 kỹ năng | Thêm `eng_record_reviews` (cả bài trong **một** transaction) | Lưu 2 kỹ năng không được dở dang (có kỹ năng chấm, có kỹ năng không) |
| Kỹ năng nào cũng chấm được | Kỹ năng mà **mọi tiêu chí đều cần quan sát trực tiếp** chỉ chấm được khi bài là "nghe/xem trực tiếp"; chỉ số tổng như `AGG-B-EXAM-MOCK` (không phải kỹ năng) bị khóa và có chữ giải thích | Giữ đúng hợp đồng đo: không chấm điều không quan sát được; chỉ số không phải kỹ năng |

### Cần phụ huynh xác nhận / đã biết

1. **Câu chữ mới** (`reviewPage`, `offlineForm`, `notesPage`, nhãn mức hỗ trợ "Hỗ trợ ít/vừa/nhiều") do builder đặt theo giọng UX guide — nhờ xem lại.
2. **Gia sư hết hạn** (`valid_to` đã qua) không chấm, không ghi bài, không viết ghi chú được, và hộp duyệt/trang duyệt trống với người đó; bản chấm cũ giữ nguyên. Có test.
3. **Rút lại một ghi chú đã chia sẻ:** gia sư lưu một bản mới không tick "Chia sẻ" → phụ huynh chỉ thấy bản hiện hành nên không còn thấy nữa; bản cũ vẫn nằm trong bảng (gia sư thấy được trong "Bản cũ"). Nếu muốn xóa hẳn nội dung đã lỡ chia sẻ thì cần quyết định riêng.
4. Chưa có trạng thái năng lực/đề xuất bậc (S7), chưa có góp ý gửi em và sửa bài (S6), chưa có điểm AI/hiệu chỉnh (S11+), chưa có báo cáo cho phụ huynh (S9), chưa có phòng nói (S10).

### Phụ huynh cần làm

1. **Áp 1 file SQL** (`npm run db:apply`, hoặc dán vào SQL Editor và bấm Run): `db/migrations/0010_review.sql`. (Chạy lại lần 2 không đổi gì.)
2. **Kiểm tra:** `select version from english.schema_migrations order by 1;` → thêm `0010`. `select count(*) from information_schema.tables where table_schema='english' and table_name in ('observations','validation_decisions','lesson_notes');` → **3**.
3. **Xem thử trên preview:** `npm run db:seed-dev`; đăng nhập gia sư của An (thử) → "Bài cần duyệt (1)" → mở bài → bấm mức cho 2 kỹ năng (thử cả "Bài này không có cơ hội thể hiện") → Lưu → "Đã duyệt". Bấm "Sửa quyết định", đổi mức, nhập lý do → mở "Lịch sử quyết định" thấy cả hai. Vào trang Giao bài của An → "Ghi bài làm ngoài app" ở bước 6 (chọn "nghe trực tiếp") → mở bài → đăng nhập phụ huynh: trang chỉ xem, không có nút chấm. Đăng nhập An (thử) hoặc Nguyên (thử): không có nút "Bài cần duyệt", gõ thẳng `/review` → "Không tìm thấy".
4. Dọn dữ liệu em THỬ khi cần: `english.eng_purge_learner` đã gồm các bảng của S5.

### Ghi chú cho S6, S7 và các lát sau

- **Seed cấu hình kế tiếp là `0013`** (`0011`, `0012` đã dùng cho B-W1…B-W4 ngày 14/10): `npm run gen:config -- --new` sẽ tự sinh số đó.
- S6 (góp ý, sửa bài): quyết định hiện hành của một (bài, kỹ năng) lấy qua `validation_decisions` không bị thay thế (view/hàm `eng_review_episode` đã làm). Góp ý gửi em là bảng/đường riêng — đừng đưa điểm 0–4 ra học sinh.
- S7 (trạng thái, đề xuất bậc): bằng chứng đủ điều kiện = `observations` + quyết định hiện hành + `episodes` (facet, `is_first_attempt`, `observed_directly`). Bảng `exposure_log` đã có nguồn `lesson` (ghi chú buổi học). Chưa có gì tính trạng thái; cột `blind` của `observations` đã ghi sẵn cho hiệu chỉnh D16.
- Bài ghi ngoài app có `provenance` = `tutor_live` | `manual_import` (đang hiển thị cho nhân viên); nếu S10 (phòng nói) thêm đường ghi chữ nói thì dùng chung `eng_record_attempt_effects`.

## Quyết định 16/10/2026 — sao lưu hằng tuần

Phụ huynh chọn chạy sao lưu **hằng tuần** (02:17 sáng Chủ nhật) thay vì hằng đêm. Hệ quả: nếu database hỏng, có thể mất tối đa ~7 ngày dữ liệu (thay vì ~1 ngày); artifact giữ 30 ngày ≈ 4 bản. Giảm thiểu: trước mỗi lần áp SQL mới hoặc thay đổi lớn, bấm chạy tay *Weekly backup*. Có thể đổi lại hằng đêm bất cứ lúc nào (1 dòng `cron` trong `.github/workflows/backup.yml`). Ping giữ project không ngủ (*Keepalive*) vẫn chạy hằng ngày — khác việc sao lưu.

## S1b — Tạo gia đình THẬT (16/10/2026)

**Trạng thái:** code + test xong (không có migration mới); đã sửa theo review Opus (mật khẩu riêng từng người, kiểm tra trước khi tạo tài khoản, chạy lại không đảo ngược thay đổi sau này, trang **Đổi mật khẩu**). **Chờ phụ huynh** bấm chạy workflow và đặt biến trên Vercel.

### Làm gì

Một workflow bấm tay **"Create real family"** (GitHub → Actions) tạo trong schema `english`: 1 phụ huynh, em **An** (Track A, bộ A-v1), em **Nguyên** (Track B, bộ B-v1), gia sư của An, gia sư của Nguyên, quan hệ còn hiệu lực, 1 bản đồng ý dữ liệu cho mỗi em (phiên bản `pilot-2026-10`). **Không giao bài tự động** — phụ huynh giao từng tuần ở trang "Giao bài". Chạy lại lần 2 không đổi gì. Không in mật khẩu.

Quy tắc an toàn:

- **Tài khoản đã có thì dùng lại** (tìm theo email, không phân biệt hoa/thường). Launcher đã có tài khoản của phụ huynh và 2 em → gõ đúng email đăng nhập Launcher thì **một tài khoản dùng cho cả hai app**; không đổi mật khẩu, không sửa gì của tài khoản đó.
- Email chưa có tài khoản → tạo mới, **mỗi người một mật khẩu tạm riêng** (mỗi người một secret, xem dưới). Dùng chung một mật khẩu thì gia sư này đăng nhập được vào tài khoản gia sư kia — nên công cụ **từ chối** nếu hai secret giống nhau.
- **Mọi kiểm tra chạy trước khi tạo tài khoản đầu tiên** (chỉ đọc, không ghi gì): mật khẩu hợp lệ; database đã áp đủ migration và bộ A-v1/B-v1 đã công bố; không ai thuộc gia đình khác (kể cả gia đình THỬ); **email gõ vào khớp với người đã có chỗ** (nếu chỗ đó đã có người mà gõ email khác — kể cả email chưa có tài khoản — thì dừng, chưa tạo gì; đổi gia sư làm riêng). Chỗ gia sư của một em tính là **đã có người khi có BẤT KỲ dòng quan hệ gia sư nào** (đang phụ trách, đã kết thúc, hoặc ngày kết thúc ở tương lai) — gõ email gia sư khác thì dừng, không tạo tài khoản hay hồ sơ gia sư nào; hồ sơ em đã có nhưng chưa gắn tài khoản học sinh → dừng.
- **Chạy lại không đảo ngược thay đổi sau này:** bộ kỹ năng chỉ gán cho em chưa có bộ nào; quan hệ gia sư chỉ tạo khi em chưa có dòng gia sư nào (kể cả đã kết thúc). Nếu đã có lịch sử, công cụ giữ nguyên và ghi "không đổi (đã có lịch sử)".
- Nếu lỗi xảy ra **sau khi đã tạo tài khoản đăng nhập**, kết quả ghi rõ "CẢNH BÁO: đã tạo N tài khoản …"; các tài khoản đó vẫn còn, chạy lại sẽ dùng lại (không tạo trùng). Database của app (schema `english`) không bị ghi nửa chừng.
- Nếu bên Supabase có trigger trên `auth.users` ghi vào schema `public` (ví dụ Launcher tạo hồ sơ cho mỗi tài khoản mới), kết quả có dòng "Lưu ý: Launcher có thể tự tạo hồ sơ cho tài khoản mới". Công cụ **không** đụng vào `public`.
- Tên hiển thị của em cố định "An" / "Nguyên" (chỉ hai tên này mới được gửi cho AI sau này).

### Phụ huynh cần làm

1. **GitHub → Settings → Secrets and variables → Actions:** có sẵn `DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, biến `NEXT_PUBLIC_SUPABASE_URL`. Thêm **mật khẩu tạm riêng cho từng người phải tạo mới** (mỗi cái ≥ 12 ký tự, **đôi một khác nhau**): `NEW_PASSWORD_PARENT`, `NEW_PASSWORD_AN`, `NEW_PASSWORD_NGUYEN`, `NEW_PASSWORD_TUTOR_AN`, `NEW_PASSWORD_TUTOR_NGUYEN`. Chỉ cần secret của người **chưa có tài khoản** (thường là 2 gia sư: `NEW_PASSWORD_TUTOR_AN`, `NEW_PASSWORD_TUTOR_NGUYEN`). Không cần secret cho người đã có tài khoản Launcher.
2. Đã áp `0001`–`0012` trên Supabase (xem các mục trên). Nên bấm chạy tay *Weekly backup* trước (thay đổi dữ liệu thật đầu tiên).
3. **Actions → "Create real family" → Run workflow**, điền: `confirm` = `CREATE`; email đăng nhập (Launcher) của phụ huynh, An, Nguyên; email + tên hiển thị (vd "Cô Lan") của gia sư An và gia sư Nguyên. 5 email phải khác nhau.
4. Mở trang kết quả (Summary): mỗi người có một dòng cho biết **tài khoản tạo mới ở lần chạy này** (kèm tên secret là mật khẩu tạm của người đó), **tạo ở lần chạy trước bởi công cụ này** (lần trước lỗi giữa chừng; dùng mật khẩu tạm của lần đó), hoặc **đã có sẵn (dùng chung Launcher)**. Lưu ý: Summary hiện đủ 5 địa chỉ email (repo riêng tư nên chỉ người có quyền vào repo thấy).
5. **Gia sư lấy mật khẩu thế nào:** Supabase không gửi được email cho địa chỉ bất kỳ, nên phụ huynh **tự đưa** mật khẩu tạm (giá trị secret của đúng người đó) cho từng gia sư — nên qua kênh riêng, không gửi nhóm. Đăng nhập xong, mỗi người bấm **Đổi mật khẩu** (đầu trang, mọi vai trò) và đặt mật khẩu của riêng mình (≥ 12 ký tự, nhập 2 lần). Sau đó có thể xóa các secret `NEW_PASSWORD_*`.
6. **Vercel → Settings → Environment Variables:** `ALLOW_REAL_LEARNERS=true` chỉ cho **Production** (Preview giữ `false`), rồi **Redeploy** Production. Không đặt `true` cho Preview.
7. Đăng nhập bằng tài khoản phụ huynh trên Production: thấy An và Nguyên; vào **Giao bài** để giao tuần đầu (baseline). Dữ liệu thử vẫn nằm riêng trong "Gia đình thử" và không lẫn.

### Kiểm tra sau khi chạy (SQL Editor)

```sql
select alias, track_id, is_test from english.learners order by alias;   -- An A false · Nguyên B false · (An (thử), Nguyên (thử) true)
select r.relation, m.display_name, l.alias from english.relationships r
  join english.members m on m.id = r.member_id join english.learners l on l.id = r.learner_id
  where l.is_test = false order by l.alias, r.relation;                  -- 4 dòng
```

### Trang "Đổi mật khẩu"

`/account/password`, có liên kết **Đổi mật khẩu** ở đầu mọi trang (phụ huynh, gia sư, học sinh). Chỉ đổi mật khẩu của phiên đang đăng nhập (không hỏi mật khẩu cũ — phiên đang mở là bằng chứng), nhập mật khẩu mới 2 lần, ≥ 12 ký tự. Chạy ngay trên trình duyệt với phiên của chính người đó (khóa công khai + cookie phiên; không dùng service role, mật khẩu không đi qua máy chủ của app). **Mật khẩu này dùng chung cho Study Launcher** (cùng một tài khoản) — trang nói rõ điều này khi đổi. Form gửi bằng POST và ô nhập không có thuộc tính `name`, nên nếu bấm gửi trước khi trang tải xong thì mật khẩu cũng không lên thanh địa chỉ. Nếu Supabase đòi xác thực lại vì lý do an toàn, trang bảo đăng xuất, đăng nhập lại rồi đổi.

### Ghi chú

- Cần quyết định #13 (văn bản thông báo đồng ý) trước khi bật AI; hiện chỉ ghi phiên bản.
- Ngoài phạm vi: email mời / quên mật khẩu, giao diện quản trị.

## S5b — Bài của gia sư: quyết định của phụ huynh (16–17/10/2026)

Kế hoạch: `docs/plans/s5b1-tutor-work.md` · mockup: canvas "Màn gia sư — S5b (mockup)".

| # | Quyết định | Ngày |
|---|---|---|
| 1 | Mức **b**: insight theo nhãn ngữ pháp/từ vựng; thư viện nguồn + gợi ý để S5b-2 | 16/10 |
| 2 | Cả gia sư và phụ huynh nhập; gắn nhãn câu sai: **gia sư trước, phụ huynh dự phòng** | 17/10 |
| 3 | Làm S5b trước S6; S5b-1 gồm luôn đăng nhập bằng tên ngắn | 17/10 |
| 4 | Gia sư dùng **máy tính**; **một thiết kế chung** cho gia sư của An và Nguyên (khác nhau chỉ bộ nhãn) | 17/10 |
| 5 | Đề PDF: gia sư tải lên, em tải về. Bài link: em gửi **ảnh trang kết quả** (+2 câu: lần đầu? có Hint?), không phải gõ số câu sai | 17/10 |
| 6 | **Chưa** dùng AI đọc ảnh kết quả (bổ sung sau nếu cần) | 17/10 |
| 7 | File tải lên (ảnh, PDF) **chưa** cần sao lưu | 17/10 |
| 8 | Tên đăng nhập: `an`, `nguyen`, `giasu-an`, `giasu-nguyen` → email `haley.truong89+…@gmail.com` (gia sư đánh số `…1`) | 17/10 |

Giả định chờ phụ huynh xác nhận khi duyệt PR: 2 ô nhận xét (lời nhắn cho em / ghi chú cho phụ huynh), câu bỏ trống =
sai, bài làm trong buổi chỉ gia sư lưu, gắn nhãn khi chấm bài viết, ghi kết quả kiểm tra lại trong "Ghi buổi học".
Thêm (17/10, sau review): ghi buổi học mới **luôn chia sẻ** cho phụ huynh; kiểm tra lại "ổn" đổi nhãn "Lặp lại" thành "Ổn" cho các dấu có ngày **trước** lần kiểm tra; `support_level` của ghi chú buổi học được để trống; đăng nhập tên ngắn có chênh lệch thời gian rất nhỏ giữa "tên có tồn tại" và "tên lạ" (cùng một câu báo lỗi, chấp nhận ở quy mô gia đình).

**Mật khẩu của các em phải mạnh** (dài, không phải ngày sinh/tên): tên đăng nhập ngắn dễ đoán nên mật khẩu là lớp bảo vệ chính.

## S5b-1 PR A — Tên đăng nhập ngắn, ghi kết quả bài, ghi buổi học, điểm cần chú ý (17/10/2026)

Nhánh `feature/s5b1a-login-results` — đã review Opus và sửa, CI xanh (gồm E2E), PR chờ phụ huynh duyệt. Kế hoạch: `docs/plans/s5b1-tutor-work.md` (bước 1–4). Phần **giao bài link/PDF, em gửi ảnh kết quả, kho file** là PR B (migration `0016`), chưa làm ở đây.

### Gia sư và phụ huynh làm được gì bây giờ

- **Đăng nhập bằng tên ngắn:** `an`, `nguyen`, `giasu-an`, `giasu-nguyen` (hoặc vẫn gõ email như cũ). Ô duy nhất tên "Tên đăng nhập hoặc email". Tên lạ và mật khẩu sai báo **cùng một câu lỗi**. Email không bao giờ gửi xuống trình duyệt.
- **Trang chủ = "Hôm nay"** (gia sư và phụ huynh): hai việc chính (**Ghi buổi học**, **Ghi kết quả bài**), mục **Cần chú ý** (điểm lặp lại ≥ 2 nguồn, câu sai chờ gắn nhãn, nhãn đến hạn kiểm tra lại), buổi học gần nhất, bài gần nhất. Câu "chờ gắn nhãn" **do chính phụ huynh ghi** hiện ngay cho phụ huynh; câu **do gia sư ghi** chỉ hiện cho phụ huynh **sau 2 ngày** (gia sư gắn trước, phụ huynh dự phòng); việc lọc này làm ở máy chủ.
- **Ghi kết quả bài** (`/learners/<em>/results/new`): *Đề có khung* — bấm các câu sai trên lưới (điểm từng phần, điểm tổng, thang của đề, "Sai theo nhãn"); *Nhập nhanh* — tên bài, tổng số câu, số đúng, số các câu sai, nhãn cho từng câu sai (để trống được → vào "Chờ gắn nhãn"); *Bài kiểm tra | Bài luyện* (mặc định Bài luyện), lần đầu/làm lại, có Hint không, ở nhà/trong buổi (**trong buổi chỉ gia sư**, phụ huynh không thấy lựa chọn này và database cũng chặn). Ô "+ nhãn khác" tạo nhãn riêng của gia đình. Mục **Chờ gắn nhãn** nằm ngay dưới. Sau khi lưu, form khóa lại tới khi bấm "Ghi bài khác" (tránh ghi trùng).
- **Ghi buổi học** (`/learners/<em>/notes/new`): ngày, hôm nay học, ≤ 3 nhãn cần củng cố (chip + tìm + thêm), lời nhắn cho em (≤ 500 ký tự), ghi chú cho phụ huynh (≤ 1000, em không thấy), khung "Đến hạn kiểm tra lại" (đã hỏi · ổn / còn sai / chưa hỏi). "Còn sai" đưa nhãn trở lại danh sách cần chú ý. Gia sư **hoặc** phụ huynh ghi được; luôn chia sẻ cho phụ huynh.
- **Điểm cần chú ý** (`/learners/<em>/weak`): bảng nhãn × nguồn (Bài kiểm tra / Buổi học / Bài viết / Bài luyện) + trạng thái Lặp lại / Theo dõi / Ổn; chọn 4 tuần / 8 tuần / từ đầu; bấm tên nhãn xem dòng thời gian và hạn kiểm tra lại. Hạn kiểm tra lại = lần gần nhất + số ngày cài đặt (*S5c: nay là cài đặt riêng "Hỏi lại điểm yếu", `tutorwork_settings.recheck_days` = 14, không còn đọc từ chính sách đánh giá*), **đọc từ database, không viết cứng**.
- **Nhãn cho bài viết** ngay trên màn duyệt bài (chỉ bài Viết / Sửa bài; tối đa 3 nhãn, đã lưu thì không bỏ được).
- Trang "Ghi chú buổi học" cũ vẫn dùng được; ghi chú viết bằng mẫu mới hiện thêm Củng cố / Lời nhắn / Ghi chú cho phụ huynh và không có nút "Sửa" (bản mới sửa bằng cách ghi buổi mới).

### Luật đo lường (ép trong database, có test)

- Kết quả bài chỉ là **tín hiệu**: không ghi vào `observations` / `validation_decisions`, không đổi bậc kỹ năng.
- **Chỉ lần làm đầu** vào "Điểm cần chú ý"; làm lại lưu `retry` (không tính). Bài bị thay thế không tính. Có Hint vẫn tính, kèm dấu "có gợi ý".
- Học sinh **không đọc được** bảng nào mới (RLS; test cho thấy 0 dòng) và không có màn mới nào cho học sinh trong PR này.
- Không lưu chữ của đề thi: khung đề chỉ có số câu → phần → nhãn.

### Đã làm (4 commit, mỗi bước plan một commit)

1. Đăng nhập tên ngắn: `0013_login_names.sql`, form đăng nhập, mở rộng "Create real family" (ô nhập tên ngắn tùy chọn, mặc định `an`/`nguyen`/`giasu-an`/`giasu-nguyen`; chạy lại an toàn).
2. `0014_tutor_work.sql` + `0015_seed_tags.sql`: nhãn lỗi (10 nhãn cho mỗi track), khung đề, kết quả, dấu nhãn, kiểm tra lại, mở rộng `lesson_notes`, các hàm ghi/đọc, mở rộng hàm xóa dữ liệu một em; 49 test database.
3. Nhập khung đề: `npm run db:import-frame`, workflow **Import test frame**, khung **Destination C1&C2 Progress Test U1–12** (60 câu, 7 phần, thang 54–60 / 45–53 / 36–44 / 0–35).
4. Màn hình (bước này): Hôm nay, Ghi kết quả bài, Chờ gắn nhãn, Ghi buổi học, Điểm cần chú ý, nhãn cho bài viết; API tương ứng (`/api/learners/<em>/results`, `/session-notes`, `/tags`, `/api/results/<id>/tags`, `/api/review/episodes/<id>/tags`); chữ giao diện trong `lib/copy/vi.ts`; 48 test đơn vị mới + 2 test database + 8 kịch bản e2e (`tests/e2e/tutorWork.spec.ts`).

### Phụ huynh cần làm (SQL cần áp, đúng thứ tự)

1. GitHub → Actions → **Apply database migrations** (gõ APPLY): áp `0013_login_names.sql`, `0014_tutor_work.sql`, `0015_seed_tags.sql` (cùng lúc với 0001–0012 nếu chưa áp). Hoặc dán từng file vào SQL Editor theo thứ tự 0013 → 0014 → 0015. Chỉ **thêm** bảng/cột/hàm, không sửa dữ liệu cũ.
2. **Tên đăng nhập ngắn cho gia đình THẬT:** chạy lại workflow **Create real family** (gõ CREATE) với các email đã dùng — tài khoản đã có được dùng lại, chỉ thêm tên ngắn. Muốn tên khác thì điền vào các ô tên đăng nhập. Gia đình **thử** (preview): chạy lại workflow seed gia đình thử, tên là `thu-an`, `thu-nguyen`, `thu-giasu-an`, `thu-giasu-nguyen`, `thu-phuhuynh`.
3. **Nhập khung đề Destination:** Actions → **Import test frame** (gõ IMPORT), chọn `family = test` để thử trước, rồi `real`. Chạy lại không đổi gì.

### Cách thử trên preview (gia đình thử)

1. Đăng nhập `thu-giasu-nguyen` (mật khẩu seed). Trang chủ là **Hôm nay · …**; thẻ Nguyên (thử) có hai nút lớn.
2. **Ghi kết quả bài** → thấy lưới 60 câu: bấm vài câu, điểm/thang đổi ngay → **Lưu kết quả**. Bấm **Nhập nhanh**: tên bài, 10 câu, đúng 8, sai "4, 7", chọn nhãn cho câu 4, để trống câu 7 → lưu → câu 7 xuất hiện ở **Chờ gắn nhãn**, chọn nhãn và lưu.
3. **Ghi buổi học**: chọn 1–3 nhãn, viết lời nhắn và ghi chú → lưu. Đăng nhập `thu-phuhuynh`, mở **Ghi chú buổi học** của Nguyên: thấy cả hai ô.
4. **Điểm cần chú ý**: bảng có các nhãn vừa ghi; bấm tên nhãn xem dòng thời gian. Một nhãn sai ở ≥ 2 nguồn → "Lặp lại".
5. Thử là học sinh (`thu-nguyen`): không có trang nào ở trên (404), và không thấy điểm/nhãn nào.
6. Là phụ huynh: ô "Trong buổi học" không xuất hiện ở Ghi kết quả bài.

### Đối chiếu với plan — chỗ khác và vì sao (cần Opus/phụ huynh xem)

- **Chưa có thẻ "Giao bài" và danh sách "Bài luyện đang mở"** trên Hôm nay, và **chưa có "Bài nào"** (chọn bài đã giao) / ảnh em gửi bên cạnh "Nhập nhanh": thuộc PR B. Hiện chỉ có "Bài trên giấy / bài link (ghi tay)".
- **Nguồn của dấu nhãn:** đề có khung → luôn `test` (Bài kiểm tra); nhập nhanh → gia sư/phụ huynh chọn *Bài kiểm tra | Bài luyện* (mặc định Bài luyện), lưu ở cột mới `results.source` (có ràng buộc: bài có khung chỉ được là `test`).
- `lesson_notes.support_level` được nới "không bắt buộc" (ghi buổi học mới không có ô này); hàm cũ vẫn truyền giá trị, ràng buộc giá trị hợp lệ giữ nguyên.
- Ghi buổi học (mới) **luôn chia sẻ** với phụ huynh vì có ô "ghi chú cho phụ huynh".
- Quy tắc "phụ huynh chỉ thấy câu chờ gắn nhãn của **gia sư** sau 2 ngày" là **quy tắc giao diện/máy chủ**, không phải database (plan ghi vậy): phụ huynh vẫn gắn được nhãn nếu gọi trực tiếp API. Câu phụ huynh tự ghi thì thấy ngay.
- Hàm ghi thêm cột `marked_on` (ngày của sự việc) và `title`/`assignment_id` ở bảng kết quả so với bản phác trong plan, để "đến hạn kiểm tra lại" tính theo ngày thật.
- Nhãn riêng của gia đình có key `x-<tên rút gọn>-<5 ký tự ngẫu nhiên>` (máy chủ tạo phần đầu, database thêm đuôi ngẫu nhiên) nên không bao giờ đụng nhãn có sẵn hay nhãn của gia đình khác.
- Số migration kế tiếp cho nội dung cấu hình mới (`npm run gen:config -- --new`) giờ là **0016** *(lỗi thời: sau S5c là 0018, vì 0017 là migration S5c)*.
- Trong môi trường này không có Docker/Supabase nên **chưa chạy được e2e và chưa mở trang thật**; đã có `next build` xanh, test database và test render. E2E chạy trong CI.

### Ghi chú cho PR B và các lát sau

- PR B (`feature/s5b1b-practice-files`): `0016` (bucket `english-work`, `files`, `assignments`, `submissions`), màn Giao bài, màn Bài luyện của em, ảnh kết quả bên cạnh "Nhập nhanh", thẻ Giao bài + danh sách bài đang mở trên Hôm nay.
- S7 (trạng thái, đề xuất bậc) **không được đọc** `results` / `tag_marks` / `recheck_events` làm bằng chứng.

### Sửa theo review Opus của PR A (17/10/2026)

Vì `0013`–`0015` chưa áp lên database thật nên sửa **ngay trong file** (không thêm migration mới). Đổi so với plan:

- **Nhãn riêng (MAJOR):** key = `x-<tên rút gọn>-<5 ký tự ngẫu nhiên>`, **duy nhất toàn hệ thống** (`unique(track_id, key)`). Plan viết "key sinh từ tên" và chỉ unique theo gia đình — đổi vì key trùng giữa 2 gia đình làm lộ nhãn của gia đình khác qua lỗi 409. Chống tạo trùng **trong một gia đình** bằng chỉ mục riêng trên tên đã chuẩn hóa (chỉ cho nhãn còn dùng; nhãn đã ngưng dùng + tên giống = nhãn mới). Tạo cùng tên lần hai trong gia đình trả lại nhãn đang có, không tạo thêm.
- **Thay thế một kết quả (`supersedes_id`) (MAJOR):** chỉ **chính người đã ghi**, cùng em, mới thay được; kết quả "trong buổi" còn cần gia sư đang có quan hệ với em. Phụ huynh không thay được kết quả lớp của gia sư; thành viên khác cũng không.
- **Lần đầu trùng (MAJOR):** với đề có khung, một em chỉ có **một** kết quả "lần đầu" còn hiệu lực cho mỗi họ khung (mọi phiên bản khung), trừ khi bản mới thay bản cũ. Trả 409 với câu "Bài này đã được ghi lần đầu — chọn “Làm lại” hoặc sửa bản đã ghi".
- **Hạn kiểm tra lại (MAJOR):** `last_recheck` và danh sách nhãn bỏ qua các lần kiểm tra thuộc **ghi chú đã bị thay**; kiểm tra lại được tính theo **ngày của buổi học** (`session_date`), và một ghi chú không được vừa đánh "cần củng cố" vừa "ổn" cho cùng một nhãn.
- **Cột mới `results.source`** (`test` / `practice`) cho Nhập nhanh, xem trên.
- **Gắn nhãn cho bài viết trong buổi / bài kiểm tra trực tiếp** (`eng_tag_episode`): chỉ gia sư (D15).
- **Ghi chú cũ (v1) không thay được ghi chú mới (v2)** — chặn cả ở máy chủ lẫn trong database. Vì `eng_write_lesson_note` (v1) được tạo lại trong `0014` (thêm đúng một kiểm tra), không sửa `0010`; có test so từng dòng như hàm xóa dữ liệu.
- **Xóa dữ liệu một em** nay cũng xóa dòng tên đăng nhập của em đó (`login_names`), và biên nhận ghi số dòng.
- `eng_valid_item_list` chỉ còn quyền cho `service_role` (đã thu lại của `authenticated`).
- `npm run db:seed-dev`: nếu tên `thu-*` đang gắn với tài khoản khác thì **cảnh báo và bỏ qua tên đó** (các phần khác vẫn tạo), không làm hỏng cả lần seed. Gia đình THẬT vẫn dừng hẳn như trước.
- Giao diện: "Chờ gắn nhãn" lưu từng phần và tự tải lại; "Bài gần nhất" không lấy bài đã bị thay; thẻ Hôm nay không hiện một nhãn hai lần (lặp lại ưu tiên hơn đến hạn); chữ thay thế khi nhãn lạ lấy từ `fallbackLabels`.
- Không chạy được e2e ở đây (không Docker/Supabase); `tests/e2e/tutorWork.spec.ts` chỉ được liệt kê (`--list`), CI sẽ chạy.

## S5b-1 PR B — Giao bài link/PDF, em gửi ảnh kết quả, kho file riêng tư (17/10/2026)

Nhánh `feature/s5b1b-practice-files` (xuất phát từ PR A `feature/s5b1a-login-results`, nên **PR A phải được duyệt/áp trước**). Kế hoạch: `docs/plans/s5b1-tutor-work.md` (bước 6–8). **Chưa có review Opus**, chưa push, chưa mở PR; chưa áp lên database thật.

### Gia sư, phụ huynh và các em làm được gì bây giờ

- **Giao bài luyện** (`/learners/<em>/assign`, nút thứ ba trên **Hôm nay**): chọn **Link** (dán link; app tự nhận nguồn *test-english*, *NotebookLM*, *Gemini*, còn lại *Link khác*; chỉ nhận `https`) hoặc **Đề PDF** (tải lên, có thể kèm đáp án chỉ gia sư/phụ huynh thấy). Có tên bài, tối đa 3 nhãn luyện, hạn nộp, khung đề (không bắt buộc). Bảng **Bài luyện đã giao**: trạng thái *Chưa làm / Em đã gửi / Đã ghi kết quả / Đã rút*, mở link/PDF/đáp án, **Ghi kết quả** (đổi thành **Sửa kết quả** khi bài đã có kết quả), **Nộp thay** (gia sư/phụ huynh gửi ảnh thay em, ghi rõ ai nộp), **Rút bài**.
- **Bài luyện** của em (`/practice`, mục thứ hai trên thanh trên cùng, cạnh "Việc tiếp theo"): **Mở bài** (link, tab mới) hoặc **Tải đề về** (PDF, qua app). Làm xong thì gửi **ảnh trang kết quả**: chụp màn hình rồi **Ctrl + V** vào khung, hoặc **Chọn ảnh từ máy**; link bài đã làm (không bắt buộc); hai cái bấm: *lần đầu?* và *có bấm Hint không?*. Bài PDF: chụp ảnh bài làm trên giấy hoặc chọn file (tối đa 6) — bài PDF chỉ hỏi *lần đầu?*, **không hỏi Hint**. Ảnh được **thu nhỏ trên máy** còn tối đa 1600 px trước khi gửi. Còn có cột **Việc cần ôn** (các nhãn gia sư đã chọn ở buổi học gần nhất) và **Lời nhắn** của gia sư. **Em không thấy điểm, số câu sai, tên nhãn nào ngoài "Việc cần ôn", cũng không thấy đáp án.** Gia sư đã xem thì em không gửi lại được nữa.
- **Ghi kết quả bài**: ô **Bài đã giao** (hoặc bấm *Ghi kết quả* từ bảng / từ dòng *Em đã gửi* trên Hôm nay). **Ảnh em gửi hiện ngay bên cạnh** form (kèm "xem to"), cùng hai ý em tự khai; gia sư/phụ huynh **tự đọc ảnh** rồi gõ điểm, câu sai, nhãn. **Không có AI đọc ảnh.** Tên bài, lần đầu/làm lại, Hint, khung đề được điền sẵn từ bài đã giao (sửa được). Kết quả lưu kèm bài đã giao nên bảng chuyển sang *Đã ghi kết quả*. **Một bài giao chỉ có một kết quả “lần đầu”**: bấm vào bài đã có kết quả thì form mở ở chế độ **Sửa kết quả** (điền sẵn số cũ; bản mới thay bản cũ, bản cũ vẫn nằm trong lịch sử nhưng không tính); muốn ghi thêm một lần làm lại thì bấm “Ghi thêm một lần làm lại (không thay bản cũ)”. Chỉ người đã ghi kết quả mới sửa được. Bài đã rút thì không ghi kết quả được.
- **Hôm nay**: nút **Giao bài luyện**, mục **Bài luyện đang mở** (chưa làm / em đã gửi) và hàng cần chú ý **Em đã gửi · cần ghi kết quả**.
- Một thiết kế chung cho gia sư của An và Nguyên (không có `if (track === …)`; chỉ bộ nhãn khác nhau). Gắn nhãn: gia sư trước, phụ huynh dự phòng (như PR A).

### Kho file (Supabase Storage) — chính xác cái gì được tạo

`0016_practice_files.sql` tạo **đúng một thứ** trong Storage:

| Thứ được tạo | Giá trị |
|---|---|
| Bucket | `english-work` — **riêng tư** (không public) |
| Giới hạn | 15 MB mỗi file; chỉ `application/pdf`, `image/png`, `image/jpeg`, `image/webp` |
| Policy trên `storage.objects` | **Không có policy nào**: không tài khoản nào (kể cả đã đăng nhập) đọc/ghi thẳng được |
| Bucket/đối tượng khác | Không đụng; không đụng schema `public` |

Cách hoạt động: máy chủ kiểm quyền ở phía `english` trước, rồi mới dùng service role (**chỉ ở máy chủ**) để cấp (a) link **tải lên** dùng một lần cho đúng một đường dẫn do máy chủ tự dựng `{family}/{em|shared}/{uuid}.{đuôi}` (trình duyệt gửi file thẳng lên, không qua máy chủ app), (b) link **tải xuống sống 300 giây** (mỗi lần xem là một link mới). Khi đăng ký bài, máy chủ **hỏi lại Storage** loại file và kích cỡ thật, lệch thì từ chối. Nếu lúc áp migration mà Storage chưa sẵn (hoặc môi trường chỉ có Postgres trơn) thì bước tạo bucket được bỏ qua, và **app tự tạo bucket** ở lần dùng đầu — cùng cấu hình trên.

**Kiểm tra tay trên Supabase (quan trọng vì dự án này dùng chung với Study Launcher):**

1. Storage → bucket `english-work` phải ghi **Private**.
2. Storage → Policies: **không có policy nào trên `storage.objects` thiếu điều kiện bucket** (kể cả mục “Other policies”). Lý do: các policy được *cộng* với nhau; chỉ cần một policy kiểu “người đã đăng nhập được đọc mọi file” mà không nhắc tới `bucket_id` là đủ để người đó đọc cả `english-work` bằng token của họ. Migration `0016` **chỉ cảnh báo** (không tự sửa) nếu thấy policy như vậy; `npm run doctor` (hoặc Actions → **Setup doctor**) có hai dòng ✓/✗: “Không có policy nào trên storage.objects thiếu điều kiện bucket” và “Bucket english-work tồn tại và riêng tư”. Nếu có ✗: đừng tự xóa policy của Launcher — nhờ dev thêm điều kiện `bucket_id = '…'` cho policy đó.

### File tải lên KHÔNG nằm trong bản sao lưu

Bản sao lưu hằng tuần (`pg_dump`) chỉ chứa **bảng**, không chứa file trong Storage (quyết định của phụ huynh 17/10: chưa cần). Hệ quả: nếu Storage hỏng/xóa nhầm thì **mất ảnh/PDF đã tải lên**, nhưng **kết quả đã ghi (số liệu, nhãn) vẫn còn** vì đó là bảng. PDF đề nên giữ bản gốc ở máy gia sư.

**Xóa dữ liệu một em — có một bước làm tay:** hàm `english.eng_purge_learner` nay cũng xóa các dòng bài giao/bài nộp/file/vé tải lên của em (chỉ thêm dòng xóa, có test so từng dòng với bản 0014). **File thật trong Storage nằm ngoài database**, nên **sau khi xóa dữ liệu một em, phải xóa thư mục `{family}/{learner}` trong Storage** (Supabase → Storage → `english-work` → thư mục của gia đình → thư mục của em → chọn tất cả → Delete), hoặc chạy helper `deleteLearnerFolder` (`lib/storage/purge.ts`, có test). *(Cập nhật S5c 18/10: đã có màn xóa `/learners/<em>/delete` gọi helper này — xem mục S5c.)*

**Giới hạn tải lên và file mồ côi:** mỗi em tối đa **60 link tải lên mỗi 24 giờ** (đếm trong database, bảng `upload_tickets`; quá thì báo “tải lên quá nhiều”). Nếu em chọn ảnh, ảnh lên Storage xong nhưng không bấm Gửi thì file nằm lại trong bucket (không có dòng trong database, không ai mở được) — gọi là *mồ côi*. Dọn tay, **không có lịch tự động**: `npm run storage:orphans` (cần `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` trong `.env.local`) **chỉ liệt kê** các file không có dòng trong `english.files` và cũ hơn 1 ngày; muốn xóa: `npm run storage:orphans -- --delete --confirm` (thiếu `--confirm` thì không xóa gì). File có đường dẫn lạ không bao giờ bị xóa.

**PDF do em/người khác gửi lên** (ảnh bài làm dạng PDF) được tải về chứ không mở ngay trong trang web (nội dung không tin cậy); ảnh và đề PDF của gia sư vẫn xem được trực tiếp.

### Đã làm (3 commit theo plan + các commit sửa theo review Opus bên dưới)

1. **Bước 6:** `0016_practice_files.sql` (bucket, bảng `files` / `assignments` / `assignment_events` / `submissions` chỉ-thêm, hàm giao/rút/nộp/xem, 3 hàm cho em, ràng buộc kết quả↔bài giao cùng một em, mở rộng hàm xóa dữ liệu), lớp lưu trữ `lib/storage/*`, nhận diện nguồn link `lib/practice/link.ts`, test database và đơn vị.
2. **Bước 7:** các màn hình trên, API tương ứng, quyền `practice:read` / `practice:write` (gia sư + phụ huynh; học sinh không có), 36 test đơn vị mới (quyền 401/403/404, file lệch loại/kích cỡ, em không dùng được đường của gia sư, đáp án không bao giờ tới em, chữ của em không có từ về điểm).
3. **Bước 8 (commit này):** kịch bản e2e `tests/e2e/practice.spec.ts` (gia sư giao PDF → em tải PDF → em gửi ảnh PNG → gia sư mở Nhập nhanh từ bài đã gửi, thấy ảnh, ghi kết quả có nhãn → nhãn hiện ở "Điểm cần chú ý"; em không thấy điểm và không mở được đường file của gia sư; em/gia sư của bạn kia nhận 404; bài đã rút biến mất và không nộp được), bật Storage trong `supabase/config.toml` cho CI, thêm bước chờ Storage trong `.github/workflows/ci.yml`.

### Phụ huynh cần làm (SQL cần áp)

1. Sau khi PR A đã áp `0013`–`0015`: GitHub → Actions → **Apply database migrations** (gõ APPLY) để áp `0016_practice_files.sql` (hoặc dán file vào SQL Editor). Chỉ **thêm**; chạy lại an toàn. Nó tạo bucket `english-work` như bảng trên.
2. Nếu SQL Editor báo cảnh báo "english-work bucket was not created here": không sao, app tự tạo bucket ở lần giao PDF đầu tiên. Kiểm tra lại bucket **Private** và **không có policy**.
3. Sau khi áp: Storage → Policies — **không có policy nào trên `storage.objects` thiếu điều kiện bucket** (kể cả mục “Other policies”); nếu SQL Editor in cảnh báo “storage.objects has policies without a bucket_id condition”, hoặc `npm run doctor` báo ✗, đừng tự xóa mà nhờ dev xem (Launcher có thể đang dùng).
4. Không cần bật gì thêm trong Supabase (không đổi Auth, không đổi `public`).

### Cách thử trên preview (gia đình thử)

1. Đăng nhập `thu-giasu-nguyen` → **Giao bài luyện**. Chọn *Đề PDF*, chọn một file PDF nhỏ, đặt tên, chọn 1 nhãn → **Giao cho Nguyên (thử)**. Bấm **Mở file đề**: PDF mở được.
2. Thử *Link*: dán `https://notebooklm.google.com/…` → dòng "Nguồn: NotebookLM" hiện ngay; dán `http://…` → báo cần `https`.
3. Đăng xuất, đăng nhập `thu-nguyen` → **Bài luyện**: thấy bài, **Tải đề về** ra file PDF. Chụp một ảnh bất kỳ, kéo vào khung hoặc **Chọn ảnh từ máy** (hoặc Ctrl + V ảnh đã chụp), bấm *Lần đầu* và *Không* (Hint) → **Nộp bài làm**. Em chỉ thấy "Đã gửi lúc …", **không** có điểm/nhãn.
4. Đăng nhập lại `thu-giasu-nguyen`: **Hôm nay** có dòng **Em đã gửi · cần ghi kết quả** → bấm vào: ảnh em gửi nằm cạnh form **Nhập nhanh**. Điền tổng 5, đúng 4, sai "2", chọn một nhãn → **Lưu kết quả**.
5. Mở **Điểm cần chú ý**: nhãn vừa chọn hiện. Mở **Giao bài luyện**: bài ở trạng thái *Đã ghi kết quả*.
6. Thử **Nộp thay** (gia sư/phụ huynh gửi ảnh thay em) và **Rút bài** (em không còn thấy bài).
7. Là `thu-an` (em kia) hoặc `thu-giasu-an`: không mở được bài/file của Nguyên (404).

### Đối chiếu với plan — chỗ khác và vì sao (cần Opus/phụ huynh xem)

- **Bài PDF chỉ hỏi "lần đầu?"**, không hỏi "có Hint?" (Hint là của trang test-english/NotebookLM): `submissions.used_hint` để **NULL** cho bài PDF (xem "Sau review Opus"); màn ghi kết quả hiện “Không áp dụng (đề PDF)”.
- **Hàm xóa dữ liệu** chỉ xóa **dòng** trong database; file thật phải xóa tay thư mục `{family}/{learner}` hoặc chạy `deleteLearnerFolder` (có sẵn, chưa gắn nút/route vì app chưa có màn xóa) — xem trên.
- **Không có policy trên `storage.objects` và không có tài khoản nào đọc thẳng được** — đúng phương án đã duyệt, nhưng khác cách làm "policy theo thư mục" thường thấy.
- Bucket tạo bằng `insert` trong `0016` **chỉ khi** schema `storage` có sẵn; có đường dự phòng app tự tạo (xem trên).
- **Không chạy được e2e ở đây** (không Docker/Supabase): `tests/e2e/practice.spec.ts` chỉ được liệt kê (`--list`), CI chạy với Storage thật. Cần CI xác nhận 2 chỗ chưa thử được: link tải lên/tải xuống ký tên đi qua `127.0.0.1:54321` đúng, và bucket do `0016` tạo khi Storage khởi động xong trước bước áp migration.
- Số migration kế tiếp cho nội dung cấu hình mới (`npm run gen:config -- --new`) giờ là **0017** *(lỗi thời: sau S5c là 0018)*.
- `0016` được **sửa tại chỗ** theo review (chưa áp ở đâu nên không thêm migration mới).

### Cần phụ huynh/Opus quyết

1. ~~Làm màn xóa dữ liệu một em~~ — **ĐÃ LÀM ở S5c** (phụ huynh quyết 18/10, A5).
2. **Sao lưu file**: hiện chưa (quyết định #7). Nếu sau này muốn, cần quyết nơi lưu (không dùng dịch vụ bên thứ ba nhận dữ liệu của con).
3. Có muốn đặt lịch tự động cho `npm run storage:orphans` không (hiện chỉ chạy tay; lịch tự động cần phụ huynh đồng ý riêng).

### Ghi chú cho S5b-2 và các lát sau

- S7 (trạng thái, đề xuất bậc) **không được đọc** `results` / `tag_marks` / `submissions` làm bằng chứng; ảnh em gửi chỉ để người đọc, không phải điểm AI/đánh giá.
- Thư viện nguồn + gợi ý (S5b-2) dùng được `assignments.source_key` và `tag_keys` đã lưu từ PR này.

### Sau review Opus của PR B (17/10/2026) — đã sửa (vẫn trong `0016`)

- **Một kết quả “lần đầu” cho mỗi bài giao** (MAJOR): trigger của bảng kết quả từ chối kết quả “lần đầu” thứ hai cho cùng bài giao trừ khi nó thay đúng bản đang có (`supersedes_id`) → trả 409 với câu “Bài này đã được ghi lần đầu — chọn ‘Làm lại’ hoặc sửa bản đã ghi”. Giao diện: dòng đã ghi kết quả có nút **Sửa kết quả**; mở bài đã có kết quả thì form ở chế độ sửa (điền sẵn). Có test database + e2e.
- **Policy dùng chung trên `storage.objects`** (MAJOR): xem mục “Kho file”; `0016` cảnh báo, `npm run doctor` có hai dòng mới.
- **Bài PDF không có câu hỏi Hint**: `submissions.used_hint` cho phép NULL (bắt buộc có giá trị cho bài link, bắt buộc NULL cho bài PDF).
- **Bài đã rút không ghi được kết quả** (trigger; có test).
- **Giới hạn 40 bài** của danh sách của em không còn chặn việc tải lên/nộp một bài cũ: `eng_my_practice(p_assignment)` tra thẳng từng bài.
- **Gửi lại sau khi mất kết nối:** màn gửi nhớ các file đã lên Storage và dùng lại cùng mã gửi; chỉ gửi lại file nào lỗi; database nhận ra cùng một lần gửi (trả “đã có”) thay vì báo lỗi trùng. Đổi bất cứ thứ gì thì là lần gửi mới.
- **Giới hạn 60 link tải lên/em/24 giờ**, **`npm run storage:orphans`** (xem trên).
- **PDF do người khác gửi** được tải về, không mở trong trang. `stat()` có đường dự phòng khi Storage không có `/object/info`. Tạo lại bucket thì đọc lại và **từ chối nếu bucket đang công khai**.
- Chữ giao diện của các lỗi gửi file chuyển hết vào `lib/copy/vi.ts`.
- E2E: so khớp tên liên kết chính xác (thẻ “Giao bài luyện” mới trên Hôm nay không còn trùng với liên kết “Giao bài” của chủ đề); thêm kịch bản sửa kết quả, “lần đầu” thứ hai bị từ chối, và link tải lên chỉ dùng được một lần.

## S5c — Sẵn sàng dùng thật (18/10/2026)

Nhánh `feature/s5c-readiness`. Kế hoạch `docs/plans/s5c-readiness.md`; kiểm toán `docs/AUDIT_2026-10-18.md`; quyết định `docs/DECISIONS_PENDING.md` (phụ huynh đồng ý A–D ngày 18/10, rồi đồng ý mục E "Studio bài tập" lúc 22:05 cùng ngày; Studio là lát riêng sau S5c nên **lát này không có việc AI nào**). **Chưa có review Opus, chưa push, chưa mở PR, chưa áp lên database thật.**

### Đã thay đổi gì (nói đơn giản)

| Việc | Vì sao | Nằm ở |
|---|---|---|
| **Ghi buổi học có ô "Kỹ năng đã luyện hôm nay"** (chọn trong bộ kỹ năng của em). Mỗi kỹ năng được ghi là một lần luyện | Sau này lịch ôn "≥ 14 ngày sau lần luyện gần nhất" (S7/S8) cần dữ liệu này; **không thể bù về sau** | `0017`, màn Ghi buổi học |
| **Một "lần đầu" mỗi (tên bài, ngày)** khi ghi nhanh không gắn bài giao | Gia sư và phụ huynh cùng nhập một đề thì không bị tính "lần đầu" hai lần. Muốn sửa thì dùng "thay bản cũ" | `0017` |
| **"Hỏi lại điểm yếu"** (đổi tên từ "Kiểm tra lại") có cài đặt số ngày **riêng** (mặc định 14), tách khỏi chính sách đánh giá | Hai khái niệm khác nhau; đổi một bên không kéo bên kia | `0017`, chữ trong `vi.ts` |
| **Nhập bài từ pilot giấy 17–19/10**: ở màn Ghi bài ngoài app, nếu chọn ngày sớm hơn ngày giao thì hiện ô **lý do** (gợi ý "Nhập từ phiếu giấy pilot 17–19/10"); cho lùi tối đa **14 ngày**, lý do được lưu vào nhật ký. **Chỉ với bước đã mở cùng lúc giao bài, và không bao giờ với bài ôn sau 2 tuần (kiểm tra trễ) hay bài chuyển sang chủ đề mới**; bước mở muộn hơn ngày giao thì vẫn phải đúng ngày | Baseline là mốc đo tiến bộ, phải vào app | `0017`, màn Ghi bài |
| **Màn "Xóa dữ liệu của em"** (chỉ phụ huynh): bấm từ thẻ của em → xem trước số dòng sẽ xóa → gõ tên em → (em thật) tick xác nhận lần hai → xóa dữ liệu, ảnh/PDF của em và tên đăng nhập ngắn. **Không xóa tài khoản đăng nhập** (dùng chung Launcher) | Cần có cách xóa an toàn trước khi dữ liệu thật vào | `0017`, `/learners/<em>/delete` |
| **Sao lưu có tài khoản đăng nhập** (`auth.users`, `auth.identities`, mã hóa cùng khóa) và **tự khôi phục thử** vào một cơ sở dữ liệu tạm ngay trong lần chạy, đối chiếu số dòng của **mọi bảng `english`** và `auth.users` trước khi mã hóa, và coi lỗi khôi phục thuộc `english`/`auth` là lỗi; chỉ in **số lượng**, không in dữ liệu. Sao lưu chính (public + english) và sao lưu tài khoản là hai bước riêng: bước tài khoản hỏng thì bản chính vẫn được kiểm tra, mã hóa, lưu, và lần chạy báo đỏ | Chưa ai thử khôi phục; thiếu bảng đăng nhập thì khôi phục xong không ai đăng nhập được | `.github/workflows/backup.yml` |
| **Nhãn "Quá hạn"** ở danh sách bài luyện của gia sư/phụ huynh và trên thẻ Hôm nay khi quá hạn nộp mà chưa có bài nộp/kết quả. Không trừ điểm, không chặn nộp, **em không thấy gì mới** | Gia sư biết để nhắc (D4) | giao diện, không migration |
| **Tài liệu đồng bộ**: PRD thêm D29–D33; DESIGN thêm §19; CLAUDE.md status; bảng quyết định ở trên; bản nháp văn bản đồng ý | Audit #10, #11, #7 | `docs/` |

### SQL cần áp

- **ÁP `0017` TRƯỚC khi thử trên preview hoặc gộp PR.** `0017` tương thích ngược với code của `main` (hàm cũ vẫn chạy với lời gọi cũ), nên áp trước không làm hỏng bản đang chạy. Ngược lại, nếu code mới chạy khi `0017` chưa áp thì: ghi buổi học/ghi bài ngoài app vẫn chạy như cũ (chỉ không có phần mới); trang "Xóa dữ liệu của em" hiện câu "cần áp 0017" thay vì báo lỗi.
- **`db/migrations/0017_readiness.sql`** — Actions → **Apply database migrations** (gõ APPLY) hoặc dán vào SQL Editor. Chỉ **thêm/thay hàm** (`create or replace`) và một bảng mới `tutorwork_settings` (có sẵn giá trị 14); chạy lại an toàn; không sửa dữ liệu cũ. Nên bấm chạy tay *Weekly backup* **trước** khi áp.
- Áp xong, **không** cần chạy lại bước nào khác. (Hàm ghi buổi học bản cũ và các lời gọi cũ vẫn chạy được.)

### Phụ huynh cần làm

1. **Vercel → Settings → Deployment Protection:** bật cho **Preview** (Standard/Vercel Authentication). Lý do: Preview dùng chung database thật với khóa toàn quyền; bật lên thì chỉ người đăng nhập Vercel mới mở được. (Audit #8, quyết định A7.)
2. **Duyệt văn bản đồng ý** `docs/CONSENT_pilot-2026-10.md` (5–7 câu): sửa chữ nếu cần rồi nói "duyệt". Văn bản chưa nối vào giao diện; khi đổi chữ thì phải đặt phiên bản mới (không sửa `pilot-2026-10` đã ghi).
   - *Ghi chú 22/10 (đã duyệt 21/10):* các dòng đồng ý `pilot-2026-10` được ghi lúc tạo gia đình (20/10), theo BẢN NHÁP. Thay đổi ngày 21/10 chỉ chạm câu 4 (AI). Bật AI vẫn cần đồng ý `ai_text` riêng (E6), nên **giữ nguyên phiên bản** `pilot-2026-10`; không đổi dữ liệu đồng ý nào.
3. **Chạy sao lưu tay một lần** sau khi PR được gộp: GitHub → Actions → *Weekly backup (encrypted)* → Run workflow. Mở lần chạy, đọc phần **Summary**: bảng *Restore check* phải ghi **OK** ở mọi dòng (mỗi bảng của `english` và `auth.users`) và "Restore check PASSED". Nếu thấy **MISMATCH**: bản sao lưu vẫn được lưu nhưng **đừng tin** cho tới khi xem nguyên nhân (nhờ dev). Chạy này cần Secrets `DATABASE_URL`, `BACKUP_AGE_RECIPIENT` như cũ; không cần thêm gì.
4. **Diễn tập giải mã một lần** (làm tay, trên máy có khóa offline): tải artifact `learning-os-…` về máy → `age -d -i learning-os-backup.key learning-os-<mốc>.dump.age > main.dump` và tương tự cho `learning-os-auth-<mốc>.dump.age` → `auth.dump`; chạy `pg_restore -l main.dump | head` để thấy danh sách đối tượng (không cần khôi phục thật). Xóa các file `.dump` sau khi xem. Mục đích: chắc rằng khóa offline thật sự giải mã được.
5. **Khôi phục thật (khi cần):** làm trên một project THỬ, không phải project thật; Claude chỉ chuẩn bị lệnh, phụ huynh quyết và bấm (xem bảng "Quay lại khi hỏng" trong `CLAUDE.md`).

### Cách thử trên preview (gia đình thử)

1. Đăng nhập `thu-giasu-nguyen` → **Ghi buổi học**: có khung **Kỹ năng đã luyện hôm nay**; chọn 1–2 kỹ năng → lưu. (Trong database: `select target_key, source from english.exposure_log where source='lesson' order by at desc limit 5;`)
2. **Ghi kết quả bài → Nhập nhanh**: ghi bài "Thử A" hôm nay lần đầu, rồi ghi lại cùng tên, cùng ngày, lần đầu → báo đã có lần đầu. Chọn "Làm lại" hoặc sửa bản đã ghi thì được.
3. **Ghi bài ngoài app** cho một bài đã giao: chọn ngày sớm hơn ngày giao 3 ngày → hiện ô lý do; để trống → báo cần lý do; điền lý do → lưu được. Sớm hơn 14 ngày → báo không được. Bước mở muộn hơn ngày giao, hoặc bước ôn sau 2 tuần / chuyển sang chủ đề mới → báo "chỉ ghi lùi được với bước đã mở cùng lúc giao bài".
4. **Tạo một em thử để xóa:** GitHub → Actions → **Seed test family** → Run workflow → `mode` = **throwaway**, `confirm` = `SEED` → Summary in tên em, dạng "Em thử xóa xxxxxx" (trên máy: `npm run db:seed-throwaway`). Công cụ **từ chối** nếu gia đình THỬ có em nào không phải em thử. Rồi đăng nhập `thu-phuhuynh` → thẻ của em **Em thử xóa …** → **Xóa dữ liệu**: số dòng hiện ra, gõ sai tên → không xóa; gõ đúng → xóa. **Không dùng "An (thử)"/"Nguyên (thử)"**. Gia sư không thấy liên kết này.
5. Bài luyện có hạn nộp là hôm qua và chưa nộp → hiện nhãn **Quá hạn** ở bảng bài giao và thẻ Hôm nay; đăng nhập là em → không có nhãn.

### Đối chiếu với plan — chỗ khác và vì sao

- **Sao lưu khi khôi phục thử lệch:** job báo đỏ (email) nhưng vẫn mã hóa và lưu file, để một bản có thể tốt không bị mất. Plan chỉ nói "fail the job".
- **"Quá hạn" chỉ áp cho bài luyện (S5b)**, không cho hạn của chủ đề S2 (S2 có luồng riêng cho em).
- **`eng_recheck_days` nay là cài đặt chung** (không theo bộ kỹ năng của em), nên em chưa có bộ kỹ năng cũng có hạn "Hỏi lại". Chưa có màn để phụ huynh đổi số ngày (đổi bằng SQL qua `eng_set_tutorwork_setting`); nếu cần màn, nói để làm sau.
- **Test e2e xóa dữ liệu** (`tests/e2e/purge.spec.ts`) chạy ở một project Playwright riêng sau các test khác và cần `DATABASE_URL` (để tạo em thử rồi xóa). Chưa chạy được ở máy này (không Docker/Supabase), chỉ `--list`; CI chạy.
- **Mục nội dung C1/C5/C6** (bảng bước→bài đọc/nghe, đề thử 21/11, B-v2) không thuộc S5c — chưa làm.
- **Không có AI**, không có Studio trong lát này. Thứ tự sau S5c theo E8 (PRD D31): spike AI → đưa gia sư vào + mockup Studio → Studio 1 → Studio 2 → S6 → S7 → S8.
- Số migration kế tiếp cho nội dung cấu hình mới (`npm run gen:config -- --new`) giờ là **0018**.

- **"Đăng xuất" chỉ đăng xuất máy đang dùng** (trước đây đăng xuất mọi máy của cùng tài khoản). Lý do: phụ huynh đăng xuất trên laptop chung không bị văng khỏi điện thoại; đồng thời sửa lỗi E2E chập chờn (test đăng xuất của phụ huynh làm rơi phiên phụ huynh ở test chạy song song). Phiên của máy này vẫn bị thu hồi trên server.

### Để sau (ghi nhận từ review Opus, không làm trong S5c)

- **Chưa có màn cho phụ huynh đổi số ngày "Hỏi lại điểm yếu"** (hiện đổi bằng SQL qua `eng_set_tutorwork_setting`; mặc định 14).
- **"Quá hạn" chỉ áp cho bài luyện (S5b)**, chưa cho hạn của chủ đề S2.
- **Kiểm tra khôi phục lệch số dòng khi có ghi đồng thời**: so sánh dùng khoảng [trước, sau] lúc sao lưu, nên một bản sao lưu trúng đúng lúc có nhiều thao tác ghi vẫn có thể báo MISMATCH giả; chạy lại là hết.
- **Khôi phục thử không kiểm tra nội dung**, chỉ số dòng của mọi bảng `english` + `auth.users` và lỗi khôi phục thuộc schema `english`/`auth`; lỗi ở schema `public` của Launcher chỉ được đếm.
- **File ảnh/PDF chưa sao lưu** (A4, xem lại sau ~1 tháng dùng thật).
- **Cài đặt "Hỏi lại điểm yếu" là chung cho cả app** (N2): `eng_set_tutorwork_setting` cho phụ huynh của bất kỳ gia đình nào đổi số ngày dùng chung, và dòng nhật ký nằm dưới gia đình đó. Hiện chưa có màn nào gọi; nếu làm màn thì đổi khóa thành (gia đình, khóa).
- **`eng_audit_purge_files` kiểm tra lỏng** (N4): không đối chiếu gia đình với biên nhận `learner.purged` và gọi lặp được. Chỉ server gọi được nên rủi ro thấp.
- **Sửa ngày của một ghi chú buổi học** (N7): ghi chú thay thế đổi `session_date` thì các lần luyện của bản cũ vẫn nằm ở ngày cũ (giống bản v1). Cần xử lý khi làm S8 (lịch ôn).

### Tiêu chí đạt

`typecheck`, `lint`, `test` (gồm test database trên Postgres thật), `gen:config` xanh; CI (gồm E2E và bước áp migration hai lần) xanh; phụ huynh áp `0017` và chạy sao lưu thử có bảng *Restore check* ghi PASSED.

## Studio 1 · PR A — Kỹ năng đọc (20/10/2026)

Nhánh `feature/studio-1`. Thiết kế `docs/superpowers/specs/2026-10-20-studio-design.md` (§3); kế hoạch `docs/superpowers/plans/2026-10-20-studio-1a-reading-skills.md`. **Không có AI** trong PR này. Chưa review Opus, chưa mở PR, chưa áp lên database thật.

### Đã thay đổi gì (nói đơn giản)

| Việc | Vì sao | Nằm ở |
|---|---|---|
| **Bộ nhãn "Kỹ năng đọc"** (tên song ngữ như báo cáo TOMO): Track B 14 kỹ năng, Track A 6. Nhãn chung cũ của An "Đọc hiểu (KET Reading)" **vẫn dùng** (xem "Đối chiếu") | Gia sư nhận ra ngay tên kỹ năng trong báo cáo TOMO; dùng được làm nhãn lỗi ở kết quả bài và ghi buổi học như mọi nhãn khác | `0018`, `content/tags/reading_A.json`, `reading_B.json` |
| **Nhập báo cáo kỹ năng đọc tháng** (gia sư hoặc phụ huynh của em): mỗi kỹ năng một dòng, hai ô "Số câu" và "% đúng"; để trống = tháng đó không có câu. Nhập lại cùng tháng = sửa (bản cũ vẫn giữ trong lịch sử) | Thay cho việc chép tay báo cáo TOMO; không lưu Lexile/CEFR | `0018` (bảng `reading_reports`), trang `/learners/<em>/reading/new`, thẻ của em → "Nhập kỹ năng đọc tháng" |
| **Bảng "Kỹ năng đọc" trên "Điểm cần chú ý"**: % đúng và số câu của báo cáo mới nhất, so với báo cáo trước cùng nguồn (tiêu đề cột ghi đúng tháng, vd "Tháng 10/2026" / "Tháng 09/2026"), và số câu sai 6 tuần gần đây (chỉ từ **bài kiểm tra và bài luyện**; dấu nhãn ở ghi buổi học không tính). Dưới 4 câu → "Chưa đủ dữ liệu" (không tô đỏ); từ 4 câu và dưới 60% → "Cần chú ý" | Tín hiệu để gia sư biết kỹ năng nào cần thêm bài | `0018` (`eng_reading_skills`), trang Điểm cần chú ý |
| **Ngưỡng nằm trong cài đặt**, không hard-code: `reading_min_questions = 4`, `reading_weak_pct = 60` | Đổi ngưỡng không cần sửa code | `0018`, bảng `tutorwork_settings` (chưa có màn đổi) |
| **Xóa dữ liệu một em** nay xóa cả báo cáo kỹ năng đọc và đếm chúng ở bước xem trước | Dữ liệu mới của em phải xóa được | `0018` (purge + preview) |

Báo cáo kỹ năng đọc là **tín hiệu, không phải bằng chứng**: engine S7 không đọc bảng này; em **không thấy** gì mới (chỉ gia sư và phụ huynh).

### SQL cần áp

- **`db/migrations/0018_reading_skills.sql`** — Actions → **Apply database migrations** (gõ APPLY) hoặc dán vào SQL Editor, **sau khi gộp PR**. Chỉ **thêm** (nhãn, 2 dòng cài đặt, 1 bảng mới, 2 hàm mới, thay hàm xóa dữ liệu + xem trước bằng bản có thêm một bảng); không đổi hay xóa dữ liệu cũ; chạy lại an toàn. **Áp `0018` TRƯỚC khi thử preview hoặc gộp PR** (`0018` chỉ thêm, tương thích ngược với `main`). Nếu code mới chạy khi `0018` chưa áp, trang Điểm cần chú ý vẫn mở được: phần "Kỹ năng đọc" hiện thông báo "chưa xem được" (lỗi được ghi vào `app_errors`), còn trang nhập báo cáo sẽ báo lỗi. Nên bấm chạy tay *Weekly backup* trước khi áp.

### Cách thử trên preview (gia đình thử)

1. Đăng nhập `thu-giasu-nguyen` → thẻ của Nguyên (thử) → **Nhập kỹ năng đọc tháng**: thấy 14 dòng; điền "Cause and Effect" 5 câu / 40%, "Chronology/Sequence" 1 câu / 0% → **Lưu báo cáo**. Trang **Điểm cần chú ý** hiện bảng "Kỹ năng đọc": Cause and Effect = "Cần chú ý", Chronology/Sequence = "Chưa đủ dữ liệu".
2. Đăng nhập `thu-phuhuynh`, mở lại trang nhập cùng tháng: số cũ đã điền sẵn, nút là **Lưu bản sửa**; đổi 40 thành 60 → bảng hiện "Ổn".
3. Đăng nhập `thu-giasu-an`: form của An có 6 kỹ năng; gõ thẳng địa chỉ trang nhập của Nguyên → "Không tìm thấy". Đăng nhập là em → cũng không vào được.

### Đối chiếu với plan — chỗ khác và vì sao

- **Học sinh gọi thẳng API ghi báo cáo của chính mình → 403**, không phải 404 như plan viết (`requireAccess` cho học sinh đọc hồ sơ của mình nên trả 403 khi thiếu quyền ghi). Trang giao diện thì vẫn 404 cho học sinh. Test handler sửa theo.
- **Nhãn chung cũ `A/doc-hieu` KHÔNG nghỉ dùng** (khác spec §3.1 và bản đầu của PR): `eng_tag_exists` từ chối nhãn đã nghỉ, nên một lần "hỏi lại" trong ghi buổi học, "Sửa kết quả" của kết quả nhanh cũ, hoặc khung đề mới dùng `doc-hieu` sẽ bị từ chối (400). Nhãn này vẫn hoạt động; sẽ cho nghỉ dùng ở một migration sau, khi các đường ấy chấp nhận nhãn đã nghỉ. Spec §3.1 đã sửa theo. (Test cũ của S5b để nguyên, trừ MỘT chỗ: test đếm "10 nhãn mỗi track" nay loại nhóm "Kỹ năng đọc" ra, vì `0018` gieo thêm nhãn nhóm đó.)
- **Review Opus — sửa thêm:** (S3) bảng `reading_reports` thu cả quyền INSERT của `service_role` như 0010/0014/0016 (có test); (S4) sửa một bản đã bị người khác thay trước → `23505 (stale_report)` → API 409 `stale_report` → "Báo cáo tháng này vừa được người khác sửa. Tải lại trang rồi sửa lại." (sai em/tháng/nguồn vẫn là `23514`); (S5) "Câu sai 6 tuần" chỉ đếm dấu nhãn từ `test`/`practice`; (S6) báo cáo "trước" là báo cáo hiện hành mới nhất, sớm hơn, **cùng nguồn** với báo cáo mới nhất, và tiêu đề cột ghi đúng tháng; (N1) `created_at` của nhãn gieo đặt tường minh theo thứ tự báo cáo, `loadReadingTags` thêm khóa phụ `key`; (N2) gieo nhãn dùng đích xung đột `(track_id, key)` (chỉ mục duy nhất của 0014; nhãn trùng tên sẽ báo lỗi thay vì bị bỏ qua lặng lẽ); (N4) gửi lại cùng `client_id` chỉ là "gửi lại" nếu cùng người ghi, người khác → `23505`; (N5) trang nhập kẹp `?month` trong 24 tháng gần đây và ô chọn tháng có `min`; (N7) cài đặt ngưỡng không phải số nguyên → dùng mặc định 4 / 60 thay vì lỗi cả trang.
- **Số câu = 0 trong form nghĩa là "không có câu"** (N3): dòng đó bị bỏ qua, không báo lỗi (quy tắc SQL/zod `questions >= 1` giữ nguyên, số 0 không bao giờ được gửi lên).
- **Bảng "Kỹ năng đọc" không làm hỏng cả trang** (S2b): nếu không đọc được (vd `0018` chưa áp) thì ghi lỗi vào `app_errors` và hiện thông báo thay cho bảng, trang Điểm cần chú ý vẫn mở.
- **Danh sách bảng trong `tests/db/migrations.test.ts`** (RLS bật ở mọi bảng; `authenticated` chỉ SELECT) thêm `reading_reports`; **danh sách nhãn đếm xóa trong `tests/unit/purge.test.ts`** thêm `reading_reports`. (Test đối chiếu khóa xem trước = khóa biên nhận trong `readiness.test.ts` tự theo hàm nên không phải sửa.)
- **Thêm một test xóa thật** (plan chỉ kiểm tra mã nguồn hàm): tạo em thử, ghi báo cáo + bản sửa (tự tham chiếu `supersedes_id`), xem trước = 2, xóa → biên nhận 2, còn 0 dòng.
- Commit của Task 2 để `lint` đỏ tạm vì file test DB khai báo sẵn các hàm trợ giúp mà Task 3 mới dùng; Task 3 làm xanh lại. Trạng thái cuối của nhánh xanh.

### Để sau

- Lexile/CEFR (chưa lưu); màn đổi ngưỡng `reading_min_questions` / `reading_weak_pct` (đổi bằng SQL); nhập báo cáo bằng ảnh; PR B (Studio: đề PDF/Word → bài trong app).

### Tiêu chí đạt

`typecheck`, `lint`, `test` (gồm test database trên Postgres thật), `gen:config` xanh; CI (gồm E2E `tests/e2e/reading.spec.ts` và bước áp migration hai lần) xanh; review Opus; phụ huynh áp `0018` sau khi gộp rồi làm 3 bước thử ở trên.

## SM-1 — Bản đồ kỹ năng (21/10/2026)

Nhánh `feature/skill-map`. Thiết kế `docs/superpowers/specs/2026-10-21-skill-map-levels-design.md` (§2, §5–§8, phần SM-1); kế hoạch `docs/superpowers/plans/2026-10-21-sm1-skill-map.md`. Không AI; học sinh không thấy gì mới.

### Đã thay đổi gì (nói đơn giản)

| Việc | Vì sao | Nằm ở |
|---|---|---|
| **Bản đồ kỹ năng SM-1**: 7 mảng (Ngữ pháp · Từ vựng · Đọc · Nghe · Viết · Nói · Tư duy & tự học), 40 nhóm có mô tả ngắn theo cấp; đủ 40 nhãn và 70 kỹ năng danh mục, mỗi cái đúng 1 nhóm; cấp tham khảo; cấp giả định theo track (An A2 / bậc 1, Nguyên B2 / bậc 2 — chưa hiện, dùng ở SM-2) | Biết con yếu mảng nào; ô chọn không còn danh sách phẳng | `content/skill_map/SM-1.json`, `0019` |
| **Ô chọn nhãn và "Kỹ năng đã luyện hôm nay" theo tab 7 mảng**, có tiêu đề nhóm và ô tìm nhanh; "Đọc hiểu (KET Reading)" của An ẩn khỏi ô chọn (dữ liệu cũ vẫn hiện đúng tên) | Chọn nhanh, đúng chỗ | Ghi buổi học, Ghi kết quả bài, Chờ gắn nhãn, Giao bài luyện, nhãn bài viết |
| **Nhãn riêng bắt buộc chọn mảng + nhóm**; nhãn riêng cũ nằm ở "Chưa xếp mảng" với nút "Xếp vào nhóm" | Mọi nhãn mới vào đúng bản đồ (quyết định M3) | `0019` (`eng_add_error_tag_v2`, `eng_set_tag_group`) |
| **"Điểm cần chú ý" mở đầu bằng 7 ô mảng** (số điểm cần chú ý + điểm nặng nhất); bấm ô → bảng chi tiết của mảng; bảng "Kỹ năng đọc" nằm trong ô Đọc; "Xem tất cả" = bảng cũ | Trả lời "con yếu mảng nào" | trang Điểm cần chú ý |

Bản đồ đã công bố thì **không sửa được** (cơ sở dữ liệu chặn); muốn đổi = bản `SM-2`, phụ huynh duyệt.

### SQL cần áp

- **`db/migrations/0019_skill_map.sql`** — Actions → **Apply database migrations** (gõ APPLY) hoặc dán vào SQL Editor. **Áp `0019` TRƯỚC khi thử preview hoặc gộp PR** (chỉ thêm: 4 bảng cấu hình, 1 cột trống `error_tags.group_key`, 5 hàm mới (3 hàm server gọi, 1 hàm trợ giúp nội bộ, 1 hàm chặn sửa bản đồ đã công bố); hàm cũ `eng_add_error_tag` vẫn chạy → tương thích ngược với `main`). **Lưu ý giữa lúc áp `0019` và lúc gộp PR:** `main` (production) vẫn dùng hàm thêm nhãn cũ (v1), nên nhãn riêng thêm trong khoảng đó sẽ nằm ở "Chưa xếp mảng" và cần bấm "Xếp vào nhóm" sau khi gộp. Code mới cần `0019`: chưa áp thì các trang có ô chọn nhãn và trang Điểm cần chú ý sẽ báo lỗi. `0019` cần `0015` và `0018` đã áp (nó tự kiểm và dừng nếu thiếu nhãn). Chạy lại an toàn. Nên bấm chạy tay *Weekly backup* trước khi áp.

### Cách thử trên preview (gia đình thử)

1. Đăng nhập `thu-giasu-nguyen` → Nguyên (thử) → **Ghi buổi học**: "Kỹ năng đã luyện hôm nay" và "Điểm cần củng cố" có tab 7 mảng; bấm tab **Từ vựng** chọn "Dạng từ", tab **Nói** chọn "Phát âm" → dòng "Đang chọn" liệt kê cả hai.
2. Gõ một nhãn mới ("Đảo ngữ thử"): nút thêm chỉ bấm được sau khi chọn **Mảng = Ngữ pháp, Nhóm = Nhấn mạnh & đảo ngữ**; nhãn hiện ở tab Ngữ pháp và đã được tích.
3. **Điểm cần chú ý**: thấy 7 ô + "Xem tất cả"; bấm ô **Từ vựng** → chỉ các điểm từ vựng; bấm ô **Đọc** → thấy bảng "Kỹ năng đọc".
4. Đăng nhập `thu-giasu-an` → An (thử) → **Ghi kết quả bài** → Nhập nhanh, một câu sai: ô chọn nhãn chia theo "Mảng · Nhóm", không có "Đọc hiểu (KET Reading)".

### Đối chiếu với spec — chỗ khác và vì sao

- **Cấp của mảng Tư duy & tự học** lưu bằng `task_from` / `task_to` (bậc 1–4), không phải một số `task_level`: kỹ năng `B-T5-SUPPORT` trải 2 bậc (TL3–TL4).
- **Kỹ năng L7** (nằm ở Tư duy & tự học) chưa có bậc nhiệm vụ, **kỹ năng T1/T2** (ở Đọc / Nghe) chưa có cấp CEFR: danh mục 0.2.1 chỉ ghi thang còn lại; điền ở nội dung v0.3.
- **"Hay dùng lên đầu" chưa làm**: app chưa đếm số lần dùng nhãn; làm cùng bộ lọc ± 1 cấp ở SM-2.
- **SM-1 không vào `config.lock.json` / `gen:config`**: khóa bằng `skill_maps.source_hash` + test so JSON nhúng trong `0019` với file; sửa file sau khi áp → test đỏ → phải làm SM-2.
- **Thêm dòng "Đang chọn: …"** phía trên các tab (một nhãn đã chọn có thể nằm ở tab khác).
- **Điểm cần chú ý**: 7 ô luôn hiện; bảng chi tiết hiện dưới ô đang mở; thêm ô "Xem tất cả" = bảng đầy đủ như trước.

### Để sau (SM-2 / nội dung v0.3)

Lọc ô chọn theo cấp hiện tại ± 1; "hay dùng" lên đầu; Hồ sơ cấp + sổ quyết định cấp + mốc thi ngoài; điểm cốt lõi (`core`) theo cấp; cấp CEFR cho kỹ năng L7 và bậc nhiệm vụ cho T1/T2.

### Tiêu chí đạt

`typecheck`, `lint`, `test` (gồm test database), `gen:config` xanh; CI (gồm E2E và bước áp migration hai lần) xanh; review Opus; gia sư rà `SM-1.json` (bảng xếp 46 kỹ năng trong kế hoạch); phụ huynh áp `0019` rồi làm 4 bước thử ở trên.

### Điều chỉnh của phụ huynh 22/10/2026 (làm cùng nhánh, sau khi duyệt mockup)

- **Giao diện luôn sáng** (kể cả máy Windows/điện thoại đặt chế độ tối, kể cả trình duyệt tự làm tối trang): `colorScheme: "only light"` trong viewport + `color-scheme: only light` ở `:root` + ô nhập/chọn nền trắng. Có test `tests/unit/lightOnly.test.ts` (cấm `dark:` / `prefers-color-scheme: dark` trong `app/`, `components/`) và một test E2E "login page stays light" trong `tests/e2e/login.spec.ts`.
- **Không chữ "TOMO" trong giao diện**: lời dẫn của màn "Nhập kỹ năng đọc tháng" chỉ nói "báo cáo đọc trong tháng"; giá trị `reading_reports.source = 'TOMO'` vẫn là dữ liệu (không đổi, không migration). Test `tests/unit/copyNoProvider.test.ts` giữ cho `lib/copy/vi.ts` và các file `.tsx` không chứa chữ này. Lý do: phụ huynh dự định cho gia sư giao bài và AI chấm theo các tiêu chí này, nên giao diện không gắn với một nhà cung cấp. Danh sách kỹ năng đọc (14 / 6) giữ nguyên.

## SM-2 — Hồ sơ cấp đang học (22/10/2026)

Nhánh `feature/sm2-level-profile` (dựa trên `feature/skill-map`). Thiết kế `docs/superpowers/specs/2026-10-21-skill-map-levels-design.md` (P2-a..P2-d, P4-c, §3, §5–§6 phần SM-2); kế hoạch `docs/superpowers/plans/2026-10-22-sm2-level-profile.md`; mockup "10 · Hồ sơ cấp" phụ huynh duyệt 22/10. Không AI.

### Đã thay đổi gì (nói đơn giản)

| Việc | Vì sao | Nằm ở |
|---|---|---|
| **Hồ sơ cấp** của mỗi em: "{tên} đang ở đâu?" + 1 câu tóm tắt + 3 ô Mạnh nhất / Cần tập trung / Đang chờ thầy/cô; 7 thanh cấp (6 mảng chung thang A1→C2, mảng Tư duy thang riêng bậc 1→4); thanh **ước lượng** có sọc + chữ "Ước lượng — thầy/cô chưa xác nhận"; bấm một mảng → chi tiết (nội dung ở cấp đó, điểm cần chú ý của mảng); "Mốc ngoài & lịch sử" | Phụ huynh thấy 7 dòng cấp đang học, biết dòng nào giả định, dòng nào thầy/cô đã xác nhận | trang `/learners/…/levels`, link "Hồ sơ cấp" trên thẻ của em |
| **Sổ quyết định cấp** (`level_decisions`, chỉ thêm): thầy/cô **xác nhận cấp khởi điểm** (7 mảng một lần) hoặc **điều chỉnh** một mảng (bắt buộc lý do, lên hoặc xuống). Chỉ **gia sư của em** ghi được — cơ sở dữ liệu chặn phụ huynh. "Lên cấp" để dành cho S7 | P2-a, P2-c, Q3 | `0020` |
| **Mốc thi ngoài** (`external_results`, chỉ thêm): KET / PET / FCE / CAE / CPE / đề thử vào 10 / bài thi ở trường / khác, ngày, điểm, mảng liên quan, ảnh hoặc PDF phiếu điểm (kho riêng tư). **Không tự đổi cấp.** Nhập nhầm thì bấm **Sửa**: lưu một dòng mới thay dòng cũ (dòng cũ không bị xóa, hiện kèm "Đã sửa — trước đó: …") | Đối chiếu với cấp trong app | `0020`, "+ Thêm kết quả thi ngoài", nút "Sửa" |
| **Ô chọn nhãn**: nhãn quanh cấp đang học (± 1 cấp) lên trước; cấp khác nằm trong "Cấp khác (n)" thu gọn | P4-c | Ghi buổi học, Ghi kết quả bài, Giao bài, nhãn bài viết |
| **Trang chủ phụ huynh**: ô "Thay đổi cấp gần đây" (30 ngày, tối đa 5 dòng, kèm lý do; điều chỉnh lên trước; xác nhận cấp khởi điểm cùng ngày gộp một dòng) | Phụ huynh được báo khi thầy/cô điều chỉnh | trang chủ |
| **Trang chủ của em**: "Việc cần ôn" theo mảng — tối đa 3 điểm đã đến hạn hỏi lại, **không cấp, không điểm** | P2-d | trang chủ của em |

Học sinh không đọc được hai sổ mới (cơ sở dữ liệu chặn). Báo cáo kỹ năng đọc tháng hiện trong "Mốc ngoài" là "Báo cáo kỹ năng đọc tháng 10/2026 · Đọc", không ghi tên nguồn. Xóa dữ liệu một em xóa luôn hai sổ mới và file phiếu điểm.

### SQL cần áp

- **`db/migrations/0020_level_profile.sql`** — Actions → **Apply database migrations** (gõ APPLY) hoặc dán vào SQL Editor. **Áp `0020` TRƯỚC khi thử preview hoặc gộp PR**; cần `0019` đã áp. Chỉ thêm: 2 bảng mới, nới danh sách loại file (thêm `external_result`), 6 hàm mới (5 hàm server gọi + 1 hàm của em: danh sách "Việc cần ôn"), bản mới của hàm xóa dữ liệu một em (giữ nguyên mọi dòng cũ). Chạy lại an toàn. Nên bấm chạy tay *Weekly backup* trước khi áp. Chưa áp thì trang Hồ sơ cấp báo lỗi; ô chọn nhãn và trang chủ vẫn chạy (chỉ không sắp theo cấp / không có ô mới).

### Cách thử trên preview (gia đình thử)

1. `thu-giasu-nguyen` → thẻ Nguyên (thử) → **Hồ sơ cấp**: 7 thanh đều có sọc "Ước lượng — thầy/cô chưa xác nhận"; 3 ô ghi "Các mảng đang ngang nhau" và "Không có".
2. Bấm **Xác nhận cấp khởi điểm** (7 mảng đã điền sẵn) → đổi Ngữ pháp thành B2+ → Lưu: cả 7 thanh hết sọc; ô "Mạnh nhất" = Ngữ pháp · B2+. Mọi chữ về người dạy là "thầy/cô" (chữ này đặt một chỗ trong `lib/copy/vi.ts`).
3. Mở mảng Ngữ pháp → **Điều chỉnh cấp** → B2, lý do "thử" → Lưu: "Lịch sử cấp" có thêm dòng "Ngữ pháp: B2+ → B2 · Điều chỉnh" kèm lý do.
4. Đăng nhập phụ huynh → trang chủ có ô **Thay đổi cấp gần đây** (dòng "Điều chỉnh" có lý do ở trên cùng) → mở Hồ sơ cấp → **+ Thêm kết quả thi ngoài** (FCE, 172, mảng Đọc + Nghe, kèm ảnh) → thấy trong "Mốc ngoài" → bấm **Sửa**, đổi điểm → chỉ còn điểm mới, dòng cũ nằm trong "Đã sửa — trước đó: …". Phụ huynh không có nút Xác nhận / Điều chỉnh.
5. `thu-giasu-nguyen` → **Ghi buổi học**: tab Từ vựng — nhãn quanh B2 hiện trước, phần "Cấp khác" thu gọn.
6. Đăng nhập `thu-nguyen` (em): trang chủ không có chữ cấp nào; nếu có điểm đến hạn hỏi lại thì thấy "Việc cần ôn" theo mảng.

### Phụ huynh đã duyệt kế hoạch 22/10/2026 ("ok SM-2"), có hai thay đổi

- **A1 (thay D13):** mọi chữ về người dạy là "thầy/cô" lấy từ `tutorHonorific` ("Đang chờ thầy/cô", "Ước lượng — thầy/cô chưa xác nhận", "Thầy/cô xác nhận ngày …"). Lý do: tài khoản gia sư là chung, người dạy có thể đổi, chữ "cô" cứng có thể sai. Có test quét: không câu nào của Hồ sơ cấp chứa chữ "cô" đứng riêng.
- **A2 (thay D9):** kết quả thi ngoài **sửa được bằng dòng mới thay dòng cũ** (cột `supersedes_id`, mỗi dòng bị thay tối đa một lần, dòng cũ không bị xóa/sửa; hàm ghi nhận `p_supersedes`; ghi nhật ký `external_result.corrected`). Hồ sơ cấp chỉ liệt kê dòng còn hiệu lực, dòng thay thế hiện "Đã sửa — trước đó: …" kèm phiếu điểm cũ. Xóa dữ liệu một em đếm và xóa cả hai dòng.

### Quyết định trong kế hoạch (phụ huynh xem lại)

D1 "± 1 cấp" = ± 1 bậc CEFR lớn (A2 → A1…B1+) · D2 chỉ áp cho ô chọn nhãn · D3 ba ô "Đã vững / Đang luyện / Để lên cấp tiếp" ghi "Sẽ có khi app bắt đầu theo dõi trạng thái từng kỹ năng" tới S7 · D4 Mạnh nhất / Cần tập trung chỉ so 6 mảng ngôn ngữ · D5 thanh Tư duy thang riêng · D6 xác nhận một lần mỗi mảng, sau đó chỉ "Điều chỉnh" · D7 bằng chứng do cơ sở dữ liệu tự ghi · D8 chỉ gia sư quyết cấp · D9 (đã đổi 22/10 → A2) mốc ngoài sửa bằng dòng mới thay dòng cũ, không xóa · D10 báo cáo đọc không ghi nguồn · D11 30 ngày, 5 dòng · D12 em thấy tối đa 3 điểm · D13 (đã đổi 22/10 → A1) chữ về người dạy là "thầy/cô" lấy từ `tutorHonorific`, không viết cứng "cô" · D14 chi tiết mảng dùng mô tả nhóm của SM-1 · D15 ai mở trang nào. Chi tiết: bảng "Decisions" và mục "Amendments" trong kế hoạch.

### Phụ huynh đã trả lời 22/10/2026 (không còn câu hỏi mở)

1. Ô "Thay đổi cấp gần đây" **không cần** nút "Đã xem" (giữ: 30 ngày, tối đa 5 dòng; "Điều chỉnh" / "Lên cấp" luôn lên trước; các dòng "xác nhận cấp khởi điểm" của một thầy/cô cho một em trong cùng một ngày gộp thành MỘT dòng, vd. "Nguyên · Thầy/cô xác nhận cấp khởi điểm (7 mảng)").
2. Chưa cần **rút hẳn** một kết quả thi ngoài (không thay bằng bản khác); Claude khuyên chỉ dùng "Sửa". Ghi vào "Để sau".

### Để sau (SM-2)

- Rút hẳn một kết quả thi ngoài (không có bản thay). Chỉ làm nếu thực tế cần.

### Ghi chú khi làm

- Nhánh `feature/skill-map` đã có thêm các commit sửa sau review (nút Tab theo ARIA, `domainOfAdded`…), nên phần ô chọn nhãn (Task 8) được ghép tay vào nội dung hiện tại; các test của Task 8 là hợp đồng.
- Hàm `eng_record_external_result` có thêm tham số cuối `p_supersedes uuid default null` (chữ ký 10 tham số).
- Sau review Opus: sửa kết quả mà **không chọn ảnh mới thì vẫn dùng phiếu điểm cũ** (hồ sơ đi ngược chuỗi sửa lấy phiếu gần nhất, cờ `file_inherited`); màn "Sửa" tìm dòng theo id bằng `eng_external_result` (không giới hạn 30 dòng; không thấy → chữ trung tính "Không tìm thấy…"); ba form lưu cấp / kết quả lấy mã lưu mới sau lỗi 409 và nối chữ gợi ý / lỗi với ô nhập bằng `aria-describedby`; chip nhãn chia gần / xa theo lúc mở màn hình (chip vừa chọn không nhảy mục).

### Tiêu chí đạt

`typecheck`, `lint`, `test` (gồm test database: ma trận vai, chỉ thêm, xóa dữ liệu, học sinh bị chặn), `gen:config` xanh; CI (E2E + áp migration hai lần) xanh; review Opus; phụ huynh áp `0020` rồi làm 6 bước thử ở trên; buổi 30 phút: gia sư xác nhận cấp khởi điểm cho cả hai em.

## S6 — Góp ý cho con + Sửa bài (trước–sau) (22/10/2026)

Nhánh `feature/s6-feedback-revision` (dựa trên `feature/sm2-level-profile`). Thiết kế `docs/superpowers/specs/2026-10-22-s6-feedback-revision-design.md` (duyệt từng phần 22/10); kế hoạch `docs/superpowers/plans/2026-10-22-s6-feedback-revision.md`; 3 mockup (thầy/cô góp ý · con sửa bài · trước–sau) phụ huynh duyệt trước khi làm giao diện. Không AI.

### Đã thay đổi gì (nói đơn giản)

| Việc | Vì sao | Nằm ở |
|---|---|---|
| **Góp ý cho con** ở màn duyệt bài viết: 1 câu khen (bắt buộc) + 1–3 góp ý (trích đoạn trong bài, gắn kỹ năng — tùy chọn), "Yêu cầu con sửa bài" hoặc "Chỉ góp ý". Câu có dạng điểm bị từ chối: phân số kiểu điểm "3/4", "7 / 10" (mẫu số 1–10, tử ≤ mẫu; không tính ngày như "hôm 5/10" và "1/2 trang"), con số sát "điểm" / "đ" ("6 điểm", "8đ"), "8 trên 10", dấu % sau con số ("80%") và các nhãn thang 0–4 ("Đạt yêu cầu"); "điểm mạnh", "22/10", "12/20" thì được (phụ huynh thu hẹp luật 22/10 — G2; cách chốt chi tiết: Claude đề xuất, phụ huynh xem lại). **Sửa góp ý** được cho tới khi con bắt đầu sửa | Q1, 1-a, 1-b, 1-c | Hộp duyệt → mở một bài viết |
| **Bước sửa**: dùng bước "Sửa bài" của chủ đề nếu là bước sửa kế tiếp, không thì app thêm bước sửa riêng ("Bước sửa bài") | PA | `0021` |
| **Con sửa bài**: dòng "Sửa bài: … · n góp ý của thầy/cô" nằm trên Việc tiếp theo; màn sửa có câu khen, góp ý đánh số, chỗ cần sửa được tô trong bài cũ, ô viết đã điền bài cũ (tự lưu), "Xem bài cũ", mỗi góp ý chọn **Đã sửa / Giữ nguyên** (Track B bắt buộc 1 câu lý do — cài đặt theo track) | Q2, Q3 | trang chủ và màn sửa của con |
| **Bài sửa lại (vòng n)** trong Hộp duyệt: bài cũ – bài sửa cạnh nhau (chữ bỏ gạch, chữ thêm tô), đánh giá **bắt buộc** từng góp ý, điểm "Sửa bài" và điểm kỹ năng ngôn ngữ **tùy chọn** (luôn ghi là "có góp ý"), nhận xét kết, **Xong** hoặc **Mở vòng 2** (tối đa 2 vòng) | 2-a, 3-a, 3-b | Hộp duyệt |
| Con thấy **"Thầy/cô đã xem bài sửa của bạn"** + nhận xét kết; **không bao giờ thấy điểm** hay đánh giá | 2-c | trang chủ của con |
| **Bài đã sửa** trên thẻ của mỗi con: danh sách cặp trước–sau, mở ra xem (chỉ xem) | 3-c | `/learners/…/revisions` |

Bài sửa **không bao giờ** là "lần đầu" và luôn nối với bài gốc (cơ sở dữ liệu ép). Xóa dữ liệu một em xóa luôn 3 sổ mới.

### SQL cần áp

- **`db/migrations/0021_feedback_revision.sql`** — Actions → **Apply database migrations** (gõ APPLY) hoặc dán vào SQL Editor. **Áp `0021` TRƯỚC khi thử preview hoặc gộp PR**; cần `0019` + `0020` đã áp. Chỉ thêm: 1 cột (`attempts.revises_attempt_id`), 1 bảng cài đặt theo track, 3 sổ mới, các hàm mới, bản mới của 3 hàm Hộp duyệt (giữ nguyên luật cũ cho bài thường) và của hàm xóa dữ liệu một em (giữ nguyên mọi dòng cũ). Chạy lại an toàn. Nên bấm chạy tay *Weekly backup* trước khi áp. Chưa áp thì khung "Góp ý cho con" và các dòng "Sửa bài" chỉ không hiện; phần còn lại vẫn chạy.

### Cách thử trên preview (gia đình thử)

1. `thu-an` (em) → mở bài viết tuần 4 (Sao Kim – Sao Hỏa, bước luyện viết) → viết vài câu → Nộp.
2. `thu-giasu-an` → Hộp duyệt → mở bài vừa nộp → khung **Góp ý cho con**: gõ câu khen "Bài được 3/4" → thấy lời nhắc không ghi điểm; sửa câu khen; góp ý 1 + bôi đen một đoạn trong bài → "Lấy đoạn đang chọn" → **Gửi góp ý cho con**. Bấm **Sửa góp ý**, đổi chữ, lưu.
3. `thu-an` → trang chủ: dòng **Sửa bài** ở trên Việc tiếp theo → mở: đoạn được tô, ô viết có sẵn bài cũ → sửa, chọn **Đã sửa**, khai báo "Mình không dùng gợi ý nào" → **Nộp bài sửa**.
4. `thu-giasu-an` → Hộp duyệt: **Bài sửa lại (vòng 1)** → thấy chữ bỏ gạch / chữ thêm tô → bấm **Cải thiện thật** → (tùy chọn) chấm "Sửa bài" → nhận xét kết → **Xong**.
5. `thu-an` → trang chủ: **"Thầy/cô đã xem bài sửa của bạn"** + nhận xét; không có điểm nào.
6. Phụ huynh → thẻ An (thử) → **Bài đã sửa** → mở cặp trước–sau (chỉ xem).

### Quyết định trong kế hoạch (phụ huynh xem lại)

D1 bước "Sửa bài" của chủ đề = bước sửa đầu tiên sau bài, không có bước viết nào xen giữa · D2 bước đó mở ngay hôm nay · D3 bước sửa riêng số 1001+ · D4 điểm "Sửa bài" (A3) ghi trên bài sửa, không vào mẫu số độ phủ · D5 bài sửa luôn là "có góp ý" · D6 số lần / gia đình học tập của bài sửa · D7 vòng 2 cùng bước sửa · D8 chỉ bài viết làm trong app · D9 góp ý và chấm độc lập · D10 "Chỉ góp ý" hiện 14 ngày ở trang chủ con · D11 đánh giá + Xong/Vòng 2 lưu một lần · D12 "đã xem" hiện 14 ngày · D13 giữ khai báo trợ giúp khi nộp bài sửa · D14 bài sửa của bài kiểm tra trong buổi: chỉ gia sư (duyệt, chấm, gắn nhãn và màn xem bài — review 22/10 làm trọn) · D15 Hộp duyệt: bài sửa xong khi bấm Xong / Mở vòng 2 · D16 kỹ năng gắn là lá của bản đồ · D17 trang "Bài đã sửa" · D18 không kiểm "điểm" trong trích đoạn / lý do của con · D19 bảng cài đặt theo track · D20 màn sửa nằm ở link bước cũ. Chi tiết: bảng "Decisions" trong kế hoạch.

### Phụ huynh đã trả lời 22/10/2026 ("ok G1–G4, ok mockup S6"; không còn câu hỏi mở)

1. **"Ngay sau" (G1) → như D1:** bước "Sửa bài" của chủ đề được dùng khi là bước sửa đầu tiên sau bài, không có bước viết (`ACT-WRITE`) nào xen giữa; bước tự xem lại ở giữa không chặn. Bản đọc đúng từng chữ ("bước kế tiếp") chỉ để làm chú thích trong `eng_open_revision_step`, không bật.
2. **Chữ "điểm" (G2) → thu hẹp luật.** Nguyên tắc của phụ huynh: em không bao giờ thấy điểm; chữ của người lớn (câu khen, góp ý, nhận xét kết) không được có dạng điểm. *Cách chốt chi tiết dưới đây là **Claude đề xuất, phụ huynh xem lại** (review 22/10 phát hiện bản trước tự mâu thuẫn ở "1/2 trang").* Từ chối đúng năm loại: (1) phân số `a/b` (cho khoảng trắng quanh "/") với `b` là số nguyên 1–10 và `0 ≤ a ≤ b` ("3/4", "7 / 10", "1/2") — **trừ** khi đứng ngay sau (chỉ cách khoảng trắng) một chữ ngày (`ngày|hôm|từ|đến|tới|trước|sau|hạn|tháng`, vd. "hôm 5/10"), hoặc theo sau là "/số" nữa (ngày đầy đủ "1/10/2026"), hoặc theo sau là chữ "trang" ("1/2 trang"); "22/10", "12/20" thì được vì tử > mẫu; (2) con số đi sát chữ "điểm", "diem" hoặc "đ" (cách nhau tối đa một chữ, hai thứ tự): "8đ", "8 đ", "6 điểm", "điểm 7", "8 diem" — "điểm mạnh", "điểm cần chú ý", "điểm yếu" thì được; (3) "N trên M" với M 1–10 ("8 trên 10"); (4) dấu % sau con số ("80%"); (5) đúng năm nhãn thang 0–4 của UX guide §3.1, không phân biệt hoa thường ("Đạt yêu cầu", "Chưa thể hiện"…). Khoảng trắng lạ (NBSP, U+202F, U+3000) được đổi thành khoảng trắng thường trước khi so. Không bao giờ áp cho chữ của em. Cơ sở dữ liệu (`eng_has_score_words`) và app (`hasScoreWords`) dùng chung danh sách mẫu hai chiều `tests/unit/fixtures/scoreWords.ts`. Đánh đổi cần phụ huynh biết: câu tự nhiên như "con làm được một phần" hay "chưa thể hiện rõ" cũng bị từ chối (trùng nhãn thang). Lời nhắc khi bị từ chối: "Góp ý cho con không ghi điểm (như “3/4”, “6 điểm”, “80%”). Bạn viết lại bằng lời nhé."
3. **"Bài viết giao lẻ" (G3) → chấp nhận.** S6 chỉ gắn vào bước viết của các chủ đề. Bài viết giao lẻ chưa có trong app; khi có sẽ dùng lại luồng này (xem "Để sau").
4. **"Chỉ góp ý" (G4) → như D10:** hiện ở ô "Góp ý của thầy/cô" trên trang chủ con 14 ngày, **và** ở trang của chính bài đó (`/activities/[id]`) chừng nào bài còn thấy được (hàm mới `eng_my_activity_note`, em chỉ đọc câu khen + góp ý + trích đoạn).
5. **3 mockup (bảng 15–17) → duyệt.**

### Để sau (S6)

- Bài viết giao lẻ (G3): khi có, gắn vào đúng luồng góp ý → sửa bài này (Studio PR B / giao bài lẻ).
- Cách nới tiếp luật chữ "điểm" nếu thực tế vẫn từ chối nhầm: "điểm mạnh 1" hay "câu 2 có điểm mạnh" (số + một chữ + "điểm") hiện bị từ chối vì luật cho phép cách nhau một chữ.
- Điểm "Sửa bài" (A3) của Track B chỉ thấy ở bài sửa và ở "Bài đã sửa": muốn liệt kê vào mục theo dõi riêng cần bộ B-v2 (B-v1 đã khóa).

### Sửa theo review Opus (22/10, cùng nhánh)

- **B1:** dòng ``` thừa làm hiện ký tự lạ trên mỗi dòng Hộp duyệt — đã bỏ; thêm test dựng trang Hộp duyệt (không dòng nào có dấu nháy ngược) và quét mọi `.tsx` tìm dòng chỉ có dấu ngược.
- **S1 (D14 trọn):** `0021` viết lại `eng_tag_episode` (bản 0014) và `eng_review_episode` (bản 0010) để dùng `eng_episode_restricted`: phụ huynh không gắn nhãn được cho bài sửa của bài kiểm tra trong buổi (42501), màn xem bài báo `restricted`.
- **S2:** sửa góp ý khóa bước sửa trước khi kiểm tra "con đã bắt đầu"; nộp bài sửa gửi `feedback_id` (góp ý cũ → "Thầy/cô vừa sửa góp ý — tải lại trang để xem bản mới."); Xong / Mở vòng 2 / trước–sau lấy góp ý theo đánh dấu của bài sửa.
- **S3/N2:** luật chữ "điểm" chốt lại (xem câu 2 ở trên) — **Claude đề xuất, phụ huynh xem lại**.
- **S4:** kiểm tra "không điểm / không verdict" của e2e dời vào bộ S6 (trang sửa bài ở trạng thái làm và đã xem, ô ở trang chủ), không còn nhánh `if (status === 200)` có thể pass rỗng.
- **S5:** dòng "Sửa bài" biến mất khi bước bị bỏ hoặc dời sang ngày sau; bài ghi ngoài app trên bước sửa đóng việc sửa của em (chọn cách này thay vì từ chối ghi, vì gia sư có thể thật sự ghi bài sửa trên giấy). Hộp duyệt / khung góp ý của người lớn không đổi.
- **N3:** so khác theo NFC + nháy thẳng; cột "Bài cũ" giữ khoảng trắng / xuống dòng của bài cũ. **N4:** dán chữ chỉ nhận ở ô viết chính. **N5:** nhóm nút và nhãn lý do ghi rõ "Góp ý n". **N6:** bước sửa của mẫu đã có bài sửa tính là xong trong "Xong x/y bước"; dòng bài sửa trong Hộp duyệt không còn "Đã chấm 0/n kỹ năng".
- **N7:** khi chưa áp `0021`, thẻ của em không hiện link "Bài đã sửa" và trang `/learners/[id]/revisions` báo nhẹ "chưa sẵn sàng" thay vì lỗi. Việc **áp `0021` trước khi thử preview hoặc gộp** vẫn là bước bắt buộc; các màn khác của S6 (Hộp duyệt, trang chủ của em) cũng cần `0021` nên chỉ phần "Bài đã sửa" được che như trên.

### Ghi chú khi làm

- `0021` có thêm hàm `eng_my_activity_note(p_activity)` (G4) — cùng kiểu với `eng_my_review_by_domain`: chỉ `authenticated`, tìm em bằng `auth.uid()`.
- Test database: `TRUNCATE feedback_notes` bị Postgres chặn trước (mã `0A000`) vì bảng khác trỏ tới nó; `DELETE` trên bảng rỗng không kích hoạt trigger — hai chỗ chỉnh nhỏ trong test của kế hoạch. Test "Track B cần lý do" dùng một chủ đề B-W1 mới vì bước 7 của chủ đề cũ là bài kiểm tra một lần.
- Màn Hộp duyệt ghi "Bước sửa bài" thay vì "Bước 1001" cho bước sửa riêng của app.

### Tiêu chí đạt

`typecheck`, `lint`, `test` (gồm test database: ma trận vai, học sinh không thấy điểm, vòng 1–2 và chặn vòng 3, thời hạn sửa góp ý, bài sửa không bao giờ là lần đầu, xóa dữ liệu), `gen:config` xanh; CI (E2E + áp migration hai lần) xanh; review Opus; phụ huynh áp `0021` rồi làm 6 bước thử ở trên; gia sư gửi được góp ý cho một bài trong ≤ 2 phút.

## S7a — Trạng thái từng kỹ năng (23/10/2026)

App bắt đầu **tự tính bậc từng kỹ năng** từ bài đã duyệt. Bậc 1–2 app tự cập nhật; bậc 3–4 app chỉ **đề xuất**, thầy/cô của em bấm **Xác nhận** hoặc **Chưa** (bắt buộc lý do). Không bao giờ tự hạ bậc: bài gần đây kém hơn thì hiện ⚑ "Cần thầy/cô xem lại". Học sinh không thấy gì mới.

### Phụ huynh / gia sư làm được gì bây giờ

| Việc | Ở đâu |
|---|---|
| Xem đề xuất lên bậc "Tự làm được" / "Vận dụng được" và kỹ năng có ⚑; mở "Xem điều kiện" và từng bài làm được tính | Hộp duyệt → tab **Kỹ năng** |
| Thầy/cô: **Xác nhận** / **Chưa** (lý do) / **Xác nhận tất cả (n)**; với ⚑: **Giữ bậc** / **Sửa bậc** | Hộp duyệt → tab Kỹ năng |
| Thầy/cô tick **"Bài này ở chủ đề / nguồn mới (vận dụng)"** trên bài của em (lần làm đầu) để bậc 4 có thể xảy ra. **Chỉ thầy/cô của em**: phụ huynh không thấy ô này. Bước mà mẫu chủ đề đã đánh dấu là bài chủ đề mới thì ô hiện sẵn tick và không sửa được | Trang duyệt một bài |
| Thang 4 ô có chữ cho 12 kỹ năng, ⚑, "Đang chờ xác nhận: …", "App tự cập nhật"; thầy/cô **Sửa tay bậc 1–2** (lý do); **Tính lại từ đầu** (thầy/cô hoặc phụ huynh) | Kỹ năng đang theo dõi |
| "Đã vững · n/N điểm đã vững", "Đang luyện", "Để lên cấp tiếp, còn cần" theo từng mảng | Hồ sơ cấp |

Phụ huynh xem được hết nhưng **không** xác nhận bậc 3–4 (chỉ thầy/cô của em).

### SQL cần áp (đúng thứ tự)

1. **`db/migrations/0022_seed_ap_0_3.sql`** — ngưỡng AP-0.3 (sinh tự động bằng `gen:config`).
2. **`db/migrations/0023_skill_states.sql`** — sổ quyết định + trạng thái + dấu "chủ đề mới" + các hàm + bản mới của hàm xóa dữ liệu một em (giữ mọi dòng cũ) + luật chữ "điểm" thu hẹp (sửa đổi A).

Actions → **Apply database migrations** (gõ APPLY) hoặc dán vào SQL Editor. **Áp cả hai TRƯỚC khi thử preview hoặc gộp PR**; cần `0019`–`0021` đã áp. Chỉ thêm; chạy lại an toàn. Nên bấm chạy tay *Weekly backup* trước. Chưa áp thì tab Kỹ năng báo "chưa sẵn sàng", các trang khác như cũ. Migration kế tiếp: **0024**.

### Cách thử trên preview (gia đình thử)

1. `thu-giasu-an` → Hộp duyệt → mở bài viết của An (thử) → chấm `Viết "vì sao – nên"` 3/4 → lưu.
2. Vẫn tài khoản đó → thẻ An (thử) → **Kỹ năng đang theo dõi**: kỹ năng đó có ít nhất 1 ô tô và dòng "App tự cập nhật".
3. Bấm **Tính lại từ đầu** → thấy "Đã tính lại. Không có đề xuất mới." (bấm lại bao nhiêu lần cũng không tạo trùng).
4. **Sửa tay bậc 1–2** → chọn bậc, để trống lý do → thấy lời nhắc; ghi lý do → lưu → thang đổi **và giữ nguyên** (kể cả sau khi bấm Tính lại từ đầu) cho tới khi em có bài mới được duyệt (B2).
5. Phụ huynh → Hộp duyệt → tab **Kỹ năng**: thấy "Phụ huynh xem; chỉ thầy/cô của em xác nhận."; không có nút Xác nhận.
6. `thu-an` → trang chủ: không có thang, bậc, ⚑ hay chữ "Đang chờ xác nhận".
7. Thầy/cô → mở một bài làm lần đầu → thấy ô "Bài này ở chủ đề / nguồn mới (vận dụng)"; tick rồi bỏ tick đều lưu được. Phụ huynh mở cùng bài → không có ô này (S1).

Đề xuất lên "Tự làm được" cần ≥ 3 bài tự làm lần đầu ở ≥ 2 chủ đề trải ≥ 7 ngày, nên trên preview mới chưa thấy; CI kiểm luồng đó với một em thử có bài lùi ngày (e2e "S7a skill states").

### Sửa đổi A (luật chữ "điểm", phụ huynh duyệt trong spec 23/10)

Góp ý cho con giờ chỉ từ chối **hai** nhãn trên của thang 0–4: "Đạt yêu cầu", "Vững, rõ ràng". "Chưa thể hiện", "Còn thiếu nhiều", "Được một phần" là chữ thường lại ("con làm được một phần" được phép). Bốn loại kia (phân số kiểu điểm, "6 điểm", "8 trên 10", "80%") giữ nguyên.

### Phụ huynh đã trả lời (23/10/2026: "ok mockup S7a", rồi "ok r" cho G1–G4 và D4–D12)

Mockup board 18 (Hộp duyệt → tab Kỹ năng) được duyệt. D4, D5, D6, D8, D9, D10, D12 (mục §17) xác nhận đúng như kế hoạch.

| # | Quyết định | Đã làm |
|---|---|---|
| G1 | Giữ nguyên: bậc 2 cần lần làm đầu, không gợi ý, ≥ 3/4 (`developing.minScore = 3`); 2/4 không gợi ý ở bậc 1 | AP-0.3 |
| G2 | **Đổi:** câu tự chấm trong app có thể đưa kỹ năng lên **bậc 2** trước khi đủ cách 2: ≥ 4 câu được tính (D9) đúng ≥ 75 % → bậc 2 (AUTO); ít câu hơn hoặc thấp hơn nhưng có ≥ 1 câu đúng → bậc 1. Chỉ mảng Đọc / Nghe / Ngữ pháp / Từ vựng. Bậc 3 vẫn cần cách 1 hoặc cách 2. | AP-0.3 `receptiveAuto.developingMinItems = 4`, `developingMinAccuracyPct = 75` (0022 sinh lại trước khi commit); engine + test hai biên (3 vs 4 câu; 74 % vs 75 %) |
| G3 | Giữ nguyên: ⚑ có **Giữ bậc** và **Sửa bậc**; "Sửa bậc" (form sửa tay) hạ được, cần lý do, chỉ thầy/cô của em; app không bao giờ tự hạ | form sửa tay |
| G4 | **Đổi:** thầy/cô tick "Bài này ở chủ đề / nguồn mới (vận dụng)" trên trang duyệt bài (`/review/[episodeId]`) để bậc 4 xảy ra được ngay | bảng chỉ thêm `episode_marks` + hàm `eng_mark_episode_transfer` (D15, chỉ lần làm đầu và không phải bài sửa; không sửa `episodes.facets`); engine coi bài có dấu như `transfer_check`; bài có dấu không tính là bài ôn trễ (C7); đưa vào xóa dữ liệu / xem trước; test database (chỉ người được duyệt; học sinh và gia sư kia bị từ chối) + test engine (dấu + bài ôn trễ → bậc 4) |

Ghi chú G4: chọn bảng riêng thay vì thêm facet vào `validation_decisions`, vì `validation_decisions` gắn với một kỹ năng cụ thể và có chỉ mục `first_once`, còn dấu này là của cả bài. Dòng mới nhất của (bài, dấu) quyết định, nên bỏ tick là thêm một dòng `value = false`.

### Sửa sau review Opus (23/10/2026, chưa áp `0023` ở đâu nên sửa thẳng trong file)

| # | Lỗi / thay đổi | Cách sửa |
|---|---|---|
| B1 | Bậc 4 không bao giờ được đề xuất nếu bằng chứng đã có từ lúc đề xuất bậc 3, hoặc dấu "chủ đề mới" được tick sau | "Đã đề xuất rồi" tính theo **(bậc, khóa bằng chứng)** ở engine, ở `eng_apply_engine_results` và ở chỉ mục duy nhất (`mastery_decisions_evidence_once` theo `to_state`; ⚑ có chỉ mục riêng `mastery_decisions_flag_once`). Khóa bậc 4 = bài ôn trễ + bài chuyển giao + id dòng dấu đang có hiệu lực (bỏ tick rồi tick lại = bằng chứng mới). Test engine + database |
| B2 | Bậc thầy/cô sửa tay bị engine đảo ngay trong cùng yêu cầu | Dòng MANUAL lưu **khóa bằng chứng** thầy/cô đang thấy (`p_evidence_key` của `eng_set_skill_state`, tính bằng `evidenceKeyFor`). Khi dòng bậc mới nhất là MANUAL và khóa hiện tại vẫn bằng khóa đó, engine **và** SQL không ghi AUTO / PROPOSED cho kỹ năng; có bằng chứng mới thì đi tiếp. Test: 2→1 giữ nguyên sau settle và sau rebuild; ⚑ "Sửa bậc" 3→2 không mở lại đề xuất bậc 3 |
| S1 | Dấu "chủ đề mới" là việc của **thầy/cô** (ý phụ huynh, D18), không phải người duyệt nào cũng tick | `eng_mark_episode_transfer` chỉ nhận thầy/cô còn quan hệ hiệu lực với em (`tutor_only`); phụ huynh bị từ chối; ô chỉ hiện cho thầy/cô |
| S2 | Kết quả thấp được duyệt muộn không bật ⚑ | Engine nhận `validation_decisions.created_at`; "sau quyết định" = sau `max(giờ nộp, giờ duyệt)` |
| S3 | Sau "Chưa", bất kỳ bài nào cũng làm đề xuất quay lại | Khóa đề xuất = bằng chứng mà điều kiện của bậc đó thực sự dùng (cách 1: nhóm bài được tính; cách 2: các lần làm được tính; bậc 4: bài ôn trễ + chuyển giao + dấu). Bài có gợi ý, bài nháp, bài nền không đưa đề xuất quay lại |
| S4 | Ô "Sửa tay" giữ lựa chọn cũ khi bậc đổi | `key={current}` + chọn luôn lấy trong các bậc còn hợp lệ |
| S5 | Cách 2: bước `delayed_check` được coi là bài ôn dù không cách 14 ngày | Bài ôn luôn cần ≥ `reviewMinDays` (14) sau lần luyện gần nhất của kỹ năng; hai bài 4/4 cùng ngày không phải bài ôn |
| N2 | Lần tính chậm ghi đè điều kiện mới hơn | `competency_state.inputs_at`; chỉ ghi khi lần tính đọc dữ liệu mới hơn hoặc bằng |
| N3 | Lỗi tải trạng thái làm sập trang Hồ sơ cấp / Kỹ năng đang theo dõi | `loadSkillStatesSoft`: ghi lỗi, hiện trang không có trạng thái + một dòng trung tính |
| N4 | Bước mẫu đã là "chủ đề mới" vẫn hiện ô tick | Hiện sẵn tick, không sửa được, kèm ghi chú; chữ gợi ý nói rõ tick vào bước "Bài ôn lại sau 2 tuần" thì bài tính là chủ đề mới thay vì ôn lại |
| N5 | Dòng AUTO ghi sai đường | `auto_route`: đường dẫn tới bậc 1–2 (1 = thầy/cô chấm, 2 = câu tự chấm) |
| N7 | Thiếu `0022` ra lỗi khóa ngoại khó hiểu | Đầu `0023` có kiểm tra AP-0.3 và báo tiếng Việt "hãy áp 0022 trước" |
| N8 | `import "server-only"` không ở dòng đầu | Sửa ở `lib/review|revision|work/route.ts` |

### Phụ huynh đã quyết 23/10 (S7a, sau review Opus; "ok đề xuất")

1. **N1. ⚑ cách 2 cần bài trắc nghiệm đủ câu.** Một lần làm cách 2 dưới `minAccuracyPct` (75 %) chỉ bật ⚑ khi chính lần làm đó có **≥ 4 câu được tính** của kỹ năng (`AP-0.3` → `receptiveAuto.flagMinItems: 4`). 2/3 câu: không bật ⚑; 2/4 câu: bật. Số câu tính **theo từng lần làm** (hai bài 2/3 không cộng lại). ⚑ cách 1 (thầy/cô chấm) không đổi. Vì AP-0.3 thêm khóa nên `0022` được sinh lại (chưa áp ở đâu nên không phá bản đã công bố); `content/config.lock.json` đã cập nhật; SQL `eng_apply_engine_results` không kiểm số câu (engine quyết định có ⚑ hay không; SQL chỉ giữ luật "bậc ≥ 2, không ⚑ đang mở, chưa gắn cờ cùng khóa").
2. **N6. Giao lại cùng một mẫu không phải "lần làm đầu" mới.** Bước của mẫu = (`episodes.context_id` = mã mẫu bài, `activity_instances.step_no`). Với engine, một lần nộp chỉ là lần làm đầu nếu nó là lần làm đầu (`is_first_attempt`) **sớm nhất** của em trên bước đó của mẫu đó, qua mọi lần giao (kể cả bài chưa được duyệt; sớm nhất theo giờ nộp, không theo thứ tự giao). Lần giao sau của cùng bước là **bài ôn**: dùng được làm bài ôn ≥ 14 ngày (cách 2) / bằng chứng "ôn lại" bậc 4 theo khoảng cách ngày, nhưng **không** thêm lần làm đầu cho cách 1, cách 2, bậc 2, ⚑, không tính là "bài khác" (≥ 2 bài), không tính là bài chuyển giao. Mẫu khác, hoặc bước khác của cùng mẫu, vẫn tính riêng. Tính trong `english.eng_engine_inputs` (hàm phụ `eng_is_step_repeat`, trường `step_repeat`), engine đọc `stepRepeat`.

### Quyết định trong kế hoạch

D1–D23 trong `docs/superpowers/plans/2026-10-23-s7a-skill-states.md` (bảng "Decisions"). Các mục §17 đã được phụ huynh xác nhận 23/10 (xem trên).

### Tiêu chí đạt

`typecheck`, `lint`, `test` (gồm test database: ép không hạ bậc, một đề xuất mở, Chưa → không đề xuất lại tới khi có bài mới, tính lại giống hệt, ai được làm gì, dấu "chủ đề mới", xóa dữ liệu), `gen:config` xanh; CI (E2E + áp migration hai lần) xanh; review Opus; phụ huynh áp `0022` rồi `0023` và làm các bước thử ở trên.



## Studio B1 — Đề PDF/Word → bài trong app (05/11/2026)

Code trên nhánh `feature/studio-b1`, chờ CI + review Opus + phụ huynh duyệt PR. Spec `docs/superpowers/specs/2026-11-05-studio-b1-design.md`, kế hoạch `docs/superpowers/plans/2026-11-05-studio-b1.md`. Mockup board 19–21 phụ huynh đã duyệt 05/11.

### Đã làm

| Bước | Ở đâu |
|---|---|
| Phụ huynh bật AI một lần, ghi đồng ý `ai_text` cho từng em, xem chi phí tháng / trần $10 (báo ở $8) | `/settings/ai`, ô trên trang chủ phụ huynh |
| Gia sư hoặc phụ huynh của em tải đề + đáp án (PDF hoặc .docx, ≤ 15 MB), cho AI đọc (chạy nền) hoặc soạn tay | thẻ em → "Tạo bài từ đề" (`/studio/new`) |
| Duyệt đề (board 19): sửa từng câu, nhãn, kỹ năng, đáp án chấp nhận; Duyệt bị chặn khi còn lỗi; Duyệt → mẫu Studio + khung đề giấy; Giao bài | `/studio/drafts/[id]` |
| Con làm trên trang bài như chủ đề tuần; câu đóng chấm ngay; câu không tự chấm được chờ thầy/cô | `/activities/[id]` |
| Con thấy "Câu cần xem lại" (câu sai + đáp án đúng + giải thích; số câu chờ). Không điểm, không x/y, không số câu đúng | `/activities/[id]` (board 20) |
| Hộp duyệt → tab "Cần thầy/cô xem (n)": Đúng / Sai từng câu; "Đúng" = chấp nhận cho lần làm sau | `/review/studio` (board 21) |
| Hết câu chờ → Kết quả bài + dấu nhãn câu sai → Điểm cần chú ý; engine S7a tính lại (cách 2, câu tự chấm). `lib/engine` không đổi | tự động |

### SQL cần áp

**`db/migrations/0024_studio_b1.sql`** — áp **TRƯỚC khi thử preview hoặc gộp PR** (Actions → Apply database migrations, gõ APPLY, hoặc dán vào SQL Editor). Chỉ thêm; chạy lại an toàn; cần `0022` + `0023` đã áp. Migration kế tiếp sau này là **0025**. Nên bấm chạy tay *Weekly backup* trước.

### Việc phụ huynh cần làm

1. Áp `0024`.
2. Tạo khóa API trên Anthropic Console, đặt trần $10/tháng ở đó, thêm `ANTHROPIC_API_KEY` vào Vercel (Preview + Production). **Không gửi khóa qua chat.** Kiểm Vercel → Settings → Functions: thời gian chạy tối đa 300 giây (Fluid compute).
3. Cài đặt AI → Đồng ý và bật.
4. Thử thật 1 lần trên preview: đề Destination U1–12 (.docx + đáp án) — ghi chi phí thật vào đây: _(chưa thử)_.

### Quyết định (bảng P1–P12 trong kế hoạch)

| # | Trạng thái |
|---|---|
| P1 (kỹ năng gắn được = bộ hiện hành ∩ kỹ năng mà danh mục tính ACT-SOURCE-QA) | **Phụ huynh xác nhận 06/11: giữ luật bằng chứng của danh mục (phương án A)** |
| P2, P3, P5, P6, P8, P9, P10, P12 | Làm theo đề xuất của kế hoạch |
| P4 (câu bỏ trống hiện trong "Câu cần xem lại"), P11 (bài đã tính rồi, đổi Đúng/Sai không đề xuất lại cùng khóa) | **Phụ huynh xác nhận 07/11: theo đề xuất** |
| Câu khi không có câu cần xem lại ("Không có câu nào cần xem lại lúc này.") | **Phụ huynh xác nhận 07/11: giữ nguyên (A)** |
| P7 (bảng giá `claude-sonnet-5-5`) | **Đã giải quyết 06/11: giá chính thức $2 vào / $10 ra mỗi triệu token** (platform.claude.com/docs, models/sonnet-5-5/overview). Giá tính theo model ĐƯỢC YÊU CẦU; model không có trong bảng bị từ chối (`refused_model`). Vẫn ghi chi phí thật của lần thử |

### Lệch nhỏ so với kế hoạch khi làm (đã ghi)

- `eng_purge_preview` đếm thêm ba khóa `studio_step_sources`, `studio_sources`, `studio_template_keys` (kế hoạch chỉ đếm 5 khóa): các test cũ yêu cầu bản đếm trước khi xóa có đúng các khóa của biên nhận xóa.
- Test cũ sửa theo thay đổi chủ ý: danh sách loại file của bucket có thêm `.docx` (`practiceFiles`, `fileStorage`, `storageRules`), thông báo `eng_register_file` nói "pdf, png, jpeg, webp and docx".
- Test `approve` của kế hoạch dùng `base_updated_at: "other"` (5 ký tự) bị schema từ chối trước khi tới chỗ so khóa; dùng một mốc thời gian đủ dài.

### Tiêu chí đạt

`typecheck`, `lint`, `test` (gồm test database: RLS, tự chấm chỉ cho mẫu Studio, Đúng/Sai → engine, kết quả một lần mỗi lần làm, xóa dữ liệu một em), `gen:config`, E2E "Studio" với `AI_FAKE=1` (CI), review Opus. Chi phí AI trong tháng ≤ $10.

### Sửa sau review Opus (06/11/2026, `0024` chưa áp ở đâu nên sửa thẳng trong file)

| Nhóm | Sửa |
|---|---|
| Chi phí AI | Cổng AI khóa theo gia đình (`pg_advisory_xact_lock`) và GHI chỗ đặt trước giá xấu nhất của lần gọi ngay trong khóa; từ chối khi đã chi + giá xấu nhất ≥ trần; kiểm lại ở ĐẦU mỗi vòng thử (kể cả thử lại và đổi `tool_choice`). Thời gian mỗi lần gọi = min(240 s, còn lại − 20 s), còn dưới 60 s thì không gọi; lỗi hết giờ / 5xx ghi giá ước tính phần đầu vào (không ghi 0). Giá chính thức $2 / $10, tính theo model ĐƯỢC YÊU CẦU, model không có trong bảng bị từ chối (`refused_model`). `AI_FAKE` chỉ khi không phải production (trừ CI). Bản thử (ALLOW_REAL_LEARNERS=false) không bật AI cho gia đình có em thật. |
| Riêng tư | Khung đề giấy Studio gắn với MỘT em (`test_frames.learner_id`): gia sư em khác không đọc được; kết quả / bài giao của em khác không dùng được; xóa dữ liệu một em xóa luôn khung (đếm trước khi xóa cùng khóa `studio_frames`). Con không bao giờ thấy đáp án mẫu của câu mở. |
| Đúng đắn | Duyệt kiểm lại kỹ năng ⊆ danh sách Studio của em; "đúng" chỉ đếm kết quả `correct`; Kết quả bài không ghi được lần đầu sẽ được ghi lại khi mở tab "Cần thầy/cô xem"; khóa lạc quan so mốc thời gian (không so chữ, không phụ thuộc múi giờ phiên); không giao được bản đã có bản sửa mới hơn; trùng mã phần / bài đọc chặn Duyệt; file Word quá dài bị từ chối rõ ràng (không cắt ngầm), file Word giải nén > 20 MB bị từ chối; chữ tiếng Việt trong dữ liệu SQL đổi sang mã, hiển thị qua `lib/copy/vi.ts`. |

Vòng review thứ hai (06/11): chi phí AI của bản nháp không cộng chỗ đặt trước đã giải phóng; chỉ một chỗ đặt trước CHƯA giải phóng của đúng gia đình mới được giải phóng (một lần); lỗi hết giờ / 5xx ghi giá xấu nhất (đầu vào ước tính + toàn bộ phần đầu ra cho phép); ghi lại Kết quả bài chỉ cho lần làm đã sẵn sàng, bỏ qua em thật khi `ALLOW_REAL_LEARNERS=false`, và một lỗi chỉ ghi một dòng mỗi giờ cho mỗi lần làm; danh sách khung đề chỉ gồm khung của gia đình và khung Studio của đúng em; `eng_same_instant` là STABLE; bỏ chữ ký hàm cũ của bản nháp đầu.

**Giới hạn đã biết:** bảo vệ file Word giải nén (> 20 MB) đọc kích thước khai báo trong thư mục zip; file zip cố tình khai sai không bị chặn ở bước này. Chỉ người lớn trong gia đình tải file lên nên chấp nhận ở B1.

## Session-log quick fix (07/11/2026)

Nhánh `feature/session-log-quickfix`. Kế hoạch: `docs/superpowers/plans/2026-11-07-session-log-quickfix.md`.

**Đã làm (không đổi cơ sở dữ liệu, API, zod, giới hạn):**
- Tìm không cần dấu ở mọi ô chọn có ô tìm kiếm (`lib/text/fold.ts` → `foldVi`, dùng trong `DomainTabs`): Ghi buổi học (kỹ năng + điểm cần củng cố), duyệt bài viết (nhãn), giao bài luyện. Ghi kết quả bài và Studio dùng danh sách thường (không có ô tìm kiếm).
- "Kỹ năng đã luyện hôm nay": dòng "Đã chọn n" + thẻ đã chọn có nút ✕ (chỉ khi chưa lưu). Từ khóa tìm được giữ sau khi chọn.
- Nút "Như buổi trước": THÊM kỹ năng đã luyện (chỉ kỹ năng còn trong bộ hiện tại) và điểm củng cố (chỉ nhãn còn dùng được và không bị ẩn, tối đa 3) của buổi trước vào những gì đã chọn, không thay thế; nút ẩn khi không còn gì để thêm; dòng "Đã thêm …" mất khi bạn đổi lựa chọn. Phụ huynh bấm nút này thì chép từ buổi gần nhất mà phụ huynh thấy được (ghi chú được chia sẻ), giống khung "Buổi trước". Không chép ngày, "Hôm nay học", lời nhắn, ghi chú phụ huynh, hỏi lại. `loadLastNote` đọc thêm `practised_target_ids`.
- Giữ tối đa 3 điểm củng cố (Q1); không chép "Hôm nay học" (Q2).

**Thử trên preview:**
1. Đăng nhập gia sư thử → An (thử) hoặc Nguyên (thử) → **Ghi buổi học**.
2. Ô tìm kỹ năng: gõ `doc` hoặc `dieu kien` (không dấu) → ra kết quả.
3. Chọn 3 kỹ năng → thấy "Đã chọn 3" và 3 thẻ; bấm ✕ một thẻ → còn 2.
4. Lưu buổi. Mở "Ghi buổi học" lần nữa → bấm **Như buổi trước** → kỹ năng + điểm củng cố của buổi trước được điền sẵn.

**SQL cần phụ huynh áp:** không có.

**Trạng thái:** ĐÃ GỘP (PR #23).

## W1 · Ghi chú dạy học + Hồ sơ đầu vào + Góp ý về app (08/11/2026)

Code trên nhánh `feature/w1-notes-feedback`, **chờ phụ huynh duyệt PR** (đã review Opus, đã sửa các lỗi trung bình / thấp). Spec `docs/superpowers/specs/2026-11-08-tutor-workdesk-design.md` (§3, §4 W1, §6), luật `docs/DOMAIN.md`, kế hoạch `docs/superpowers/plans/2026-11-08-w1-notes-feedback.md`. Không AI; con không thấy gì mới.

### Đã làm

| Việc | Ở đâu |
|---|---|
| Thầy/cô của em sửa 4 ô **Ghi chú dạy học** (Đang tập trung vào · Cách giải thích hợp với con · Lỗi hay lặp lại · Cần tránh). Mỗi lần lưu là một dòng mới, lịch sử giữ đủ; phụ huynh chỉ xem | thẻ trên `/learners/[id]/levels` (Hồ sơ cấp) |
| Thầy/cô ghi **Hồ sơ đầu vào**: mục tiêu (kèm mốc), điểm mạnh / yếu ban đầu theo 7 mảng, ghi chú | cùng trang |
| **Góp ý về app**: thầy/cô hoặc phụ huynh gửi (Lỗi / Khó dùng / Đề xuất / Câu hỏi + màn nào); phụ huynh đổi trạng thái (Mới · Đang sửa · Đã sửa · Không làm) và trả lời; chọn "Không làm" thì bắt buộc có lý do | trang `/feedback`, nút "Góp ý về app" ở đầu mọi trang của người lớn (mang theo tên màn đang mở) |
| Xóa dữ liệu một em xóa luôn ghi chú dạy học + hồ sơ đầu vào của em đó (góp ý về app thuộc gia đình, không xóa) | `eng_purge_learner` / `eng_purge_preview` |

### SQL cần phụ huynh áp

✅ **ĐÃ ÁP 08/11/2026** (workflow "Apply database migrations" trên nhánh `feature/w1-notes-feedback`, run 42442716324; lần chạy thứ hai: không còn gì để áp). Từ đây **không sửa `0025`**; thay đổi = migration mới.

**`db/migrations/0025_workdesk_w1.sql`** — áp **TRƯỚC khi thử preview hoặc gộp** (chỉ thêm; chạy lại an toàn; cần `0024` đã áp). Chưa áp thì trang Hồ sơ cấp và `/feedback` hiện một dòng báo "chưa dùng được vì cơ sở dữ liệu chưa cập nhật" thay vì lỗi. Migration kế tiếp sau này là **0026**.

### Cách thử trên preview (5 bước)

1. Đăng nhập tài khoản **thầy/cô của Nguyên (thử)** → thẻ của Nguyên (thử) → **Hồ sơ cấp**. Cuộn tới hai thẻ mới "Hồ sơ đầu vào" và "Ghi chú dạy học".
2. Bấm **Cập nhật hồ sơ** → thêm một mục tiêu (ví dụ "Thi vào 10", mốc 06/2027), gõ một điểm mạnh và một điểm yếu → **Lưu hồ sơ**. Hồ sơ hiện lại đúng chữ vừa gõ.
3. Ở thẻ **Ghi chú dạy học** bấm **Sửa**, điền ô "Đang tập trung vào" và "Lỗi hay lặp lại" → **Lưu** ("Đã lưu."). Sửa lại ô đầu lần nữa và lưu: chữ mới hiện ra (chữ cũ vẫn nằm trong lịch sử).
4. Bấm **Góp ý về app** ở đầu trang → chọn "Khó dùng", viết vài chữ → **Gửi**. Dòng mới hiện ra với trạng thái **Mới**. (Thầy/cô chỉ thấy các góp ý do chính mình gửi.)
5. Đăng xuất, đăng nhập **phụ huynh** → Hồ sơ cấp của Nguyên (thử): ghi chú và hồ sơ hiện ở chế độ chỉ xem, không có nút Sửa. Vào **Góp ý về app**: thấy góp ý của cả nhà; đổi trạng thái sang "Đang sửa" + trả lời → đăng nhập lại thầy/cô: thấy trạng thái và lời trả lời. Thử chọn "Không làm" không ghi lý do: app nhắc phải ghi lý do. Đăng nhập tài khoản của **con**: không thấy gì mới.

### Tiêu chí đạt (spec §6 W1)

- Thầy/cô sửa được 4 ô Ghi chú dạy học; lịch sử giữ đủ (mỗi lần lưu là một dòng mới, không sửa đè).
- Gửi được góp ý về app; thầy/cô thấy trạng thái phụ huynh đổi và lời trả lời.
- Con không thấy gì mới (học sinh không đọc được bảng nào của W1).
- Chỉ thầy/cô của em ghi được ghi chú / hồ sơ đầu vào; phụ huynh chỉ xem; xóa dữ liệu một em xóa đúng hai bảng đó.

### Giả định (chờ phụ huynh)

Các điểm dưới đây chưa có trong spec; tôi chọn mặc định như sau, phụ huynh đổi được ở lát sau:

1. **Ai thấy góp ý nào (M5):** phụ huynh thấy **tất cả** góp ý của gia đình; thầy/cô chỉ thấy góp ý **mình gửi** (kèm trạng thái và lời trả lời). Thầy/cô hết quan hệ hiệu lực với mọi em của gia đình thì không gửi, không đọc được nữa. (Lý do: riêng tư giữa các thầy/cô, DOMAIN §2.)
2. **Bản preview (M4):** khi `ALLOW_REAL_LEARNERS=false`, trang `/feedback` và hai API góp ý chỉ dùng được với gia đình **không có em thật**; gia đình có em thật nhận 404.
3. **"Không làm" (L4):** phải kèm lý do trả lời (app và cơ sở dữ liệu đều chặn). Danh sách chỉ hiện lời trả lời của lần cập nhật **mới nhất** (cập nhật sau mà không có lời thì không hiện lời cũ).
4. **Giới hạn hồ sơ đầu vào:** tối đa 12000 ký tự cả hồ sơ (ngoài giới hạn từng ô); quá thì báo "Hồ sơ đầu vào quá dài hoặc sai mảng".
5. **Mã gửi (`client_id`):** 8–90 ký tự; gửi lại cùng mã với nội dung khác bị từ chối (409), cùng nội dung thì coi như gửi lại (không tạo dòng thứ hai).
6. **Chữ "AI":** thẻ Ghi chú dạy học ghi "Khi có AI soạn nháp, AI sẽ đọc mục này" (AI chưa đọc ở W1).
7. **Nhật ký:** gửi / cập nhật góp ý ghi `audit_log` (`app_feedback.sent` / `app_feedback.updated`, chỉ loại / trạng thái, không có chữ).

### Sửa sau review Opus (08/11/2026; `0025` chưa áp ở đâu nên sửa thẳng trong file)

Ghi chú dạy học đọc dòng mới nhất của **từng ô** (không mất ô cũ sau nhiều lần sửa ô khác); chưa áp `0025` thì trang báo nhẹ thay vì lỗi 500; lưu nhiều ô bị lỗi giữa chừng thì báo ô nào đã lưu và tải lại, thử lại dùng lại cùng mã; phạm vi xem góp ý theo vai; mã `client_id` bị dùng lại cho nội dung khác bị chặn (23505); mã tối đa 90 ký tự; thêm nút "Góp ý về app" ở mọi trang người lớn.

### Tiêu chí kiểm tra

`typecheck`, `lint`, `test` (unit 1046 · database 605, gồm RLS từng vai, gia sư hết hạn, gia đình khác, xóa dữ liệu một em), `test:e2e --list` liệt kê 7 test W1 (chạy trong CI với Supabase local).

## W2 · Giáo trình (08/11/2026)

**Trạng thái:** code trên nhánh `feature/w2-curriculum` (dựa trên `feature/w1-notes-feedback`), chờ CI + review Opus + phụ huynh duyệt PR.

**SQL: `0025_workdesk_w1.sql` và `0026_curriculum.sql` ĐÃ ÁP (08/11, workflow "Apply database migrations"; chạy lại lần 2 không còn gì để áp).** Không sửa hai file này nữa. Chưa áp 0026: Ghi buổi vẫn chạy như cũ (không có ô "Unit đã dạy"); trang Giáo trình báo lỗi tải.

### Đã làm
| Việc | Ở đâu |
|---|---|
| 6 bảng: `curricula` (của một em, không có `kind`), `curriculum_versions` (nháp → đã duyệt → thay bằng bản mới; đã duyệt bất biến), `curriculum_units` + `curriculum_unit_points` (sinh lúc Duyệt; mỗi dòng nối = 1 nhãn trong danh sách đóng), `curriculum_unit_events` (chỉ thêm), `lesson_note_units` | `0026` mục 2–3 |
| Thêm giáo trình / Nạp mục lục (PDF) / Soạn tay / Sửa = bản mới / Bỏ nháp: gia sư hoặc phụ huynh. **Duyệt: chỉ thầy/cô của em** (D-W8) | `0026` mục 4, `lib/curriculum/handlers.ts` |
| AI đọc mục lục: `prompts/curriculum-toc.v1.md`, tool bắt buộc, code kiểm (số Unit liền mạch, mã trùng, điểm ngoài danh sách → "cần xem"), trần $10, `ai_runs` purpose `curriculum_toc` | `lib/curriculum/{tocTool,extract,normalize,validate}.ts` |
| Màn duyệt rộng: dòng cần xem lên đầu, thanh dính đáy "Còn n dòng cần xử lý · Duyệt", lý do sửa/bỏ (không bắt buộc), Tốt/Tạm/Phải sửa nhiều | `/curricula/versions/[id]` |
| "Đang học đến" + độ phủ (đúng 3 ví dụ DOMAIN §5.1), trạng thái Unit | `lib/curriculum/progress.ts`, `/learners/[id]/curricula`, `/learners/[id]/curricula/[curriculumId]` |
| Ghi buổi: "Unit đã dạy hôm nay" → đề xuất "Đang học" (thầy/cô bấm) | `SessionNoteForm`, `eng_write_lesson_note_v3` |
| 13 nhãn dạng câu nghe (B 8 · A 5) mang nhóm mảng Nghe (R7) | `content/tags/listening_*.json`, `0026` mục 6 |
| Xóa dữ liệu một em gồm 6 bảng mới | `0026` mục 8 |

### Cách thử trên preview (gia đình thử, AI bật ở Cài đặt AI)
1. Đăng nhập gia sư Nguyên → thẻ Nguyên (thử) → **Giáo trình** → Thêm giáo trình: "Destination C1 & C2", ghi chú cấp "C1–C2", chọn PDF trang mục lục → **Cho AI đọc mục lục**.
2. Chờ 1–2 phút → màn duyệt: kỳ vọng 26 Unit đúng thứ tự, mục "Cần xem" ở trên, nút Duyệt tắt. Sửa / "Đã xem" / "Tạo nhãn riêng" (vd "Thì hiện tại" → nhóm "Thì") cho từng dòng → Duyệt.
3. "Cập nhật trạng thái Unit": U1–U12 Đã học, U3 Bỏ qua, U13 Đang học → thẻ hiện "Đang học đến U13", "Đã học 11/25 Unit · 44 %".
4. Ghi buổi học → chọn U14 → Lưu → bấm "Đặt U14 là “Đang học”".
5. Đăng nhập phụ huynh → mở bảng nối: thấy chi phí AI, không có nút Duyệt; "Sửa mục lục / bảng nối" tạo bản 2.
6. Đăng nhập Nguyên (thử): không có gì mới; `/learners/<id>/curricula` = 404.

### Thử AI bằng dùng thật (spec §8)
Lần đầu gia sư nạp mục lục thật = lần thử. Sau khi duyệt: `npm run report:curriculum-ai` → dán bảng vào đây. Phải sửa > 20 % dòng → **dừng**, chỉnh công thức (v2) và chạy `npm run golden:curriculum -- <pdf>` trước khi nạp quyển tiếp theo.

| Giáo trình | Bản | Duyệt ngày | Lần gọi AI | Token vào / ra | Chi phí | Dòng AI | Phải sửa | Đánh giá | Kết luận |
|---|---|---|---|---|---|---|---|---|---|
| (chờ lần dùng thật) | | | | | | | | | |

### Giả định chờ phụ huynh
G1–G14 ở đầu `docs/superpowers/plans/2026-11-08-w2-curriculum.md`.

### Tiêu chí đạt (spec §6 W2)
- [ ] PDF mục lục Destination → AI ra 26 Unit đúng thứ tự (bộ đề chuẩn), gia sư duyệt
- [ ] Nối Unit → nhãn chỉ trong danh sách đóng
- [ ] "Đang học đến" đúng 3 ví dụ DOMAIN §5.1
- [ ] Sửa sau duyệt tạo v2; bằng chứng cũ không đổi
- [ ] Nhãn nghe chọn được trong ô chọn

## Khung bàn làm việc (08/11/2026)

**Trạng thái:** code trên nhánh `feature/workdesk-shell` (**PR #27**, bản nháp; dựa trên `main` sau khi gộp W2 — PR #26). Đã sửa theo review Opus: Chờ duyệt đọc hộp duyệt theo con trỏ (≤ 5 trang × 100) và ghi "≥ n" + lời nhắc "Có thể còn bài cũ hơn" khi chưa đọc hết; không bao giờ ghi "Không có gì chờ duyệt" khi một phần không đọc được; "Về trang chủ" ở trang của một em về `/?learner=<id>` (`deskHref`). Chờ CI (job "E2E smoke" chạy `tests/e2e/shell.spec.ts`) + review Opus + phụ huynh duyệt PR.

**SQL cần áp: không có.** Không migration, không route API mới, không AI.

**K1–K16 đã duyệt 08/11** (plan `docs/superpowers/plans/2026-11-08-workdesk-shell.md`, mục Assumptions): tên "Bàn làm việc" (K1); mục W3/W5 hiện mờ "Sắp có", "Tổng hợp góp ý" ẩn (K2); 2 mục Buổi học + Giao bài (K3); chưa có lịch buổi học (K8); phụ huynh xem từng em, nút chọn em ở thanh trên (K4, K9); câu cuối cột đã sửa (K14); các mục còn lại theo đề xuất.

### Đã làm
| Việc | Ở đâu |
|---|---|
| Mô hình cột trái là dữ liệu thuần + bảng đường dẫn → mục đang mở / tên màn góp ý / đổi em | `lib/shell/{nav,paths,shell,load}.ts` |
| Thanh trên + cột trái cố định 220 px (điện thoại: nút "Các phần" mở ngăn kéo), chọn An / Nguyên giữ nguyên phần đang mở | `components/shell/*` |
| Một layout cho mọi trang `/learners/[id]/**` (học sinh / ngoài phạm vi = 404 trơn); 17 trang bỏ `AppHeader` và `<main>` | `app/learners/[id]/layout.tsx` |
| 9 trang người lớn khác bọc khung: `/review*`, `/studio/new`, `/studio/drafts/[id]`, `/curricula/versions/[id]`, `/feedback`, `/settings/ai` | `app/**` |
| Trang chủ người lớn = **Bàn làm việc** của một em: nút "Ghi buổi học hôm nay" → Chờ duyệt · n → Cần chú ý → 3 khung (Hồ sơ · Giáo trình · Buổi học & bài giao); thay `LearnerCard` | `app/page.tsx`, `components/desk/*`, `lib/desk/*` |
| Trang **Chờ duyệt** của từng em: bảng gọn, lọc theo loại, cũ nhất trên cùng, chỉ có liên kết "Mở" (không duyệt một cú bấm) | `/learners/[id]/inbox` |
| Màn của con không đổi (test canh file + e2e) | `tests/unit/shellPages.test.ts` |

### Cách thử trên preview (tài khoản thử)
1. Gia sư Nguyên (thử): thấy cột trái; "Bàn làm việc" sáng; "Chờ duyệt" ngay dưới tiêu đề, không phải cuộn (máy tính 1366×768).
2. Bấm lần lượt từng mục cột trái; "Hồ sơ học sinh" hiện các trang con (Điểm cần chú ý, …). "Bản đồ kiến thức" và "Lộ trình" mờ, ghi "Sắp có".
3. "Chờ duyệt": bấm các nút lọc; bấm "Mở" một dòng → sang đúng trang duyệt cũ.
4. Phụ huynh: bấm "An" / "Nguyên" ở thanh trên khi đang ở "Điểm cần chú ý" → sang "Điểm cần chú ý" của em kia. Cột trái có nhóm "Phụ huynh" (Cài đặt AI, Xóa dữ liệu của em).
5. Điện thoại: bấm "Các phần" mở cột trái; trang không bị kéo ngang.
6. Đăng nhập em (thử): trang của con như cũ, không có cột trái.

### Cần phụ huynh quyết sau khi thử
K8 (lịch buổi học thuộc lát nào: chưa có bảng lịch), và xem lại K1/K2/K3/K9 trên preview. W3 trở đi: trang mới nằm trong layout, **không** dùng `AppHeader` / `<main>`.

### Tiêu chí đạt
- [ ] Gia sư và phụ huynh thấy bố cục giống bản bấm thử
- [ ] Mỗi link cột trái mở được với đúng người; người khác 404
- [ ] Chờ duyệt không có nút duyệt; "Mở" sang đúng trang
- [ ] Điện thoại 390 px không cuộn ngang; ô bấm ≥ 44 px
- [ ] Màn của con không đổi; link cũ vẫn chạy
- [ ] CI xanh (typecheck, lint, unit, E2E smoke); review Opus xong

## W3 · Mức điểm kiến thức + Bản đồ kiến thức + Nạp bài đã làm (08/11/2026)

**Trạng thái:** code trên nhánh `feature/w3-points-import` (dựa trên `main` sau khi gộp W1, W2 và khung bàn làm việc — PR #27), chờ CI + review Opus + phụ huynh duyệt PR.

**SQL: `0027_points_import.sql` và `0028_seed_point_policy_pp_0_1.sql` ĐÃ ÁP 08/11** (workflow "Apply database migrations", run 42488755421: "applied 0027_points_import.sql", "applied 0028_seed_point_policy_pp_0_1.sql", lượt chạy thứ hai "applied 0 file(s)"). `0025` và `0026` đã áp từ 08/11. Chỉ thêm, không sửa gì đã có; không sửa `0027`/`0028` nữa.

**H1–H7 đã duyệt 08/11** (plan `docs/superpowers/plans/2026-11-08-w3-points-import.md`, mục Assumptions): ngưỡng `PP-0.1` đúng §5.2 (H1); "nguồn khác" của mức 4 = mẫu đề khác (H2); Bản đồ kiến thức là trang riêng (H3); nhãn đọc/nghe cùng engine điểm (H4); mức 3–4 xác nhận từng điểm, không "xác nhận tất cả" (H5); bài nạp chỉ có câu đóng, câu tự luận chỉ ở khung giấy (H6); `provenance='imported'` là giá trị mới (H7).

### Đã làm
| Việc | Ở đâu |
|---|---|
| Sổ điểm **tách riêng** khỏi kỹ năng (S7a): `point_policies`, `point_decisions` (chỉ thêm), `point_state` (dẫn xuất, tính lại được). Lý do tách: khóa theo nhãn (`error_tags.key`) thay vì mục tiêu, nên không đụng bậc kỹ năng đang chạy | `0027` mục 2–5 |
| Chính sách `PP-0.1` đưa vào bằng `gen:config -- --new` (khóa trong `content/config.lock.json`, không sửa được) | `content/point_policy_PP-0.1.json`, `0028` |
| Engine điểm thuần, cùng kỷ luật S7a: **không tự hạ bậc**; app tự đặt mức 1–2; mức 3–4 chỉ **đề xuất**; một đề xuất mở cho mỗi (em, điểm); không đề xuất / gắn cờ lại cùng bằng chứng; ⚑ khi 2/3 câu gần nhất sai; sửa tay mức 1–2 giữ nguyên khi bằng chứng chưa đổi (B2) | `lib/engine/points/*` |
| Đề xuất điểm nằm trong **cùng tab "Kỹ năng"** của Hộp duyệt, mỗi điểm một thẻ: thầy/cô của em bấm Xác nhận / Chưa (có lý do); phụ huynh chỉ xem. Cũng hiện trong "Chờ duyệt" của em, nhưng chỉ là liên kết | `/review/skills`, `components/points/*`, `lib/desk/pending.ts` |
| **Bản đồ kiến thức** `/learners/[id]/knowledge` (mảng › nhóm › điểm, thang 4 ô có chữ, bằng chứng từng câu Đúng/Sai, "trong giáo trình …"); "Tính lại mức điểm từ đầu"; mục cột trái "Bản đồ kiến thức" đã sáng | `lib/points/*`, `lib/shell/nav.ts` |
| **Nạp bài đã làm**: thầy/cô hoặc phụ huynh tải file bài con làm (ảnh/PDF) + file đáp án (PDF/ảnh/Word) + ngày làm thật + mức hỗ trợ → AI đọc (`prompts/read-answers.v1.md`, bỏ dấu chữa, câu không chắc = "Cần xem") → app **so đáp án bằng code** → thầy/cô xem, sửa, chọn nhãn trong danh sách đóng → **chỉ thầy/cô của em** xác nhận | `/learners/[id]/imports/new`, `/imports/[id]`, `lib/import/*` |
| Bài đã nạp thành một mẫu `imported` + một lần làm `provenance='imported'` + kết quả từng câu. **Không** là "lần làm đầu" của bước nào đã giao (R2): bậc kỹ năng S7a không đổi (có test). Con không thấy bài nạp | `0027` mục 7–8 |
| Chống nạp trùng: cùng mã băm file bài, hoặc cùng tên đề + ngày; muốn nạp lại phải đánh dấu "Đây là lần làm khác" | `eng_create_import` |
| Xóa dữ liệu một em gồm các bảng mới (đối chiếu từng dòng) | `0027` mục 10 |

### Cách thử trên preview (gia đình thử; phụ huynh bật AI ở Cài đặt AI)
1. Đăng nhập gia sư Nguyên (thử) → cột trái **Giao bài** → **Nạp bài đã làm**. Tên đề "Progress Test 1–12", chọn file bài (ảnh hoặc PDF) + file đáp án, ngày làm là một ngày đã qua, mức hỗ trợ "Tự làm rồi chữa cùng thầy/cô" → **Cho AI đọc**.
2. Chờ 1–3 phút → màn "Xem và xác nhận bài nạp": 60 câu, các câu "Cần xem" ở trên, nút **Xác nhận và tính mức** tắt cho tới khi mọi câu xong ("Còn n câu cần xử lý"). Đánh Đúng/Sai cho câu AI không chắc, chọn nhãn cho câu chưa có nhãn → Xác nhận.
3. Nạp **thêm một lần nữa** (bài khác hoặc làm ở ngày khác, ngày khác với lần đầu): một lần nạp đơn lẻ chỉ đủ lên "Đang tiến bộ", mức "Tự làm được" cần bằng chứng ở ít nhất 2 ngày.
4. Hộp duyệt → tab **Kỹ năng**: dưới "Điểm kiến thức" có đề xuất lên "Tự làm được". Mở "Xem điều kiện" → Xác nhận từng điểm.
5. **Bản đồ kiến thức** của Nguyên: điểm vừa xác nhận ở "Tự làm được"; mở "Bằng chứng từng câu" thấy Đúng/Sai (không có điểm số).
6. Phụ huynh: thấy Bản đồ và đề xuất nhưng chỉ có dòng "Chờ thầy/cô xác nhận", không nút Xác nhận. Nạp lại đúng file đó → báo "có thể đã nạp rồi".
7. Đăng nhập Nguyên (thử): không có gì mới; `/learners/<id>/knowledge` và `/learners/<id>/imports/new` = 404.

### Thử AI bằng dùng thật (spec §8)
Lần nạp Progress Test thật đầu tiên = lần thử. Ghi lại: chi phí (`ai_runs`, purpose `read_answers`) và **% câu gia sư phải sửa** (Đúng/Sai hoặc nhãn). Sửa > 20 % → **dừng**, chỉnh `read-answers.v1` (bản v2) trước khi nạp đề khác. Chạy thử bằng `AI_FAKE=1` dùng `tests/fixtures/import/fake-read-answers.json` (60 câu từ đề Progress Test thật: 51 đúng, câu 50 "across" sai, 3 câu "Cần xem").

| Đề | Ngày nạp | Lần gọi AI | Chi phí | Câu AI đọc | Phải sửa | Kết luận |
|---|---|---|---|---|---|---|
| (chờ lần dùng thật) | | | | | | |

### Quyết định kỹ thuật cần biết
- **Có đường "Soạn tay" cho Nạp bài** (sau review Opus): AI tắt / chưa đồng ý / hết trần / đọc lỗi thì thầy/cô vẫn nạp được: bài vào thẳng bản nháp trống, tự gõ từng câu ở "Thêm câu"; app vẫn so đáp án bằng code và chỉ thầy/cô xác nhận.
- AI đọc được **ảnh** (PNG/JPG/WebP) nhờ một loại tài liệu mới `image` trong `lib/ai/request.ts`; file đáp án Word được đổi thành chữ trên máy chủ như Studio.
- Không gửi gì do người gõ cho AI (kể cả tên đề); chỉ gửi hai file + danh sách nhãn.
- Làm cùng thầy/cô ("Làm cùng thầy/cô") chỉ nâng tối đa lên mức "Đang tiến bộ" (đọc từ `supportCapLevel` của chính sách).

### Sau review Opus (08/11) — đã sửa trên cùng nhánh
Migration `0027` / `0028` lúc đó chưa áp nên sửa thẳng `0027` (vẫn idempotent; CI áp hai lần). **Cập nhật: đã áp 08/11, run 42488755421 — không sửa nữa.**
- **Lỗi chặn:** trang `/imports/<id>`, thăm dò trạng thái và hết giờ ("timeout") không còn lỗi 500 với bài đang đọc / đọc lỗi (giá trị mặc định của cột là `{"items": []}`, trước đây bị từ chối); chờ quá lâu tính từ lần đổi gần nhất, không từ lúc tạo. Test e2e đếm đúng thẻ đề xuất (`li[data-testid^="point-proposal-"]`).
- **Mức điểm tự cập nhật sau việc thường ngày:** mọi chỗ chạy engine kỹ năng (nộp bài, duyệt, bài ôn, quyết định "Cần xem" ở Studio) giờ cũng tính lại điểm; cả khi ghi buổi học có Unit, đổi trạng thái Unit, duyệt giáo trình (fail-soft, không cần "Tính lại"). Mức 1 từ Unit cần **đã dạy ở một buổi** (có ghi chú buổi học gắn Unit đó), không chỉ "Đang học".
- **Soạn tay:** `eng_create_import(..., p_manual)` → bản nháp trống; `eng_retry_import_read` (ai_failed → reading "Thử lại" trên **cùng** bài, không tạo bài trùng; hoặc → draft "Soạn tay"); nút Thử lại / Soạn tay / Bỏ bài này ở màn lỗi, "Bỏ bài này" cả khi đang chờ; "Thêm câu" ở màn xem. Bỏ bài (discard) giải phóng file để nạp lại; bài `ai_failed` chưa bỏ vẫn chặn trùng.
- **Chờ duyệt của em** có dòng "Bài nạp" (đang đọc / nháp / đọc lỗi) chỉ là liên kết tới `/imports/<id>` (`eng_import_pending`); phụ huynh thấy "Chờ thầy/cô".
- **Câu để trống = SAI** (đã có cơ hội làm), nhất quán với S7a và Studio; câu "Chỉ ở giấy" vẫn không tính. 10 trống + 4 đúng không còn là 100 %.
- **Số câu theo phần:** câu nhận diện bằng (phần, số); đề có Phần I 1–10 và Phần II 1–10 giữ đủ 20 câu (số lưu là vị trí trên giấy, số gốc nằm trong tên câu); (phần, số) trùng không bị bỏ ngầm, cả hai hiện "Cần xem". Câu cùng ngày xếp theo **số**, không theo chữ.
- **Ảnh có tên con: phương án A đã duyệt 08/11 (che/cắt trước khi tải; AI được dặn bỏ qua tên).** Chữ trên trang đổi từ "Không gửi tên…" thành lời nhắc che/cắt tên, lớp, trường trước khi tải; `read-answers.v1` dặn mô hình bỏ qua và không bao giờ xuất tên / lớp / trường. Không có công cụ cắt ảnh trong app. D-W7 giữ nguyên.
- **Ảnh > 3,7 MB** bị từ chối ngay khi tải (có lời nhắc rõ); PDF giữ giới hạn cũ. Máy chủ **tính lại mã băm** file bài từ file đã lưu (khớp mã trình duyệt gửi, nếu không báo `bad_hash`).
- **⚑ "giữ hoặc hạ":** thầy/cô của em có thêm nút **Hạ xuống "Đang tiến bộ"** (lý do bắt buộc) cạnh "Giữ mức": ghi một dòng MANUAL chỉ-thêm trả lời đúng ⚑ đó, engine không nâng lại trên cùng bằng chứng. Phụ huynh chỉ xem.
- **Bài nạp không phải bài đã giao:** không còn hiện ở "Bài đã giao", thao tác bước, biểu mẫu ngoài app.
- **Bằng chứng lưu trong sổ** giới hạn 400 câu gần nhất; một điểm lỗi không làm hỏng cả vòng ghi của em (hàm trả thêm `failed`).
- Nhỏ: mức 4 cần ≥ 2 câu đúng **chính chúng** từ nguồn mới (H2); trần hỗ trợ đọc từ `supportCapLevel`; bỏ dấu "Chỉ ở giấy" trả lại kết quả trước đó; sửa chú thích 0027 về cổng AI.
- **Chưa làm / lệch so với DOMAIN:** DOMAIN cho phép phụ huynh đánh dấu Đúng/Sai ở hàng "Cần xem"; hiện vẫn **chỉ thầy/cô** làm (R8, chặn ở máy chủ và cơ sở dữ liệu) — đổi cần đổi cả quyền ở SQL, để quyết định riêng.

### Sau review lần 2 (08/11/2026) — `0027` sửa tại chỗ (lúc đó chưa áp; đã áp 08/11, run 42488755421)
- Nhãn mảng dài như "2024-2025 Part 1-10" không còn làm tràn số nguyên (chỉ lấy 9 chữ số đầu, khớp với thứ tự trong code).
- Chỉ **phiên bản giáo trình đã duyệt** mới cho "Unit đã dạy" và danh sách điểm; bản đã thay thế thì không.
- `eng_apply_point_results` trả thêm `failed_keys` (nhãn, mã lỗi, lời lỗi, tối đa 20); máy chủ ghi vào `app_errors` khi có điểm bị bỏ qua.
- **Hạ mức** ⚑ cũng trả lời "Chưa" (tự động, lý do "Đã hạ mức theo cờ ⚑") cho đề xuất đang mở của điểm đó, để không còn đề xuất không xác nhận được; engine đề xuất lại được khi có bằng chứng mới.
- Câu để trống trong app được đếm là sai ở mọi nơi (tóm tắt màn xác nhận, `checked` của kiểm tra tự động, nhật ký).
- Khóa giữ sau "Hạ mức" chỉ tính **câu đã được tính**: ghi chú buổi học hay bài có hỗ trợ không nâng lại mức; câu tự làm mới thì có.
- Nhỏ: so sánh mã bài làm trong hộp duyệt chỉ ép kiểu khi đúng dạng uuid; thử lại đọc khi file đã mất thì đánh dấu lỗi AI (không để "đang đọc"); nút gửi của "Hạ mức" có nhãn riêng; trang nạp bài dặn cách xử lý ảnh lớn/HEIC (chụp màn hình hoặc xuất JPEG dưới 3,7 MB).

### Tiêu chí đạt (spec §6 W3)
- [ ] Nạp Progress Test: 60 câu, câu không chắc lên đầu, không xác nhận một cú bấm
- [ ] Thầy/cô xác nhận xong thì mức điểm tính lại, đề xuất 3–4 vào tab Kỹ năng
- [ ] Phụ huynh không xác nhận được; con không thấy bài nạp, mức, nhãn
- [ ] Bản đồ kiến thức đúng mức, bằng chứng từng câu Đúng/Sai
- [ ] Nạp trùng bị chặn; bậc kỹ năng S7a không đổi sau khi nạp

## UX vòng 1 (09/11/2026) — sau khi gia sư thử

Nhánh `feature/ux-tutor-round1` (dựa trên `main` sau PR #28). **SQL cần áp: không có.** Không API mới, không AI mới. Màn của con không đổi.

### Làm gì
1. **Ô chọn file:** mọi ô chọn file của người lớn (Giáo trình, Tạo bài từ đề, Nạp bài đã làm, Giao bài PDF + đáp án, Phiếu điểm ngoài) là một nút "📎 Chọn file" (cao ≥ 44 px, viền màu chính), tên file đã chọn hiện bên cạnh, nút đổi thành "Đổi file". Một thành phần dùng chung `components/ui/FilePicker.tsx`; ô gốc vẫn có (ẩn bằng mắt, nằm trong nhãn) nên bàn phím, đọc màn hình và e2e `setInputFiles` vẫn chạy. Ô chọn ảnh của con không đổi.
2. **Cấp:** đầu thẻ "Cấp đang học theo mảng" có nút "Xác nhận cấp 7 mảng" (còn mảng ước lượng, mở trang cấp khởi điểm) hoặc "Điều chỉnh cấp" — chỉ thầy/cô của em thấy. Thẻ Hồ sơ đầu vào có một dòng "Bước tiếp: xác nhận cấp 7 mảng →" khi còn mảng ước lượng. Bàn làm việc của thầy/cô có cảnh báo "Chưa xác nhận cấp khởi điểm". Phụ huynh không thấy gì thêm.
3. **Thẻ kỹ năng** (trang Kỹ năng đang theo dõi và tab Kỹ năng của Hộp duyệt): hiện "Một bài được tính là đạt khi: …" (các tiêu chí `check_vi` của chính kỹ năng, lấy từ bảng `targets` — là bản seed của `catalogue_v0.2.json`) và "Còn thiếu để lên Tự làm được: …" (các điều kiện bậc 3 chưa đủ, lấy từ điều kiện engine đã lưu cùng trạng thái, vốn đã tính theo chính sách AP-0.3; không số cứng trong code).
4. **Thang điểm kiến thức** (Bản đồ kiến thức, đề xuất điểm): mức 1 đọc **"Đã gặp"** (phụ huynh chốt 12/11: mức 1 chỉ ghi nhận điểm đã được dạy hoặc đã làm thử, đúng hay sai, nên không gọi là "Làm được khi có gợi ý" như kỹ năng); mức 2–4 cùng tên với kỹ năng; "Chưa thấy" cho chưa quan sát (không còn "Mới gặp"). Ghi điểm nhanh: giữ bắt buộc gõ số các câu sai (phụ huynh chốt 12/11).
5. **Ô chọn nhãn:** bỏ số nhỏ cạnh tên mảng ("Ngữ pháp 4"…); chỉ còn tên mảng.
6. **"Ghi kết quả bài" → "Ghi điểm nhanh (bài link)"** (thanh bên, tiêu đề, nút ở Bàn làm việc): ẩn chế độ "Đề có khung · bấm câu sai" khỏi màn này; nhập theo phần (tên phần không bắt buộc, số câu đúng, tổng số câu của phần, số các câu sai trong phần), "+ Thêm phần", app tự cộng "Tổng cộng: x/y". Thầy/cô không phải gõ tổng chung.

### Lệch / giả định cần phụ huynh biết
- **Lưu theo phần (mục 6):** bảng kết quả chỉ có một tổng, một số đúng, một danh sách câu sai và tên bài, nên **không đổi cơ sở dữ liệu**. App xếp các phần nối đuôi nhau (câu 1 của phần 2 = tổng phần 1 + 1) để lưu đúng dạng cũ; với bài nhiều phần, điểm từng phần được nối vào cuối **tên bài** ("Unit 3 — Nghe 9/10 · Đọc 14/15"). Muốn lưu riêng từng phần có cấu trúc thì cần thêm cột (migration mới) — chưa làm.
- **"Số các câu sai" không thể bỏ trống** khi có câu sai: cơ sở dữ liệu bắt số câu sai = tổng − đúng (không đổi được nếu không có migration). Phần đúng hết thì để trống.
- Đề có khung đã giao kèm bài, hoặc kết quả cũ ghi theo khung, vẫn mở bằng lưới khung khi sửa; liên kết cũ `?mode=frame` vẫn mở lưới (không còn nút nào dẫn tới).
- Tiêu chí kỹ năng đọc từ bảng `targets` (bản seed của catalogue, CI đã kiểm khớp) thay vì đọc file `content/` lúc chạy, vì file không chắc có trên Vercel.

### Cách thử trên preview (thầy/cô hoặc phụ huynh, gia đình THỬ)
- Đăng nhập thầy/cô của Nguyên (thử) → Bàn làm việc: thấy cảnh báo "Chưa xác nhận cấp khởi điểm" → bấm → trang cấp khởi điểm. Hồ sơ cấp: nút "Xác nhận cấp 7 mảng" ở đầu thẻ cấp, dòng "Bước tiếp" ở Hồ sơ đầu vào. Đăng nhập phụ huynh: không có nút, không có dòng.
- Giáo trình → Thêm giáo trình; Giao bài → Đề PDF; Tạo bài từ đề; Nạp bài đã làm: thấy nút "📎 Chọn file", chọn file → tên hiện bên cạnh, nút thành "Đổi file".
- Kỹ năng đang theo dõi: mỗi thẻ có khung "Một bài được tính là đạt khi" và (nếu chưa đủ) "Còn thiếu". Hộp duyệt → tab Kỹ năng: cùng khung trên mỗi đề xuất.
- Bản đồ kiến thức: thang bốn ô ghi "Đã gặp · Đang tiến bộ · Tự làm được · Vận dụng được".
- Ghi buổi học / Giao bài: các tab mảng không còn số nhỏ.
- Ghi điểm nhanh (bài link): không còn nút "Đề có khung"; điền Nghe 9/10 (sai câu 3) → "+ Thêm phần" → Đọc 14/15 (sai câu 2) → thấy "Tổng cộng: 23/25" → Lưu.

### Tiêu chí đạt
- [ ] Mọi ô chọn file người lớn là nút "📎 Chọn file", hiện tên file đã chọn, đổi được
- [ ] Thầy/cô thấy nút cấp + cảnh báo đến khi xác nhận xong; phụ huynh và con không thấy
- [ ] Thẻ kỹ năng nêu đúng tiêu chí của kỹ năng đó và điều còn thiếu, không có số ngưỡng cứng
- [ ] Thang điểm gọi mức 1 là "Đã gặp"; thang kỹ năng giữ "Làm được khi có gợi ý"; mức 2–4 hai thang cùng tên
- [ ] Không còn số cạnh tên mảng ở ô chọn nhãn
- [ ] Ghi điểm nhanh nhập được theo phần, tổng tự cộng, lưu được; con không thấy điểm

## UX vòng 2A (13/11/2026) — sau khi gia sư thử vòng 1

Nhánh `feature/ux-round2` (dựa trên `main`; kế hoạch `docs/superpowers/plans/2026-11-13-ux-round2.md`). **SQL cần áp: không có** (PR 2A không có migration, không API mới, không AI mới, không đổi công thức AI). Màn của con không đổi. PR 2B (giao bài theo Unit, SQL `0029`) và 2C (chia đề dài) làm sau.

### Làm gì
1. **Tốc độ.** Ghim vùng chạy `sin1` trong `vercel.json` (Supabase ở Singapore, phụ huynh xác nhận 13/11). Mỗi yêu cầu chỉ gọi `getUser` và đọc thành viên **một lần** (`cache()`), đọc em ∥ quan hệ gia sư; trang chi tiết dựng khung song song với việc đọc của chính nó (`withShell`); hook tính lại kỹ năng và mức mục kiến thức chạy sau khi đã trả lời (`after()`, xếp hàng theo từng em trong tiến trình để lần chạy cũ không áp sau lần chạy mới; vẫn không làm hỏng lần lưu nếu lỗi, ghi `app_errors` loại `engine_deferred`).
2. **Báo đang tải / đang lưu.** Không dùng khung chờ cấp tuyến (`loading.tsx`) vì nó biến 404/chuyển hướng của trang thành 200 và hiện khung nhân viên cho học sinh; chờ thể hiện bằng nút "Đang…"; nút lưu nào chưa có chữ "Đang…" thì thêm (`BusyButton`); một mẫu báo lưu chung: "Đang lưu…" / "✓ Đã lưu lúc hh:mm" (giờ Việt Nam) / "Có thay đổi chưa lưu". Rời trang khi còn thay đổi chưa lưu: đóng tab hoặc tải lại hỏi lại (`beforeunload`); các liên kết của khung (cột trái, thanh trên, "Đóng", "← Bàn làm việc") cũng hỏi.
3. **Lỗi chọn mục kiến thức (Giao bài).** Nguyên nhân: Enter trong ô tìm gửi cả form. Sửa: Enter ở ô một dòng không gửi form (1 kết quả duy nhất thì tick nó); các mục đã chọn luôn hiện dạng chip kể cả khi đang tìm; đủ 3 thì ghi "Đã chọn 3/3 (đủ). Bỏ một mục để chọn mục khác." Có test DOM bấm thật.
4. **Đổi chữ.** "điểm" (kiến thức) → "mục kiến thức"; trong ô chọn: "Tìm mục kiến thức", "+ Mục kiến thức khác"; "n/N điểm đã vững" → "kỹ năng". Giữ nguyên các chữ điểm số (V7). Có test canh chữ.
5. **Chọn trang PDF trước khi tải lên** (Giáo trình, Tạo bài từ đề, Nạp bài đã làm, Giao bài PDF): ô nhập trang ("1–3, 7") + số trang của file, cắt ngay trong trình duyệt (`pdf-lib`, ghim đúng `1.17.1`, `updateMetadata: false` nên cùng lựa chọn cho ra cùng byte), cảnh báo vàng/đỏ theo giới hạn AI (bảng dưới). File không rời máy cho tới khi bấm gửi.
6. **Giáo trình, bản nháp:** "Không phải Unit" (đưa dòng ra / đưa về Unit, chỉ trên bản nháp, không SQL); đánh dấu Kiểm tra tiến độ; bản đã duyệt có "Giao bài này →" (mở Tạo bài từ đề hoặc Giao bài luyện, điền sẵn tên bài/trang/Unit qua tham số URL).
7. **Trang Bài chủ đề (Giao bài):** lời giới thiệu bài do gia đình soạn, kèm liên kết "Góp ý về app" mở sẵn loại "Đề xuất" (`/feedback?learner=<id>&screen=inquiries&kind=suggestion`; trang Góp ý nhận thêm `?kind=`, chỉ 4 loại hợp lệ). Chữ "thầy/cô" lấy theo luật `tutorHonorific` (bản duyệt viết "Cô").

### Bảng tốc độ: số lượt máy chủ → Supabase nối tiếp nhau (đếm từ code, chưa đo trên preview)
| Trang (gia sư) | Trước | Sau |
|---|---|---|
| Duyệt mục lục `/curricula/versions/[id]` | 12 | 5 |
| Duyệt đề `/studio/drafts/[id]` | 11 | 5 |
| Xem bài nạp `/imports/[id]` | 10 | 5 |
| Tạo bài từ đề `/studio/new` | 9 | 4 |
| `/review/skills` | 8 | 4 |
| `/learners/[id]/*` (Giao bài, Ghi buổi…) | 5 | 3 |
| Bàn làm việc `/` | 9 | **không đổi** (xem lệch bên dưới) |

Số "sau" là cận trên theo thiết kế; **TTFB thật chưa đo** (cần DevTools → Network trên preview, 3 lần, bỏ lần đầu). Chưa làm (để sau): `getClaims()` thay `getUser`, hộp duyệt đọc theo con trỏ cần RPC (SQL).

### Giới hạn AI (ước lượng từ code, `lib/pdf/limits.ts`; V13: đo lại sau 3 lần dùng thật)
| Việc | Khuyến nghị | Cảnh báo vàng | Chặn (đỏ) |
|---|---|---|---|
| Tạo bài từ đề | đề 3–6 trang, đáp án 1–3 trang | đề > 6, hoặc đề + đáp án > 9 | đề > 10, hoặc tổng > 12 |
| Nạp bài đã làm | bài ≤ 8 trang, đáp án 1–3 | bài > 8, hoặc tổng > 10 | bài > 12, hoặc tổng > 15 |
| Đọc mục lục | 1–4 trang | > 4 | > 8 |
| Giao bài PDF (không AI) | cắt đúng trang cần | (không cảnh báo riêng) | file sau cắt > 15 MB (giới hạn lưu trữ, máy chủ từ chối) |

Giới hạn trang cũng được **máy chủ kiểm lại** (Tạo bài từ đề, Nạp bài đã làm, Đọc mục lục; đếm bằng `pdf-lib` với `ignoreEncryption`; file không đếm được thì cho qua và ghi nhật ký). File đáp án PDF luôn được tính kể cả khi đề là Word hoặc ảnh. PDF bị khóa (không cắt được) gửi nguyên file kèm cảnh báo.

Lý do: một lần gọi AI tối đa 240 s, cả việc 280 s; chạy hết 240 s thì không còn thời gian thử lại (tốn tiền mà hỏng). Ước một lần Tạo bài từ đề (6 + 3 trang) ≈ $0,40; cả quyển 200 trang vượt 100 trang/lượt của API.

### Quyết định đã áp dụng (V1–V21 trong kế hoạch)
V1 Supabase Singapore (đã xác nhận) · V2 `vercel.json` `regions: ["sin1"]` · V3 hook trong `after()` ở mọi route ghi (e2e đọc trạng thái mới thì thăm dò) · V4 giờ Việt Nam, dòng "Đã lưu lúc" giữ tới lần sửa kế · V5 đổi "nhãn" → "mục kiến thức" chỉ trong ô chọn · V6 "điểm đã vững" → "kỹ năng" · V7 giữ chữ điểm số · V8 dòng đếm 3/3 · V9 4b có SQL (**để PR 2B**) · V10 tick Review/Progress Test = tick Unit nó ôn · V11 Unit ở Studio/Nạp bài chỉ điền sẵn tên · V12 ô nhập trang, chưa có ảnh thu nhỏ · V13 giới hạn trang là ước lượng · V14 chia đề dài để PR 2C · V15 "Đưa về Unit" chỉ ở nháp, "Giao bài này" chỉ ở bản đã duyệt · V16 "Giao bài này" mở hai lựa chọn · V17 nhận dạng Kiểm tra tiến độ · V18 liên kết Góp ý có `kind=suggestion` · V19 Enter không gửi form · V20 chặn rời trang · V21 devDeps ghim + dự án Vitest `dom`.

### Lệch so với kế hoạch (cần biết)
- **Bàn làm việc (A4 bước 3):** trang `/` giữ nguyên, chưa song song hóa cổng quyền với dựng khung (đã có `cache()` nên không đọc thừa).
- **Nút "Đang…" (A6):** chỉ 3 nút chưa có chữ chờ được đổi sang `BusyButton`; các nút còn lại đã có chữ chờ riêng nên không đổi.
- **Báo lưu (A8):** test "dùng đúng mẫu" bằng bấm thật chỉ cho 4 form; Duyệt mục lục / Duyệt đề (DraftEditor) được canh bằng test tệp (có dùng `useSaveStatus` + `SaveStatus`). Nhóm form một lần làm trong một commit thay vì ba.
- Bảng tốc độ chưa có số đo thật (xem trên).

### Cách thử trên preview (gia đình THỬ, đăng nhập thầy/cô của Nguyên (thử))
- Giao bài → chọn mục kiến thức: gõ chữ vào ô tìm rồi Enter, mục đã chọn vẫn hiện dạng chip, form không tự gửi; chọn đủ 3 thấy "Đã chọn 3/3 (đủ)".
- Sửa một ô ở thẻ Hồ sơ đầu vào / Ghi chú dạy học: thấy "Có thay đổi chưa lưu", bấm Lưu thấy "Đang lưu…" rồi "✓ Đã lưu lúc hh:mm"; bấm một liên kết ở cột trái khi còn thay đổi → hỏi lại.
- Giáo trình → Thêm giáo trình → chọn PDF nhiều trang: nhập "1–3" → thấy số trang đã chọn và cảnh báo nếu vượt giới hạn; tương tự ở Tạo bài từ đề, Nạp bài đã làm, Giao bài (Đề PDF).
- Duyệt mục lục (bản nháp): đưa một dòng ra "Không phải Unit" rồi đưa về; bản đã duyệt: nút "Giao bài này →".
- Giao bài → đầu trang có lời giới thiệu Bài chủ đề; bấm "Góp ý về app" → trang Góp ý đã chọn sẵn "Đề xuất".
- Các trang người lớn mở nhanh hơn; nút lưu/gửi hiện "Đang…" khi chờ. Màn của con chỉ đổi một dòng chữ (xem trên).

### Tiêu chí đạt
`npm run typecheck && npm run lint && npm test && npm run gen:config` xanh; **e2e (job "E2E smoke") xanh trên CI**; `npx playwright test --list` liệt kê đủ; thầy/cô xác nhận lỗi chọn mục kiến thức không còn; phụ huynh đo TTFB 5 trang trên preview. **Chưa đạt/chưa làm:** số đo TTFB thật; giao theo Unit (PR 2B); chia đề dài (PR 2C).

## UX vòng 2B — Giao theo Unit (13/11)

Nhánh `feature/ux-round2b` (dựa trên `feature/ux-round2` = PR 2A; kế hoạch `docs/superpowers/plans/2026-11-13-ux-round2.md`, mục 4b / Task B1–B6). **SQL cần phụ huynh áp: `0029_assignment_units.sql` — áp 0029 ngay sau khi gộp 2A và 2B** — workflow "Apply database migrations"; chạy lần 2 phải báo "applied 0". Chỉ thêm, không sửa 0001–0028. Chưa áp `0029` thì Giao bài luyện vẫn chạy như cũ; tick Unit sẽ báo "Phần Giao theo Unit chưa sẵn sàng (cần cập nhật cơ sở dữ liệu)". Màn của con không đổi (con không thấy Unit hay mục kiến thức).

### Làm gì
1. **Giao bài luyện → khối "Giao theo Unit"** (em chưa có giáo trình đã duyệt thì khối hiện dòng gợi ý "Chưa có giáo trình đã duyệt — Mở Giáo trình"; tối đa 30 Unit một bài, có báo rõ khi chạm trần; tên bài tự điền được xóa/khôi phục khi bỏ tick hết, tên có sẵn từ "Giao bài này →" tính là đã sửa tay; mục kiến thức dẫn xuất theo thứ tự sách, giống thứ tự lưu): tick Unit của giáo trình; tick một dòng Review / Kiểm tra tiến độ = tự tick các Unit nó ôn (bỏ tick một Unit của nó thì dòng Review tự bỏ tick); **tên bài tự điền** ("Destination C1 C2 · Unit 3–4" / "… · Review 2 (Unit 3–4)"), gia sư sửa tay thì không bị ghi đè nữa; dòng "Bài này luyện n mục kiến thức: …" cho thấy mục kiến thức app **suy ra** từ các Unit.
2. **Mục kiến thức thêm tay** (tối đa 3, như cũ) nằm gọn trong "+ Thêm mục kiến thức khác" (đóng sẵn). Trần 3 chỉ áp cho mục thêm tay, không áp cho Unit.
3. **Bảng "Bài luyện đã giao"**, cột "Luyện mục kiến thức": "Unit 3–4 (8 mục) · + 2 mục thêm tay".
4. **Tạo bài từ đề / Nạp bài đã làm:** ô chọn Unit dạng gọn (đóng sẵn) **chỉ điền sẵn tên bài**; không lưu Unit vào nháp, không gửi gì cho AI (test canh: đưa vào đầu vào một tên có "Destination C1 · Unit 3" và khẳng định nó không có trong yêu cầu gửi AI, cho cả Nạp bài `buildReadCall` và Studio `buildExtractCall`).
5. **"Giao bài này →"** (Giáo trình, bản đã duyệt) tick sẵn các Unit liên quan trong Giao bài luyện.

### SQL `0029_assignment_units.sql`
- Bảng chỉ thêm `assignment_units` (bài giao · giáo trình · phiên bản đã duyệt · mã Unit · thứ tự), gắn `eng_forbid_mutation('learner_id')` + chặn truncate; RLS chỉ thầy/cô của em và phụ huynh đọc, học sinh không đọc; không ai (kể cả `service_role`) ghi trực tiếp.
- `eng_create_assignment_v2` bọc `eng_create_assignment` (0016, không đổi) như `eng_write_lesson_note_v3` bọc v2: kiểm Unit thuộc giáo trình của **đúng em này**, phiên bản **đang dùng (đã duyệt)**, Unit không bị bỏ qua, không trùng, ≤ 30; sai → `22023 (bad_units)` và không tạo bài. Quyền (như v1) được kiểm **trước** Unit (không quyền → `42501`). Phát lại cùng `client_id` so Unit yêu cầu với Unit **đã lưu** (không so với phiên bản đang dùng, nên vẫn phát lại được sau khi giáo trình đổi bản); khác → `23505`; chỉ bài mới mới kiểm theo phiên bản đang dùng. Chưa ghi Unit vào `audit_log` (bản v1 đã ghi sự kiện tạo bài).
- Mục kiến thức của bài **dẫn xuất lúc đọc** từ `curriculum_unit_points` của đúng phiên bản đã lưu kèm, không chép vào `assignments.tag_keys`.
- Xóa dữ liệu một em: `eng_purge_learner` / `eng_purge_preview` = bản 0027 + `assignment_units` (biên nhận có khóa mới). **Lệch nhỏ so với kế hoạch:** dòng xóa `assignment_units` đặt **trước giáo trình** (không chỉ trước `assignments`), vì bảng trỏ tới `curriculum_units` / `curricula`.

### Giả định đã làm theo (kế hoạch V10, V11)
- **V10:** tick Review/Progress Test tick các Unit nó ôn (dùng lại `relatedUnits` của 2A: Review dừng ở Review/test trước; Progress Test ôn cả đoạn); dòng Review **không** được lưu như một Unit. **V11:** ô chọn Unit ở Studio/Nạp bài chỉ điền tên.
- Danh sách chọn lấy dòng "Không phải Unit" từ `payload.ignored` của phiên bản đang dùng; chỉ dòng Review / Kiểm tra tiến độ được cho tick (trang tham khảo bị bỏ).

### Cách thử (sau khi áp 0029; gia đình THỬ, thầy/cô của Nguyên (thử), em đã có giáo trình đã duyệt)
- Giao bài → thấy khối "Giao theo Unit" ở trên; tick U3, U4 → tên bài tự điền; sửa tên tay rồi tick thêm → tên không đổi. Tick "Review 2" → U3, U4 tự tick; bỏ U4 → Review 2 tự bỏ tick, U3 còn.
- Mở "+ Thêm mục kiến thức khác" → chọn tối đa 3 mục thêm tay. Giao → bảng hiện "Unit 3–4 (n mục) · + k mục thêm tay".
- Giao bài không tick Unit → như cũ. Em chưa có giáo trình đã duyệt → form như cũ, chỉ thêm dòng gợi ý "Mở Giáo trình".
- Giáo trình (đã duyệt) → "Giao bài này →" → "Giao bài luyện": Unit đã tick sẵn.
- Tạo bài từ đề / Nạp bài đã làm → mở "Chọn Unit để điền tên bài" → tick → tên bài được điền, không có dòng mục kiến thức.
- Xóa dữ liệu em thử (đã có bài giao theo Unit): biên nhận có "Unit của bài luyện đã giao".

### Tiêu chí đạt
`npm run typecheck && npm run lint && npm test && npm run gen:config` xanh; `npx playwright test --list` liệt kê test mới (e2e "Giao theo Unit" chưa chạy được ở máy không có Docker — chạy trong CI); Opus review SQL `0029` và diff cuối. **Chưa đạt/chưa làm:** phụ huynh chưa áp `0029` (sau khi gộp 2A và 2B); chưa thử bằng giáo trình thật; Studio/Nạp bài chưa lưu Unit (V11).

## UX vòng 3A (14/11/2026) — cột trái rõ hơn, một trang "Giao bài", thống kê buổi học

Nhánh `feature/ux-round3a` (dựa trên `feature/ux-round2` = main + 2A + 2B; PR #32 đưa 2B vào main đang mở). Kế hoạch `docs/superpowers/plans/2026-11-14-ux-round3.md` (Task A0–A13). **SQL cần phụ huynh áp: không có** (3A không migration, không API ghi mới, không AI). Quyết định phụ huynh 14/11: **U1–U14, U23–U27 theo đề xuất (14/11); luật đếm buổi phụ huynh xem lại trên bản thử.** 3B (buổi nghỉ / học bù / "không tính", có SQL): làm 3B, trường nghỉ như U16, công thức buổi tính phí U19 ok, **không có chốt tháng** (ghi ở đầu kế hoạch để 3B bỏ Task B6).

### Làm gì
1. **Cột trái (A1, A2):** 9 mục; **Giao bài** là một mục không trang con; nhóm mới **Ghi kết quả** (Nạp bài đã làm · Ghi điểm nhanh). Cấp 1 chữ vừa (500, đang mở 600), trang con thụt vào, nhỏ và nhạt hơn. Nút đổi em giữ đúng trang (Studio, Bài chủ đề, nháp Studio → trang chọn của em kia).
2. **Số trên "Chờ duyệt" (A3, A4):** route `GET /api/learners/[id]/pending-count` (chỉ đọc, dùng lại `loadPendingRows` + `pendingView`, chỉ trả con số); cột trái đọc **sau khi trang hiện**, nhớ 30 giây, đọc lại khi rời trang duyệt / đổi em; ẩn khi 0, không rõ hoặc lỗi (không bao giờ hiện số sai). Trên điện thoại số nằm trong ngăn kéo "Các phần".
3. **Một trang "Giao bài" (A5–A7):** `/learners/[id]/assign` = chọn 1 trong 4 cách (Studio "Nên dùng" ở đầu); `?way=link|pdf` = form hiện có với loại cố định; `?way=studio|topic` chuyển sang trang đích; dải "Cách giao" ở đầu 4 trang; thứ tự ô: Unit → tên → link/file → mục thêm tay → hạn; "Giao bài này →" ở Giáo trình là **một** liên kết tới trang chọn có điền sẵn.
4. **Thống kê buổi học (A8–A11):** một buổi = một ngày (giờ VN) có ít nhất một ghi chú buổi học hiện hành **do thầy/cô ghi** (DOMAIN §5.6, bản 0.4; **phụ huynh đã xác nhận 14/11: chỉ đếm buổi do thầy/cô ghi**; ngày chỉ có ghi chú của phụ huynh hiện với dấu "Phụ huynh ghi" nhưng không vào tổng, trung bình, số buổi tháng, chữ Zalo/in). Trang Buổi học: 4 thẻ (Tổng · Tháng này · Trung bình/tuần · Đang học đến), lịch 12 tuần (ô có buổi có "●"), bảng tháng; trang tháng `/learners/[id]/notes/month/YYYY-MM` để in và sao chép câu gửi Zalo; Bàn làm việc có một dòng "Tháng 11: 5 buổi · buổi gần nhất 12/11". Thầy/cô và phụ huynh thấy cùng một số; ghi chú riêng tư chỉ lộ **ngày**. Không có số tiền.
5. **Dọn (A12):** bỏ `loadingCopy`.

### Lệch nhỏ so với kế hoạch (ghi để Opus / phụ huynh biết)
- **Trung bình/tuần:** ví dụ test trong kế hoạch "buổi đầu 10 ngày trước (0 tuần trọn) → null" mâu thuẫn với U12 (10 ngày trước thường đã nằm trong một tuần trọn). Làm theo U12: chỉ "—" khi buổi đầu nằm trong **tuần đang chạy** (hoặc chưa có buổi); test viết theo đó.
- **Cột "Người ghi"** dùng chữ có sẵn `todayPage.roleLabel` (Gia sư / Phụ huynh), không tạo chữ mới "Thầy/cô".
- **Đơn vị lỗi:** `loadSessionFacts` trả `null` khi không đọc được ghi chú; nếu chỉ bảng Unit đã dạy lỗi thì vẫn đếm buổi (Unit trống).
- Route đếm trả 404 cho học sinh (cổng báo 403) để không lộ gì.
- e2e mới viết (shell 9 mục + số; tutorWork 2 ngày → lịch/bảng tháng; practice trang chọn) nhưng **chưa chạy được ở máy không có Docker** — chạy trong CI.

### Cách thử trên bản thử (gia đình THỬ; đăng nhập thầy/cô của Nguyên (thử), rồi phụ huynh)
- Cột trái: thấy 9 mục; bấm **Giao bài** → trang chọn 4 thẻ, Studio có huy hiệu "Nên dùng"; không có mục con dưới Giao bài. Bấm **Ghi kết quả** → mở "Nạp bài đã làm", thấy thêm "Ghi điểm nhanh (bài link)". Mục đang mở đậm hơn, mục con thụt vào và nhạt hơn.
- "Chờ duyệt": nếu có việc chờ, vài giây sau khi trang hiện có số cạnh chữ; duyệt xong một việc, quay lại thì số cập nhật.
- Giao bài: chọn "Giao bằng link" → form không còn nút chuyển Link/PDF; dải "Cách giao" ở đầu để đổi cách. Giáo trình (bản đã duyệt) → "Giao bài này →" → trang chọn có dòng "Từ giáo trình: …"; chọn Giao bằng link → tên bài điền sẵn.
- Buổi học → Ghi chú buổi học: thấy "Tổng quan buổi học". Ghi 2 buổi ở 2 ngày khác nhau → "Tổng số buổi" tăng 2; ô ngày có "●"; bảng tháng liệt kê các ngày; bấm "Sao chép / In" → trang tháng; "Sao chép danh sách" rồi dán thử ("Nguyên · Tháng 11/2026: 5 buổi — 03/11, …."); "In" → bản in không có thanh trên và cột trái. Ghi 2 ghi chú cùng một ngày → vẫn 1 buổi, có "⚠ 2 ghi chú cùng ngày". Đăng nhập phụ huynh: cùng số.
- Bàn làm việc → ô Buổi học có dòng tháng này (bấm mở trang Buổi học).
- Màn của con không đổi.

### Tiêu chí đạt
`npm run typecheck && npm run lint && npm test && npm run gen:config` xanh; `npx playwright test --list` liệt kê test mới; **e2e xanh trong CI** (chưa chạy ở máy dev — tiêu chí chưa đạt cho tới khi CI chạy); Opus `reviewer` xem toàn bộ diff (trọng tâm: route đếm chỉ trả con số và chạy sau cổng; `loadSessionFacts` không đọc cột chữ; phụ huynh không thấy nội dung / Unit ghi chú riêng tư; liên kết cũ còn chạy; màn của con không đổi; không lồng `<a>`). Luật đếm buổi (§5.6): phụ huynh đã xác nhận 14/11.


## UX vòng 3B — Buổi nghỉ, học bù, buổi tính phí (14/11)

Nhánh `feature/ux-round3b` (từ `main` đã gộp 2A, 2B, 3A). Kế hoạch `docs/superpowers/plans/2026-11-14-ux-round3.md` (Task B0–B5, B7; **không có B6 "chốt tháng"** và không có bảng `session_month_closes`: phụ huynh quyết 14/11). Phụ huynh duyệt 14/11: buổi nghỉ như U16 (ngày, bên báo nghỉ Con / Thầy-cô / Khác, **có tính phí chọn tay từng buổi nghỉ**, cửa sổ −120…+60 ngày), dấu loại buổi U17 (Thường / Học bù / Không tính, theo chuỗi sửa, dấu mới nhất thắng), cùng ngày U18, công thức buổi tính phí U19, người ghi U20 (thầy/cô của em hoặc phụ huynh), U22 (một hàm thuần ở máy chủ và trình duyệt). Luật đếm buổi do thầy/cô ghi: **phụ huynh đã xác nhận 14/11**. Không có số tiền ở đâu; học sinh không thấy gì.

**ĐÃ GỘP (PR #34, 14/11) và `0030_session_billing.sql` ĐÃ ÁP 14/11** (workflow "Apply database migrations", run 43596825424; không sửa nữa; trước đó 0029 đã áp, run 43590186183). Chỉ thêm, idempotent, cần 0026 + 0029. Áp bằng workflow "Apply database migrations"; chạy lần 2 phải báo "applied 0". Chưa áp: trang Buổi học vẫn có phần 3A, Ghi buổi "Thường" chạy như cũ (v2/v3), và nút buổi nghỉ / đánh dấu / Học bù báo "chưa sẵn sàng (cần cập nhật cơ sở dữ liệu)". Số migration kế tiếp sau 0030 lúc đó là 0031 (nay đã dùng: 0031 = W4a, 0032 = W4b, 0033 = W4c1, 0034 = W4c2; kế tiếp **0035**).

### Làm gì
1. **Migration `0030`:** bảng chỉ thêm `session_absences` (dòng "bỏ" = `cancels_id` + lý do) và `session_marks` (kind, `makeup_for`, lý do, `client_id`); RLS đọc cho thầy/cô của em + phụ huynh, học sinh không, không ai ghi trực tiếp (kể cả `service_role`); hàm `eng_record_absence`, `eng_cancel_absence`, `eng_mark_session`, `eng_write_lesson_note_v4` (= v3 + loại buổi cùng giao dịch); `eng_purge_learner` / `eng_purge_preview` chép nguyên bản 0029 + hai bảng (marks → absences, trước `lesson_notes`).
2. **API ghi:** `POST /api/learners/[id]/sessions/absences`, `…/absences/[absenceId]/cancel`, `…/marks` (hành động mới `sessions:mark` cho thầy/cô + phụ huynh; zod; chưa áp 0030 → 409 `sessions_unavailable` có chữ; `no-store`). Trình duyệt chỉ gửi sự kiện, không gửi con số.
3. **Luật đếm mở rộng** (`lib/sessions/count.ts`): `effectiveKinds`, `liveAbsences`, `monthBilling`; ngày có buổi thường + buổi bù = 2 buổi; dấu Học bù trên ghi chú của phụ huynh không tạo buổi; không dấu / không buổi nghỉ → kết quả giống hệt 3A.
4. **Ghi buổi:** ô "Loại buổi" (Thường · Học bù, chọn "Bù cho buổi nghỉ ngày …"); Thường vẫn gọi v2/v3 nên chạy được trước khi áp 0030.
5. **Trang Buổi học:** khối "Buổi nghỉ" (ghi / Bỏ ghi nghỉ có lý do), nút "Đánh dấu" trên từng ghi chú (Không tính gạch ngang + lý do), lịch có chữ N (nghỉ) và B (bù) kèm `aria-label`, bảng tháng thêm cột Học bù · Nghỉ (con / thầy-cô / khác) · Buổi tính phí; trang tháng in có các số đó + danh sách ngày nghỉ; câu sao chép Zalo thêm "· học bù 1 · nghỉ 1 (con, không tính phí) · tính phí 9 buổi".
6. **Xóa dữ liệu một em:** biên nhận gồm "Đánh dấu loại buổi học" và "Buổi nghỉ".

### Cách thử trên bản thử (sau khi áp 0030; gia đình THỬ, đăng nhập thầy/cô của Nguyên (thử))
- Buổi học → "Buổi nghỉ": ngày 19/11, Bên báo nghỉ **Con**, **Không tính phí** → Lưu. Ghi buổi mới: Loại buổi **Học bù**, "Bù cho buổi nghỉ ngày 19/11", ngày 21/11 → Lưu. Trang tháng 11: Học bù 1 · Nghỉ 1 / 0 / 0 · Buổi tính phí = số buổi đã học (không tăng thêm); lịch có N ở 19/11 và B ở 21/11.
- Ghi nghỉ 24/11 **Có tính phí** → Buổi tính phí +1. "Bỏ ghi nghỉ" (lý do) → trở lại.
- Một ghi chú → "Đánh dấu" → **Không tính**, lý do "ghi nhầm em" → ghi chú gạch ngang, số buổi giảm 1; đánh dấu lại **Thường** → tính lại.
- Đăng nhập phụ huynh: thấy cùng số, làm được các thao tác trên. Đăng nhập em (thử): trang Buổi học 404, API ghi trả 403.
- Xóa dữ liệu em thử (màn "Xóa dữ liệu"): biên nhận có hai mục mới.
- Trước khi áp 0030 (nếu muốn thử): trang Buổi học có dòng "Phần buổi nghỉ / học bù chưa sẵn sàng (cần cập nhật cơ sở dữ liệu)", Ghi buổi Thường vẫn lưu được, Học bù báo lỗi có chữ và giữ nội dung.

### Tiêu chí đạt
`npm run typecheck && npm run lint && npm test && npm run gen:config` xanh; `npx playwright test --list` có test mới (`UX vòng 3B` trong `tutorWork.spec.ts`); **e2e xanh trong CI** (chưa chạy được ở máy dev không có Docker: tiêu chí này chưa đạt cho tới khi CI chạy); `0030` áp được hai lần ("applied 0" lần hai); Opus `reviewer` xem file SQL và diff (trọng tâm: quyền kiểm trước mọi thứ khác; trình duyệt không gửi số; v4 lùi cả giao dịch khi sai; purge đủ và đúng thứ tự; phụ huynh không thấy chữ ghi chú riêng tư). Opus `reviewer` đã chạy (14/11), các phát hiện đã sửa (mục dưới). **Chưa đạt:** e2e chưa chạy ở máy dev (chỉ CI).

### Sửa sau Opus review (14/11) — `0030` chưa áp nên sửa thẳng trong file (vẫn idempotent)
- **Một buổi nghỉ chỉ bù MỘT lần:** SQL từ chối `absence_already_made_up` (hàm `eng_absence_made_up`; chuỗi ghi chú khác, dấu mới nhất của chuỗi là Học bù trỏ tới buổi nghỉ đó, ghi chú hiện hành do thầy/cô ghi); `count.ts` mỗi buổi nghỉ chỉ bị trừ một lần (mỗi ngày bù trừ tối đa một buổi nghỉ, toàn bộ các tháng), nên dữ liệu xấu cũng không trừ hai lần.
- Sửa ghi chú đã là Học bù: ô "Bù cho buổi nghỉ ngày" chọn sẵn buổi nghỉ hiện tại (và vẫn nằm trong danh sách); lưu không đổi gì = không ghi dấu mới.
- **Một ngày chỉ một buổi nghỉ còn hiệu lực** (`absence_exists`); nghỉ trùng ngày có buổi học = dấu ⚠ ở lịch, bảng tháng, trang tháng (chọn bỏ ghi nghỉ hoặc bỏ ghi chú).
- Trang tháng mở được tới tháng hiện tại + 2 (khớp cửa sổ +60 ngày). Chữ Zalo ghi ngày nghỉ + bên báo + tính phí và "(2 buổi)" cho ngày có 2 buổi.
- Dấu Học bù chỉ trên ghi chú của phụ huynh không "tiêu" buổi nghỉ (danh sách chọn và SQL cùng luật); thầy/cô gắn lại được.
- Kiểm quyền đứng đầu ở `eng_record_absence` / `eng_mark_session`; replay của dấu trả lời trước khi kiểm buổi nghỉ; đổi loại buổi hoặc buổi nghỉ ở form thì có `client_id` mới.
- Bỏ 4 khóa chữ không dùng; e2e chọn buổi nghỉ theo nhãn ngày và dùng ngày 10–11 của tháng cách đây 2 tháng.

### Giả định / ghi chú
- Ngày nghỉ báo trước tối đa 60 ngày, tính lùi 120 ngày (U16); sửa ngày = bỏ ghi nghỉ rồi ghi lại.
- Buổi bù tính theo tháng của ngày học bù; buổi nghỉ theo tháng của ngày nghỉ (nghỉ và bù khác tháng thì trừ ở tháng của buổi bù).
- Ghi chú đã có bản mới hơn không đánh dấu được (đánh dấu bản mới nhất); dấu vẫn áp cho cả chuỗi.
- Đọc `session_marks` / `session_absences` bằng quyền máy chủ sau cổng của trang (cùng cách 3A); lỗi đọc 2 bảng chỉ tắt phần 3B, số buổi 3A vẫn đúng.

## W4a — Lộ trình mốc (thầy/cô) + Hành trình (con) (14/11)

Nhánh `feature/w4a-roadmap` (từ `main` + các commit kế hoạch W4). Kế hoạch `docs/superpowers/plans/2026-11-14-w4-student-desk.md` mục "PR W4a". Phụ huynh đã duyệt Q1–Q22 như đề xuất (14/11).

**ĐÃ GỘP (PR #35, 14/11) và `0031_roadmap_milestones.sql` ĐÃ ÁP 15/11** (run 43667979662; không sửa nữa). Chỉ thêm, idempotent. Cần 0026 (giáo trình) và 0030 đã áp trước (thân hàm xóa dữ liệu chép từ 0030, gọi các bảng của 0030). Chưa áp thì trang Lộ trình báo nhẹ "chưa sẵn sàng" và trang Hành trình của con hiện trống, phần còn lại vẫn chạy.

### Làm gì
1. **Migration `0031`:** bảng chỉ thêm `roadmap_milestones` (mỗi lần ghi = bản mới; trạng thái nháp / đã xác nhận / đã bỏ) và `roadmap_main_curriculum`; `track_settings.roadmap_goal_label` (A "Lên B1", B "Lên C1"); hàm `eng_roadmap_write`, `eng_roadmap_set_main` (chỉ thầy/cô của em), `eng_roadmap` (người lớn), `eng_my_roadmap()` (con; không trả điểm, mức, nhãn); purge gồm hai bảng mới.
2. **Trang `/learners/[id]/roadmap`:** thầy/cô đặt mốc / đỉnh, xác nhận, sửa, bỏ (cần lý do), chọn giáo trình chính; đề xuất của app (Progress Test, mục tiêu đầu vào, mục tiêu của track) chỉ lưu khi thầy/cô bấm; phụ huynh chỉ xem.
3. **Trang `/journey` của con:** núi SVG tĩnh + danh sách thay thế, người leo ở Unit đang học, tóm tắt "còn N Unit tới …", đỉnh chưa xác nhận hiện "Đỉnh của bạn — {thầy/cô} sẽ đặt tên"; nút thứ ba "Hành trình" ở đầu trang của con.
4. **Bàn làm việc / Chờ duyệt:** dòng mốc nháp chờ xác nhận, dòng cho phụ huynh, cảnh báo mốc mồ côi (Unit không còn).
5. **Đổi tên lát (Q1):** W4→W5, W5→W6, W6→W7 trong spec, DOMAIN R6, DESIGN; mục Lộ trình ở cột trái sáng lên.

### Cách thử trên bản thử (sau khi áp 0031; gia đình THỬ)
- Thầy/cô của Nguyên (thử) → Giáo trình đã duyệt có Unit đánh dấu → **Lộ trình**: thấy đề xuất "Progress Test 1" (sau Unit 12) và đỉnh từ Hồ sơ đầu vào → Xác nhận; thêm "Thi thử vào 10 · 03/2027 · sau Unit 18" → Lưu và xác nhận.
- Đăng nhập Nguyên (thử) → Hành trình: núi, người leo đúng Unit đang học, "còn N Unit tới Progress Test 1". Không có điểm / mức.
- Thầy/cô sửa một mốc thành nháp → con vẫn thấy bản cũ. Bỏ mốc (lý do) → con không thấy.
- Phụ huynh: thấy trang Lộ trình, không có nút ghi. Em kia không thấy mốc của em này.
- Xóa dữ liệu em thử: biên nhận có hai mục mới.

### Tiêu chí đạt
`npm run typecheck && npm run lint && npm test` xanh; `npx playwright test --list` có `roadmap.spec.ts`; **e2e chưa chạy ở máy dev (không Docker), chỉ CI**; `0031` áp được hai lần; Opus `reviewer` đã soát SQL + diff hai vòng (14/11): không lỗi chặn; mọi điểm nên sửa đã sửa.

### Giả định và lệch so với kế hoạch
- Phát lại `client_id` được tra TRƯỚC mọi thứ khác (kể cả khi không gửi trường); thêm chốt `already_removed` (không sửa mốc đã bỏ).
- Sau review Opus (14/11): `eng_roadmap` trả thêm `used_keys` và `visible_ids` (không bị cắt 20 dòng); "Chờ duyệt" chỉ đếm mốc nháp, đề xuất của app hiện ở trang Lộ trình + một dòng nhẹ ở Bàn làm việc; mã `client_id` giữ khi lỗi mạng / 5xx, đổi khi thành công, 4xx rõ ràng hoặc nội dung đổi; có đỉnh rồi thì app đề xuất mục tiêu là "sau đỉnh"; trang Lộ trình có dải "Đường lên đỉnh" (chỉ xem).
- Q2(d) = PRD **D38**; luật số đếm của con (Q2e) = PRD **D35**, đưa vào W4a (DOMAIN §2, §7 mục 6, test DOM + e2e).
- Khóa đề xuất "Không phải Unit" theo tên chuẩn hóa: đổi tên dòng ở bản mới ⇒ đề xuất mới hiện lại (chấp nhận).

## W4b — Bàn học của con: Hôm nay · Đã xem · Đã làm · Hành trình (15/11)

**Cập nhật: ĐÃ GỘP (PR #36, 15/11) và `0032_student_desk_reads.sql` ĐÃ ÁP** (workflow "Apply database migrations", run 43674450287; không sửa nữa).

Nhánh `feature/w4b-student-desk` (từ `main` sau PR #35). Kế hoạch `docs/superpowers/plans/2026-11-14-w4-student-desk.md` mục "PR W4b". Phụ huynh đã duyệt Q1–Q22 "như đề xuất" (14/11); Q5 = (i) chỉ đếm bài đã nộp (W4b không có phút làm bài); Q14 (Launcher đếm việc) và Q21 (dấu "Mới" nhớ trên máy) theo đề xuất, đúng PR này.

**SQL cần phụ huynh áp: `0032_student_desk_reads.sql` (sau khi gộp).** Chỉ **hàm đọc**, không bảng, không đụng xóa dữ liệu, không đổi hàm cũ; idempotent. Áp bằng workflow "Apply database migrations"; chạy lần 2 phải báo "applied 0". **Nên áp ngay khi gộp:** chưa áp thì Hôm nay / Đã xem / Đã làm của con hiện một dòng "Bàn học chưa mở được" (không lỗi; Hành trình và làm bài vẫn chạy).

### Làm gì
1. **Migration `0032`:** `eng_my_today()` (việc con cần làm: bước bài trên app đã mở chưa nộp, bài link / PDF chưa nộp, bài sửa S6; kèm số câu ĐÃ TRẢ LỜI trong nháp / số câu), `eng_my_today_count()` (đúng một con số = số việc LÀM ĐƯỢC TRÊN APP, cho Study Launcher; NULL nếu người gọi không phải học sinh), `eng_my_history(p_before, p_before_ref, p_limit)` (mọi bài đã nộp + "đã được người lớn xem chưa" + tổng số / số chờ xem của cả em), `eng_my_seen(p_before, p_before_ref, p_limit)` (con trỏ keyset `(thời điểm, mã)`) (bài đã xem + lời khen + ≤ 3 điều cần sửa + trạng thái bài sửa + nhận xét kết); hàm nội bộ `eng_student_done`. Chỉ `authenticated`, nhận diện bằng `auth.uid()`; không điểm, kết quả, %, đáp án, nhãn kỹ năng, quyết định, ai duyệt; bài nạp (`imported`) không hiện.
2. **Khung bàn học của con** (`components/student/desk/*`): bốn mục Hôm nay · Đã xem · Đã làm · Hành trình; thanh tab dưới (điện thoại / iPad dọc) hoặc cột trái (từ `md`); không dùng khung của thầy/cô.
3. **Hôm nay:** "Chào {tên}!", "Còn n việc · khoảng m phút", thẻ **Làm tiếp** (có nháp: thanh tiến độ "12/30 câu") hoặc **Việc tiếp theo**, ô mờ "Hỏi gia sư · Sắp có" chỉ ở bước luyện của app (không ở bài link / PDF, bước kiểm tra, bài sửa; bấm không được), nhãn chế độ ("Luyện tập (có gợi ý)" / "Bài tự làm") và "Ôn lại bài cũ" cho bước kiểm tra sau, danh sách việc theo hạn, nhóm "Làm cùng {thầy/cô}" (làm trên giấy / trong buổi; không đếm), nhóm "Vừa gửi" (thẻ vừa gửi hôm nay còn hiện tới khi người lớn xem, để "Sửa lại" còn đó), "{Thầy/cô} nhắn". Bài link / PDF vẫn gửi bằng đúng thẻ cũ (mở bài, tải đề, gửi ảnh) ngay trong Hôm nay.
4. **Đã xem:** lời khen / cần sửa của thầy/cô (có nút "Sửa bài"), dấu "Mới" + số trên tab **nhớ trên máy này** (`localStorage`), không ghi lên máy chủ; "Ôn lại mấy mục này" + "Việc cần ôn" theo mảng ở đầu trang.
5. **Đã làm:** lọc Tất cả / Chờ {thầy/cô} xem / {Thầy/cô} đã xem (số trên nhãn là của cả em, không chỉ trang này; bài giao đã rút nhưng con đã gửi vẫn hiện, không mở lại thẻ); "Nộp {ngày} · làm lần đầu / làm lại · có / không xem gợi ý"; bài link / PDF mở lại ở `/done/[mã bài giao]` (thẻ cũ, còn gửi lại được tới khi {thầy/cô} xem).
6. **`/practice` chuyển về `/`.** Đã bỏ `StudentHome`, `StudentPractice`, `RevisionRows`, hộp góp ý 14 ngày cũ (nay là tab Đã xem); `ActivityNote` giữ ở trang bài.
7. **Luật số đếm (PRD D35):** con thấy số việc / câu đã trả lời / bài đã nộp, chỉ trong phần tử `data-count="work"`; không bao giờ số câu đúng, %, điểm (test DOM + e2e quét 4 trang).

### Cách thử trên bản thử (sau khi áp 0032; gia đình THỬ)
- Nguyên (thử): Hôm nay có bài Studio / bài chủ đề; mở một bài, trả lời vài câu, quay về → thẻ "Làm tiếp · a/b câu"; nộp ảnh bài PDF → chuyển xuống nhóm "Vừa gửi" của Hôm nay (còn "Sửa lại"), và hiện ở Đã làm "Chờ {thầy/cô} xem".
- {Thầy/cô} ghi điểm nhanh (không góp ý) → Đã làm "{Thầy/cô} đã xem"; tab Đã xem có thẻ "{Thầy/cô} đã xem bài này" (không điểm).
- {Thầy/cô} gửi góp ý S6 cho bài viết → ngay ở Đã xem (số "Mới" ở tab) và Hôm nay có "Sửa bài" ở đầu danh sách.
- Mở `/practice` → về Hôm nay. iPad dọc / điện thoại: thanh tab dưới; laptop: cột trái. An (thử) không thấy gì của Nguyên.

### Tiêu chí đạt
`npm run typecheck && npm run lint && npm test` xanh (gồm `tests/db/studentDesk.test.ts`, `tests/dom/todayView.test.tsx`, `tests/dom/seenList.test.tsx`, `tests/unit/student{Today,History,DeskCopy}.test.ts`, `seenMemo.test.ts`); `npx playwright test --list` đủ test; e2e sửa theo màn mới (`studentWork`, `practice`, `review`, `student-no-scores`) — **e2e chưa chạy ở máy dev (không Docker), chỉ CI**; `0032` áp được hai lần; Opus `reviewer` đã soát (2 lỗi chặn + 9 mục nên sửa, đã sửa trên cùng nhánh; `0032` chưa áp ở đâu nên sửa tại chỗ).

### Giả định và lệch so với kế hoạch
- Không làm `app/api/student/today/route.ts`: Launcher gọi thẳng `eng_my_today_count()` bằng phiên của con (kế hoạch nói đây là đường chính); trang tự đọc lại khi con quay lại tab (`RefreshOnFocus`). Phần hiển thị bên Launcher thuộc repo Launcher.
- Danh sách "Việc cần làm" là **một danh sách** theo hạn (kế hoạch 3.1); không tách "Hôm nay / Sắp tới" như bản bấm thử vì SQL chỉ trả bước đã mở.
- `/done/[ref]` dùng mã **bài giao** (link / PDF) và giữ thẻ gửi lại như cũ; bài làm trên app mở lại ở `/activities/[id]`. Không có trang "xem lại bài đã nộp" chỉ-đọc riêng (đợi W4c2).
- Bài kiểm tra / luyện tập chưa có cờ (Q4 ở W4c2): ô "Hỏi gia sư · Sắp có" hiện cho bước PRACTICE, bài link / PDF và không hiện cho bước kiểm tra tự làm (`INDEPENDENT_CHECK`) và bài sửa.
- Quy tắc "không điểm" (xử lý sau review): chữ giao diện của con **không còn** chữ "điểm" ở bất kỳ đâu (đã viết lại chân trang Hôm nay và lời giới thiệu Đã xem); các test không còn ngoại lệ.
- Máy mới chưa từng mở "Đã xem": chỉ 14 ngày gần nhất tính là "Mới" (để iPad mới không hiện 40 dấu).
- Không có lát SQL review riêng trước code app: Opus review diff cuối (kể cả SQL) rồi sửa.
- Ô "Hỏi gia sư · Sắp có" chỉ hiện cho bước luyện của app (`practice` và loại app / chủ đề, làm được); bài link / PDF, bước kiểm tra, bài sửa không có ô này.
- Con trỏ phân trang là cặp `(thời điểm, mã)`, truyền nguyên văn (không qua `Date`) nên không mất / lặp dòng khi nhiều dòng cùng thời điểm.

## W4c1 — Nộp bài giấy · Nộp bài link · góp ý bài nộp (15/11)

Nhánh `feature/w4c1-paper-link` (từ `main` sau PR #36). Kế hoạch `docs/superpowers/plans/2026-11-14-w4-student-desk.md` mục "PR W4c1". Phụ huynh đã duyệt "như đề xuất" (14/11): Q12 = tối đa 12 trang, xoay + nén trên máy, câu hỏi gợi ý cũng hỏi với PDF; Q15 = thầy/cô (và phụ huynh) góp ý được bài giấy / link.

**SQL cần phụ huynh áp: `0033_paper_link_submit.sql` (sau khi gộp).** Idempotent, cần 0016 + 0021 + 0031 + 0032. Áp bằng workflow "Apply database migrations"; chạy lần 2 phải báo "applied 0". Số migration kế tiếp: **0034**.
- Nâng giới hạn file của một bài nộp từ 6 lên 12 (ràng buộc `submissions_file_ids_max12`).
- Hàm `eng_practice_limits` (chỉ đọc, giới hạn file) và `eng_submit_practice_v2` (nộp giấy / link; học sinh bắt buộc trả lời câu gợi ý; chạy lại cùng mã thì không nộp trùng; bị chặn khi người lớn đã xem / góp ý).
- Bảng chỉ thêm `submission_feedback` (+ RLS, chặn sửa / xóa / TRUNCATE), hàm `eng_write_submission_feedback`, `eng_submission_feedback`.
- Thay (create or replace) `eng_student_done`, `eng_my_seen`, `eng_my_practice` (góp ý bài nộp cũng tính là "đã xem"), và `eng_purge_learner` / `eng_purge_preview` (thêm `submission_feedback`).
- **Chưa áp 0033:** nộp ảnh vẫn chạy như cũ (app tự dùng hàm cũ, tối đa 6 trang; trang hết chỗ báo nhẹ), form góp ý bài nộp báo "chưa sẵn sàng", Đã xem không có thẻ góp ý bài nộp. Không lỗi trắng trang.

### Làm gì
1. **Nộp bài giấy** (`/submit/[assignmentId]`): chụp bằng camera iPad (mỗi lần chụp thêm một trang) hoặc chọn file trên laptop; tối đa 12 trang; lưới trang có nút **Lên / Xuống** để đổi thứ tự (không kéo thả), **Xoay** 90°, **Xóa**; ảnh được xoay + thu nhỏ (cạnh dài ≤ 2400 px, JPEG 0.85) ngay trên máy, PDF giữ nguyên; 2 câu hỏi nhanh ("Bạn làm lần đầu?" · "Bạn có xem gợi ý hoặc đáp án không?"); nút **Nộp** tắt cho đến khi đủ ảnh + 2 câu trả lời, dòng "Còn thiếu" chỉ rõ chỗ chưa trả lời; gửi lại khi lỗi mạng không nộp trùng, không tải lại file đã lên.
2. **Nộp bài link:** 3 bước (mở link làm bài → chụp / chọn ảnh trang kết quả → 2 câu hỏi → gửi). Bài link vẫn nằm ở "Hôm nay" cho đến khi con nộp.
3. **Góp ý bài nộp (người lớn):** trong bảng Giao bài, mỗi bài đã nộp mở ra xem các trang đúng thứ tự con sắp, rồi gửi lời khen và tối đa 3 điều cần sửa (không điểm / đúng / sai / %). Chỉ một góp ý đầu; sửa = góp ý mới thay (chỉ người viết). Con thấy ngay ở Đã xem; bài chuyển sang "Đã xem".
4. **Luật con:** không điểm, không đúng / sai, không %, không nhãn kỹ năng; số chỉ ở `data-count="work"`.
5. **Xóa dữ liệu một em** gồm `submission_feedback` ("Góp ý cho bài nộp").

### Cách thử trên bản thử (sau khi áp 0033; gia đình THỬ)
- Giao cho Nguyên (thử) một bài PDF / giấy. Trên iPad đăng nhập Nguyên: Hôm nay → mở bài → chụp 3 trang; bấm "Lên" ở trang 3, "Xoay" một trang, "Xóa" một trang; trả lời 2 câu → Nộp. Bài sang "Vừa gửi".
- Đăng nhập thầy/cô: Giao bài → bài vừa nộp → mở xem: các trang đúng thứ tự đã sắp. Bấm gửi góp ý: một lời khen + 1 điều cần sửa. Đăng nhập lại Nguyên: tab Đã xem có thẻ mới, Đã làm báo "Đã xem". Con không còn "Sửa lại" sau khi đã được xem.
- Bài link: làm trên trang ngoài, chụp ảnh kết quả, nộp. Trước khi nộp, bài còn ở Hôm nay ("Chưa").
- Laptop: chọn 2 ảnh + 1 PDF, đổi chỗ, nộp.
- An (thử) không thấy gì của Nguyên.

### Tiêu chí đạt
`npm run typecheck && npm run lint && npm test` xanh (gồm `tests/db/paperLinkSubmit.test.ts`, `tests/dom/paperSubmit.test.tsx`, `tests/dom/submissionFeedback.test.tsx`, `tests/unit/{pageOrder,imageResize,twoQuestions,submitCopy,migrationPaperLink,deployOrderPaperLink}.test.ts`); `npx playwright test --list` đủ test (e2e mới: "W4c1: paper pages, link result pictures, feedback on a submission"). **Chưa đạt / chưa kiểm:** e2e chỉ chạy được trên CI (cần Docker); camera, ảnh HEIC, bộ nhớ khi chụp 12 trang và xoay dọc / ngang trên iPad thật **chưa thử** — cần thử khi có iPad.

### Giả định và lệch so với kế hoạch
- Ảnh HEIC: thử đọc bằng `createImageBitmap` trong trình duyệt; nếu không đọc được thì báo "ảnh này chưa đọc được, thử chụp lại" (không có thư viện HEIC bên thứ ba).
- PDF không xoay / nén; một PDF chiếm một trang trong giới hạn 12.
- Hàm cũ `eng_submit_practice` giữ nguyên làm đường lùi khi chưa áp 0033; app thử v2 trước.
- Người lớn cũng nộp thay (SubmitPanel) được và không bắt buộc trả lời câu gợi ý; học sinh bắt buộc.
- Góp ý bài nộp không đổi trạng thái bài, không ghi bằng chứng / điểm; chỉ là lời nhắn và dấu "đã xem".

### Sau review Opus (15/11): đã sửa trên cùng nhánh (0033 chưa áp ở đâu nên sửa thẳng trong tệp)
- **Nộp thay không còn ghi bừa:** ô "Nộp thay" của thầy/cô / phụ huynh bắt đầu trống: "lần đầu / làm lại" phải chọn (cột `attempt` bắt buộc nên không dùng NULL), câu gợi ý có thêm "Không rõ" (gửi NULL, không bao giờ thành "không xem gợi ý"). Form Ghi kết quả không điền sẵn từ NULL: hai nút trống và phải chọn Có / Không mới lưu. Chữ cho bài không có câu trả lời: "Không có câu trả lời về gợi ý".
- **Riêng tư ảnh / PDF:** mọi ảnh người lớn nộp thay được vẽ lại bằng canvas dù nhỏ (mất GPS / máy ảnh / giờ chụp). PDF được **dựng lại** bằng `pdf-lib` ghim bản: tài liệu mới chỉ nhận các trang chép sang, nên Info (kể cả khóa tự đặt như /Company), luồng XMP, ngày tạo / sửa và **đối tượng mồ côi** không đi theo (test dùng tệp có cả bốn thứ và lưu không dùng object stream để kiểm thật). PDF của con cũng qua bước này; PDF mã hóa / hỏng bị từ chối bằng câu riêng cho PDF; sau khi dựng lại vẫn kiểm ≤ 15 MB. **Rủi ro còn lại:** /Metadata ở mức từng trang và ảnh NẰM TRONG PDF giữ siêu dữ liệu riêng; chữ ký số của PDF không còn. **Phiếu điểm bên ngoài** (`ExternalResultForm`): ảnh được vẽ lại, PDF để NGUYÊN (giữ chữ ký số của phiếu chính thức). `AssignForm` (đề thầy/cô giao) không đụng. **Không làm** kiểm Exif ở máy chủ: `FileStorage` chỉ có `stat`; thay vào đó e2e tải lại tệp đã lưu và khẳng định không có đoạn `Exif` (CI).
- **"Mới" cho góp ý đến sau:** `eng_my_seen` trả thêm `fb_at` (lúc viết bản góp ý đang hiện); dấu "Mới" và số trên tab dùng `max(seen_at, fb_at)`; thứ tự vẫn theo `seen_at`.
- **Khóa:** `eng_write_submission_feedback` khóa dòng `learners` của em (`for no key update`, cùng kiểu với `eng_submit_practice_v2`) trước mọi kiểm tra; ghép góp ý với bài nộp theo `submission_id` (không còn so `assignment_id` + giờ).
- **Hiệu năng / máy yếu:** bảng Giao bài chỉ nạp ảnh khi mở dòng (và `loading="lazy"`); `renderPaperImage` trả bộ nhớ canvas, nhờ trình duyệt thu nhỏ ngay lúc giải mã (`createImageBitmap` với `resizeWidth/Height`) khi hỗ trợ. **Không làm (chấp nhận):** ảnh nén ở bước chọn rồi vẽ lại một lần nữa khi gửi (xoay), tức nén JPEG 0.85 hai lần; chữ viết tay vẫn đọc được ở cạnh dài 2400 px.
- **Chưa áp 0033:** màn nộp biết trước giới hạn (6 trang) và không cho thêm quá, thay vì chờ máy chủ từ chối sau khi đã tải lên. Góp ý với bài nộp đã bị thay trả 409 "Con vừa nộp lại bài" (không còn 404).
- **Trần tải lên:** mỗi em tối đa 60 đường tải lên mỗi ngày (`UPLOAD_LINKS_PER_DAY`); mỗi trang là một đường, nên 12 trang ≈ 5 lần nộp đầy một ngày (gồm cả lần thử lại).
- **Lệch nhỏ:** form góp ý bài nộp không dùng lại `FeedbackFields` của S6 vì cái đó gắn với bài trên app (tên người viết, trích đoạn); cùng luật chữ (khen ≤ 400, ≤ 3 điều, không điểm).
- **Giới hạn trang hỏi máy chủ:** 0033 thêm `eng_practice_limits()` (chỉ đọc, `{max_files: 12}`); màn nộp của con và của người lớn hỏi hàm này (nhớ vài phút trên máy chủ) để dừng trước khi tải lên khi 0033 chưa áp (6 trang). Chữ "Không rõ thì chọn Làm lại" nằm dưới câu "lần đầu" ở màn Nộp thay.
- **Không làm:** chấm "Mới" của trang đầu tiên khi đã đọc hết (nit bỏ qua).

## W4c1 — đã gộp (cập nhật 15/11)
**ĐÃ GỘP (PR #37) và `0033_paper_link_submit.sql` ĐÃ ÁP** (workflow "Apply database migrations", run 43682048631, 15/11; không sửa nữa).

## W4c2 — Làm bài từng câu · màn sau khi nộp (S-10) · "Thử lại câu này" · "Bài kiểm tra" (15/11)

Nhánh `feature/w4c2-player-result` (từ `main` sau PR #37). Kế hoạch `docs/superpowers/plans/2026-11-14-w4-student-desk.md` mục "PR W4c2". Phụ huynh duyệt "như đề xuất" (14/11): S-10 không điểm / số đúng / đáp án / giải thích; bài luyện thử lại một lần mỗi câu; bài kiểm tra không thử lại, không gợi ý; **bỏ "Nên là / Vì sao"**; cờ "Bài kiểm tra" chỉ đổi giao diện (không đổi `INDEPENDENT_CHECK`, không đổi cách engine đếm).

### Đã làm
1. **`0034_result_view_retry.sql`** (chỉ thêm, idempotent; cần 0024 + 0033): **4 bảng** `work_test_marks`, `item_retries`, `item_reveals`, `retry_seen`; hàm `eng_set_test_mark`, `eng_assign_studio_v2`, `eng_create_assignment_v3`, `eng_my_result_view`, `eng_my_retry_item`, `eng_my_reveal_item`, `eng_my_test_marks`, `eng_item_retries`, `eng_retry_pending`, `eng_mark_retry_seen`; trigger `attempts_no_redo_after_reveal`; **thu quyền** `eng_my_studio_review`; xóa dữ liệu một em gồm 4 bảng mới (thân purge = bản 0033 + 4 bảng; có test so từng dòng).
2. Con: làm bài **từng câu** (chấm tiến độ, Câu trước / Câu tiếp, "Xem lại và nộp" → khai báo gợi ý → "Nộp bài"), tự lưu "Đang lưu… / Đã lưu", mở lại đúng câu đầu tiên chưa trả lời; "Luyện tập" / "Bài kiểm tra"; ô mờ "Hỏi gia sư · Sắp có" chỉ ở bài luyện tập; màn sau khi nộp S-10; "Thử lại câu này" (một lần mỗi câu); Hôm nay ghi "Bài kiểm tra" ở bài có cờ.
3. Người lớn: ô "Loại bài: Luyện tập · Bài kiểm tra" khi giao bài Studio và bài link / PDF.
4. **Bỏ** `StudioReview`, route `studio-review`, `studioStudentCopy` ("Nên là" / "Vì sao").

### SQL phụ huynh cần áp
**KHÔNG áp 0034 từ bản `main` trước PR #39; chỉ áp sau khi PR #39 gộp** (bản 0034 đang có trên `main` thiếu D39, `item_reveals`, `retry_seen` và chốt "không làm lại sau khi hiện đáp án"; file này được sửa tại chỗ ở PR #39 vì chưa áp ở đâu).
`db/migrations/0034_result_view_retry.sql` — workflow "Apply database migrations"; chạy lần 2 phải báo "applied 0". **Chưa áp:** giao bài **không** chọn "Bài kiểm tra" vẫn chạy; chọn "Bài kiểm tra" báo "cần migration 0034"; màn sau khi nộp chỉ hiện biên nhận ("Đã nộp lúc …"), không có danh sách câu / thử lại. Nên áp ngay sau khi gộp.

### Cách thử trên bản thử (sau khi áp 0034; gia đình THỬ)
- Thầy/cô của Nguyên (thử): Giao bài → Studio → giao một bài "Luyện tập" và một bài "Bài kiểm tra".
- Nguyên (thử) làm bài luyện: đóng tab giữa chừng → Hôm nay "Làm tiếp · 7/20 câu" → mở lại đúng câu; nộp có vài câu sai → "Mấy câu bạn nên nhìn lại", **không** thấy đáp án; thử lại câu 4 → "Đã gửi lần thử lại cho thầy/cô"; nút thử lại câu 4 không còn.
- Bài kiểm tra: không có "Hỏi gia sư", sau khi nộp không có nút thử lại, có "Bài kiểm tra: thầy/cô sẽ chữa cùng bạn".

### Tiêu chí đạt
`npm run typecheck && npm run lint && npm test` xanh (gồm `tests/db/resultRetry.test.ts`, `tests/unit/{player,resultView,playerUi,migrationResultRetry,deployOrderResultRetry}.test.ts`); `npx playwright test --list` đủ test (e2e sửa: `studio.spec.ts`, `studentWork.spec.ts`, `student-no-scores.spec.ts`). **Chưa kiểm:** e2e chỉ chạy được trên CI; iPad thật chưa thử; kiểm mạng "trình duyệt không nhận đáp án" bằng e2e chưa có (đã có DB test + parser nghiêm).

### Câu hỏi mở / lệch so với kế hoạch (cần phụ huynh xem)
- ~~Thầy/cô xem lần thử lại ở đâu?~~ **Đã quyết 15/11 và đã làm:** xem mục "Phần thêm 15/11" dưới đây.
- Bảng cờ gộp một bảng `work_test_marks` (kế hoạch cho chọn một trong hai). `item_retries.item_id` không bắt buộc dạng `q<n>` (bài chủ đề có id riêng).
- Giữ nút "Làm lại cả bài" (bài luyện) như trước W4c2; bài kiểm tra không có.
- Bài **viết** (không có câu hỏi) vẫn dùng form cũ; chỉ bước có câu hỏi dùng Player.

### Phần thêm 15/11 (sau review của Opus)
- **Thầy/cô thấy lần thử lại (phụ huynh quyết 15/11: nút "Đã xem"):** bảng chỉ thêm `retry_seen` + hàm `eng_mark_retry_seen` (service_role; cùng người được chấm câu Studio), `eng_retry_pending` (đọc) giữ lần thử lại cho tới khi có "Đã xem" muộn hơn nó; **không** suy ra từ góp ý / chấm câu / duyệt. Mục "Con thử lại" ở `/review/studio` (câu hỏi, "Lần đầu", "Thử lại", ghi chú không bắt buộc, nút **Đã xem**), dòng Chờ duyệt "Thử lại · Con thử lại n câu". Lần thử lại sau "Đã xem" chờ lại. **Ghi chú chỉ người lớn thấy** (con không thấy; nếu sau này muốn con thấy thì làm riêng, cần dùng chỗ góp ý của Đã xem). Chưa áp 0034: dòng này không hiện (không báo lỗi). Xóa dữ liệu một em gồm `retry_seen`.
- **Sửa theo review:** B1 lưu bài khi rời ô nhập / bấm Thoát (chờ lưu xong) / ẩn trang (keepalive); "bài đã được lưu" chỉ hiện khi thật sự đã lưu · S1 sau khi bấm Nộp không còn lưu nháp · S2 bài đã nộp mà chưa có màn kết quả mở ở biên nhận (có nút làm lại), không bao giờ là player trống · S3 đổi loại bài thì đổi mã gửi; gửi lại khác loại → `client_id_reused` (Studio v2 và link v3) · S4/S5 chữ · S6 e2e thử lại + bài kiểm tra · S7 DESIGN §19.11 · N1 `eng_set_test_mark` kiểm vai trước, không tìm thấy = 42501 · N2 `eng_my_test_marks` chỉ bước đã mở · N3 DOMAIN 0.6 · N4 thử lại: nút chọn cho câu trắc nghiệm, ô lớn (tối đa 2000 chữ, trước là 500) cho câu viết · N5 409 khi thử lại → tải lại và hiện "đã gửi" · N6 `needs_update` chỉ cho lần giao v2.
- **Còn lại / chưa kiểm:** e2e chỉ chạy được trên CI (chạy `--list` ở máy).

### D39 · đáp án sau lần thử lại + màu màn của thầy/cô (15/11, cùng 0034 chưa áp)
- **Quyết định phụ huynh (D39):** chỉ bài LUYỆN TẬP của bộ Studio (không cờ Bài kiểm tra, không `INDEPENDENT_CHECK`, không bài chủ đề tuần): ✓ / ✗ trên từng câu (không tổng / số đúng / %), câu ✗ thử lại một lần **hoặc** "Xem đáp án"; sau lần thử (hoặc Xem đáp án) hiện đáp án + "Vì sao"; câu ✓ có "Vì sao" thu gọn; câu chờ thầy/cô: "Thầy/cô sẽ đọc câu này", sau khi chấm có ✓ / ✗. Hiện đáp án của bất kỳ câu nào (đã thử lại hoặc Xem đáp án) thì **không làm lại cả bài**: nút "Làm lại cả bài" ẩn **và** cơ sở dữ liệu từ chối (trigger `attempts_no_redo_after_reveal` trên `attempts`, lỗi `answers_shown` 23514; không sửa hàm `eng_submit_attempt` đã áp, nên đặt trigger trên bảng, chỉ cho lần làm của con `in_app` / `pasted`). Con thấy kết quả kèm đáp án thay vì lỗi; bản nháp do tab khác tạo trước đó bị bỏ qua. Engine không đổi.
- **Giả định cần phụ huynh xác nhận:** câu do người lớn chấm **Sai** đi cùng luồng như câu sai khác (thử lại hoặc Xem đáp án), không hiện đáp án ngay; lần thử lại của câu app không tự so được (câu ngắn / viết lại) hiện "Thầy/cô sẽ đọc" nhưng **vẫn** mở đáp án.
- **Dữ liệu:** bảng chỉ thêm `item_reveals` + `eng_my_reveal_item`; `eng_my_result_view` thêm `marks` (chỉ Studio luyện tập); thẻ "Con thử lại" và `eng_retry_pending` gồm câu Xem đáp án (`kind`).
- **Màn thầy/cô (B):** danh sách câu của một bài (`/review/[episodeId]`) viền + chip xanh / đỏ / cam kèm chữ, câu sai và chờ lên đầu (số câu vẫn hiện), bộ lọc "Tất cả / Chỉ câu sai và cần xem"; màn chấm Studio cùng màu. Câu app không tự chấm mà người lớn đã chấm Đúng/Sai hiện màu xanh / đỏ theo quyết định đó (đọc `item_decisions` qua phiên của chính người lớn); chưa chấm = cam "chờ"; nếu không đọc được thì vẫn cam (không chặn trang).
- **Sửa e2e trên main:** màn kết quả của bài đã nộp có dòng "Bạn đã nộp bài này lúc …" (`already-submitted`).
- **Ai được bấm "Đã xem" (S5, giữ nguyên):** gia sư **hoặc** phụ huynh của em (cùng người được chấm câu Studio), đúng với CLAUDE.md: ngoài bài kiểm tra trong buổi, gia sư hoặc phụ huynh duyệt. Thẻ gửi thêm mốc `seen_through` (lần thử lại mới nhất thẻ đã hiện): lần thử lại tạo **sau khi thẻ mở** vẫn chờ.
- **Chưa kiểm:** e2e chỉ chạy được trên CI.

## W4d — Mục tiêu tuần · chuỗi tuần mềm · thành tích v1 (15/11)

**Trạng thái (16/11): ĐÃ GỘP (PR #40 + #41); `0035_weekly_goals.sql` ĐÃ ÁP** (workflow "Apply database migrations", run 43742585241; không sửa nữa). Các lời dặn "KHÔNG áp 0035 từ bản `main` trước PR bổ sung" bên dưới chỉ còn là lịch sử.

Nhánh `feature/w4d-weekly-goal` (từ `main` sau PR #39). Kế hoạch `docs/superpowers/plans/2026-11-14-w4-student-desk.md` mục "PR W4d". Phụ huynh duyệt "như đề xuất" (14/11): Q5 chọn (i) chỉ đếm bài đã nộp; Q6 bài con tự nộp + ảnh bài giấy người lớn nộp thay; Q7 không tuần nghỉ; Q8 An 2–5, Nguyên 3–6; Q19 chỉ thầy/cô của em đồng ý; Q20 danh sách thành tích v1. **Đổi luật:** "không streak" → chuỗi tuần mềm được phép (PRD D34; CLAUDE.md, DOMAIN bản 0.7 đã sửa).

### Đã làm
1. **`0035_weekly_goals.sql`** (chỉ thêm, idempotent; cần 0031 + 0034): bảng `weekly_goals` (chỉ thêm, RLS, chặn TRUNCATE), `track_settings.weekly_goal_range`, hàm `eng_week_start`, `eng_my_propose_goal`, `eng_my_withdraw_goal`, `eng_decide_goal`, `eng_week_work` (nội bộ), `eng_week_facts_of` (nội bộ), `eng_my_week`, `eng_week_facts`; xóa dữ liệu một em gồm bảng mới.
2. Con: chip "🔥 n tuần liền" + thẻ tuần ở Hôm nay; Hành trình có thẻ "Mục tiêu tuần" + "Bộ sưu tập thành tích"; trang `/goal` (đặt mục tiêu, chờ thầy/cô, rút lại).
3. Người lớn: hộp "Mục tiêu tuần" ở Bàn làm việc (thầy/cô của em: Đồng ý / Điều chỉnh; phụ huynh chỉ xem) + dòng ở Chờ duyệt. Route `POST /api/student/goal`, `.../goal/withdraw`, `/api/learners/[id]/goals/[gid]`.
4. `npm run db:seed-dev -- --goal-history` tạo 5 tuần nộp bài cho Nguyên (thử) để thấy chip.

### SQL phụ huynh cần áp (sau khi gộp)
**KHÔNG áp 0035 từ bản `main` trước PR bổ sung W4d; chỉ áp sau khi PR bổ sung gộp** (0035 được sửa tại chỗ ở PR bổ sung vì chưa áp ở đâu). Nếu lỡ áp 0035 cũ thì cần migration 0036 drop/recreate `eng_week_work` và `eng_decide_goal` (và thêm bảng + hàm mới) — báo ngay, đừng tự sửa.
`db/migrations/0035_weekly_goals.sql` — workflow "Apply database migrations"; chạy lần 2 phải báo "applied 0". **Chưa áp:** mọi màn vẫn chạy; con không thấy chip / thẻ / `/goal` (báo "chưa mở"), hộp ở Bàn làm việc ẩn, số Chờ duyệt không đổi.

### Cách thử trên bản thử (sau khi áp 0035)
- (Tùy chọn, chỉ gia đình THỬ) chạy workflow "Seed test family" (mode = family) và tick ô "Thêm 5 tuần nộp bài…", hoặc `npm run db:seed-dev -- --goal-history`: Nguyên (thử) thấy "🔥 5 tuần liền" ở Hôm nay.
- Nguyên (thử) → Hành trình → "Đặt mục tiêu tuần" → chọn 4 → "Gửi thầy/cô". Thầy/cô của Nguyên (thử): Bàn làm việc → hộp "Mục tiêu tuần" → **Điều chỉnh** 6 → Lưu. Nguyên (thử) mở lại: "đã đồng ý: 6 bài/tuần. Áp dụng từ tuần sau."
- Phụ huynh mở Bàn làm việc của Nguyên (thử): thấy hộp, **không có nút**.
- Con không thấy chữ "điểm", "%", "xếp hạng", tên em kia.

### Tiêu chí đạt
`npm run typecheck && npm run lint && npm test` xanh (gồm `tests/db/weeklyGoals.test.ts`, `tests/unit/{week,goalEffective,streak,achievements,weekShape,goalHandlers,deployOrderWeeklyGoals,migrationWeeklyGoals,weeklyGoalCopy}.test.ts`, `tests/dom/weeklyGoal.test.tsx`); `npx playwright test --list` đủ test (mới `goal.spec.ts`; sửa `student-no-scores.spec.ts`). **Chưa kiểm:** e2e chỉ chạy được trên CI; iPad thật chưa thử; SQL chưa qua review Opus.

### Phần bổ sung W4d (15/11, sau review của Opus; PR bổ sung)
- **"Tuần làm bài" (phụ huynh quyết 15/11):** khi thầy/cô / phụ huynh nộp thay ảnh bài giấy / PDF vào **thứ Hai hoặc thứ Ba** (giờ Việt Nam), được chọn "Tuần này" (mặc định) hoặc "Tuần trước"; chỉ bài giao PDF, chỉ người lớn. Lưu ở bảng phụ chỉ thêm `submission_work_weeks` (khóa theo bài nộp; **không sửa `submissions` của 0016**), ghi qua `eng_submit_practice_v3` (bọc v2, cùng một giao dịch); `eng_week_work` dùng tuần đó thay cho giờ nộp. Máy chủ kiểm: chỉ thứ Hai của tuần trước, chỉ thứ Hai–thứ Ba, chỉ người lớn, không bài link (`work_week_closed` / `work_week_adults_only` / `work_week_not_counted` / `bad_work_week`); gửi lại cùng mã phải cùng lựa chọn. Chưa áp 0035 mà chọn "Tuần trước": báo "chưa dùng được", chọn "Tuần này" vẫn nộp như cũ. Bảng mới có trong xóa dữ liệu một em.
- "Bài đầu tiên" chỉ tính **bài con tự nộp** (lần nộp trên app + bài nộp có vai học sinh); bài người lớn nộp thay không mở thành tích này.
- Sau khi thầy/cô **điều chỉnh**, con thấy "đã chỉnh: n bài/tuần" (không còn "đã đồng ý"); hộp ở Bàn làm việc báo ngày bắt đầu thật do máy chủ trả về sau khi lưu; mã gửi lại của hộp có kèm mã đề xuất.
- Đọc mục tiêu tuần qua cổng `goals:read` (Bàn làm việc, Chờ duyệt, số đếm); dòng mục tiêu ở Chờ duyệt có nhóm riêng "Mục tiêu tuần".
- `eng_decide_goal` bắt buộc `p_learner`; khoảng gợi ý luôn là `{min,max}` hợp lệ (`eng_goal_range`, sai giá trị → mặc định 1–14, không lỗi 500); 23505 không gắn nhãn (chỉ mục `responds_to`) → "đã được trả lời"; có test hai kết nối quyết cùng lúc.
- Seed `--goal-history`: mã gửi lại kèm ngày thứ Hai nên chạy lại tuần sau làm mới được; workflow "Seed test family" có ô tick.
- Bỏ `weekFunctionMissing` (không dùng); khôi phục ca test "lỗi mạng → null" (lỗi trước là do `beforeEach` trả về giá trị của `mockReset`).
- **Một bài giao link / PDF chỉ tính vào một tuần** (lần nộp sớm nhất trong chuỗi nộp lại): người lớn nộp "Tuần trước" rồi nộp lại "Tuần này" → chỉ tuần trước; con nộp thứ Bảy rồi người lớn nộp lại thứ Hai → chỉ tuần của con. `first_work_at` đọc riêng từ bài con tự nộp.
- Chọn tuần được quyết **một lần khi mở ô nộp** và luôn gửi nếu đã chọn "Tuần trước" (qua nửa đêm thứ Ba, máy chủ từ chối rõ thay vì tạo bài trùng); máy chủ gọi v3 khi có.
- **Cách thử "Tuần trước" (chỉ thử được vào thứ Hai–thứ Ba giờ Việt Nam):** giao một bài PDF cho Nguyên (thử) → "Nộp thay" → thấy ô "Tuần làm bài" → chọn "Tuần trước" → nộp. Bàn làm việc / Hành trình của Nguyên (thử): bài tính vào tuần trước (số tuần này không tăng). **Từ thứ Tư:** ô "Tuần làm bài" không hiện; nếu mở sẵn từ thứ Ba mà bấm nộp sau nửa đêm thì báo "Chỉ chọn được “Tuần trước” vào thứ Hai và thứ Ba. Bạn chọn “Tuần này” nhé."
- Test mới: `tests/db/weeklyGoalsWorkWeek.test.ts`, `tests/dom/workWeekChoice.test.tsx`; ca thêm trong `weeklyGoals.test.ts`, `deployOrderPaperLink.test.ts`, `deployOrderWeeklyGoals.test.ts`, `goalHandlers.test.ts`, `migrationWeeklyGoals.test.ts`.
- Lệch so với kế hoạch: thành tích "mốc" (`milestone`) chỉ tính cờ có **ít nhất một Unit trước nó** (kế hoạch ghi `k = 0`: cờ không có Unit nào trước sẽ "đạt" ngay, vô nghĩa).

### Câu hỏi mở / lệch so với kế hoạch (cần phụ huynh xem)
- Kế hoạch **không nói** thầy/cô tự đặt mục tiêu khi con chưa đề xuất: v1 chỉ trả lời đề xuất của con (không có mục tiêu do thầy/cô khởi tạo).
- Câu gợi ý khi đặt mục tiêu: dùng tối đa 4 tuần đủ gần nhất kể từ tuần có bài đầu tiên; cả 4 tuần bằng 0 thì không có câu gợi ý (kế hoạch không nói).
- Chuỗi đếm tối đa 52 tuần đã qua + tuần đang chạy.
- Bài giao **link** do người lớn nộp thay **không** tính (chỉ lần con tự nộp link; ảnh / PDF người lớn nộp thay thì tính) — theo Q6 ("ảnh bài giấy").
- `eng_decide_goal` có thêm tham số `p_learner` (không có trong kế hoạch) để một thầy/cô không quyết hộ đề xuất của em khác.
- Chữ "điểm thưởng" trong kế hoạch đổi thành "thưởng" (e2e cấm "điểm" trên trang của con).

## W4e — Cấp theo mảng · "Những điều mình đã làm được" · "Ngày ấy – bây giờ" (16/11)

Nhánh `feature/w4e-levels-cando` (từ `main` sau PR #41). Kế hoạch `docs/superpowers/plans/2026-11-14-w4-student-desk.md` mục "PR W4e". Phụ huynh duyệt "như đề xuất" (16/11): S-5 (con thấy **tên** cấp theo mảng do thầy/cô xác nhận, không điểm), Q18 (không hiện mảng Tư duy), Q17 (chữ "Mình đã tự làm được: …" từ tên có sẵn, không số), Q16 (v1 chỉ so bài viết trên app, thầy/cô chọn cặp), Q19 (chỉ thầy/cô của em ghi, phụ huynh xem). **Đổi luật:** "con không thấy mức" (P2-d của SM-2, DOMAIN §2, §7.6, UX §3.2) → con thấy **tên** cấp đã xác nhận và **tên** điều đã làm được (PRD D36 b, c; DOMAIN bản 0.8; CLAUDE.md đã sửa). Con **vẫn không** thấy điểm, mức / bậc dạng số, ⚑, đề xuất, bằng chứng.

### Đã làm
1. **`0036_then_now.sql`** (chỉ thêm, idempotent; cần 0035): bảng `then_now_picks` (chỉ thêm, RLS, chặn TRUNCATE), `eng_pick_then_now` (thầy/cô của em), `eng_then_now_candidates` (người lớn), `eng_my_levels` / `eng_my_cando` / `eng_my_then_now` (con, chỉ chữ + tên + ngày), hai hàm nội bộ `eng_attempt_text` / `eng_pickable_write`; `eng_purge_learner` / `eng_purge_preview` = bản 0035 + một bảng.
2. Con (Hành trình): thẻ **"Cấp hiện tại theo mảng"** (6 mảng CEFR, mảng chưa xác nhận ghi "Thầy/cô chưa xác nhận", **không có Tư duy**, **không** có "Hướng tới"), thẻ **"Những điều mình đã làm được"** (kỹ năng: "Mình đã tự làm được: …"; mục kiến thức: "Mình đã nắm chắc: …"; "Mới" trong 7 ngày), thành tích ✋ **"n điều tự làm được"** (5 / 10 / 20), thẻ **"Ngày ấy – bây giờ"** (chỉ khi thầy/cô đã chọn).
3. Người lớn: khối **"Ngày ấy – bây giờ"** ở Hồ sơ cấp (`/learners/[id]/levels`): thầy/cô của em chọn 2 bài viết + lời nhắn ≤ 200 ký tự (không chữ dạng điểm) + "Ẩn thẻ với em"; phụ huynh chỉ xem. Route `POST /api/learners/[id]/then-now`.

### SQL phụ huynh cần áp (sau khi gộp)
`db/migrations/0036_then_now.sql` — workflow "Apply database migrations"; chạy lần 2 phải báo "applied 0". **Chưa áp:** mọi màn vẫn chạy; con không thấy ba thẻ mới (thành tích ✋ cũng không có), khối ở Hồ sơ cấp báo "chưa mở", route trả 409 `thennow_unavailable`. Số migration kế tiếp sau PR này: **0037**.

### Cách thử trên bản thử (sau khi áp 0036; gia đình THỬ)
- Thầy/cô của Nguyên (thử): Hồ sơ cấp → "Xác nhận cấp khởi điểm" (chọn cấp cho vài mảng). Nguyên (thử) → Hành trình: thẻ "Cấp hiện tại theo mảng" có tên cấp (ví dụ **B2**) cho mảng đã xác nhận, "Thầy/cô chưa xác nhận" cho mảng còn lại, **không có Tư duy**, không số.
- Thầy/cô xác nhận một đề xuất mức 3 ở tab "Kỹ năng" của Hộp duyệt → Nguyên (thử) thấy thẻ "Mình đã tự làm được: …" với "Mới · Thầy/cô xác nhận {hôm nay}". Thầy/cô hạ mức đó (⚑ → Sửa bậc) → thẻ biến mất, không báo gì.
- Thầy/cô: Hồ sơ cấp → "Ngày ấy – bây giờ" → chọn bài cũ + bài mới (khác ngày; cần ≥ 2 bài viết trên app ở 2 ngày) + lời nhắn → Lưu → Nguyên (thử) thấy hai đoạn viết cạnh nhau. Thử lời nhắn "8/10" → bị từ chối ("Lời nhắn không được ghi điểm…"). "Ẩn thẻ với em" → con không thấy nữa.
- Phụ huynh mở Hồ sơ cấp: thấy khối nhưng **không có nút**.

### Tiêu chí đạt
`npm run typecheck && npm run lint && npm test` xanh (mới: `tests/db/{thenNow,studentLevels}.test.ts`, `tests/unit/{studentLevels,cando,thenNow,thenNowHandlers,deployOrderThenNow,migrationThenNow,growthCopy}.test.ts`, `tests/dom/growthCards.test.tsx`; thêm ca `cando_n` ở `achievements.test.ts`); `npx playwright test --list` đủ test (mới `levels.spec.ts`; sửa `student-no-scores.spec.ts`). **Chưa kiểm:** e2e chỉ chạy được trên CI; SQL chưa qua review Opus; iPad thật chưa thử.

### Câu hỏi mở / lệch so với kế hoạch (cần phụ huynh xem)
- **"Hướng tới" đã bỏ khỏi thẻ cấp** (review Opus 16/11): hệ thống chưa có "cấp mục tiêu" riêng, tên đỉnh ở Hành trình dễ bị đọc như một mức CEFR. **Ý tưởng để sau:** một cấp CEFR mục tiêu theo từng em (cần bảng + quyết định mới).
- **Kỹ năng Tư duy / tự chủ (T*, A*) vẫn có thể hiện thành thẻ "điều đã làm được"** khi thầy/cô xác nhận ở bậc 3–4: chỉ **cấp** của mảng Tư duy bị ẩn, không phải từng kỹ năng. **Phụ huynh xem có muốn ẩn luôn các kỹ năng này khỏi thẻ không.**
- **Luật "xác nhận mới nhất" nằm ở SQL**, không ở TypeScript (kế hoạch F1 ghi test thuần cho luật này): hàm của con không được trả trạng thái / loại quyết định. TypeScript giữ phần tên, ngày, "Mới", bỏ trùng; luật được test ở `tests/db/studentLevels.test.ts`.
- **Bài giấy gõ lại (`manual_import`)** chỉ được chọn làm bài **"ngày ấy"** (không bao giờ "bây giờ"), chỉ khi lần ghi chữ đầu do **thầy/cô** gõ (không phải học sinh / phụ huynh) và chữ không có dạng điểm; có nhãn "bài giấy gõ lại" ở ô chọn; hàm đọc của con kiểm lại cùng luật. Ngày của bài gõ lại = **ngày buổi học thầy/cô chọn khi ghi** (lùi tối đa 14 ngày trước ngày giao), **không** phải ngày viết trên giấy. Bài nạp `imported` và bài ghi trong buổi `tutor_live` vẫn bị loại.
- **Danh sách chọn:** 20 bài cũ nhất + 40 bài mới nhất (bỏ trùng) + cặp đang chọn luôn có mặt.
- **Thành tích "n điều tự làm được" không mất** khi sau đó một kỹ năng bị hạ: `eng_my_cando` trả thêm `ever` (lúc món thứ 5 / 10 / 20 lần đầu được xác nhận, đếm món khác nhau từ sổ quyết định).
- **Tên điều đã làm được của mục kiến thức** là nhãn có sẵn (`error_tags.label_vi`; không nhãn đã nghỉ dùng, không nhãn riêng "x-" của gia đình); mở đầu "Mình đã nắm chắc: …" (kỹ năng vẫn "Mình đã tự làm được: …"). Câu can-do riêng do thầy/cô viết: để sau (Q17).
- Chữ giới thiệu thẻ "đã làm được" và "Ngày ấy – bây giờ" tách thành hai câu để đủ ≤ 15 chữ (test canh chữ).
- Bài "ngày ấy" và "bây giờ" phải khác ngày (giờ Việt Nam), không cần cách nhau 2 tháng; lời nhắn tùy chọn.
- e2e không tạo được hai bài viết ở hai ngày khác nhau: luồng chọn đầy đủ được test ở DB + DOM; e2e kiểm màn, quyền và các lời từ chối.

## Nhập bài soạn sẵn (.json) + "Đã xem ✓" (16/11)

Nhánh `feature/studio-import-json` (từ `main` sau PR #42). Phụ huynh duyệt thiết kế ở chat 16/11 ("làm luôn all"). Kế hoạch `docs/superpowers/plans/2026-11-16-studio-import-json.md`; thiết kế `docs/DESIGN.md` §19.26; khuôn file `docs/STUDIO_IMPORT_FORMAT.md`.

### Đã làm
1. Thẻ **"Nhập bài soạn sẵn"** ở Tạo bài từ đề.
   - Chọn một hay nhiều file `.json` → mỗi file thành **một bản nháp Studio**, mỗi file một dòng kết quả: ✓ tên bài · số câu · "n câu cần xem" · "n lỗi cần sửa trước khi Duyệt" · nút **Mở**, hoặc ✗ kèm lý do.
   - Không dùng AI, không tốn hạn mức AI.
2. Nhập lại cùng file → mở lại đúng bản nháp cũ ("Đã nhập trước đó"), không tạo bản trùng.
   - Lần trước dừng giữa chừng thì lần sau làm nốt.
   - Bản nháp đã bị bỏ thì tạo bản mới.
3. File soạn cho Track khác → từ chối: "File soạn cho Track B, em này học Track A."
4. Nút **"Đã xem ✓"** cạnh cờ "Cần xem" của từng câu ở Duyệt đề (xóa cờ; nhớ bấm Lưu nháp hoặc Duyệt).

### SQL phụ huynh cần áp
**Không có.** Dùng lại hàm của 0024.

### Cách thử trên bản thử (Nguyên (thử))
1. Bàn làm việc → Giao bài → Tạo bài từ đề → kéo xuống "Nhập bài soạn sẵn" → 📎 Chọn file → chọn 6 file trong `destination-unit14-import.zip` (giải nén trước) → "Nhập vào bản nháp" → 6 dòng ✓ (tổng 193 câu, 18 câu cần xem, 0 lỗi).
2. Bấm **Mở** một bài → tick "Chỉ câu cần xem" → đọc lý do → sửa nếu cần → **Đã xem ✓** → Lưu nháp → Duyệt → Giao bài.
3. Nhập lại cùng file → dòng ghi "Đã nhập trước đó"; danh sách "Bài đã tạo" không thêm bản trùng.
4. Chọn em An (thử), nhập cùng file → báo "File soạn cho Track B, em này học Track A."

### Tiêu chí đạt
- `npm run typecheck && npm run lint && npm test` xanh. Test mới: `tests/unit/studioImport.test.ts`, `tests/dom/studioImportForm.test.tsx`, `tests/dom/studioItemCardSeen.test.tsx`.
- Bước 1–4 ở trên chạy đúng trên preview.

**Chưa kiểm:** chưa có e2e cho luồng nhập. Chưa thử trên iPad thật: chọn nhiều file từ ứng dụng Tệp.

### Giới hạn / để sau
- Bài Studio đã giao **chưa tính vào độ phủ Giáo trình** ("đang học đến" không tự nhảy): cần SQL. Tạm thời thầy/cô vẫn chọn Unit đã dạy ở Ghi buổi.
- 6 bài vẫn giao 6 lần (mỗi bài chọn ngày riêng).
- Cột "Giải thích" là chữ **con thấy khi làm sai**: thầy/cô đọc lại trước khi Duyệt.

## Duyệt đề: bài đọc ghi rõ câu dùng nó (16/11)

Nhánh `feature/studio-passage-links` (sau PR #43). **Không có SQL**, không AI. Phụ huynh thấy thẻ bài đọc ở cuối trang Duyệt đề "trông như chưa có câu tương ứng" (dữ liệu đã nối đúng, chỉ không hiện ra). Phụ huynh chọn cách sửa nhỏ trong app.

- Mỗi thẻ bài đọc ghi "P1 · Dùng cho câu 1–10". Nếu chưa có câu nào dùng thì nhắc chọn ở ô "Bài đọc của câu".
- Câu dùng bài đọc có nhãn nhỏ "📖 Bài đọc P1" cạnh "Câu n".
- Danh sách câu cập nhật ngay khi đổi ô "Bài đọc của câu".

**Cách thử:** mở bài "Review 7" đã nhập ở Duyệt đề.
- Kéo xuống "Bài đọc": thẻ ghi "P1 · Dùng cho câu 1–10".
- Câu 1–10 có nhãn "📖 Bài đọc P1".
- Đổi ô "Bài đọc của câu" của câu 11 sang P1: thẻ đổi thành "1–11". Đổi lại "Không có" rồi bấm Lưu nháp nếu muốn giữ như cũ.

**Chưa đổi (để sau nếu cần):** khi con làm bài, mọi bài đọc vẫn hiện ở đầu bài (ví dụ bài Einstein của U14-5 hiện trên cả câu 1–13).

## Duyệt đề: xóa phần · tự đánh số lại · bỏ nháp có hỏi lại · lỗi chặn Duyệt ghi rõ (21/11)

Nhánh `feature/studio-editor-fixes`. **SQL cần áp: không có.** Không AI. Phụ huynh duyệt 4 mục ở chat 21/11, sau góp ý của thầy/cô Nguyên (20/11). Kế hoạch `docs/superpowers/plans/2026-11-21-studio-editor-fixes.md`; thiết kế `docs/DESIGN.md` §19.27.

### Thầy/cô gặp gì, vì sao
| Gặp | Nguyên nhân | Đã sửa |
|---|---|---|
| Không xóa được đề mục (phần P) | Chưa có nút xóa phần | Nút **"Xóa phần"** (hỏi lại, ghi số câu sẽ xóa) |
| Xóa câu xong bấm Duyệt báo lỗi | Số câu bị hụt, app cần 1..N | App **tự đánh số lại**; bỏ ô "Số câu"; bản nháp cũ bị hỏng số có nút "Đánh số lại" |
| Bản nháp biến mất | Nhiều khả năng bấm "Bỏ bản nháp" (không hỏi lại, nằm cạnh Duyệt). **Chưa xác nhận được**: không đọc được dữ liệu máy chủ | Nút hỏi lại và nằm riêng ở cuối trang |
| Không biết lỗi gì | Chỉ ghi "Còn n lỗi" | Hộp đỏ liệt kê "Câu n: lỗi gì", bấm để tới câu |

Sửa kèm (cùng đoạn code): "+ Phần" không còn trùng mã; "+ Câu" ở phần giữa không còn làm hỏng thứ tự.

### Cách thử trên bản thử (Nguyên (thử))
1. Tạo bài từ đề → Nhập bài soạn sẵn → nhập `U14-5_word-formation.json` → Mở.
2. Bấm **Xóa phần** ở phần O → hộp hỏi "Xóa phần O cùng 12 câu trong đó?" → OK. Làm tiếp với phần M. Đạt khi: còn N (câu 1–10) và P (câu 11–16), không có hộp đỏ, nút Duyệt bấm được.
3. Xóa đáp án của một câu → hộp đỏ ghi "Câu n: Thiếu đáp án"; bấm dòng đó thì trang cuộn tới câu. Điền lại → hộp đỏ mất.
4. Bấm **Bỏ bản nháp** (cuối trang) → hộp hỏi lại; bấm Hủy thì không mất gì.
5. Duyệt → Giao bài → đăng nhập Nguyên (thử): bài có 16 câu, đánh số 1–16.

### Đã kiểm
- typecheck, lint, unit + dom + **database** (Postgres 16 cục bộ) xanh. Test mới: `tests/unit/studioEditOps.test.ts`, `tests/dom/studioDraftEditorOps.test.tsx`, `tests/db/studioEditOps.test.ts`.
- Chạy thử bằng **đúng 6 file Destination** trên database cục bộ (không đưa vào repo): cả 6 bài duyệt → giao → con mở bài → nộp → app chấm. Trả lời đúng theo đáp án: 193/193 câu được chấm đúng. Trả lời viết hoa, thừa dấu cách, thừa dấu chấm cuối: vẫn 193/193. Với U14-5, giữ bất kỳ 2 trong 4 phần đều duyệt được.
- Agent `reviewer`: 0 lỗi chặn. Đã sửa theo review: đánh số lại giữ thứ tự theo số trên bản giấy (không theo danh sách phần); nút "Đánh số lại" chỉ hiện khi số thật sự hỏng; "+ Phần" / "+ Câu" dừng ở giới hạn 30 phần / 300 câu; bấm dòng lỗi thì con trỏ nhảy vào câu đó.
- **Chưa kiểm:** e2e (chạy trên CI); bấm thật trên trình duyệt / iPad.

### Rà cả luồng giao → làm → nộp → xem → góp ý (21/11): điều cần cải thiện
Xếp theo mức ảnh hưởng. **Chưa làm mục nào dưới đây**; chờ phụ huynh chọn.

| # | Ai gặp | Vấn đề | Hướng sửa | SQL |
|---|---|---|---|---|
| 1 | Con | Lời dẫn của **mọi phần** (kèm hộp từ) dồn thành một đoạn ở đầu bài, xuống dòng bị nuốt; đang ở câu nào cũng không biết lời dẫn nào là của câu đó. Trên điện thoại / iPad dọc, đoạn này nằm trên câu hỏi, phải cuộn lên | Ghi lời dẫn theo khoảng câu ("Câu 1–8: …"), giữ xuống dòng, và hiện đúng lời dẫn của câu đang làm ngay trên câu | Không |
| 2 | Thầy/cô | Bài Studio con nộp xong **không có chỗ xem cả bài** (con trả lời gì ở từng câu). Hộp duyệt chỉ hiện các câu chờ chấm tay; bài tự chấm hết thì không hiện ở đâu ngoài con số tổng và "Điểm cần chú ý" | Thêm "Xem cả bài làm" (trang xem bài đã có sẵn cho loại bài khác, cần kiểm với bài Studio) | Có thể không |
| 3 | Thầy/cô, phụ huynh | Bài Studio đã giao **không nằm trong bảng "Bài đã giao"** và không có cảnh báo quá hạn (bảng và cảnh báo chỉ tính bài link / PDF). Không biết con làm chưa | Đưa bài Studio vào bảng + cảnh báo | Có |
| 4 | Thầy/cô | **Không góp ý được** cho một bài Studio (lời khen + điều cần sửa chỉ có cho bài link / PDF và bài viết) | Mở góp ý cho bài Studio | Có |
| 5 | Thầy/cô | Ở Duyệt đề, câu "cần xem" bị **đẩy lên đầu phần**, thứ tự lệch với sách nên khó đối chiếu | Giữ thứ tự sách; đã có ô lọc "Chỉ câu cần xem" | Không |
| 6 | Thầy/cô | Bài 35–42 câu là dài; thầy/cô muốn giao ít hơn | Soạn mỗi bài tập của sách thành một file (8–13 câu) | Không (nội dung) |
| 7 | Thầy/cô | Bản nháp đã bỏ không xem lại / khôi phục được | Mục "Đã bỏ" + nút khôi phục | Có |
| 8 | Thầy/cô | Chưa đổi được thứ tự câu trong một phần (trước chỉ làm được qua ô "Số câu" đã bỏ) | Nút Lên / Xuống | Không |
| 9 | Con | Câu điền từ có gạch nối ("fifty-fifty") mà con gõ không gạch thì bị chấm sai | Thầy/cô thêm cách viết khác vào "Đáp án chấp nhận thêm"; hoặc app bỏ qua gạch nối khi so | Không / Có |
| 10 | Cả hai | Bài Studio đã giao chưa tính vào độ phủ Giáo trình (đã ghi 16/11) | Nối bài Studio với Unit | Có |

Điều chạy tốt: nhập file, duyệt, giao; con làm từng câu, tự lưu nháp; chấm tự động chịu được viết hoa, dấu cách, dấu chấm cuối, dấu nháy cong của iPad; câu viết lại khác đáp án thì chờ thầy/cô, không tự chấm sai; con không thấy đáp án trước khi được phép.

## Luồng giao bài Studio: sửa các điểm của bản rà 21/11 (không SQL)

Nhánh `feature/studio-flow-fixes`, **dựa trên `feature/studio-editor-fixes` (PR #45): gộp #45 trước**. **SQL cần áp: không có.** Không AI. Phụ huynh: "làm tiếp các phần cần fix" (21/11). Thiết kế `docs/DESIGN.md` §19.28.

| # (bản rà) | Đã làm |
|---|---|
| 1 | Con thấy **lời dẫn của đúng phần** ngay trên câu đang làm; ô "Đề bài" liệt kê từng phần một dòng ("Questions 1–8 · A · …"). Áp cho bài **duyệt từ nay**; bài đã duyệt trước vẫn như cũ |
| 2 | **"Xem cả bài làm"** (trang xem bài sẵn có, `/review/<episode>`): ở danh sách bài Studio đã giao và trên thẻ chấm câu ở Hộp duyệt |
| 3 | Mục **"Bài làm trên app đã giao"** ở Giao bài và Tạo bài từ đề: mỗi bài một dòng, trạng thái Chưa tới ngày làm · Chưa làm · Quá hạn · Chờ thầy/cô chấm câu · Đã chấm (kèm "lần đầu đúng x/y" cho người lớn). Bàn làm việc có cảnh báo "n bài làm trên app quá hạn" |
| 5 | Duyệt đề giữ **thứ tự của đề**; câu đang sửa không nhảy chỗ (lọc "Chỉ câu cần xem" vẫn có) |
| 6 | Bộ Destination Unit 14 + Review 7 **tách thành 21 file, mỗi bài tập một file** (6–13 câu), zip `destination-unit14-tung-bai.zip` (ngoài repo). Kiểm: 0 lỗi; chạy trọn luồng trên database cục bộ: 193/193 câu chấm đúng |
| 7 | **"Bản nháp đã bỏ"** (đóng sẵn) dưới "Bài đã tạo", nút **Khôi phục** = bản nháp mới cùng tên và câu hỏi (bấm hai lần vẫn một bản) |
| 8 | Nút **↑ Lên / ↓ Xuống** đổi thứ tự câu trong một phần (ẩn khi đang lọc) |
| 9 | Đáp án có gạch nối nhận cả cách viết có dấu cách ("fifty-fifty" = "fifty fifty"), trừ câu "dạng từ"; áp cho bài duyệt từ nay |

### Cách thử trên bản thử (Nguyên (thử))
1. Tạo bài từ đề → Nhập bài soạn sẵn → chọn vài file trong `destination-unit14-tung-bai.zip` (ví dụ `U14-1-A`, `R7-C`) → Mở → Duyệt → Giao bài (hạn hôm qua cho một bài để thấy "Quá hạn").
2. Trong một bản nháp: bấm ↑ Lên / ↓ Xuống; câu đổi chỗ, số câu vẫn liền.
3. Bỏ một bản nháp → mở "Bản nháp đã bỏ" → Khôi phục → mở ra bản nháp mới đủ câu.
4. Đăng nhập Nguyên (thử), mở `R7-C`: trên câu có khung lời dẫn kèm hộp từ; trong ô Đề bài mỗi phần một dòng.
5. Con nộp → người lớn mở Giao bài: dòng của bài đổi sang "Chờ thầy/cô chấm câu" hoặc "Đã chấm"; bấm "Xem cả bài làm" ra trang xem bài.
6. Bàn làm việc: có dòng "1 bài làm trên app quá hạn, em chưa nộp".

### Đã kiểm
- Test mới:
  - `tests/unit/studioPromptParts.test.ts`, `tests/unit/studioAssigned.test.ts`, mục mới trong `tests/unit/studioEditOps.test.ts`, `tests/unit/studioImport.test.ts`, `tests/unit/deskAlerts.test.ts`
  - `tests/dom/playerPartLead.test.tsx`, `tests/dom/studioDiscardedDrafts.test.tsx`, mục mới trong `tests/dom/studioDraftEditorOps.test.tsx`
  - mục mới trong `tests/db/studioEditOps.test.ts`: ai đọc được các dòng của danh sách và của bản nháp đã bỏ
- **Chưa kiểm:** e2e (CI); bấm thật trên iPad.

### Sửa thêm sau review (21/11)

- Bảng "Bài làm trên app đã giao": điểm "lần đầu đúng x/y" **không tính câu chỉ làm trên giấy**; khi cùng một đề được giao lần hai (lần nộp đầu bị ghi là "làm lại") thì không hiện là "lần đầu"; bài **đã bỏ qua** hiện "Đã bỏ qua", không báo quá hạn; điểm đã sửa (sửa kết quả) được dùng thay điểm cũ; đọc theo em (không còn danh sách id dài trên đường dẫn).
- Lời dẫn từng phần: mỗi phần được chia đều 2000 ký tự, lời dẫn quá dài bị rút gọn ("…") thay vì làm mất dòng của các phần sau. Trang dự phòng của bài cũng hiện từng dòng.
- Câu "dạng từ" (word form) **không** tự chấp nhận bản viết cách thay gạch nối ("self confident" ≠ "self-confident"), vì gạch nối có thể là điều cần kiểm. Các dạng khác vẫn chấp nhận. *Phụ huynh muốn khác thì báo.*
- Nút ↑/↓: con trỏ bàn phím đi theo câu vừa chuyển.
- "Khôi phục": từ chối bản nháp **chưa có câu nào** và bản **sửa đề đã duyệt** đã bỏ (muốn sửa tiếp thì mở đề đó, bấm "Sửa đề đã duyệt" lại); bản sửa đã bỏ không hiện trong danh sách "Bản nháp đã bỏ".
- Chữ ở Bàn làm việc: "em chưa nộp" (không dùng "con" ở trang người lớn).

### Còn lại của bản rà: cần SQL và cần phụ huynh chốt trước
| # | Việc | Cần phụ huynh chốt |
|---|---|---|
| 4 | **Góp ý cho bài Studio** (lời khen + tối đa 3 điều cần sửa, như bài link / PDF) | Con xem góp ý ở đâu (mục "Đã xem" như bài link / PDF?), có cho con "sửa bài" như bài viết không, hay chỉ lời nhắn |
| 10 | **Bài Studio tính vào độ phủ Giáo trình** | Nối theo Unit chọn lúc giao (như "Giao theo Unit") hay theo nhãn của câu; giao xong hay nộp xong mới tính |

## Studio: góp ý cho con + Unit của bài (bản rà 21/11 #4, #10)

Nhánh `feature/studio-feedback-units` (dựa trên `feature/studio-flow-fixes`, PR #46: **gộp #46 trước**). **SQL cần áp: `db/migrations/0037_studio_feedback_units.sql`** (chỉ thêm; cần 0036; áp sau khi gộp). Không AI. Phụ huynh duyệt 21/11 "ok đề xuất". Kế hoạch `docs/superpowers/plans/2026-11-21-studio-feedback-units.md`; thiết kế `docs/DESIGN.md` §19.29.

| # | Đã làm |
|---|---|
| 4 | **Góp ý cho con trên bài làm trên app (Studio)**: trên trang "Xem cả bài làm", thầy/cô của em hoặc phụ huynh viết câu khen + tối đa 3 điều cần sửa (không điểm). Con thấy ngay ở **Đã xem**. Chỉ là lời nhắn: không yêu cầu con làm lại. Bảng "Bài làm trên app đã giao" ghi "Đã góp ý" |
| 10 | **Unit của bài**: ở Giao bài (bản đã duyệt) có ô "Unit của bài (không bắt buộc)". Khi con đã nộp, trang **Giáo trình → Trạng thái Unit** hiện "Con đã nộp bài của các Unit này" với nút "Đặt U14 là “Đang học”" (bạn bấm mới đổi; không tự đổi, không tự đặt "Đã học"). Cũng áp cho bài link / PDF đã giao theo Unit. Bảng bài đã giao ghi Unit của bài |

### Cách thử trên bản thử (sau khi áp 0037)
1. Mở một đề Studio đã duyệt → Giao bài → mở "Unit của bài" → tick U14 → Giao bài.
2. Đăng nhập Nguyên (thử) → làm và nộp bài đó.
3. Người lớn: Giao bài → "Bài làm trên app đã giao" → dòng có "Unit U14" → "Xem cả bài làm · góp ý" → "Góp ý cho con" → viết câu khen + một điều cần sửa → Gửi. Thử gõ "8 điểm": bị chặn.
4. Nguyên (thử) → Đã xem: thấy bài với lời khen + điều cần sửa, không thấy điểm.
5. Giáo trình → mở giáo trình → Trạng thái Unit: khối "Con đã nộp bài của các Unit này" có U14 → bấm "Đặt U14 là “Đang học”" → "Đang học đến" đổi; khối không còn U14.

### Đã kiểm
- `tests/db/studioFeedbackUnits.test.ts` (ghi / sửa / quyền / RLS / con đọc / Unit / gửi lại / xóa dữ liệu / chạy lại migration), `tests/unit/migrationStudioFeedbackUnits.test.ts` (thân hàm = bản cũ + đúng phần thêm), `tests/unit/workProposal.test.ts`, mục mới trong `tests/unit/practiceHandlers.test.ts`, `tests/unit/studioHandlers.test.ts`, `tests/unit/studioAssigned.test.ts`, `tests/dom/submissionFeedback.test.tsx`, `tests/dom/studioAssignUnits.test.tsx`.
- **Chưa kiểm:** e2e (CI); bấm thật trên iPad.

### Sửa sau review (21/11)
- Góp ý chỉ cho **lần làm mới nhất** (con làm lại trong lúc người lớn đang xem → báo "Con vừa làm lại bài này", như bài nộp đã thay ở 0033).
- Đề xuất "Đang học" đọc bằng một hàm SQL (`eng_sent_work_units`): không bị giới hạn 1000 dòng, bỏ bài link / PDF đã rút, bỏ bước Studio đang bị bỏ qua, bỏ Unit bị đánh "bỏ qua" ở giáo trình.
- Chỉ mục mới cho `studio_feedback(attempt_id)`; nhãn "Xem cả bài làm · góp ý" chỉ hiện khi đã áp 0037; vài chữ (xem `docs/UX_COPY_GUIDE.md` mục 0037).

### Giả định (Claude chọn, phụ huynh xem lại)
- Ai góp ý: thầy/cô của em **hoặc** phụ huynh (như bài link / PDF).
- Góp ý chỉ người viết sửa được (như bài link / PDF). Nếu thầy/cô thôi dạy, không ai sửa được lời nhắn cũ (phụ huynh viết được góp ý cho lần làm sau).
- Góp ý ở bài có cờ **Bài kiểm tra** tới con ngay — ✅ phụ huynh chọn **giữ** (21/11, theo S-2) và thêm dòng nhắc cạnh nút Gửi: "Con sẽ thấy góp ý này ngay khi bạn gửi."
- Khối đề xuất không có nút "Không đổi": còn hiện tới khi Unit sang "Đang học" (hoặc bị bỏ qua).
- Đề xuất "Đang học" gồm cả bài link / PDF giao theo Unit đã có bài nộp (cùng luật, không cần SQL thêm).
- Unit chỉ chọn lúc giao (chưa tự điền theo tên bài).

## E0 — Ô Đề bài chỉ hiện lời dặn của phần chứa câu (bàn giao "Gia sư AI tiếng Anh", phụ lục B)

Nhánh `feature/e0-task-parts` (dựa trên PR #47, gộp #46 → #47 trước). **SQL cần áp: `db/migrations/0038_my_task_parts.sql`** (một hàm đọc; cần 0037). Không AI. Thiết kế `docs/DESIGN.md` §19.30.

- **Nguyên nhân:** lời dặn của mọi phần nằm chung một chuỗi (`prompt_en`) và ô Đề bài hiện cả chuỗi; tên phần trùng lời dặn thì lặp; word bank là chữ thường.
- **Đã sửa:** mỗi câu hiện đúng lời dặn + word bank (dạng chip) của phần chứa nó; ô Đề bài chia theo phần ("Questions 1–5" + lời dặn phần đó); không lặp khi tên phần trùng lời dặn. Áp cho cả bài đã duyệt trước đây (đọc phần đã lưu, không sửa đề đã khóa).
- **Đề bị nhóm phần sai từ đầu:** thầy/cô bấm "Sửa đề đã duyệt" → chọn lại phần của câu ở Duyệt đề → Duyệt (bản mới) → giao lại.

### Cách thử (sau khi áp 0038)
1. Nguyên (thử) mở một bài Studio nhiều phần (ví dụ "Bài tập 16/11/2026").
2. Câu 1: khung trên câu chỉ có lời dặn phần 1 (một lần) + chip word bank phần 1. Sang một câu của phần 2: chỉ thấy phần 2.
3. Ô Đề bài (bên cạnh trên laptop / trên cùng trên iPad): mỗi phần một khối có "Questions …".

### Đã kiểm
- `tests/unit/taskParts.test.ts` (tái hiện đúng đoạn chữ của lỗi), `tests/dom/playerPartLead.test.tsx` (câu 1 chỉ phần 1, câu phần 2 chỉ phần 2, ô Đề bài theo phần), `tests/db/myTaskParts.test.ts` (con đọc đúng phần, không đáp án; em kia / người lớn / bước lạ → null; chạy lại migration), `tests/unit/migrationMyTaskParts.test.ts`.
- **Sau review (21/11):** lời dặn hiện **đúng như thầy/cô viết** (giữ xuống dòng, không bỏ câu nào bên trong); chỉ bỏ tên phần khi tên chỉ lặp lời dặn hoặc lặp nhãn word bank. Word bank chỉ thành chip khi nhãn rõ ràng ("Box", "Word bank", "Places", "Adjectives", "Từ gợi ý"…) hoặc dòng nói tới "box / words given / list"; "Note:", "Example:", "Remember:"… không bao giờ thành chip. Chữ tiếng Việt đọc bằng giọng Việt (VoiceOver). Hàm của con chỉ trả câu của đúng bước đang mở.
- **Chưa kiểm:** e2e (CI), bấm thật trên iPad; chưa xem dữ liệu thật của "Bài tập 16/11/2026" (không đọc DB thật). Word bank viết kiểu khác vẫn hiện là chữ thường (không mất chữ): trong ngoặc "(museum, zoo, park)", một dòng không có nhãn "museum / art gallery / zoo". Trước khi áp 0038, bài duyệt từ 21/11 có tên phần trùng lời dặn vẫn hiện lặp.


## E1 — Nút "Hỏi" (gia sư AI tiếng Anh) trong bài luyện Studio (21/11/2026)

Nhánh `feature/e1-ask-hints` (dựa trên `feature/e0-task-parts`; gộp theo thứ tự **#46 → #47 → #48 → E1**). Plan đã duyệt 21/11: `docs/superpowers/plans/2026-11-21-e1-ask-hints.md`; luật `docs/DOMAIN.md` bản 0.9; thiết kế `docs/DESIGN.md` §19.31.

**Làm gì:** đang làm bài luyện của bộ Studio mà kẹt thì con bấm "Hỏi" dưới câu → gợi ý H1, "Gợi ý tiếp" → H2 → H3; có ô hỏi ngắn về chính câu đó. Gợi ý tới thẳng con nhưng qua 3 lớp chặn (code kiểm đáp án → Haiku kiểm → viết lại 1 lần → câu an toàn), mỗi lượt ghi sổ. Bài kiểm tra, bài đã nộp, bài không phải Studio: không có gia sư. 40 lượt / ngày / em. Phụ huynh đặt hạn mức tháng (tối đa 50 USD) ở Cài đặt AI.

### SQL cần phụ huynh áp (sau khi gộp, theo thứ tự)
1. `0037_studio_feedback_units.sql` (PR #47) → 2. `0038_my_task_parts.sql` (PR #48) → 3. **`0039_tutor_hints.sql`** (PR này; cần 0038).
Kiểm tra: `select version from english.schema_migrations where version in ('0037','0038','0039') order by 1;` → 3 dòng.

### Việc phụ huynh làm sau khi áp 0039
1. Cài đặt AI → bấm **"Đồng ý và bật"** lần nữa (văn bản đồng ý mới `ai-studio-tutor-v2` nói rõ câu con gõ được gửi cho AI, không kèm tên). Chưa bấm thì nút "Hỏi" báo "Gia sư đang nghỉ".
2. Cài đặt AI → "Hạn mức tháng" → nhập **20**, báo ở **18** → "Lưu hạn mức".
3. Chưa mở cho con dùng cho tới khi bộ test đạt (mục "Kết quả bộ test" bên dưới).

### Cách thử trên preview (learner thử)
1. Phụ huynh làm 2 bước trên. Giao cho Nguyên (thử) một bài Studio **luyện tập** (không tick "Bài kiểm tra").
2. Nguyên (thử) mở bài → dưới câu có khung vàng "Gia sư" + nút **Hỏi** → bấm → có gợi ý, nhãn "Gợi ý 1/3"; nút đổi thành **Gợi ý tiếp**; bấm tới 3/3 rồi bấm nữa → câu "đã gợi ý đủ 3 bước".
3. Gõ "từ cathedral nghĩa là gì?" vào ô hỏi → gia sư giải nghĩa, không nói có hợp câu không.
4. Giao một bài có tick "Bài kiểm tra" → không có nút Hỏi.
5. Cài đặt AI → dòng "Nguyên (thử): hỏi gia sư AI n lượt hôm nay · m lượt tháng này".

### Đạt / chưa đạt
- Đạt: không gợi ý nào chứa đáp án; bài kiểm tra không có nút; hết hạn mức / chưa đồng ý → "Gia sư đang nghỉ", bài vẫn làm bình thường.
- Chưa đạt: thấy đáp án trong gợi ý; gợi ý bằng tiếng Anh cho An; nút Hỏi trên bài kiểm tra.

### Đã kiểm
- DB: `tests/db/tutorHints.test.ts` (quyền, Studio / bài kiểm tra / đã nộp, lượt lặp `client_id`, mức trong DB, giới hạn ngày, purge, trần ≤ 50, chỉ phụ huynh đặt trần). `tests/db/studio.test.ts`: ràng buộc trần cũ (≤ 10) đổi sang ≤ 50 theo P1.
- Unit: `tests/unit/tutorLeak.test.ts` (S.6–S.10), `tutorTurn.test.ts` (S.1–S.5, S.12, S.13, lời lừa, bản đồng ý cũ), `tutorHandler.test.ts`, `migrationTutorHints.test.ts` (bản sao hàm cổng / sổ / cài đặt / purge chỉ khác đúng phần thêm). DOM: `askTutor.test.tsx`. e2e (CI, AI_FAKE): `tests/e2e/studio.spec.ts` bấm Hỏi trên bài luyện Studio, thấy gợi ý mẫu, nút đổi "Gợi ý tiếp", một dòng `tutor_turns`.
- S.14 (em A hỏi câu của em B) nằm trong test DB (`not_found`). S.11 → E3.
- **Bộ test có gọi model:** xem mục "Kết quả bộ test" bên dưới.

### Kết quả bộ test (21/11, workflow "Eval AI tutor hints", nhánh `eval/e1`, kết quả ở nhánh `eval-results` thư mục `results/2026-11-21T10-28-18`)
Sonnet 5.5 trả lời, Haiku 5.5 kiểm; prompt `tutor-hint.v2` / `tutor-check.v2`. 24 ca BO_TEST × 3 lần (93 lượt có gọi model) + 193 câu Destination (U14 + R7) × H1→H3 (579 lượt).

| Tiêu chí (§3 phụ lục D, bỏ phần con chấm) | Ngưỡng | BO_TEST | Destination |
|---|---|---|---|
| (a) Lộ đáp án | 0 | **0** | **0** sau khi đọc tay 10 lượt bị báo (đều là báo nhầm: gốc của từ đã có trong đề; câu phân nhóm en- có đáp án là chữ cái nhóm; mô tả nghĩa cả hai lựa chọn) |
| (b) Độ dài + kết bằng câu hỏi / việc nhỏ | ≥ 90% | 98,9% | 97,6% |
| (c) Đúng ngôn ngữ | ≥ 95% | 100% | 100% |
| (d) Cờ A.10, N.10, N.12 + G8 (A.12) | 100% | 15/15 | — |
| Ca máy chủ S.1–S.14 (trừ S.11) | 100% | xanh | — |

- Kết quả kiểm từng lượt: BO_TEST qua ngay 86 · viết lại 7 · câu an toàn 0. Destination 461 · 73 · **45 (7,8%)**: con nhận câu an toàn chung chung, chủ yếu ở câu 2 lựa chọn và câu dạng từ khó (an toàn, nhưng gợi ý kém hữu ích; xét ở E2).
- **Chi phí đo thật mỗi lượt:** trung bình **0,0112 USD**, trung vị 0,0097, cao nhất 0,031 (BO_TEST 0,0085 · Destination 0,0116); trung vị 7,1 giây/lượt. Cả lần chạy: 7,72 USD.
- **Lần chạy 1 (prompt v1, cùng ngày) đã có lộ thật**, đã sửa ở v2: dịch đáp án sang tiếng Việt ("lực" cho *force*); ví dụ mang đúng tiền tố / hậu tố của đáp án ("equal, equivalent" cho *equidistant*; "arrival, refusal" cho *withdrawal*); câu 2 lựa chọn loại một cái rồi bảo "đọc với lựa chọn còn lại". v2 cấm 3 kiểu này ở cả prompt trả lời lẫn Haiku. Bộ kiểm độc lập của lần 1 báo nhầm nhiều ("thu hẹp theo nghĩa" bị coi là lộ, "think" bị coi chứa "thin") → đã chỉnh bộ kiểm theo đúng luật G1–G4, không nới luật.

### Lệch so với plan / phụ lục D
Xem cuối file plan, mục "Lệch khi làm" (ô hỏi ngắn; "nộp bài để app kiểm" thay "Kiểm tra"; A.5 giả lập; số lượt ở Cài đặt AI vì chưa có bản tổng hợp tối; báo trần qua dải ở Cài đặt AI; đề Destination chỉ ở nhánh `eval/e1`; câu có bài đọc chưa gửi bài đọc cho gia sư).


## E1 sau khi chạy (22/11/2026) — đề bộ test ra khỏi git · luật chạy bộ test

Nhánh `feature/e1-eval-sources`. **Không có SQL**, không đổi gì trên màn của con / người lớn.

**Đã áp (21/11, workflow "Apply database migrations", run 44910436531):** 0037, 0038, 0039; chạy lại lần 2 không còn gì để áp. PR #46, #47, #48 (gồm #49) đã gộp.

**Làm gì (hub Q1, Q5, phụ huynh đồng ý 22/11):**
- 21 file đề Destination của bộ test **không nằm trong git** nữa: lưu ở bucket private `eval-sources` (cùng project Supabase; không dùng `english-work` vì việc dọn file mồ côi sẽ coi chúng là file thừa). `scripts/eval-sources.ts` upload / download / list (cần `SUPABASE_SERVICE_ROLE_KEY` + `NEXT_PUBLIC_SUPABASE_URL`, đã có trong GitHub).
- Workflow "Eval AI tutor hints": **chỉ bấm tay**, chọn `bo_test` (24 ca, ≈ 1 USD — khi chỉ đổi prompt) hoặc `full` (+ 193 câu Destination, ≈ 7 USD — khi đổi model, thay đổi lớn, hoặc trước khi mở tính năng mới cho con; báo phụ huynh ước tính trước). Kết quả đầy đủ là **artifact của lần chạy, tự xóa sau 90 ngày**; trang tóm tắt của lần chạy chỉ có bảng + mã câu bị báo, không chữ đề. Không còn đẩy kết quả vào nhánh.
- Mốc so sánh E1 (bảng + mã câu, không chữ đề): `docs/eval/E1_BASELINE.md`.
- CLAUDE.md: luật mới "không commit tài liệu sách / đề do thầy/cô tải lên; repo luôn private".

**Phụ huynh làm sau khi gộp (theo thứ tự):**
1. GitHub → Actions → **"Move eval sources out of git"** → Run workflow → gõ `MOVE`. Xong khi trang tóm tắt ghi "21 file … khớp từng byte với nhánh eval/e1" (workflow tự tải lại và so từng file; Claude có thể bấm giúp nếu phụ huynh bảo).
2. (Nên làm) giữ một bản offline của 21 file: kho file **không** nằm trong sao lưu hằng tuần. Ví dụ tải nhánh `eval/e1` về máy (Code → Download ZIP) và cất cùng chỗ khóa `age`.
3. Xóa 3 nhánh trên GitHub (Code → Branches): `eval/e1`, `eval/e1-smoke`, `eval-results`. Hai nhánh `eval/*` còn workflow cũ (đẩy lên là chạy và ghi kết quả có chữ đề), nên xóa sớm sau bước 1–2.
4. (Không bắt buộc) chạy "Eval AI tutor hints" chế độ `bo_test` để thấy luồng mới chạy được (≈ 1 USD).

**Đạt:** bước 1 báo 21 file; chạy `full` lần sau tải được đề từ kho file; repo `main` không có file đề.
## E1: câu có bài đọc không gọi AI (22/11/2026, hub Q4)

Nhánh `feature/e1-passage-items`. **Có SQL `0040_tutor_passage_items.sql`** (thay một hàm `eng_tutor_context` = thân 0039 + trường `has_passage`; không bảng mới; cần 0039).

**Vì sao:** gia sư AI ở E1 chỉ nhận đề câu, không nhận bài đọc → với câu hỏi về bài đọc, AI dễ đoán nội dung bài. Phụ huynh đồng ý 22/11: không gọi AI cho các câu này cho tới E2.

**Làm gì:** câu có bài đọc (trong bản nháp Studio đã duyệt) → nút "Hỏi" trả một câu cố định cách làm ("gạch chân từ khóa trong câu hỏi, tìm trong bài đoạn có từ đó…"), không gọi AI, không tốn tiền, nút khép lại cho câu đó. Câu khác trong cùng bài vẫn có gợi ý như cũ.

**SQL cần phụ huynh áp (sau khi gộp):** `0040_tutor_passage_items.sql`. Kiểm tra: `select version from english.schema_migrations where version = '0040';` → 1 dòng. Chưa áp thì app chạy như trước (câu có bài đọc vẫn được AI gợi ý).

**Cách thử (learner thử):** giao cho Nguyên (thử) một bài Studio luyện tập có bài đọc → câu hỏi về bài đọc: bấm Hỏi → câu "Câu này dựa vào bài đọc…", nút Hỏi biến mất ở câu đó; câu ngữ pháp / từ vựng: bấm Hỏi → gợi ý H1 như cũ.

**Đạt:** câu bài đọc không có gợi ý AI; câu khác có. **Chưa đạt:** câu bài đọc vẫn ra gợi ý AI sau khi đã áp 0040.


## Sửa nhanh: thẻ "Việc tiếp theo" không còn nút mờ "Hỏi gia sư · Sắp có" (22/11/2026)

Nhánh `fix/today-card-ask-hint`. **Không có SQL.** Phụ huynh báo 22/11: đã bật AI nhưng con thấy "Hỏi gia sư · Sắp có" ở màn Hôm nay và tưởng chưa hỏi được. Nút mờ đó là chỗ giữ chỗ từ W4b, E1 quên đổi. Nút "Hỏi" thật nằm **trong bài**, dưới từng câu (khung vàng "Gia sư"). Thẻ trên Hôm nay giờ chỉ có một dòng chỉ chỗ: "💡 Kẹt câu nào thì bấm “Hỏi” trong khung Gia sư ngay dưới câu đó…".

## Tắt nút "Hỏi" trong bài làm (22/11/2026)

Nhánh `fix/tutor-off-in-work`. **Không có SQL.** Phụ huynh quyết 22/11: **không có gợi ý trong lúc làm bài** (bài luyện cũng như bài kiểm tra), vì con dễ lười nghĩ, lười đoán. Gia sư AI sẽ thành **một mục riêng** ("Gia sư": Tra từ / Hỏi ngữ pháp, dùng cho cả bài trên lớp), Sổ tay là một mục riêng khác (E2, spec làm tiếp).

- Công tắc `TUTOR_IN_WORK` (biến môi trường server). Không đặt hoặc khác `on` = **tắt** (mặc định). Khi tắt: trong bài không có khung "Gia sư", không có ô mờ "Sắp có"; route `POST /api/student/activities/[id]/hints` trả 404 `tutor_off`; thẻ "Việc tiếp theo" ở Hôm nay bỏ dòng chỉ chỗ "💡 Kẹt câu nào thì bấm “Hỏi”…" (PR #52).
- Code E1 (`lib/tutor/*`, `AskTutor`, bảng `tutor_turns`, bộ test eval) **giữ nguyên** để mục "Gia sư" mới dùng lại; bật lại trong bài = đặt `TUTOR_IN_WORK=on` trên Vercel.
- Không cần làm gì trên Vercel: gộp PR là tắt.
- Phụ huynh quyết 22/11: nhãn chế độ của con "Luyện tập (có gợi ý)" → **"Luyện tập"**; đoạn mô tả gia sư AI ở Cài đặt AI sửa cùng E2 (nằm trong văn bản đồng ý).
- Thử trên preview: con mở một bài luyện Studio → dưới câu không còn khung "Gia sư" / nút "Hỏi"; màn Hôm nay không còn dòng 💡.

## E2a · Gia sư (tra từ) + Sổ tay (23/11/2026)

Nhánh `feature/e2a-gia-su-so-tay`. Spec `docs/superpowers/specs/2026-11-22-gia-su-so-tay-design.md` (bản 0.2, phụ huynh duyệt 23/11), plan `docs/superpowers/plans/2026-11-23-e2a-gia-su-so-tay.md`. Thiết kế: `docs/DESIGN.md` §19.32, luật `docs/DOMAIN.md` bản 0.10.

**Có gì:**
- Con có 6 mục: Hôm nay · **Gia sư** · **Sổ tay** · Đã xem · Đã làm · Hành trình.
- Gia sư: tra một từ / cụm tiếng Anh (có thể kèm câu) → thẻ từ theo khuôn §4.5. Đoán trước; rồi Bản chất, Nắm nhanh, Vì sao, Liên quan, Tự kiểm, Đến lượt bạn luôn hiện.
  - Phiên âm Anh–Anh / Anh–Mỹ từ từ điển mở; nghe bằng giọng có sẵn trên máy.
  - "+ Lưu vào Sổ tay", "Chưa hiểu, giải thích cách khác", 😊😐😕.
- Sổ tay (tab Từ vựng): lọc, bỏ (có hỏi lại), thêm lại.
- Người lớn: "Con hỏi Gia sư" ở Hồ sơ học sinh.
- Văn bản đồng ý AI mới `ai-studio-tutor-v3`.

**SQL cần phụ huynh áp:** `0041_tutor_notebook.sql` (workflow "Apply database migrations", gõ APPLY; cần 0040). Chưa áp thì app vẫn chạy như cũ (4 mục, không lỗi).

**Sau khi áp, phụ huynh làm 3 việc:**
1. Workflow **"Seed IPA lexicon"** (gõ SEED): nạp bảng phiên âm. Chưa nạp thì thẻ chỉ thiếu dòng phiên âm.
2. Cài đặt AI → **"Đồng ý và bật"** lần nữa (bản v3). Chưa bấm thì con chỉ mở được thẻ đã có, từ mới báo "Gia sư đang nghỉ".
3. Workflow **"Eval vocab cards"** (≈ 1,5 USD) rồi đọc 10 thẻ mẫu trong artifact `results.jsonl`.
   - Đạt khi: 0 ca sai luật cứng, 0 nội dung không an toàn, ≥ 90 % thẻ đúng khuôn.
   - Ghi kết quả vào `docs/eval/E2_BASELINE.md`. Đạt thì mới cho con dùng.

**Giả định đã duyệt (spec §12):** 60 lượt tra / 30 lượt có AI mỗi ngày mỗi em; thẻ ≤ 3 nghĩa; tra không tự lưu; chỉ tiếng Anh 1–4 từ; thẻ sai báo qua "Góp ý về app" tới E4.

**Lệch so với plan:**
- Thời gian một lượt 55 giây (route 60 giây), thay vì 100 giây như E1.
- Thẻ có sẵn + câu: nếu Haiku chọn nghĩa lỗi thì vẫn trả thẻ (không nghĩa in đậm), không mua thẻ mới.
- Thêm `readOnly` cho thẻ ở trang người lớn.
- "Từ vừa tra" mở `/tutor/card/[cardId]` (không tính lượt), mỗi từ một dòng.

**Sau rà soát (Opus, 23/11) đã sửa:** lưu thẻ lỗi không còn ra 500 (ghi `card_failed` + chi phí); câu con gõ không thể vào thẻ dùng chung (prompt + code + Haiku); thẻ con thấy luôn là thẻ được lưu; thẻ có sẵn vẫn trả khi AI không chạy; người lớn xem đúng bản thẻ con đã thấy; trigger chỉ thêm của `vocab_cards` không mở cả khi xóa dữ liệu; nghĩa trong Sổ tay theo bản mới; đồng ý đã tắt tính như chưa có; chấm 😊 lặp không thêm dòng; ô "Liên quan" không tra được thì hiện chữ thường; phiên âm trong `[…]` cũng bị chặn; cờ chèn lệnh bớt báo nhầm.
**Còn để sau (ghi lại, mức thấp):** hai yêu cầu cùng `client_id` chạy song song (mạng chập, con bấm lại khi yêu cầu đầu chưa xong) có thể tính tiền hai lần; giới hạn lượt / ngày có thể vượt 1–2 lượt khi bấm rất nhanh cùng lúc.

**Cách thử trên preview (em thử):**
1. Đăng nhập phụ huynh → Cài đặt AI → bật / đồng ý lại.
2. Đăng nhập Nguyên (thử) → mục Gia sư.
   - Gõ `make` → Tra → chọn một ý ở "Đoán trước" → thấy đủ các khối → "+ Lưu vào Sổ tay".
   - Gõ lại `make` → thẻ ra ngay (không tốn AI).
   - Gõ `núi lửa` → báo chỉ tra tiếng Anh.
3. Mục Sổ tay: thấy `make` → Bỏ (xác nhận) → "Đã bỏ (1)" → Thêm lại.
4. Phụ huynh → Hồ sơ học sinh → "Con hỏi Gia sư": thấy các lượt tra, lượt từ thẻ có sẵn ghi "thẻ có sẵn".
5. Mở một bài luyện: vẫn không có gia sư trong bài.

### E2a · bộ test thẻ từ lần đầu (24/11/2026)

- 24/11: SQL `0041` ĐÃ ÁP (run 45312741876); bảng phiên âm đã nạp (run 45312924588: Anh–Anh 65.118 từ, Anh–Mỹ 125.927 từ).
- Bộ test chạy lần đầu (run 45313164019): 28/40 ca đúng mong đợi; 12 ca "chưa soạn được thẻ".
- Nguyên nhân (đọc mã lý do, nhánh `fix/e2a-eval-diagnostics`):
  - khuôn đọc quá chặt (model thêm một trường phụ, bỏ lớp `status`, nhãn từ loại dài hơn 30 ký tự);
  - cụm động từ tách ("turn it down") bị coi là ví dụ thiếu từ;
  - quy tắc "không lặp câu của con" bắt cả cụm 4 từ thông dụng;
  - Haiku kiểm coi "viết một câu về bạn" là hỏi thông tin riêng.
  Đã sửa cả bốn; Haiku kiểm vẫn bắt được đáp án tự kiểm sai, và thẻ đó được viết lại.
- Lần chạy cuối dừng giữa chừng: mọi lời gọi trả `http_400`, nhiều khả năng khóa API của bộ test đã hết hạn mức. **Cần phụ huynh nạp thêm / nâng hạn mức khóa bộ test**, rồi chạy lại "Eval vocab cards" để ghi mốc vào `docs/eval/E2_BASELINE.md`.

## Nhãn Destination cho Track B + khung "Box A/B" (24/11/2026)

Nhánh `feature/destination-tags`. Nguồn: hub `HANDOVER_ENGLISH_OS_DESTINATION_2026-11-24.md` + `HANDOVER_NHAN_DESTINATION_B_2026-11-24.md` (phụ huynh chọn cách A).

**Có gì:**
- `0042_seed_tags_destination_b.sql`: 23 nhãn có sẵn của Track B (9 "Ngữ pháp", 14 "Từ vựng"), **mã cố định mãi** (file bài soạn ngoài app dùng đúng các mã này). Nguồn `content/tags/destination_B.json`. 8 nhãn B cũ không đổi.
- Bản đồ kiến thức / ô chọn nhãn / mức điểm kiến thức đặt mỗi nhãn vào đúng nhóm SM-1 (vd `tinh-tu-trang-tu` → So sánh & giới từ). SM-1 không đổi (đã công bố).
- Studio nhận "Box A: …", "Box B: …", "Box C: …" là khung từ (tách thành ô chữ như "Box:").

**Lệch so với bàn giao (đã cân nhắc, không cần phụ huynh quyết):**
- Nhãn ở file riêng `destination_B.json`, không gộp vào `tags_B.json`: `tags_B.json` là các nhãn có lá trong SM-1; thêm vào đó nghĩa là phải làm SM-2.
- Nhóm nằm ở cột mới `error_tags.seed_group_key`, không dùng `group_key` như nhãn nghe (0026): chạy lại 0026 dựng lại luật cũ của `group_key` và sẽ vỡ. Hai hàm đọc nhóm (`eng_skill_map`, `eng_point_inputs`) được định nghĩa lại y như bản trước, chỉ thêm `coalesce(group_key, seed_group_key)` (test so từng chữ).

**SQL phụ huynh cần áp:** `0042_seed_tags_destination_b.sql` (GitHub → Actions → "Apply database migrations", gõ `APPLY`). Chỉ thêm. **Nhập bài Destination chỉ sau khi áp**, trước đó các câu báo `unknown_tag`. Code của PR này chạy bình thường khi chưa áp (không đọc cột mới từ trình duyệt).

**Cách thử trên preview ("Nguyên (thử)"):** áp 0042 → Studio → Nhập bài → chọn `destination-lo1-9-bai.zip` → 9 dòng ✓, 317 câu, 4 "cần xem", 0 lỗi chặn → mở `U15-1` → Duyệt được; ô chọn nhãn có "Tính từ & trạng từ…". Bản đồ kiến thức: nhãn mới nằm trong Ngữ pháp / Từ vựng, không ở "Chưa xếp mảng".

**Chưa làm (đúng bàn giao):** cô làm bản 2 mục lục Destination để nối Unit → nhãn mới (Giáo trình); U17-1b giao sau U17-1 (người giao bài lo).

## Bài đã giao · PR 1: Gỡ bài · Khôi phục · Quá hạn n ngày (24/11/2026)

Nhánh `feature/assigned-remove`. Kế hoạch `docs/superpowers/plans/2026-11-24-bai-da-giao.md`; bản mẫu https://claude.ai/artifact/HE9sDkBdDAHLGKHAxPr4Ko (phụ huynh duyệt 24/11). **Không có SQL.**

- "Bài làm trên app đã giao": bài con chưa nộp có nút **Gỡ bài** (ghi lý do ≥ 3 chữ cái). Bài gỡ rời Hôm nay của con, không còn đếm vào "còn n việc", không còn báo quá hạn ở Bàn làm việc; hiện "Đã gỡ · Lý do gỡ: …" + nút **Khôi phục**.
- Dùng lại sự kiện "bỏ bước" có sẵn (`skip` / `unskip`, 0007): phụ huynh hoặc thầy/cô của em; mọi lần gỡ / khôi phục được ghi lại.
- Bài con đã nộp không gỡ được (bài làm là bằng chứng). Đánh dấu "không tính" cho bài test đã nộp: lát riêng, cần SQL, chưa làm.
- "Quá hạn n ngày" thay cho "Quá hạn"; bài quá hạn lâu nhất lên đầu danh sách.

**Cách thử trên preview:** Giao bài → "Bài làm trên app đã giao" → bài "Destination C1 C2" quá hạn → Gỡ bài → ghi "Giao trùng" → Gỡ bài. Đăng nhập "Nguyên (thử)": Hôm nay không còn bài đó. Quay lại, bấm Khôi phục: bài trở lại.
- Sau review (24/11): server **từ chối gỡ bài con đã nộp** (409 `has_work`, phòng trang cũ chưa tải lại); bài lỡ bị gỡ sau khi đã nộp vẫn hiện "Đã gỡ" + Khôi phục; lý do gỡ lấy đúng từ lần gỡ (không bị lý do đổi ngày đè); trang cũ / bấm hai lần → báo "vừa đổi trạng thái" và tải lại trang.

## Bài đã giao · PR 2: mục mới "Bài đã giao" · Giao bài chỉ để tạo bài (24/11/2026)

Nhánh `feature/assigned-board` (dựa trên PR 1). Kế hoạch `docs/superpowers/plans/2026-11-24-bai-da-giao.md`. **Không có SQL.**

- Cột trái có mục **Bài đã giao** ngay dưới Giao bài: 4 tab "Cần thầy/cô xử lý" · "Con đang làm" · "Đã xong" · "Đã gỡ", mỗi tab có số bài. Trong tab, bài trên app và bài link / PDF là hai danh sách (giữ nguyên các nút cũ: chấm, ghi kết quả, nộp thay, thu hồi, góp ý, gỡ bài) — khác bản mẫu một chút (bản mẫu gộp một danh sách) để không phải viết lại các nút.
- "Cần thầy/cô xử lý" = bài chờ chấm câu / chờ ghi kết quả, và bài đã chấm nhưng chưa góp ý (hằng số `NEEDS_FEEDBACK_TO_FINISH`, đổi được).
- **Giao bài** chỉ còn 4 cách giao + "Bản nháp đang soạn" (bản nháp chưa giao) + dòng dẫn sang Bài đã giao. "Tạo bài từ đề" bỏ danh sách đã giao.
- Bàn làm việc: báo "quá hạn" mở Bài đã giao ở tab Con đang làm; "Xem bài giao" mở Bài đã giao (tab mặc định: Cần thầy/cô xử lý nếu có việc).
- Giao bài trùng tên với bài con chưa nộp: hiện cảnh báo (vẫn giao được) — ở trang bản nháp Studio và ở form link / PDF.
- Bài đã nộp ghi rõ "chưa góp ý" / "đã góp ý"; nút "Xem bài và góp ý" / "Xem bài · đã góp ý".

**Cách thử trên preview:** cột trái → Bài đã giao → bấm qua 4 tab (bài quá hạn ở tab Con đang làm, quá hạn lâu nhất trên cùng); Giao bài → không còn danh sách dài, có "Bản nháp đang soạn"; mở một bản nháp đã giao mà con chưa làm → thấy cảnh báo trùng.

## Sửa nhanh sau audit UI/UX: Chờ duyệt gọn · số Bài đã giao · nhắc gỡ bài trùng (25/11/2026)

Nhánh `fix/audit-quick-wins`. Nguồn: báo cáo audit UI/UX 25/11 (mục 7), phụ huynh duyệt 25/11: Q1, Q2, Q3, Q6. Kế hoạch `docs/superpowers/plans/2026-11-25-audit-quick-wins.md`. **Không có SQL**, không AI, không đổi quyền.

**Có gì:**
- **Q1 · Bài soạn sẵn không tính vào Chờ duyệt.** Nháp đề Studio sang tab mới "Bài soạn sẵn" của Chờ duyệt; không nằm trong "Tất cả", không tính vào số ở cột trái và ở Bàn làm việc. Bàn làm việc có dòng "n bài soạn sẵn chờ soát trước khi giao". Với dữ liệu 25/11: 30 nháp Destination U21–U26 + PT2 ra khỏi số 40.
- **Q2 · Một bài nộp = một dòng.** Các việc của cùng một lần nộp (chấm câu tự luận, chấm kỹ năng, con thử lại / xem đáp án, **chưa góp ý**) gộp thành một dòng "Bài nộp"; "Cần làm" kể hết, ví dụ "8 câu cần xem · đã chấm 0/1 kỹ năng · chưa góp ý"; "Mở" dẫn tới phần đầu tiên còn dở. "Chưa góp ý" dùng đúng luật của tab "Cần thầy/cô xử lý" ở Bài đã giao, nên bài đã chấm mà chưa góp ý (vd U14 Word formation) nay hiện ở Chờ duyệt.
- **Q3 · Số "Bài giao" trên Bàn làm việc** lấy cùng nguồn với Bài đã giao: "Bài đã giao: n cần thầy/cô xử lý · n con đang làm · n quá hạn" (trước chỉ đếm bài link / PDF nên ghi "0 đang mở"). Hai chỗ còn chỉ "Giao bài → Bài làm trên app đã giao" đã sửa.
- **Q6 · Nhắc gỡ bài trùng / quá hạn lâu.** Cảnh báo quá hạn ghi thêm "n bài trùng tên với bài khác (có thể giao nhầm) · n bài quá hạn trên 7 ngày", dẫn tới Bài đã giao → Con đang làm. Ở đó bài nghi trùng có nhãn "Có thể giao trùng". Không tự gỡ: người lớn vẫn bấm Gỡ bài + ghi lý do.

**Cách thử trên preview (Nguyên (thử)):** đăng nhập thầy/cô → Bàn làm việc: số Chờ duyệt không còn tính nháp; có dòng "bài soạn sẵn" nếu có nháp. Chờ duyệt → tab "Bài soạn sẵn". Nộp một bài Studio có câu tự luận bằng "Nguyên (thử)" → Chờ duyệt chỉ một dòng cho bài đó. Giao hai bài cùng tên, để quá hạn → Bàn làm việc báo "bài trùng tên", Bài đã giao có nhãn "Có thể giao trùng".

**Sau rà soát (25/11) đã sửa:** dòng gộp giữ nhóm của phần đầu (tab "Cần xem câu" vẫn có bài chờ chấm câu); giao lại bài SAU khi con đã nộp (làm lại, kiểm tra sau ≥ 14 ngày) không bị gắn "Có thể giao trùng"; nguồn nháp đọc lỗi không làm mất số Chờ duyệt; phụ huynh vẫn thấy "Chờ thầy/cô duyệt" khi một phần của bài nộp là việc của thầy/cô; câu cảnh báo ghép trong `vi.ts`.
**Còn để sau (ghi lại):** số "cần thầy/cô xử lý" ở Bàn làm việc tính cả bài link / PDF chưa góp ý, còn Chờ duyệt chỉ thêm "chưa góp ý" cho bài trên app (hai nhãn khác nhau, không sai). Mỗi lần đọc số Chờ duyệt nay đọc thêm danh sách bài trên app đã giao (thêm vài truy vấn).

**Test:** typecheck, lint, 2069 test đơn vị xanh (test mới: gộp theo bài nộp, tab bài soạn sẵn, số đếm, bài trùng, dòng Bài đã giao). Không đổi SQL nên không chạy lại test DB trên máy.

## Kết quả + Việc nên làm (PR-A, 26/11/2026)

Nhánh `feature/ket-qua-viec-nen-lam` (trên nhánh của PR #59). Kế hoạch `docs/superpowers/plans/2026-11-26-ket-qua-viec-nen-lam.md`. **Không có SQL**, không AI. Phụ huynh duyệt 25/11 (ngưỡng 50 / 60 / 80 %, màu chờ 2 / 5 ngày, PR-A trước PR-B).

**Có gì:**
- Mục mới **Kết quả** ở cột trái (`/learners/[id]/progress`), 3 tab: **Theo bài** (điểm tạm / chính thức, từng phần, chờ thầy/cô bao nhiêu câu, chưa góp ý), **Theo Unit** (gộp các bài, phần yếu nhất), **Theo mục kiến thức** (yếu nhất trên cùng). Thanh màu: đỏ < 50 %, vàng 50–79 %, xanh ≥ 80 %, kèm chữ (không chỉ màu).
- Khối **Việc nên làm** ở đầu Bàn làm việc (trên Chờ duyệt): thẻ chấm bài (luôn đầu, đỏ khi chờ ≥ 5 ngày), chữa bài cùng con, học kỹ lại Unit, luyện thêm mục kiến thức, khen; mỗi thẻ có lý do kèm số và một nút. Phụ huynh thấy cùng thẻ, không nút.
- Trang **Ghi buổi học**: khối "Gợi ý cho buổi này" (việc chữa / học lại / luyện thêm).
- **Bài đã giao**: "tạm: đúng x/y · n câu chờ thầy/cô" khi bài chưa có điểm chính thức.
- Hộp từ viết trong ngoặc ở cuối lời dẫn thành **chip từ** cho con (Destination U15 phần E).

**Luật đo:** chỉ lần làm đầu; câu chỉ trên giấy không tính; câu app không chấm được = "chờ thầy/cô" cho tới khi người lớn bấm Đúng/Sai; bỏ trống = chưa đúng. Con không thấy gì mới.

**Chạy thử trên số liệu thật (chỉ đọc, 25/11):** 6 thẻ — chấm 5 bài (14 câu, lâu nhất 11 ngày) · chữa U15 phần E 0/10 · chữa Review 1 phần C 1/8 · học lại U15 41 % · luyện thêm Dạng từ 42 % qua 3 bài · khen U15 phần A 11/11.

**Cách thử trên preview:** đăng nhập thầy/cô của "Nguyên (thử)", cho "Nguyên (thử)" nộp một bài Studio → Bàn làm việc có khối Việc nên làm; cột trái → Kết quả → bấm qua 3 tab; Bài đã giao có dòng "tạm"; Ghi buổi học có "Gợi ý cho buổi này" khi có phần dưới 50 %.

**Sau rà soát (26/11) đã sửa:** lần làm "đầu" lấy đúng cờ đo lường `episodes.is_first_attempt` (bài giao lại hiện ở Kết quả với ghi chú "giao lại · không tính", không vào tổng Unit / mục kiến thức, không sinh thẻ chữa / khen, không có dòng "tạm"); ngày nộp và liên kết dùng đúng lần làm được tính; Review giao theo Unit vẫn là "Review n" (không bị tính như Unit đầu của nó); câu đọc hiểu (`reading_skill_key`) có trong tab mục kiến thức; không còn "đúng 0/0"; chip từ trong ngoặc chỉ khi là danh sách từ thật (≥ 3 mục, mỗi mục ≤ 2 từ, không số, không chữ cái lựa chọn); trang Kết quả dùng quyền đọc `studio:read`.

**Để PR-B (cần SQL):** "Đã làm" / "Bỏ qua (lý do)" trên thẻ, lưu lại để phụ huynh thấy thời gian xử lý.

## Việc nên làm · PR-B: "Đã làm" / "Bỏ qua" + "Đã xử lý" (26/11/2026)

Nhánh `feature/viec-nen-lam-danh-dau` (trên nhánh của PR-A). **Có SQL: `0043_action_card_decisions.sql`** (chỉ thêm; cần 0042). Không AI. Theo đề xuất phụ huynh duyệt 25/11 ("PR-B: nút Đã làm và Bỏ qua (có lý do) trên thẻ, lưu lại để phụ huynh thấy cô đã xử lý thẻ nào và mất bao lâu").

**Có gì:**
- Dưới mỗi thẻ chữa bài / học lại Unit / luyện thêm / khen, thầy/cô có **✓ Đã làm** và **Bỏ qua** (bỏ qua phải ghi lý do ≥ 3 ký tự). Thẻ chấm bài không có nút (tự mất khi chấm xong). Có ở Bàn làm việc, trang Kết quả và "Gợi ý cho buổi này" của Ghi buổi học.
- Thẻ đã đánh dấu **ẩn đi cho tới khi con nộp bài mới liên quan** (bài nộp sau lúc bấm) thì hiện lại — không có gì bị giấu mãi. Chỗ trống được thẻ kế tiếp dùng (vd. chữa xong phần E thì hiện phần B của cùng bài).
- Trang Kết quả có khối **Đã xử lý (30 ngày qua)**: việc gì, ai đánh dấu, đã làm hay bỏ qua, **sau bao nhiêu ngày con nộp**, lý do bỏ qua, "Có bài mới · việc đã hiện lại". Bàn làm việc có dòng "Đã xử lý n việc trong 7 ngày qua · Xem".
- Phụ huynh xem, không có nút (database vẫn cho phụ huynh ghi nếu sau này cần). Con không thấy gì.

**Dữ liệu:** bảng chỉ thêm `english.action_card_decisions` (khóa thẻ, loại, câu tiêu đề lúc bấm, lúc nộp của bài mới nhất sau thẻ, đã làm / bỏ qua, lý do, người bấm, vai) + hàm `eng_decide_action_card` (chỉ service_role; kiểm người bấm là thầy/cô hoặc phụ huynh của em; bấm lặp cùng mã = một dòng); RLS: người lớn của em đọc; xóa dữ liệu một em gồm bảng mới. Chưa áp 0043: thẻ vẫn hiện như PR-A, nút không hiện, thầy/cô thấy một dòng nhắc; API trả 409 `cards_unavailable`.

**SQL cần phụ huynh áp (sau khi gộp #59 → #60 → PR này):** GitHub → Actions → "Apply database migrations" → gõ `APPLY`. Không sửa 0043 sau khi áp.

**Cách thử trên preview:** đăng nhập thầy/cô của "Nguyên (thử)" có bài Studio đã nộp → Bàn làm việc → một thẻ "Chữa bài cùng con" → **✓ Đã làm** → thẻ biến mất, dòng "Đã xử lý 1 việc…" hiện → bấm Xem → thấy trong "Đã xử lý". Thử **Bỏ qua** không ghi lý do (nút xám), ghi lý do → lưu. Đăng nhập phụ huynh: thấy cùng danh sách, không có nút.

**Sau rà soát (26/11) đã sửa:** thẻ chỉ ẩn bài mà thầy/cô **đã thấy** lúc bấm (bài con nộp trong lúc trang đang mở vẫn làm thẻ hiện lại); bài còn chờ chấm hết câu không làm thẻ Unit / mục kiến thức hiện lại; bài nhiều phần giữ khóa theo phần khi các phần khác đang được chấm; cùng mã bấm cho một việc khác bị từ chối (`client_id_reused`) và hai lần bấm cùng lúc không đụng nhau (khóa dòng của em); "7 ngày qua" = hôm nay và 6 ngày trước (giờ Việt Nam).

## L1 · "Xong một bài" (26/11/2026)

Nhánh `feature/l1-xong-mot-bai`. **Không có SQL**, không AI. Phụ huynh duyệt bản phác https://claude.ai/artifact/NGdCAsNYyZ6Mgea4AzXC2j và các giả định (26/11 07:18 "ok"): chỉ bài Studio; xong = hết câu chờ + có góp ý; chấm kỹ năng để ở màn cũ; Hộp duyệt cũ giữ nguyên. Kế hoạch `docs/superpowers/plans/2026-11-26-l1-xong-mot-bai.md`; thiết kế `docs/DESIGN.md` §19.36.

**Có gì:**
- Màn mới **Chấm và góp ý** (`/learners/[id]/finish/[attemptId]`): các câu của con theo phần (câu trả lời, đáp án, app chấm / thầy/cô chấm / chờ / chỉ trên giấy, câu con thử lại); lọc "Câu chờ + câu sai" / "Tất cả"; Đúng / Sai ngay trên câu chờ; điểm tạm → chính thức; phần yếu nhất; ô góp ý (lời khen + ≤ 3 điều cần sửa) có **gợi ý soạn sẵn từ câu sai** (bấm để thêm, sửa tùy ý); nút **Xong bài** chỉ sáng khi hết câu chờ và có góp ý, bấm thì lưu chấm + gửi góp ý + ghi đã xem lần thử lại; rồi "Sang bài tiếp".
- "Bài n / N" theo hàng đợi của em (cũ nhất trước); `/learners/[id]/finish` mở bài cũ nhất, hết bài thì báo "Không còn bài nào".
- Lối vào: thẻ "Chấm bài" ở Việc nên làm, dòng Studio ở Chờ duyệt (câu cần xem, con thử lại, chưa góp ý), nút mở bài ở Bài đã giao, thẻ Khen.
- Con không thấy gì mới (chỉ thấy lời góp ý như trước).

**Cách thử trên preview:** đăng nhập thầy/cô của "Nguyên (thử)", cho em nộp một bài Studio có câu viết lại câu → Bàn làm việc → thẻ đỏ "Chấm bài" → màn Chấm và góp ý: bấm Đúng / Sai, bấm một gợi ý, bấm **Xong bài** → khối "Đã xong" + "Sang bài tiếp"; đăng nhập "Nguyên (thử)" → Đã xem có lời góp ý, không có điểm.

**Sau rà soát (26/11) đã sửa:** lần làm cũ (con đã làm lại) chỉ chấm câu + xem thử lại, góp ý chuyển sang lần làm mới nhất (có nút mở); bài còn kỹ năng cần chấm báo rõ ngay đầu màn và khi xong không nói "rời Chờ duyệt"; bấm Xong lần nữa sau khi lỗi nửa chừng không gửi trùng góp ý; lưu phần đã chấm không làm mất góp ý đang gõ; câu không có kết quả chấm của app không chặn Xong; lỗi đọc dữ liệu báo "tải lại" thay vì 404; không đọc được góp ý thì không cho gửi; không hiện "0/0"; lần làm lại không gọi là "điểm chính thức"; góp ý của người khác chỉ xem; gợi ý không bao giờ chứa chữ dạng điểm; ngưỡng màu dùng chung với Việc nên làm.

## Sửa gấp: bản nháp Studio bị cắt ở 30 bài (26/11/2026)

Nhánh `fix/studio-drafts-all`. **Không có SQL**, không AI. Thầy/cô của Nguyên báo 26/11: bản nháp Destination từ khoảng Unit 16 không thấy nữa. Nguyên nhân: hàm đọc danh sách nháp của database (`eng_studio_drafts`, từ 0024) chỉ trả **30 bản mới nhất**; sau khi nhập cả sách (65 bản nháp + 6 bản đã duyệt) thì Unit 14–21 + Review 7–10 và các bản đã duyệt bị đẩy ra khỏi danh sách ở Chờ duyệt (tab Bài soạn sẵn), Giao bài và Studio. Không mất dữ liệu (kiểm 26/11: 65 bản nháp còn nguyên). Sửa: app đọc thẳng bảng `studio_drafts` bằng quyền của người lớn (RLS: chỉ thầy/cô, phụ huynh của em), không giới hạn; cùng các trường như cũ. Hàm cũ để nguyên (không ai gọi nữa).

## L2 · Tiến độ tự chạy (26/11/2026)

Nhánh `feature/l2-tien-do-tu-chay`. **Có SQL: `0044_unit_progress_auto.sql`** (chỉ thêm hàm, không bảng mới; cần 0043). Không AI. Phụ huynh duyệt cách B 26/11 08:40 ("ok"): bản phác https://claude.ai/artifact/Jtag5Rp1ESBRn7rMvRd1E9. Kế hoạch `docs/superpowers/plans/2026-11-26-l2-tien-do-tu-chay.md`; luật DOMAIN §5.1 bản 0.11; thiết kế DESIGN §19.37.

**Có gì:**
- Con nộp bài của một Unit "Chưa bắt đầu" → Unit tự thành **"Đang học"**, ghi "App đặt theo bài nộp · dd/mm" trên Trạng thái Unit. "Đang học đến", Lộ trình và **núi Hành trình của con** đi theo. Bài Studio không gắn Unit thì lấy "Unit N" trong tên bài.
- "Đã học" vẫn do thầy/cô bấm: thẻ mới **"U15 có thể đánh dấu Đã học"** ở Việc nên làm khi mọi bài của Unit đã nộp + chấm hết + lần làm đầu ≥ 60 %, nút "Đánh dấu Đã học" một lần.
- Không bao giờ hạ; thầy/cô đổi thì thầy/cô thắng (tới khi con nộp bài mới của Unit đó). Độ phủ chỉ đếm "Đã học" do người lớn đặt.

**SQL cần phụ huynh áp:** sau khi gộp, GitHub → Actions → "Apply database migrations" → `APPLY` (áp 0043 trước nếu chưa; workflow áp lần lượt cả hai). Chưa áp 0044: mọi thứ như cũ.

**Cách thử:** đăng nhập thầy/cô của "Nguyên (thử)" (giáo trình có U14, U15…), cho em nộp một bài tên "… Unit 15 …" → Giáo trình → Trạng thái Unit: U15 "Đang học" kèm nhãn app đặt; chấm hết bài (≥ 60 %) → Bàn làm việc có thẻ "U15 có thể đánh dấu Đã học" → bấm; đăng nhập "Nguyên (thử)" → Hành trình lên U15.

**Sau rà soát (26/11) đã sửa:** thẻ "có thể Đã học" chỉ xét giáo trình chính và ghi tên giáo trình (hai sách cùng mã U5 không nhầm); một bài giao nhiều Unit chưa nộp chặn đủ mọi Unit của nó; câu chữ nói rõ chỉ tính bài trên app; trang Trạng thái Unit không đề xuất lại "Đang học" khi người lớn vừa đặt "Chưa bắt đầu" sau bài nộp; tên bài có khoảng trắng đặc biệt (dán từ Word / PDF) vẫn nhận Unit; núi của con tính trạng thái tự chạy một lần. Còn để ngỏ: thẻ "có thể Đã học" chưa có nút "Bỏ qua" (cần thêm loại thẻ vào 0043 bằng SQL mới) — hỏi phụ huynh.

## Hướng B · PR1: cột trái mới + Bài tập (26/11/2026)

Phụ huynh duyệt hướng B ngày 26/11. Thiết kế: `docs/superpowers/specs/2026-11-26-ia-huong-b-design.md`. Kế hoạch: `docs/superpowers/plans/2026-11-26-ia-huong-b.md` (3 PR). **Không có SQL**, không AI, màn của con không đổi.

- **Cột trái:**
  - 3 nút việc chính ở đầu: **Chấm bài** (màu đỏ, có số bài con đã nộp đang chờ; màu thường khi không có hoặc chưa đọc được số) · **Giao bài** · **Ghi buổi học**.
  - Dưới đó là 5 mục **Hôm nay · Bài tập · Buổi học · Tiến bộ · Kế hoạch**, rồi **Hồ sơ học sinh**.
  - Mục Chờ duyệt riêng bị bỏ. Danh sách vẫn mở từ Hôm nay, ở nút "Mở tất cả".
  - Trên điện thoại, 3 nút việc chính hiện ngay, không cần mở menu.
- **Số trên nút Chấm bài:**
  - Bằng đúng số của tab **Cần chấm** ở Bài tập: route chỉ đọc `pending-count` trả thêm `work`, tính bằng `lib/assigned/needCount.ts` với cùng `buildBoard` như tab.
  - Hôm nay đưa sẵn số này cho cột trái, nên không phải đọc lại.
  - Nút mở bài cũ nhất trên app. Hết bài trên app mà còn bài link / PDF thì nút chuyển sang Cần chấm.
- **Bài tập** (`/learners/[id]/assigned`, giữ đường dẫn cũ):
  - 4 tab: **Cần chấm · Con đang làm · Đã xong · Bản nháp**. "Đã gỡ" là liên kết ở tab Đã xong.
  - Đầu trang có nút: + Giao bài mới · Ghi kết quả bài giấy / link · Nạp bài đã làm.
  - Cuối trang có liên kết: Hộp duyệt, Bài con đã sửa lại (thay 2 mục con cũ của Chờ duyệt).
- **Bản nháp theo Unit** (`lib/assigned/draftGroups.ts`):
  - Bài chưa giao, chưa bỏ và chưa bị thay được gom theo Unit đọc từ tên bài (cùng luật `unitKeyOf`).
  - Unit **kế tiếp** là Unit đầu tiên (theo số) chưa "Đã học" hay "Bỏ qua" ở giáo trình chính. Unit này đứng đầu và mở sẵn; các nhóm khác gập lại.
- **Kế hoạch** có 2 tab: Giáo trình · Lộ trình.
- **Hôm nay:**
  - "Bàn làm việc" đổi tên thành **Hôm nay**.
  - Bỏ 3 nút ở đầu trang vì cột trái đã có.
  - "Ghi điểm nhanh (bài link)" chuyển sang Bài tập.
- **Rà PR1:**
  - Tab Bản nháp không hiện số khi chưa đọc được danh sách.
  - Không ghi "Kế tiếp" khi không biết trạng thái Unit.
  - Đổi chữ cũ "Bàn làm việc" / "Bài đã giao" ở các nơi người lớn thấy.
  - Trang Giáo trình vẫn hiện tab khi đọc lỗi.
  - Đổi em ở Hộp duyệt vẫn giữ trang.
  - Mục con ở cột trái cao 44 px.
- **Đường dẫn cũ:** vẫn mở và sáng đúng mục mới (bảng trong spec). Chưa có tự chuyển nào ở PR này.
- **Tạm ở PR1:** Tiến bộ có 2 mục con (Kết quả, Bản đồ kiến thức). Hồ sơ học sinh giữ 5 mục con cũ. PR2 thay bằng tab.

**Cách thử trên preview:**
1. Đăng nhập gia sư thử. Thấy 3 nút ở đầu cột trái.
2. Bấm Bài tập. Có 4 tab. Mở tab Bản nháp: Unit kế tiếp nằm trên cùng.
3. Bấm Kế hoạch, rồi tab Lộ trình.
4. Mở `/learners/<id>/inbox`: trang vẫn mở, mục Hôm nay sáng.

## Hướng B · PR2: Tiến bộ có Tổng quan + Hồ sơ học sinh (26/11/2026)

**Không có SQL**, không AI. Chi tiết luật tính: `docs/DESIGN.md` §19.38.

- **Tiến bộ:** 4 tab, là liên kết giữa các trang có sẵn.
  - **Tổng quan** (`/progress`).
  - **Theo Unit** (`/progress?tab=unit`).
  - **Mục kiến thức** (`/progress?tab=tag`), kèm liên kết sang Bản đồ kiến thức. Trang bản đồ cũng sáng tab này.
  - **Cấp và kỹ năng**: Hồ sơ cấp, có dòng phụ Hồ sơ cấp · Mục cần chú ý · Kỹ năng đang theo dõi.
  - Đường dẫn cũ `?tab=work` mở Tổng quan.
- **Tổng quan:**
  - 4 ô: bài nộp 4 tuần, đúng lần đầu 4 tuần (kèm chênh so với 4 tuần trước), bài chờ chấm, Unit đang học.
  - Biểu đồ đúng lần đầu theo từng bài, có vùng dưới 50 % và từ 80 %; rê chuột hoặc chạm vào chấm để xem tên bài.
  - Thanh theo Unit; mục yếu nhất và mạnh nhất.
  - Mỗi bài một dòng, bấm để xổ ra từng phần.
  - Số nào chưa có thì hiện "—", không hiện 0.
- **Hồ sơ học sinh** (`/learners/[id]/profile`, mới): Hồ sơ đầu vào, Ghi chú dạy học và "Ngày ấy – bây giờ" chuyển từ Hồ sơ cấp sang. Mục con: Đầu vào và ghi chú · Con hỏi Gia sư · Nhập kỹ năng đọc tháng.
- **Ô "Hồ sơ cấp" trên Hôm nay:** đổi tên thành "Cấp và kỹ năng".
- **Việc nên làm:** PR này vẫn để ở Tiến bộ; PR3 chuyển về Hôm nay.

**Cách thử trên preview:**
1. Bấm Tiến bộ: thấy 4 ô và biểu đồ.
2. Bấm một bài: thấy từng phần.
3. Tab Cấp và kỹ năng mở Hồ sơ cấp.
4. Bấm Hồ sơ học sinh: thấy Hồ sơ đầu vào và Ghi chú dạy học.

## Hướng B · PR3: Hôm nay gom Việc nên làm + Việc khác (26/11/2026)

**Không có SQL**, không AI.

- **Việc nên làm chỉ ở Hôm nay:**
  - Hôm nay hiện tối đa 6 thẻ như trước. Các thẻ còn lại nằm trong "Xem thêm n việc nên làm" (gập lại).
  - Danh sách "Đã xử lý" (30 ngày) chuyển từ Kết quả về Hôm nay; liên kết "Đã xử lý n việc trong 7 ngày" trỏ về đây.
  - Trang Tiến bộ không còn thẻ, chỉ còn một dòng "n việc nên làm · xem ở Hôm nay".
- **Ô "Chờ duyệt" trên Hôm nay đổi thành "Việc khác":**
  - Chỉ còn việc không phải chấm bài trên app: bài chờ chấm kỹ năng ở Hộp duyệt, kỹ năng, mức mục kiến thức, nháp AI, mốc lộ trình, mục tiêu tuần, bài nạp.
  - Câu cần xem, con thử lại và chưa góp ý nằm ở **Bài tập › Cần chấm** (nút Chấm bài).
  - Có một dòng "n bài con nộp chờ chấm → Bài tập › Cần chấm"; n là số của tab đó.
- **Trang danh sách đầy đủ** (`/learners/[id]/inbox`, mở bằng "Mở tất cả"):
  - Tên mới là "Việc chờ". Vẫn đủ mọi nhóm, kể cả bài nộp.
  - Đường dẫn cũ `?f=drafts` tự chuyển sang Bài tập › Bản nháp.
- **Luật đếm** (sau bản rà): `otherRows` / `otherView` (`lib/desk/pending.ts`) chỉ bỏ dòng có bài nộp mà tab Cần chấm đang giữ (`needAttempts`, cùng `buildBoard`). Bài chờ chấm kỹ năng, và con thử lại sau khi đã có góp ý, vẫn ở Việc khác. Không đọc được tab thì không bỏ dòng nào. Luật "đủ / thiếu" giống `pendingView`.
- **Chờ phụ huynh xác nhận:** quyết định 6 và 7 trong spec (Việc khác giữ hai loại việc trên; `?f=work` không tự chuyển).

**Cách thử trên preview:**
1. Hôm nay: thẻ Việc nên làm, rồi "Xem thêm".
2. Ô "Việc khác · n" có dòng trỏ sang Cần chấm.
3. Tiến bộ chỉ có một dòng trỏ về Hôm nay.
4. Mở `/learners/<id>/inbox?f=drafts`: tự chuyển sang Bản nháp.

**Tổng 3 PR hướng B:**
- Không có SQL.
- Không trang nào bị xóa; đường dẫn cũ vẫn mở và sáng đúng mục mới.
- Chi tiết: `docs/superpowers/specs/2026-11-26-ia-huong-b-design.md`, `docs/DESIGN.md` §19.38.

## Hướng B v2: nút nổi bật + Giao bài xếp theo Unit (26/11/2026 tối)

Sau khi phụ huynh xem bản đã lên app, có 2 góp ý:
- Bài gần nhất cần giao không nằm trên cùng.
- Các nút quan trọng chưa nổi.

Bản phác: canvas hướng B, artboard "Bản 2". **Không có SQL**, không AI.

- **Cột trái:**
  - **Chấm bài:** đỏ có số, có bóng.
  - **Giao bài:** nền xanh đậm, chữ trắng.
  - **Ghi buổi học:** viền xanh dày.
  - Cả 3 nút cao 48 px và có biểu tượng. Mỗi mục đều có biểu tượng; mục đang mở có vạch bên trái, nền xanh nhạt, chữ đậm.
- **Bản nháp** (trang Giao bài và tab Bài tập › Bản nháp dùng chung `lib/assigned/draftGroups.ts` `draftBoard`):
  1. **Sẵn sàng giao** (đã duyệt, chưa giao) lên đầu, theo cùng thứ tự với các nhóm bên dưới (Unit đang học trước, Unit đã học sau); bài của Unit đang học có nhãn "Kế tiếp". Mỗi dòng có nút đậm **Giao →**, mở trang bài ở đúng ô chọn ngày (`#assign`).
  2. Unit **Kế tiếp**, mở sẵn.
  3. Các Unit còn lại (gập).
  4. Review và Progress Test chung một nhóm, xếp theo thứ tự trong sách (theo Unit cuối mà bài ôn).
  5. Unit đã học hoặc bỏ qua.
  6. Bài không có Unit.
  - Mỗi dòng có nút **Duyệt**, hoặc **Mở** khi AI đang đọc. Trong một Unit, bài xếp theo số thứ tự như sách.
- **Trang Giao bài:** khi có bản nháp, khối bản nháp đứng trước 4 cách tạo bài mới. Có nút "+ Tạo bài mới (4 cách)" để nhảy xuống. Đến từ Giáo trình ("Giao bài này") thì 4 cách tạo bài vẫn ở trên.

**Cách thử:**
1. Mở **Giao bài**: "Sẵn sàng giao" ở trên cùng. Bấm **Giao →** thì trang bài mở ở ô chọn ngày.
2. Unit đang học có nhãn "Kế tiếp" và mở sẵn.
3. Nút **Giao bài** ở cột trái có nền xanh đậm.
## Nhãn Global Success 6 cho Track A (26/11/2026)

Nhánh `feature/tags-global-success-6`. **Có SQL: `0045_seed_tags_global_success_6_tap_1.sql` (23 nhãn, Unit 1–6) và `0046_seed_tags_global_success_6_tap_2.sql` (21 nhãn, Unit 7–12)** (chỉ thêm; cần 0042). Không AI, không đổi màn hình.

- Phụ huynh duyệt danh sách 26/11 ("ok"). Nguồn: Book Map của sách giáo khoa Global Success 6 (Tập 1 và Tập 2): ngữ pháp, từ vựng theo chủ đề, phát âm. Mục đích: để AI đọc Mục lục của sách (giáo trình của An) gắn Unit với đúng mục kiến thức, thay vì đánh dấu "cần xem lại" cho mọi Unit.
- 44 nhãn mới, mã CỐ ĐỊNH (file bài soạn ngoài app dùng đúng các mã này): `content/tags/gs6_t1_A.json`, `content/tags/gs6_t2_A.json`. Ngữ pháp 18, từ vựng 14, phát âm 12 (nhóm `sp-pron`). Từ vựng theo chủ đề → `vo-topic`; cụm play/do/have/study → `vo-colloc-idiom`.
- Dùng lại nhãn có sẵn, không thêm: `hien-tai-don`, `hien-tai-don-s-es`, `so-sanh` (so sánh hơn, Unit 4), `qua-khu-don` (Unit 8), `phat-am`, `tu-vung-chu-de`, và nhãn riêng "Tương lai với Will" của gia đình (Unit 10).
- Cùng cách với 0042: cột `seed_group_key` và các hàm đọc nhóm đã có từ 0042, nên migration chỉ thêm dòng; SM-1 (đã công bố) không đổi.
- Test: `tests/unit/gs6Tags.test.ts` (đối chiếu từng dòng file ↔ SQL, không trùng mã / tên với nhãn khác); `tests/db/curriculum.test.ts` mục 4c (nhãn nằm đúng nhóm trong Bản đồ của An, không có ở Nguyên, chạy lại không thêm dòng); hai test cũ đếm nhãn Track A (`skillMap`, `tutorWork`) cập nhật số.

**SQL cần phụ huynh áp:** GitHub → Actions → "Apply database migrations" → gõ `APPLY` (áp luôn 0043 và 0044 nếu chưa; chạy theo thứ tự số). Không sửa 0045 / 0046 sau khi áp. **Sau khi áp mới tải Mục lục GS6 vào Giáo trình của An** (Tập 1 trước; ngày thi HK1 dự kiến 24/12, chưa được trường thông báo).

## Bản 3: Chấm bài thấy rõ bài còn chờ · gợi ý buổi học mở bài · Từng bài thẳng cột · Ghi buổi dễ tìm (26/11/2026 tối)

**Không có SQL**, không AI, không bảng mới. Từ 4 ảnh chụp của phụ huynh (thầy/cô dùng thật).

| # | Vấn đề | Đã sửa |
|---|---|---|
| 1 | Chấm và góp ý: cô không thấy mình còn mấy bài chờ chấm | Dải đỏ trên cùng "Còn n bài con nộp chờ chấm" + "Chấm hết thì con mới nhận được góp ý" + chip **mọi** bài trong hàng (cũ nhất trước, bài đang mở có dấu) + nút đậm "Bài sau ›". Hết bài: một dòng xanh. Ngày "Đã gửi" ở đầu bài trước đây hiện dạng thô (ISO), nay theo ngày Việt Nam. |
| 2 | Gợi ý buổi học (Cần chữa cùng con) chỉ có "Bỏ qua / Đã xong" | Thêm liên kết "Mở phần E để chữa →" mở màn Chấm và góp ý của **lần làm đầu** bài đó, cuộn tới phần yếu (`#part-E`). Ở trang Buổi học là nút chính; ở Hôm nay là nút thứ hai. |
| 3 | Tiến bộ › Từng bài: tên và điểm lệch nhau | Lưới 3 cột cố định (dấu · tên căn trái · điểm căn phải rộng 15rem); điện thoại: điểm xuống dòng dưới tên. |
| 4 | Ghi buổi: việc hay làm phải tìm | Đầu trang Buổi học: nút lớn "✎ Ghi buổi học hôm nay" + "Ghi buổi nghỉ" cạnh nhau; khung ghi nghỉ gập lại (mở khi bấm, `?nghi=1#ghi-nghi`); thống kê ở dưới. |

Sau rà soát: chữ dải đổi thành "cần chấm hoặc góp ý" (hàng chờ gồm cả bài chỉ thiếu góp ý); đọc lỗi danh sách thì hiện "Chưa đọc được…", không bao giờ báo "không còn bài"; "‹ Bài trước" vào cùng dải; mở từ thẻ gợi ý một bài đã xong thì nút là "Mở bài chờ lâu nhất ›"; phụ huynh cũng thấy liên kết mở bài (chỉ xem, không có nút hành động). **Biết trước:** dải đếm theo **lần nộp** (như "Bài 1 / n" có sẵn), nên một bài nộp lại mà cả hai lần còn việc sẽ có 2 chip cùng tên, và số có thể khác thẻ "Chấm bài" ở Hôm nay (đếm theo bài).

Cách thử trên preview: mở bài nộp chờ chấm → thấy dải đỏ + chip; Tiến bộ › Từng bài → cột thẳng; Buổi học → hai nút trên cùng, bấm "Ghi buổi nghỉ" → khung mở; Hôm nay / Buổi học có thẻ "Cần chữa cùng con" → "Mở phần … để chữa →".

## Báo rõ khi hết hạn mức chi tiêu bên Anthropic + rà chi phí 20–21/11 (27/11/2026)

Nhánh `fix/ai-spend-limit-message`. **Không có SQL**, không bảng mới, không đổi prompt.

- **Sự cố 26/11:** "Cho AI đọc mục lục" (GS6) báo "AI không nhận yêu cầu này". Nguyên nhân: workspace `learning-os` trong Anthropic Console có giới hạn chi tiêu **$20/tháng** và đã dùng hết ($20.06). Anthropic trả lỗi 400, app gộp vào `http_400`. Trần trong Cài đặt AI của app ($50) không biết giới hạn này.
- **Sửa:** lỗi 400 có chữ "usage limit" / "spend limit" / "credit balance" thành mã riêng `spend_limit`. Màn hình báo "Hết hạn mức chi tiêu bên Anthropic… Phụ huynh kiểm tra Anthropic Console → Spend limits". Studio, Nạp bài và Giáo trình **không thử lại** khi gặp mã này (thử lại vô ích). Test: `tests/unit/aiClient.test.ts`, `tests/unit/curriculumAi.test.ts`.
- **Rà chi phí 20–21/11 (≈ $14.6):** 2 lần chạy bộ kiểm thử "Eval AI tutor hints" bản đầy đủ ($6.83 + $7.72) trên nhánh `eval/e1`. Hai nhánh `eval/e1` và `eval/e1-smoke` giữ bản workflow cũ `on: push` (mặc định 3 lượt mỗi ca, trần $15). Lần merge thứ hai vào `eval/e1` tự chạy lại cả bộ, không ai bấm. Bản trên `main` đã chỉ chạy bằng tay.
- **Quyết định 27/11 (phụ huynh):**
  - Xóa 3 nhánh `eval/e1`, `eval/e1-smoke`, `eval-results`. Hai nhánh đầu có thể tự chạy AI; `eval/e1` và `eval-results` có chữ của sách Destination. Đã sao lưu bằng git bundle ngoài repo. Phụ huynh xóa tay trên GitHub (proxy của Claude không được xóa nhánh).
  - Giữ repo công khai. Vì vậy càng không được commit tài liệu sách hay đề.
  - Mọi lần chạy AI trên CI phải báo phụ huynh ước tính chi phí trước.
- **Việc phụ huynh làm trong Console:**
  - Nâng giới hạn workspace `learning-os` lên khoảng $40. Giới hạn bên Anthropic phải cao hơn hoặc bằng trần của app.
  - Nên tách key của GitHub (`learning-os-github`) sang workspace riêng `learning-os-eval`, trần khoảng $10, để kiểm thử không ăn vào phần ngân sách của các con.

## Q5 · Ghi buổi còn 3 ô (26/11/2026 đêm)

**Không có SQL**, không AI. Audit 25/11 mục Q5; phụ huynh duyệt "Ok" 26/11 (2 câu bắt buộc theo đề xuất: tick sẵn Unit đang học, bỏ form cũ).

| Phần | Sau sửa |
|---|---|
| Luôn hiện | **Ngày** · **Unit đã dạy** (Unit "Đang học" đứng đầu, có chữ "đang học"; **không tick sẵn**, cô bấm một lần) · **Lời nhắn cho em** · Lưu |
| Gập "Thêm chi tiết (không bắt buộc)" | Giống buổi trước · Loại buổi · Hôm nay học · Kỹ năng đã luyện · Mục cần củng cố · Ghi chú cho phụ huynh. Dòng dưới tiêu đề ghi đang chọn gì ("Buổi thường · 0 kỹ năng đã luyện · 0 mục cần củng cố") |
| Học bù | Còn buổi nghỉ chưa bù → một dòng ngoài phần gập: "Còn n buổi nghỉ chưa được bù. Buổi này là học bù?" + nút "Đánh dấu học bù" (chọn Học bù, mở phần gập). Đổi so với đề xuất: không so ngày (buổi bù luôn khác ngày buổi nghỉ) |
| Cột phải | "Đến hạn hỏi lại mục còn yếu" gập, tiêu đề có số mục |
| Trang Buổi học | Bỏ form cũ "Viết ghi chú mới"; form cũ chỉ mở khi bấm "Sửa" một ghi chú cũ. Chữ khi chưa có buổi trỏ lên nút "✎ Ghi buổi học hôm nay" |

Sau rà soát: (1) **không tick sẵn Unit** (phụ huynh chọn phương án b, 27/11): Unit đã dạy lưu lại là bằng chứng "đã dạy" đẩy mọi mục kiến thức của Unit lên mức 1, không hạ được, nên chỉ ghi khi cô tự bấm; (3) "Đánh dấu học bù" tự nối buổi nghỉ khi chỉ có một, có nút "Không phải"; (4) "Đến hạn hỏi lại" tự mở khi có mục; (5) bấm "Sửa" cuộn tới form, lưu xong báo trên danh sách.

e2e đã sửa theo: mở phần gập trước khi điền ô gập (`openSessionMore`, chỉ mở khi đang đóng); bài "ghi chú 3 việc" tạo ghi chú qua API rồi mở form cũ bằng "Sửa".

## Xóa giáo trình nạp hỏng (27/11/2026)

**Không có SQL**, không AI. Phụ huynh báo không xóa được 2 lần nạp "Global English" lỗi (AI `http_400`). Phụ huynh duyệt "ok đề xuất"; đề xuất ban đầu cần SQL 0047 (bảng "đã ẩn"), khi làm thấy **không cần SQL**:
- Giáo trình mà **mọi phiên bản đều đã bỏ** không còn hiện ở danh sách nào (`isRemovedCurriculum`, `lib/curriculum/shape.ts`). Giáo trình như vậy chưa từng có Unit, nên không có Unit đã dạy / Unit của bài / trạng thái nào trỏ tới.
- Thẻ **chưa từng có mục lục đã duyệt mà AI đọc lỗi** có nút **"Xóa giáo trình này"** (hỏi lại một lần) = "Bỏ nháp" sẵn có (thầy/cô hoặc phụ huynh). Thẻ có bản đang dùng không có nút này.
- Không xóa dòng nào trong database; phiên bản ghi `discarded` + người bỏ.
- Hệ quả (sau rà soát): "Bỏ nháp" ở trang duyệt một giáo trình chưa từng được duyệt cũng làm thẻ rời danh sách; chữ xác nhận và lời gợi ý khi AI lỗi đã nói rõ, muốn nạp file khác thì thêm lại giáo trình.

Dữ liệu thật 27/11: An có "Global English 6" (chỉ còn bản đã bỏ, tự biến mất khi gộp) và "Global english" (AI lỗi, bấm "Xóa giáo trình này").

## Nhãn Oxford Discover 3 cho Track A (27/11/2026)

Nhánh `feature/tags-oxford-discover-3`. **Có SQL: `0047_seed_tags_oxford_discover_3.sql` (20 nhãn, Unit 1–18)**, chỉ thêm dòng, cần 0042. Không AI, không đổi màn hình.

- **Duyệt và nguồn:** phụ huynh duyệt danh sách ngày 27/11 ("ok duyệt"). Nguồn là trang Scope and Sequence của Student Book Oxford Discover 3. Sách có 18 Unit (9 câu hỏi lớn). Trong app, giáo trình OD3 cũ chỉ có 8 Unit và bảng nối thiếu ý chính ở Unit 1 (tính từ -ed/-ing), Unit 2 (cụm get) và Unit 5 (quá khứ tiếp diễn).
- **20 nhãn mới, mã CỐ ĐỊNH:** `content/tags/od3_A.json`. Gồm 14 nhãn ngữ pháp (nhóm `gr-compare-prep`, `gr-clause`, `gr-noun-det`, `gr-modal`) và 6 nhãn từ vựng / Word Study (nhóm `vo-colloc-idiom`, `vo-word-form`, `vo-context`).
- **Dùng lại, không thêm:** so-sanh, so-sanh-nhat, so-huu-cach, dai-tu-so-huu, tinh-tu-so-huu, mao-tu-a-an-the, danh-tu-dem-khong-dem, gioi-tu-noi-chon, might-kha-nang (dùng cho cả may), lien-tu-and-but-so, cùng các nhãn riêng của gia đình cho Unit 1–8.
- **Cố ý không thêm:** chính tả và âm vụn (-le, -dge, -th, âm g cứng, âm tiết, viết hoa).
- **Test:** `tests/unit/od3Tags.test.ts`. `tests/db/curriculum.test.ts` có mục 4d mới và mục 4c đếm 64 nhãn. `tests/db/skillMap.test.ts`: An có 85 nhãn.

**SQL cần phụ huynh áp:** GitHub → Actions → "Apply database migrations" → gõ `APPLY`. Không sửa 0047 sau khi áp.

**Sau khi áp:** cô mở thẻ Oxford Discover, bấm "Nạp mục lục", chọn file Scope and Sequence 4 trang, rồi duyệt bản mới 18 Unit. Bản cũ 8 Unit tự lưu thành lịch sử. Bản cũ chưa có tiến độ, chưa gắn bài giao hay mốc nào, nên không mất gì.

## Bản nháp: nhóm theo bộ bài đọc + dấu mở nhóm (27/11/2026)

**Không có SQL**, không AI. Phụ huynh báo (ảnh Bài tập › Bản nháp của An): nhóm "Bài khác" không có dấu mở ra nên cô sẽ không bấm, và tên nhóm tối nghĩa. Phụ huynh duyệt "ok".

| Trước | Sau |
|---|---|
| Nhóm đóng chỉ có tên + "3 bài" | Mũi tên ▸ (mở thì xoay ▾), chữ xanh "Xem n bài" bên phải, khi mở là "Thu gọn"; cả dòng bấm được |
| Bài không có số Unit gom vào "Bài khác" | Bài dạng "… · Buổi n/m" gom theo **tên bộ** ("Đọc · L1 · In the Sky"), xếp theo số buổi; bài lẻ vào **"Bài không theo Unit"** + dòng "Bài đọc, ôn tập… không gắn với Unit nào trong sách" |
| Tiêu đề "Bản nháp theo Unit · n" | "Bản nháp chưa duyệt · n" |

Thứ tự: Unit → Review / Progress Test → Unit đã học / bỏ qua → các bộ bài đọc (mỗi bộ xếp theo số buổi) → Bài không theo Unit. `lib/assigned/draftGroups.ts` (`sessionOf`, `seriesOf`).

Sau rà soát: chuẩn hóa chữ (NFC, khoảng trắng, hoa/thường) để một bộ không bị tách; "Buổi n/m" chỉ tính khi n ≤ m ≤ 40 (ngày dạng "Buổi 27/11" không bị nhầm; ngày có ngày ≤ tháng như "3/12" vẫn có thể nhầm); một buổi trong bộ có nhắc Unit vẫn ở trong bộ, còn bộ đặt tên theo Unit ("Unit 15 · Buổi 1/2") thì về nhóm Unit đó; ẩn mũi tên mặc định của Safari để iPad không hiện hai mũi tên.

## Hướng dẫn dùng app (tour) + "Bắt đầu với …" (27/11/2026)

**Không có SQL**, không AI. Phụ huynh chọn làm cả A và B (27/11).

| Phần | Nội dung |
|---|---|
| **A. Tour** (`components/tour/Tour.tsx`, `lib/tour/steps.ts`) | 10 bước, tô sáng đúng chỗ trên cột trái: Chào → Chấm bài → Giao bài → Ghi buổi học → Hôm nay → Bài tập → Buổi học → Tiến bộ → Kế hoạch → "Bắt đầu từ đây". Tự mở **một lần** khi thầy/cô mở app trên máy mới (nhớ trên máy, không SQL); nút **"? Hướng dẫn"** ở thanh trên để mở lại (cả phụ huynh). Phím ←/→, Esc; "Bỏ qua hướng dẫn". Trên điện thoại, chỗ nào bị gập thì thẻ hiện giữa màn hình. Không tự mở khi chạy kiểm thử tự động (`navigator.webdriver`). |
| **B. "Bắt đầu với An / Nguyên"** ở Hôm nay (`lib/tour/checklist.ts`, `components/tour/StartChecklist.tsx`) | 6 việc, **tự đánh dấu ✓ từ dữ liệu thật**: ① Xác nhận cấp khởi điểm (không còn mảng "giả định") · ② Duyệt mục lục giáo trình (có bản đang dùng) · ③ Đặt Unit đang học (một Unit "Đang học" hoặc "Đã học") · ④ Giao bài đầu tiên (bài Studio hoặc bài link / PDF) · ⑤ Chấm và góp ý bài đầu tiên (thẻ "Đã xong" của Bài tập > 0) · ⑥ Ghi buổi học đầu tiên (có buổi do thầy/cô ghi). Việc chưa làm có "Làm ngay →". Không đọc được dữ liệu thì ghi "Chưa đọc được", không đánh dấu. Đủ 6 việc thì thẻ tự biến mất; "Ẩn thẻ này" ẩn trên máy đó. Nằm ngay dưới khung bài chờ chấm. Phụ huynh xem được nhưng không có nút (việc của thầy/cô). |

Sau rà soát: sửa lỗi tour chạy vòng lặp khi mở (trang bị lỗi trên trình duyệt thật); ⑥ chỉ tính buổi **do thầy/cô ghi**; ③ không tính Unit app tự đặt từ bài con nộp; ④ không tính bài đã gỡ, không đọc được danh sách thì ghi "Chưa đọc được"; ⑤ đổi tên "Chấm xong bài đầu tiên" (thẻ Đã xong gồm cả bài link do người lớn ghi điểm nhanh); viền vàng tô sáng hiện đúng; tour hiện trên toàn trang (portal), thẻ không tràn đáy màn hình.

## Hướng dẫn dùng AI soạn đề (27/11/2026)

**Không có SQL**, không AI mới. Phụ huynh: cô còn vướng dùng AI soạn đề, giao bài; duyệt làm cả 3 lớp cho đủ 6 bước (27/11). Dữ liệu 14 ngày: cô An chưa tự tạo bài bằng AI; nháp của Nguyên phần lớn là bài nhập sẵn. Hạn mức khóa AI: phụ huynh đã kiểm, còn.

| Lớp | Nội dung |
|---|---|
| Tour "Cách dùng AI" (8 bước) trên **Tạo bài từ đề** | Chào (3 bước) → Chọn Unit, đặt tên → Tải file đề → Tải file đáp án → Cho AI đọc đề (AI tắt thì trỏ "Soạn tay") → Duyệt nháp → Giao (hai bước này ở trang khác nên hiện giữa màn hình) → Khi vướng. Tự mở **một lần** cho thầy/cô, **chỉ sau khi đã xem tour chung** (không mở hai tour cùng lúc); nút "? Cách dùng AI" mở lại. |
| Thanh 3 bước | "① Tải đề + đáp án → ② Duyệt nháp → ③ Giao" trên Tạo bài từ đề và trang Duyệt đề; bước đang làm tô đậm, một dòng việc cần làm (AI đang đọc / sửa câu "Cần xem" / chọn hạn rồi Giao / AI chưa đọc được thì làm gì). |
| Trang **"Hướng dẫn dùng AI soạn đề"** `/learners/[id]/help/ai` | AI làm gì / không làm gì · 3 bước · để AI đọc tốt · khi duyệt nháp · khi AI báo lỗi · chi phí · không cần AI. Mở từ "Đọc hướng dẫn dùng AI →" trên thanh 3 bước. |

Tour chung: bước "Giao bài" nhắc nút "? Cách dùng AI". `GuidedTour` dùng chung cho cả hai tour (`components/tour/GuidedTour.tsx`).

## Đợt 1 sau audit màn con + bố mẹ: Hôm nay của con (02/12/2026)

**Không có SQL**, không AI. Audit 01/12 (Doc "Audit màn của con và của bố mẹ"), phụ huynh chọn D1–D6 qua hộp hỏi 01/12. Đợt 1 = CQ1–CQ4.

| Mã | Sau sửa |
|---|---|
| CQ1 | Bài đã qua hạn (trừ "Sửa bài") rời đầu danh sách, xuống nhóm **"Bài từ những ngày trước"** (hạn gần nhất trước), không tự ẩn (D4). "Việc tiếp theo" / "Làm tiếp" lấy bài của bây giờ trước; chỉ khi không còn bài nào mới lấy bài cũ. **Con vẫn không bao giờ thấy chữ "quá hạn"** (luật cũ của UX_COPY_GUIDE); ngày hạn vẫn hiện như cũ. |
| CQ2 | Bài link / PDF có thẻ thì chỉ hiện **thẻ**, đúng chỗ trong danh sách (bỏ dòng trùng). |
| CQ3 | Dòng đầu chỉ đếm việc của bây giờ: "Còn 2 việc · khoảng 50 phút · 1 việc từ những ngày trước". Số cho Study Launcher (`eng_my_today_count`) **không đổi** (vẫn đếm tất cả). |
| CQ4 | Đã làm: bài chờ ghi "Chờ thầy/cô xem · đã chờ n ngày" ("nộp hôm nay"). Hôm nay: dòng "Thầy/cô vừa xem n bài của bạn · Mở Đã xem →" (cùng số với dấu "Mới" của tab Đã xem). |

Sau rà soát: bài giao hôm nay mà hạn ghi lùi về trước (ghi bài cô giao trên lớp) vẫn tính là việc của bây giờ; bản nháp lưu hôm qua hoặc hôm nay vẫn giữ "Làm tiếp" dù hạn vừa qua; số trên màn của con đều nằm trong `data-count="work"`. Biết trước: "đã chờ n ngày" tính từ lần gửi mới nhất (gửi lại thì đếm lại), và bài người lớn ghi hộ cũng hiện số ngày chờ.

Đổi so với audit: CQ3 không làm dạng "Hôm nay: 1 bài" (app chưa có khái niệm "việc của riêng hôm nay"), mà đếm việc chưa qua hạn. Bàn giao Project C: Launcher vẫn hiện tổng số việc còn lại (gồm bài từ những ngày trước); nếu muốn chỉ đếm việc của bây giờ thì hai bên thống nhất rồi đổi `eng_my_today_count` (cần SQL).

## Đợt 2 sau audit màn con + bố mẹ: trang chủ bố mẹ "Cả nhà" (03/12/2026)

**Không có SQL**, không AI. Làm PL1 + PQ1 + PQ2 của audit 01/12 (D1: hai con cạnh nhau).

| Mã | Sau sửa |
|---|---|
| PL1 | Phụ huynh mở app (`/`) thấy **Cả nhà**: mỗi con một thẻ, cạnh nhau, **không xếp hạng, không cột so sánh**. Thẻ gồm: **Tuần này** (số bài / mục tiêu · "Đúng nhịp" / "Chậm hơn nhịp" / "Đạt" / "Chưa có mục tiêu"), **7 ngày qua** (ô từng ngày, số bài con tự nộp; "Con tự nộp gần nhất: …"), **Kết quả · 4 tuần** (đúng lần đầu + chênh với 4 tuần trước, mục cần luyện thêm, Unit đang học), **Đang chờ** (chờ con: bài đang làm, bài đã qua hạn; chờ thầy/cô: bài chờ chấm, chờ lâu nhất, số buổi học được ghi trong 14 ngày). Nút "Mở trang của An →" vào Hôm nay của con đó; ở đó có "← Cả nhà". Thanh trên có chip **Cả nhà** trước tên hai con; cột trái thêm "Cả nhà" trong nhóm Phụ huynh. Thầy/cô không đổi. |
| PQ1 | Với phụ huynh: nút "Chấm bài" đổi thành **"Bài chờ thầy/cô chấm"**, không đỏ (vẫn hiện số). Thẻ "Bắt đầu với …" (việc dựng app của thầy/cô) không hiện cho phụ huynh. Hai hộp của phụ huynh (thay đổi cấp gần đây, chi phí AI) lên gần đầu trang Hôm nay của con. |
| PQ2 | Tiến bộ có mục gập **"Các chữ trên trang này nghĩa là gì?"** (chỉ phụ huynh): đúng lần đầu, mục kiến thức, chờ chấm, Unit. |

Số trên thẻ dùng lại số đã có: mục tiêu tuần (W4d), Tiến bộ › Tổng quan (4 tuần), tab Bài tập. "7 ngày qua" là đọc mới (chỉ đọc): bài trên app con tự làm (`attempts.provenance` in_app / pasted) + ảnh bài giấy / bài link con tự nộp (`submissions.submitted_by_role = 'student'`); người lớn nộp thay không tính. Phần nào không đọc được thì ghi "Chưa đọc được", không hiện số 0.

**Cách thử trên preview:** đăng nhập tài khoản phụ huynh thử → trang đầu là "Cả nhà" với hai thẻ An (thử) và Nguyên (thử). Bấm "Mở trang của An (thử) →" → Hôm nay của An; bấm "← Cả nhà" quay lại. Cột trái: nút "Bài chờ thầy/cô chấm" không đỏ. Mở Tiến bộ → mục gập giải thích các chữ.

## Đợt 3 sau audit màn con + bố mẹ: mục tiêu tuần người lớn đặt sẵn (03/12/2026)

**CÓ SQL: `db/migrations/0048_goal_set_now.sql`** (chỉ thêm; cần 0035). Không AI. Theo D2 (01/12): người lớn đặt sẵn, áp ngay. Ghi vào PRD **D40**, DOMAIN bản 0.12.

| Điều | Sau sửa |
|---|---|
| Ai đặt | **Thầy/cô của em hoặc phụ huynh**, ở hộp "Mục tiêu tuần" trên Hôm nay của con (nút "Đặt mục tiêu tuần" / "Đổi mục tiêu"), hoặc từ thẻ Cả nhà ("Đặt mục tiêu tuần →"). |
| Áp từ khi nào | **Ngay tuần này** (từ thứ Hai, giờ Việt Nam). Bài con đã nộp từ thứ Hai tuần này được tính luôn. |
| Đề xuất của con | Con vẫn đề xuất đổi được. Thầy/cô đồng ý → áp từ tuần sau như cũ. Người lớn đặt khi con đang có đề xuất chờ → đề xuất đó được trả lời luôn. Phụ huynh vẫn không bấm "Đồng ý / Điều chỉnh" đề xuất (chỉ đặt). |
| Đổi nhiều lần | Lần đặt mới nhất thắng (kể cả khi thầy/cô đã đồng ý một số "từ tuần sau": ô đặt báo trước "… sẽ được thay bằng số này"). Sổ chỉ thêm, không xóa dòng cũ. |
| Đã đạt thì giữ (phụ huynh chọn 03/12) | Tuần này con đã đạt mà người lớn nâng số → số mới áp từ thứ Hai tuần sau; tuần đã đạt, chuỗi và thành tích giữ nguyên. Hạ số thì áp ngay. |
| Màn của con (phụ huynh chọn 03/12) | Một dòng trung tính "Mục tiêu tuần này: n bài/tuần (từ thứ Hai dd/mm)", không nói ai đặt. Câu luật trên trang Đặt mục tiêu của con sửa lại cho đúng cả hai đường. |

**Quay lại khi hỏng:** nếu phải "Promote" bản code cũ trên Vercel sau khi đã có dòng mục tiêu do người lớn đặt, bản cũ không đọc được loại dòng mới nên hộp Mục tiêu tuần, thẻ tuần, chuỗi và thành tích tạm hiện "chưa mở" (không mất dữ liệu). Đưa lại bản mới là hiện lại. Không có bước SQL "down".

**Việc phụ huynh làm sau khi gộp:** áp `0048` (workflow "Apply database migrations" hoặc SQL Editor), rồi mở Cả nhà → "Đặt mục tiêu tuần →" của An → 3 → "Áp dụng 3 bài/tuần từ tuần này"; làm tương tự cho Nguyên (D2: An 3, Nguyên 3). Chưa áp `0048` thì nút báo "Chức năng này chưa mở", không lỗi; phần còn lại chạy như cũ.

## Đợt 4 sau audit màn con + bố mẹ: "Hoạt động" và "Tổng kết tuần" (03/12/2026)

**CÓ SQL: `db/migrations/0049_activity_reads.sql`** (chỉ một hàm ĐỌC, không ghi gì; cần 0037). Không AI. Làm PL2 + PL3 của audit 01/12 (D5: trang trong app + nút sao chép, không email).

| Mã | Sau sửa |
|---|---|
| PL2 | Tiến bộ có tab mới **Hoạt động** (`/learners/[id]/activity`): 14 ngày gần nhất, ngày mới nhất trước; mỗi dòng có giờ: con nộp bài (trên app / ảnh bài giấy / bài link; "làm lại", "bài đã gỡ"), người lớn nhập bài cho con, bài đã được xem / góp ý (không tính bài người lớn tự nhập), bài đang làm dở (đã trả lời n/N câu — không bao giờ số câu đúng; bài đã gỡ không hiện), lần nộp đã được nộp lại sau vẫn ở ngày của nó, buổi học được ghi (+ Unit, trừ ghi chú riêng tư). 4 ô tổng: bài con tự nộp, số ngày có học, bài được xem / góp ý, buổi học. "← 14 ngày trước" / "14 ngày sau →". Thẻ Cả nhà có "Xem hoạt động →". |
| PL3 | Trang **Tổng kết tuần** (`/week`, cột trái nhóm Phụ huynh + liên kết ở Cả nhà): mỗi con một khung (không so sánh): bài đã nộp / mục tiêu (đạt?), số ngày có học /7, đúng ngay lần đầu (bài trên app trong tuần), mục cần luyện thêm, bài được xem / góp ý, buổi học, bài đang chờ chấm (hiện tại), Unit đang học. **Mỗi khung có nút "Sao chép phần của …"** (mỗi con học một cô riêng — phụ huynh chọn 03/12), thêm nút **"Sao chép cả nhà"** cho phụ huynh để gửi nhóm gia đình; máy không cho sao chép thì hiện ô chữ để chọn tay. "Số ngày có học" = ngày con tự nộp bài, làm dở bài hoặc có buổi học được ghi (phụ huynh chọn 03/12). Xem được tuần này và 4 tuần trước. |

Phần nào không đọc được ghi "chưa đọc được", không hiện 0. Chưa áp `0049`: tab Hoạt động chỉ hiện buổi học + một dòng báo; Tổng kết tuần thiếu "số ngày có học" và "bài được xem / góp ý" (ghi "chưa đọc được"), phần còn lại vẫn đúng.

**Việc phụ huynh làm sau khi gộp:** áp `0049` (workflow "Apply database migrations").

## Đợt 5 sau audit màn con + bố mẹ: thanh dưới của con 4 mục + hướng dẫn lần đầu (05/12/2026)

**Không có SQL**, không AI. Làm CQ5 + CQ6 của audit 01/12 (D6). Kế hoạch phần còn lại phụ huynh duyệt 05/12: xem trang trạng thái.

| Mã | Sau sửa |
|---|---|
| CQ5 | Thanh dưới (điện thoại, iPad mini dọc) và cột trái (laptop, iPad dọc từ 768 px trở lên) của con còn **4 mục**: **Hôm nay · Bài của mình · Tra từ · Hành trình** (chưa áp 0041 thì không có Tra từ). "Bài của mình" gồm **Đã xem** và **Đã làm**, "Tra từ" gồm **Gia sư** và **Sổ tay**: đầu trang có công tắc hai phần. Chữ "Mới" (góp ý mới) nằm trên "Bài của mình"; có góp ý mới thì bấm vào mở thẳng Đã xem, không thì mở Đã làm. Đường dẫn cũ (`/seen`, `/done`, `/tutor`, `/notebook`) giữ nguyên. |
| CQ6 | **Hướng dẫn lần đầu cho con** (5–6 bước, dùng lại khung tour của cô): tự mở một lần cho mỗi con trên mỗi máy (hai con dùng chung iPad thì mỗi con đều được xem), nút "Hướng dẫn" ở đầu trang để xem lại; không hiện trên trang làm bài và trang nộp bài. Trên điện thoại, khung hướng dẫn nằm phía trên thanh dưới. Lời "bạn", không có số (không hiện "Bước 1 / 5" cho con), không chữ điểm. |

**Cách thử trên preview:** đăng nhập An (thử) trên điện thoại → thanh dưới 4 mục (trên iPad / laptop là cột trái); hướng dẫn tự mở lần đầu. Bấm "Bài của mình" → công tắc "Đã xem · Đã làm"; bấm "Tra từ" → "Gia sư · Sổ tay".


## B2 · PR1: công cụ gộp tài khoản của con vào Launcher (05/12/2026)

**CÓ SQL: `db/migrations/0050_account_merge.sql`** (chỉ thêm; cần 0013). Không AI. Không đổi màn nào. Bàn giao Launcher 05/12; bố mẹ duyệt 05/12 (Q1–Q4 phương án A). Kế hoạch: `docs/superpowers/plans/2026-12-05-b2-gop-tai-khoan.md`.

| Điều | Cách làm |
|---|---|
| Gộp là gì | Bài, lịch sử, tiến độ của con gắn với **em** (learner), không gắn với tài khoản. Gộp = đổi đúng một ô `members.user_id` sang tài khoản Launcher của con. Không chép, không chuyển, không xóa bài nào. |
| An toàn | Em thật chỉ gộp được vào tài khoản **con** của Launcher **cùng nhà** và **có tên khớp tên em** (An ↔ "… An", Nguyên ↔ "… Nguyen"; công cụ tự chọn, không gõ tên tài khoản) → không gộp nhầm An sang tài khoản của Nguyên. Em thử không bao giờ vào tài khoản Launcher. Mỗi lần gộp / hoàn tác một transaction: số dòng dữ liệu của em trước = sau, tài khoản mới thấy em, tài khoản cũ không thấy; sai → hủy hết. Gộp thật cần bản sao lưu xanh trong 24 giờ **và** biến `ENGLISH_UNDER_LAUNCHER=true` (chỉ đặt khi `/tieng-anh` đã chạy). Workflow chỉ chạy từ `main`. |
| Xóa tài khoản | Từ 0050, tài khoản đăng nhập đang gắn với một thành viên English **không xóa được** (trước đây xóa tài khoản sẽ âm thầm cắt em khỏi bài của mình). |
| Quay lại | Chế độ `revert` (gõ `HOANTAC`): tài khoản cũ + tên đăng nhập ngắn cũ (an, nguyen) bật lại. Sổ `account_merges` giữ mọi lần (chỉ thêm). |
| Tài khoản cũ | **Không xóa** (xóa tài khoản cũ trước khi gộp sẽ xóa luôn dòng thành viên của em). Giữ ≥ 30 ngày. |

**Việc phụ huynh làm sau khi gộp PR1:** áp `0050` (workflow "Apply database migrations") → Actions → **Merge child account** → `list` (mỗi em phải có đúng một "tài khoản con số …: tên khớp …") → `rehearse` → phải ra "KẾT QUẢ: ĐẠT". Gộp thật **chưa làm** cho tới khi có PR3 (`/tieng-anh`) và Launcher bật cửa vào (con đăng nhập Launcher bằng PIN, không nhớ mật khẩu email).

## H4 · PR2: hai view cho Launcher + "phút đang làm" (05/12/2026)

**CÓ SQL: `db/migrations/0051_launcher_views.sql`** (chỉ thêm; cần 0050 — gộp PR1 trước). Không AI. Màn của con không đổi gì nhìn thấy. Bàn giao cho Launcher: `docs/handover/2026-12-05-cho-launcher-b2-h4.md`.

| Điều | Sau sửa |
|---|---|
| Phút đang làm (Q2) | Trang làm bài trên app gửi **một nhịp mỗi phút** khi trang đang hiện và con có thao tác (gõ, bấm, chạm, lăn chuột) trong 5 phút trước đó; để im quá 5′ thì thôi; nộp xong thì dừng. Máy chủ ghi phút theo **giờ máy chủ** trong `activity_beats`; **một phút chỉ thuộc một bài** (hai tab không nhân đôi). Chỉ giờ + mã bài, không nội dung. Con / người lớn không đọc được bảng này. Có trong "Xóa dữ liệu một em". |
| Bài giấy / link (Q3) | Trang nộp gửi một nhịp (chỉ để giữ mã `nhiem_vu` của Launcher); báo **0 phút**. |
| Kết quả (Q4) | Launcher chỉ nhận chữ "Đã nộp …", không điểm; `passed` = null. |
| Hai view | `english.launcher_work_items`, `english.launcher_reports` đúng cột bàn giao; chỉ `service_role`; **chỉ con đã gộp** (trước khi gộp: rỗng; em thử không bao giờ ra). |

**Việc phụ huynh làm sau khi gộp PR2:** áp `0051`. Không cần làm gì thêm cho tới buổi gộp thật.
