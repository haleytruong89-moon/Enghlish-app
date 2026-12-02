# Đợt 3 · Mục tiêu tuần người lớn đặt sẵn, áp ngay (CL1, D2 → PRD D40)

Nguồn: Doc "Audit màn của con và của bố mẹ" (01/12), CL1; phụ huynh chọn D2 01/12 ("người lớn đặt sẵn, áp ngay"; An 3, Nguyên 3). Có SQL.

1. `0048_goal_set_now.sql`: `weekly_goals` thêm `kind 'set'`, `by_role 'parent'` (nới CHECK); `eng_set_goal` (service_role; thầy/cô hoặc phụ huynh; áp từ thứ Hai tuần này; trả lời đề xuất đang chờ; idempotent); `eng_week_facts_of` tính `set`. Test DB.
2. TS: `lib/student/goal.ts` (`set` là quyết định; `upcomingGoal` theo nguồn của tuần sau), `weekShape`, quyền `goals:set`, `handleSetGoal`, route `POST /api/learners/[id]/goals`. Test unit.
3. UI: `GoalBox` "Đặt mục tiêu tuần" cho thầy/cô + phụ huynh; thẻ Cả nhà "Đặt mục tiêu tuần →". Test dom + e2e.
4. Docs: PRD D40, DOMAIN 0.12, DESIGN §19.45, UX guide, PROGRESS (việc phụ huynh: áp 0048, đặt An 3 / Nguyên 3). Reviewer, PR.
