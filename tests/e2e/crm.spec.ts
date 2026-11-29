import { expect, test } from "@playwright/test";

test("admin creates a lead, moves it between stages, and keeps the theme", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("admin@zycrm.local");
  await page.getByLabel("Password").fill("Admin123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/home$/);

  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(15, 20, 27)");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  const email = `e2e-${Date.now()}@example.test`;
  await page.goto("/contacts");
  await page.locator('input[name="firstName"]').fill("E2E");
  await page.locator('input[name="lastName"]').fill("Lead");
  await page.locator('input[name="email"]').first().fill(email);
  await page.locator('form:has(input[name="firstName"])').getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("link", { name: "E2E Lead" })).toBeVisible();

  await page.goto("/leads");
  const contactId = await page.locator('select[name="contactId"] option').evaluateAll((options, targetEmail) =>
    options.find((option) => option.textContent?.includes(targetEmail))?.getAttribute("value") || "",
    email,
  );
  expect(contactId).not.toBe("");
  await page.locator('select[name="contactId"]').selectOption(contactId);
  await page.locator('form:has(select[name="contactId"])').getByRole("button", { name: "Create", exact: true }).click();

  const card = page.getByTestId("board-column-New").locator('[data-testid^="board-card-"]').first();
  await expect(card).toBeVisible();
  const testId = await card.getAttribute("data-testid");
  expect(testId).toBeTruthy();
  await card.dragTo(page.getByTestId("board-column-Attempting"));
  await expect(page.getByTestId("board-column-Attempting").getByTestId(testId!)).toBeVisible();

  await page.goto("/notifications");
  await expect(page.getByRole("heading", { name: "Notifications" })).toBeVisible();
});
