# Đợt 2 · Trang chủ bố mẹ "Cả nhà" (PL1 + PQ1 + PQ2)

Nguồn: Doc "Audit màn của con và của bố mẹ" (01/12), quyết định D1 (hai con cạnh nhau). Không SQL, không AI.

1. `lib/family/card.ts` (thuần) + test: tuần / 7 ngày / kết quả 4 tuần / chờ ai. Không đọc được = null.
2. `lib/family/load.ts`: dùng lại loader sẵn có; đọc mới chỉ "lần con tự nộp" (attempts in_app/pasted, submissions của con).
3. `/` của phụ huynh không có `?learner` → `FamilyView`; chip + link "Cả nhà"; "← Cả nhà" trên Hôm nay của con.
4. PQ1: nút chấm của phụ huynh không đỏ, ẩn "Bắt đầu với …", hộp của phụ huynh lên đầu. PQ2: mục gập giải thích chữ ở Tiến bộ.
5. Test unit / dom / e2e (roles, tutorWork, shell), docs, reviewer, PR.
