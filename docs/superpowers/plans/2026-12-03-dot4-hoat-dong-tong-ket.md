# Đợt 4 · "Hoạt động" của một con + "Tổng kết tuần" (PL2 + PL3, D5)

Nguồn: Doc "Audit màn của con và của bố mẹ" (01/12), PL2, PL3; D5 (trang trong app + nút sao chép, không email).

1. `0049_activity_reads.sql`: `eng_activity_of` chỉ đọc (service_role) — bài đã nộp / được xem (eng_student_done) + bài đang làm dở (working_drafts). Test DB.
2. `lib/activity/*` (parse, load, `buildTimeline`) + tab "Hoạt động" của Tiến bộ (`/learners/[id]/activity`, 14 ngày, lùi / tới). Test unit.
3. `lib/weekly/*` (`buildWeekSummary`, `summaryLines`, `weekText`) + trang `/week` (mỗi con một khung, tuần này + 4 tuần trước) + `CopyText`. Test unit + dom.
4. Liên kết: Cả nhà ("Tổng kết tuần →", "Xem hoạt động →"), nhóm Phụ huynh của cột trái. e2e. Docs, reviewer, PR.
