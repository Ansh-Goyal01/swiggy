import { test, expect, type Page } from "@playwright/test";
import { scenarios } from "../lib/batch/simulator";
async function start(page: Page) {
  await page.goto("/");
  await page
    .getByLabel("Demo passcode")
    .fill(process.env.TEST_PASSCODE ?? "batch-test");
  await page.getByRole("button", { name: "Start the evening" }).click();
  await expect(page.getByText("11 of 20 joined", { exact: true })).toBeVisible({
    timeout: 15000,
  });
}
for (const [i, scenario] of scenarios.entries()) {
  test(scenario, async ({ page }) => {
    await page.setViewportSize(
      i === 1
        ? { width: 390, height: 844 }
        : i === 2
          ? { width: 768, height: 920 }
          : { width: 1440, height: 900 },
    );
    const click = async (name: string) =>
      page.getByRole("button", { name, exact: false }).first().click();
    await start(page);
    if (i !== 0) {
      if (i === 1) await click("Demo");
      await page.getByRole("tab", { name: "Scenarios" }).first().click();
      await click(scenario);
    }
    await click("Compare dinner");
    await expect(page.getByText("Save ₹30 tonight")).toBeVisible();
    await click("Join the Batch");
    await click("Reserve with UPI");
    await click("Approve hold");
    await expect(page.getByText("You’re in. #12 of 20")).toBeVisible();
    await click("Skip to 7:00 pm");
    if (i === 1) {
      await expect(
        page.getByText("Nothing charged. Your ₹119 is released."),
      ).toBeVisible();
      await click("Order now at");
      await expect(page.getByText("Order preview")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByText("Order preview")).toBeHidden();
      return;
    }
    await expect(
      page.getByText((i === 2 ? "21" : "20") + " people joined.", {
        exact: false,
      }),
    ).toBeVisible();
    await click("Skip to 8:30 pm");
    await expect(page.locator(".qr svg")).toBeVisible();
    await click("Switch to Captain");
    await click("Scan pickup code");
    await click("Simulate scan");
    await expect(page.locator(".you")).toContainText("Collected");
    await click("View summary");
    await expect(page.getByText("Drop contribution")).toBeVisible();
    await expect(page.locator(".bill")).toContainText(
      i === 2 ? "₹120" : "₹100",
    );
  });
}
test("protects gated data and the MCP endpoint", async ({ request }) => {
  expect(
    (
      await request.post("/api/batch", { headers: { "x-batch-demo": "1" } })
    ).status(),
  ).toBe(401);
  expect((await request.post("/api/mcp")).status()).toBe(401);
  expect((await request.get("/gate")).headers()["x-robots-tag"]).toContain(
    "noindex",
  );
});
test("phone switches to Captain and completes a simulated handover", async ({
  page,
}) => {
  await page.setViewportSize({ width: 430, height: 932 });
  await start(page);
  const action = async (name: string) =>
    page
      .getByRole("button", { name: new RegExp(name) })
      .first()
      .click();
  await action("Rajma Chawal");
  await expect(page.getByText("Save ₹20 tonight")).toBeVisible();
  await action("View bill");
  await expect(page.locator(".bill")).toContainText("₹139");
  await action("Back$");
  await action("Join the Batch");
  await action("Reserve with UPI");
  await action("Approve hold");
  await action("Skip to 7");
  await action("Skip to 8");
  await action("Switch to Captain");
  await action("Scan pickup code");
  await action("Simulate scan");
  await action("View summary");
  await expect(page.locator(".bill")).toContainText("20 of 20");
});
test("Replay blocks order requests, including direct calls", async ({
  page,
}) => {
  await start(page);
  for (const live of [true, false]) {
    const r = await page.request.post("/api/swiggy/place_food_order", {
      headers: { "x-batch-demo": "1" },
      data: { live, code: "PLACE", total: 149, method: "cash" },
    });
    expect(r.status()).toBe(403);
  }
});
test("returning to the welcome screen preserves gate access", async ({
  page,
}) => {
  await start(page);
  await page.locator(".railLinks a").first().click();
  await page.getByRole("button", { name: "Start the evening" }).click();
  await expect(page.getByText("11 of 20 joined", { exact: true })).toBeVisible({
    timeout: 10000,
  });
});
