import { expect, test } from "@playwright/test";
import { childTourCopy, studentDeskCopy } from "@/lib/copy/vi";
import { loginAs } from "./helpers";

// Đợt 5 (audit 01/12, CQ5 + CQ6): the child's four main tabs, the switch of a two-page tab, and the first-time guide.
test("An: four main tabs, Bài của mình holds Đã xem + Đã làm, and the guide walks the tabs without numbers", async ({ page }) => {
  await loginAs(page, "studentAn");
  const nav = page.getByTestId("student-nav");
  await expect(nav.getByTestId("nav-today")).toHaveAttribute("aria-current", "page");
  await expect(nav.getByTestId("nav-mine")).toContainText(studentDeskCopy.groups.mine);
  await expect(nav.getByTestId("nav-seen")).toHaveCount(0); // no longer a main tab
  await nav.getByTestId("nav-mine").click();
  await expect(page).toHaveURL(/\/(seen|done)$/);
  const sub = page.getByTestId("student-subnav");
  await sub.getByTestId("nav-done").click();
  await expect(page).toHaveURL(/\/done$/);
  await expect(nav.getByTestId("nav-mine")).toHaveAttribute("aria-current", "page");
  await sub.getByTestId("nav-seen").click();
  await expect(page).toHaveURL(/\/seen$/);
  // the guide: opened by its button (it never opens by itself under automation)
  await page.getByTestId("child-tour-open").click();
  await expect(page.getByTestId("tour-step-welcome")).toContainText(childTourCopy.steps.welcome.title);
  await expect(page.getByTestId("tour-step-welcome")).not.toContainText(/\d/);
  for (let i = 0; i < 10 && (await page.getByTestId("tour-next").count()) > 0; i += 1) await page.getByTestId("tour-next").click();
  await expect(page.getByTestId("tour-step-end")).toBeVisible();
  await page.getByTestId("tour-done").click();
  await expect(page.getByTestId("tour")).toHaveCount(0);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("the guide's card sits above the bottom bar, never on the tab it points at", async ({ page }) => {
    await loginAs(page, "studentAn");
    await page.getByTestId("child-tour-open").click();
    await page.getByTestId("tour-next").click(); // → Hôm nay
    await expect(page.getByTestId("tour-step-today")).toBeVisible();
    const card = await page.getByTestId("tour-step-today").boundingBox();
    const tab = await page.getByTestId("nav-today").boundingBox();
    expect(card && tab && card.y + card.height <= tab.y).toBe(true);
  });
});
