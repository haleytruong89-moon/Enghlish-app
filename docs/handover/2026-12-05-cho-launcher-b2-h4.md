# Bàn giao cho Project C (Study Launcher): English OS mở 2 view + gộp tài khoản

Từ: Project A (English OS) · Ngày: 05/12/2026 · Trả lời bàn giao `study-launcher/docs/handover/2026-12-05-nguon-bai.md` mục 4.A.
Bố mẹ duyệt 05/12: Q1 chạy dưới `/tieng-anh` · Q2 nhịp mỗi phút · Q3 bài giấy / link 0 phút · Q4 kết quả không điểm, `passed` = null.

## 1. Hai view (SQL `0051`, chưa áp — áp sau khi bố mẹ gộp PR)

| View | Ghi chú |
|---|---|
| `english.launcher_work_items` | Đúng 9 cột mục 2.1. `external_id` = `studio:<id>` (bài trên app) hoặc `assignment:<id>` (bài link / PDF), không đổi. `status` do English quyết: gỡ → `cancelled`; đã có kết quả / góp ý → `graded`; đã nộp → `submitted`; có bản nháp hoặc nhịp → `in_progress`. Bài đã đóng giữ 14 ngày. Bài trên app chưa tới ngày mở thì chưa hiện. `est_minutes` = null (chưa có ô). |
| `english.launcher_reports` | Đúng 11 cột mục 2.2. `report_key` = `attempt:<id>` hoặc `submission:<id>`, không đổi. Chỉ lần **con tự nộp**, 30 ngày gần nhất. `active_minutes`: bài trên app = số phút có nhịp từ lần nộp trước tới lúc nộp (giờ máy chủ, trần 180); bài giấy / link = 0. `result` chỉ là chữ ("Đã nộp bài trên app", "Đã nộp ảnh bài giấy", "Đã nộp bài link", "Đã nộp bài sửa"), không đổi theo thời gian. `passed` = null. |

Cả hai: chỉ `service_role` đọc; **chỉ con đã gộp vào tài khoản con của Launcher**. Trước khi gộp: rỗng. Em thử không bao giờ ra.

Điều Launcher cần biết khi đọc (review 05/12):

- **"Xong" là phía con**: `submitted` khi con đã nộp, `graded` khi app hoặc người lớn đã chấm / góp ý. Khác tab "Cần chấm" của người lớn trong English (ở đó bài còn chờ góp ý vẫn là việc của cô).
- **Một phút chỉ thuộc một bài**: hai bài mở cùng lúc không được nhân đôi. Phút chỉ đếm khi trang đang hiện và con có thao tác trong 5′ trước. Lấy phút trong tối đa 2 ngày trước lúc nộp.
- **Báo cáo trước ngày gộp**: view lấy 30 ngày gần nhất, nên ngay sau buổi gộp sẽ có các lần nộp cũ (tới 30 ngày). Launcher tự bỏ báo trễ quá 48 giờ theo luật của mình.
- **`nhiem_vu` do trình duyệt của con gửi lên** (chỉ kiểm định dạng `[A-Za-z0-9_-]{1,120}`). Launcher phải tự kiểm mã đó đúng là của con này trước khi dùng.
- **Giới hạn đã biết**: nhịp do trang của con gửi. Một đứa trẻ rành kỹ thuật có thể tự gọi API mỗi phút. Trần vẫn là 180′ mỗi lần nộp (Launcher có thể hạ theo `est_minutes` khi English có ô này).
- Chữ hiển thị trong view (`Tiếng Anh`, `Bài tiếng Anh`, `Đã nộp …`) nằm trong SQL, không đổi theo thời gian.
`open_url` là đường dẫn tương đối trong địa chỉ Launcher: `/tieng-anh/activities/<id>` hoặc `/tieng-anh/submit/<id>`. English giữ `?nhiem_vu=` (sessionStorage theo bài) và trả lại trong `launcher_reports.nhiem_vu`.

Dữ liệu giả để viết test:

```
launcher_work_items
english | studio:5c1e…  | <child An> | Unit 3 · Bài 2       | Tiếng Anh | 2026-12-12 | null | /tieng-anh/activities/9f0a… | assigned
english | assignment:0b7d… | <child Nguyên> | Bài link Unit 15 | Tiếng Anh | 2026-12-09 | null | /tieng-anh/submit/0b7d… | submitted
launcher_reports
english | attempt:77aa…    | <child An>     | studio:5c1e…     | Unit 3 · Bài 2   | Tiếng Anh | 18 | Đã nộp bài trên app | null | 2026-12-10 19:42+07 | NV-123
english | submission:31c4… | <child Nguyên> | assignment:0b7d… | Bài link Unit 15 | Tiếng Anh |  0 | Đã nộp bài link     | null | 2026-12-08 20:05+07 | null
```

## 2. Gộp tài khoản (SQL `0050`, workflow "Merge child account" của repo English)

Gộp = đổi `english.members.user_id` của em sang `public.profiles.id` (role `child`) của con; bài cũ giữ nguyên (gắn với em, không gắn với tài khoản). Có diễn tập trên gia đình thử, sao lưu + kiểm khôi phục trước, hoàn tác được. English **chỉ đọc** `public.profiles` (qua hàm, dùng các cột `id`, `role`, `family_id`, `display_name`).

- **Tên con trong Launcher phải chứa tên em** (bỏ dấu, không phân biệt hoa thường): hiện "Dang An" ↔ An, "Hanh Nguyen" ↔ Nguyên. Đổi `display_name` của con thì giữ chữ đó, không thì công cụ gộp dừng.
- **Từ 0050, không xóa được tài khoản đăng nhập đang gắn với một thành viên English** (`english.members.user_id … on delete restrict`). Nếu Launcher có tính năng xóa tài khoản con, sẽ gặp lỗi khóa ngoại: đó là chủ ý (xóa sẽ cắt con khỏi bài English).

## 3. Việc của Launcher (English không sửa repo Launcher)

1. **Rewrite `/tieng-anh` + `/tieng-anh/:path*`** tới origin English (như `/gia-su`, `lib/tutor/entry.ts`), biến `ENGLISH_APP_ORIGIN`; không có biến → không rewrite, không cửa vào.
2. **`proxy.ts`**: thêm `tieng-anh` vào danh sách bỏ qua của `matcher` (English tự làm mới phiên).
3. **Header**: `APP_HEADERS` đang có `microphone=()` cho `/:path*` → chặn phần luyện nói của English (cần `microphone=(self)`). Bỏ áp Permissions-Policy cho `/tieng-anh/:path*` (hoặc đặt `microphone=(self)`).
4. **Ô English trên bàn làm việc chỉ hiện khi con đã gộp** (view có dòng của con). Trước khi gộp, con vào `/tieng-anh` bằng tài khoản Launcher sẽ thấy English báo "không có quyền".
5. **Thầy cô** dùng địa chỉ riêng của English, không đăng nhập qua địa chỉ Launcher. Nếu một tài khoản không có `public.profiles` (thầy cô) lỡ đăng nhập trên địa chỉ Launcher, Launcher nên coi là "không phải người nhà" thay vì lỗi.
6. Đọc view mỗi 15′ (H4). Launcher thêm `?nhiem_vu=<mã>` vào `open_url`.

## 4. Thứ tự

PR English `0050` + `0051` gộp, áp → diễn tập (`rehearse`) → sao lưu xanh → PR English `/tieng-anh` + Launcher mục 3.1–3.4 lên production → buổi tối gộp An, rồi Nguyên → Launcher bật H4.
