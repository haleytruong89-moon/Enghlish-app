# B2 + H4: gộp tài khoản của con vào Launcher, mở 2 view cho Launcher (05/12/2026)

Nguồn: bàn giao Project C `study-launcher/docs/handover/2026-12-05-nguon-bai.md` (mục 1–4.A). Bố mẹ duyệt 05/12 cả 4 phương án đề xuất:

| # | Câu | Chọn |
|---|---|---|
| Q1 | Con mở English bằng cách nào | **A**: chạy dưới địa chỉ Launcher `/tieng-anh` (như Gia sư `/gia-su`), đăng nhập 1 lần |
| Q2 | Đo phút đang làm | **A**: nhịp mỗi phút (`activity_beats`, chỉ giờ máy chủ + mã bài) |
| Q3 | Bài giấy / bài link | **A**: báo 0 phút, kết quả "Đã nộp" (không đổi ra giờ chơi) |
| Q4 | Launcher ghi kết quả gì | **A**: chỉ chữ, không điểm; `passed` = null |

Ngày gộp thật: chưa chốt (đề xuất sau thi HK1, buổi tối con không học). Bố mẹ bấm.

## Điều đã kiểm trên database thật (05/12, chỉ đọc)

- Bài, lịch sử, tiến độ đều gắn `learner_id`; tài khoản đăng nhập chỉ nằm ở `members.user_id` (và `login_names`, `audit_log.actor_user_id`, `app_errors.user_id` là lịch sử). → Gộp = đổi **một ô** `members.user_id` mỗi em.
- Tài khoản phụ huynh đã dùng chung với Launcher; tài khoản 2 con khác nhau (English: email thật; Launcher: `@study-launcher.local`, đăng nhập PIN).
- `members.user_id … on delete cascade`: **không xóa tài khoản English cũ trước khi gộp** (sẽ xóa luôn dòng thành viên của em). Sau khi gộp xóa được, nhưng giữ ≥ 30 ngày để hoàn tác.
- Không có dấu thời gian lúc con thao tác → phải thêm nhịp mỗi phút (PR2).

## PR1 · `feature/b2-gop-tai-khoan` (SQL `0050`)

- `account_merges` (chỉ thêm, chỉ chủ sở hữu đọc/ghi): mỗi lần gộp / hoàn tác một dòng.
- `eng_merge_student_account(learner, tài khoản mới, ghi chú)`: em thật → chỉ tài khoản **con** của Launcher **cùng nhà** (một phụ huynh của em ở English là phụ huynh của đúng gia đình Launcher đó) **và tên Launcher có đúng chữ tên em** (review 05/12: chặn gộp An vào tài khoản của Nguyên); em thử → chỉ tài khoản **không** phải Launcher (dữ liệu thử không bao giờ lên Launcher). Tắt tên đăng nhập ngắn của tài khoản cũ.
- `members.user_id` → `auth.users`: `on delete restrict` (trước là cascade: xóa tài khoản con bên Launcher sẽ âm thầm cắt em khỏi bài).
- `eng_revert_student_account(learner)`: quay lại lần gộp mới nhất, bật lại đúng các tên đã tắt.
- Công cụ `scripts/merge-child-account.ts` (`npm run db:merge-account`) + workflow **"Merge child account"** (chỉ từ `main`): `list` · `rehearse` (tự hoàn tác lần diễn tập dở dang trước) · `merge` (gõ `GOP`; tự chọn tài khoản con có tên khớp; cần bản sao lưu xanh trong 24 giờ và biến `ENGLISH_UNDER_LAUNCHER=true`) · `revert` (gõ `HOANTAC`). Log không in email, tên đầy đủ hay mã tài khoản đầy đủ. Mỗi thay đổi một transaction; số dòng dữ liệu của em trước = sau, tài khoản mới thấy em, tài khoản cũ không thấy; sai → hủy hết.
- Test: `tests/db/accountMerge.test.ts`.

## PR2 · `feature/h4-launcher-views` (SQL `0051`)

- `activity_beats` (chỉ thêm, có trong "Xóa dữ liệu một em"): một dòng mỗi (em, bài, phút) khi con có thao tác trong 5′ trước; giờ máy chủ; kèm `nhiem_vu` nếu con vào từ Launcher.
- `english.launcher_work_items`, `english.launcher_reports`: đúng cột mục 2 bàn giao; chỉ `service_role` đọc; **chỉ em đã nối với tài khoản con của Launcher** (trước khi gộp: view rỗng).
- Trang làm bài gửi nhịp (`/api/student/beat`); trang nộp bài giấy / link chỉ gửi để giữ `nhiem_vu` (phút = 0 theo Q3).

## PR3 (sau PR1 + PR2) · English dưới `/tieng-anh`

`basePath`, chuyển hướng địa chỉ cũ, ẩn "Đăng xuất" của con khi vào từ Launcher. Phần Launcher (rewrite, `proxy.ts`, header micro, ô English chỉ hiện sau khi gộp) ghi vào bàn giao cho Project C.

## Thứ tự chạy thật

1. Gộp PR1, PR2 → áp `0050`, `0051`.
2. "Merge child account" → `rehearse` (diễn tập trên gia đình thử) → phải ĐẠT.
3. "Weekly backup (encrypted)" chạy tay → xanh, có "Restore check PASSED" (diễn tập khôi phục: khôi phục vào Postgres tạm và so số dòng từng bảng).
4. PR3 lên production + Project C bật `/tieng-anh`.
5. Đặt biến `ENGLISH_UNDER_LAUNCHER=true` (GitHub → Settings → Variables). Buổi tối gộp: `list` → `merge` An → con đăng nhập Launcher, mở `/tieng-anh`, thấy đủ bài cũ → `merge` Nguyên. Lỗi → `revert`.
