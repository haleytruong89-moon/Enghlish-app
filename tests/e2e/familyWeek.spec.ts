import { expect, test } from "@playwright/test";
import { activityCopy, offAppCopy, weeklySummaryCopy } from "@/lib/copy/vi";
import { LEARNER_IDS, loginAs } from "./helpers";

// Đợt 4 (audit 01/12, PL2 + PL3): "Hoạt động" of one child (a tab of Tiến bộ) and "Tổng kết tuần" with a copy button. Adults only.
test.describe("activity and week summary", () => {
  test("the parent opens Tổng kết tuần from Cả nhà: one block per child and a copy button; Hoạt động from a card", async ({ page }) => {
    await loginAs(page, "parent");
    await page.getByTestId("family-week-link").click();
    await expect(page.getByRole("heading", { level: 1, name: weeklySummaryCopy.title })).toBeVisible();
    await expect(page.getByTestId(`week-block-${LEARNER_IDS.an}`)).toBeVisible();
    await expect(page.getByTestId(`week-block-${LEARNER_IDS.nguyen}`)).toBeVisible();
    // each child copies only their own part; "Sao chép cả nhà" for the family group
    await expect(page.getByTestId(`week-${LEARNER_IDS.an}-copy`)).toBeVisible();
    await expect(page.getByTestId(`week-${LEARNER_IDS.nguyen}-copy`)).toBeVisible();
    await expect(page.getByTestId("week-all-copy")).toBeVisible();
    await page.getByTestId("week-older").click();
    await expect(page).toHaveURL(/\/week\?w=\d{4}-\d{2}-\d{2}$/);
    await page.goto("/");
    await page.getByTestId(`family-activity-${LEARNER_IDS.nguyen}`).click();
    await expect(page.getByRole("heading", { level: 1, name: activityCopy.title("Nguyên (thử)") })).toBeVisible();
    await expect(page.getByTestId("activity-totals")).toBeVisible();
    await expect(page.getByTestId("activity-unavailable")).toHaveCount(0); // 0049 is applied in CI
  });
  test("a student gets 404 for both pages; a bad week is 404", async ({ page }) => {
    await loginAs(page, "studentAn");
    expect((await page.goto("/week"))?.status()).toBe(404);
    expect((await page.goto(`/learners/${LEARNER_IDS.an}/activity`))?.status()).toBe(404);
    await page.context().clearCookies();
    await loginAs(page, "parent");
    expect((await page.goto("/week?w=2026-02-30"))?.status()).toBe(404);
    expect((await page.goto(`/learners/${LEARNER_IDS.an}/activity?to=nope`))?.status()).toBe(404);
  });
  test("PL4: Tiến bộ › Tổng quan has the three periods and the paper / link / reading part", async ({ page }) => {
    await loginAs(page, "parent");
    await page.goto(`/learners/${LEARNER_IDS.nguyen}/progress`);
    await expect(page.getByTestId("range-4w")).toHaveAttribute("aria-current", "page");
    await expect(page.getByTestId("overview-offapp")).toBeVisible();
    await page.getByTestId("range-year").click();
    await expect(page).toHaveURL(/range=year$/);
    await expect(page.getByTestId("results-overview")).toHaveAttribute("data-range", "year");
    await expect(page.getByTestId("overview-offapp")).toBeVisible();
  });
  test("PL4: Nguyên's tutor sees the same part (12 weeks)", async ({ page }) => {
    await loginAs(page, "tutorNguyen");
    await page.goto(`/learners/${LEARNER_IDS.nguyen}/progress?range=12w`);
    await expect(page.getByTestId("results-overview")).toHaveAttribute("data-range", "12w");
    await expect(page.getByTestId("overview-offapp")).toBeVisible();
    await expect(page.getByTestId("overview-offapp")).not.toContainText(offAppCopy.unavailable);
  });
});

