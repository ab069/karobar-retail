import { expect, test, type Page } from "@playwright/test";
import { accessible, fitsPhone, shot, signIn, signOut } from "./helpers.ts";

async function addItem(page: Page, item: Record<string, string>) {
  await page.getByRole("button", { name: "Add item" }).click();
  const dialog = page.getByRole("dialog");
  for (const [label, value] of Object.entries(item)) await dialog.getByLabel(label, { exact: true }).fill(value);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
}

test.describe.configure({ mode: "serial" });

test("a day in the shop", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("401")) problems.push(m.text()); });

  await page.goto("/");
  await accessible(page);
  await shot(page, "1-sign-in");
  await signIn(page, "owner");

  await test.step("stock the shelves", async () => {
    await page.getByRole("link", { name: "Items" }).click();
    await addItem(page, { "Name": "Tapal Danedar 190g", "Barcode (optional)": "8961014001", "Price": "450", "Cost": "390", "In stock now": "24", "Warn when down to": "6" });
    await addItem(page, { "Name": "Sugar", "Price": "152.50", "Cost": "140", "Sold by": "kg", "In stock now": "50", "Warn when down to": "10" });
    await addItem(page, { "Name": "Surf Excel 500g", "Price": "590", "Cost": "520", "Tax %": "18", "In stock now": "5", "Warn when down to": "6" });
    for (const [name, price] of [["Basmati rice", "380"], ["Dalda cooking oil 1L", "565"], ["Milk pack 1L", "340"], ["Eggs, dozen", "330"], ["Lifebuoy soap", "120"]]) {
      await addItem(page, { "Name": name!, "Price": price!, "In stock now": "40" });
    }
    await expect(page.getByRole("row", { name: /Surf Excel/ })).toContainText("Low");
    await accessible(page);
    await shot(page, "2-items");
  });

  await test.step("open the drawer and sell with the keyboard only", async () => {
    await page.getByRole("link", { name: "Sell" }).click();
    await page.getByLabel("Starting cash").fill("5,000");
    await page.keyboard.press("Enter");
    const search = page.getByRole("searchbox");
    await expect(search).toBeFocused();
    await search.pressSequentially("8961014001");
    await page.keyboard.press("Enter");
    await search.pressSequentially("8961014001");
    await page.keyboard.press("Enter");
    await search.pressSequentially("sugar");
    await page.keyboard.press("Enter");
    await page.getByLabel("Quantity of Sugar").fill("1.250");
    await search.pressSequentially("surf");
    await page.keyboard.press("Enter");
    await page.getByLabel("Discount").fill("20");
    // 900 + 190.625 (rounds to 190.63) + 590 - 20
    await expect(page.locator(".total")).toContainText("Rs 1,660.63");
    await accessible(page);
    await shot(page, "3-sell");

    await page.keyboard.press("F9");
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Cash received").fill("2000");
    await expect(dialog).toContainText("Rs 339.37");
    await accessible(page);
    await shot(page, "4-pay");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: "Payment taken" })).toBeVisible();
    await expect(dialog).toContainText("Give change Rs 339.37");
    await shot(page, "5-receipt");
    await accessible(page);
    await page.keyboard.press("Escape");
    await expect(page.getByText("The bill is empty")).toBeVisible();
    await expect(search).toBeFocused();
  });

  await test.step("take back one packet of tea", async () => {
    await page.getByRole("link", { name: "Sales" }).click();
    await page.getByRole("button", { name: "#1" }).click();
    await page.getByRole("button", { name: "Refund items" }).click();
    await page.getByLabel("Tapal Danedar 190g: Quantity to return").fill("1");
    await page.getByLabel("Reason").fill("Torn packet");
    await accessible(page);
    await page.getByRole("button", { name: /^Refund Rs 444\.6/ }).click();
    await expect(page.getByRole("row", { name: /#2/ })).toContainText("Refund");
  });

  await test.step("check the reports", async () => {
    await page.getByRole("link", { name: "Reports" }).click();
    await expect(page.getByText("Sales: 1. Refunds: 1.")).toBeVisible();
    await accessible(page);
    await shot(page, "6-reports");
  });

  await test.step("hire a cashier", async () => {
    await page.getByRole("link", { name: "Staff" }).click();
    await page.getByRole("button", { name: "Add staff" }).click();
    await page.getByLabel("Name").fill("Bilal");
    await page.getByLabel("Staff code").fill("bilal");
    await page.getByLabel("PIN").fill("246810");
    await accessible(page);
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("button", { name: "Bilal" })).toBeVisible();
  });

  await test.step("close the drawer", async () => {
    await page.getByRole("link", { name: "Drawer" }).click();
    await page.getByRole("button", { name: "Close drawer" }).click();
    await page.getByRole("dialog").getByLabel("Cash counted").fill("6000");
    await page.getByRole("dialog").getByRole("button", { name: "Close drawer" }).click();
    await expect(page.getByText(/less than expected/)).toBeVisible();
    await shot(page, "7-drawer");
  });
  for (const name of ["Activity", "Settings"]) {
    if (await page.getByRole("dialog").isVisible()) await page.keyboard.press("Escape");
    await page.getByRole("link", { name }).click();
    await expect(page.getByRole("heading", { name })).toBeVisible();
    await shot(page, `7-${name.toLowerCase()}`);
    await accessible(page);
  }
  expect(problems).toEqual([]);
});

test("a cashier sees only what a cashier needs", async ({ page }) => {
  await signIn(page, "bilal");
  await expect(page.getByRole("navigation").getByRole("link")).toHaveText(["Sell", "Sales", "Customers", "Drawer"]);
  await page.goto("/#staff");
  await expect(page.getByRole("heading", { name: "Your drawer is closed" })).toBeVisible();
});

test("losing the network mid-sale charges once", async ({ page, context }) => {
  await signIn(page, "bilal");
  await page.getByLabel("Starting cash").fill("0");
  await page.getByRole("button", { name: "Open drawer" }).click();
  await page.getByRole("button", { name: /Lifebuoy/ }).click();
  await page.keyboard.press("F9");
  // The server records the sale, but its answer never arrives.
  await context.route("**/api/sales", async (route) => { await route.fetch(); await route.abort(); }, { times: 1 });
  await page.getByRole("button", { name: "Finish sale" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Can't reach the shop server" })).toBeVisible();
  await page.getByRole("button", { name: "Finish sale" }).click();
  await expect(page.getByRole("heading", { name: "Payment taken" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Sales" }).click();
  await expect(page.getByRole("row")).toHaveCount(2); // the heading and one sale
});

test("changing the bill after a lost answer does not charge twice", async ({ page, context }) => {
  await signIn(page, "bilal");
  await page.getByRole("button", { name: /Milk pack/ }).click();
  await page.keyboard.press("F9");
  await context.route("**/api/sales", async (route) => { await route.fetch(); await route.abort(); }, { times: 1 });
  await page.getByRole("button", { name: "Finish sale" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Can't reach the shop server" })).toBeVisible();
  await page.getByLabel("Card").check();
  await page.getByRole("button", { name: "Finish sale" }).click();
  await expect(page.getByText("already saved on the first try")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText("The bill is empty")).toBeVisible();
  await page.getByRole("link", { name: "Sales" }).click();
  await expect(page.getByRole("row")).toHaveCount(3); // the heading, this sale and the one before
});

test("signs out of every tab, and says so when signing out didn't work", async ({ page, context }) => {
  await signIn(page, "bilal");
  await context.route("**/api/logout", (route) => route.abort(), { times: 1 });
  await signOut(page);
  await expect(page.getByRole("status").filter({ hasText: "Can't reach the shop server" })).toBeVisible();
  // Another tab with the same sign-in closes too, so nobody's work stays readable in it.
  const other = await context.newPage();
  await other.goto("/#sales");
  await expect(other.getByRole("heading", { name: "Sales" })).toBeVisible();
  await signOut(page);
  await expect(page.getByLabel("Staff code")).toBeVisible();
  await expect(other.getByLabel("Staff code")).toBeVisible();
});

test("a barcode scanned into the quantity box keeps the bill", async ({ page }) => {
  await signIn(page, "bilal");
  await page.getByRole("button", { name: /Milk pack/ }).click();
  await page.getByLabel("Quantity of Milk pack 1L").fill("8964000123456");
  await expect(page.getByRole("button", { name: /Take payment/ })).toBeDisabled();
  await page.getByLabel("Quantity of Milk pack 1L").fill("999999");
  await expect(page.getByRole("button", { name: /Take payment/ })).toBeEnabled();
  await page.getByLabel("Quantity of Milk pack 1L").fill("2");
  await expect(page.locator(".total")).toContainText("Rs 680");
});

test("the activity log survives odd names, and can be filtered", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Staff code").fill("constructor");
  await page.getByLabel("PIN").fill("whatever");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await signIn(page, "owner");
  await page.getByRole("link", { name: "Activity" }).click();
  await expect(page.getByRole("row", { name: /constructor/ })).toBeVisible();
  await page.getByLabel("Action").selectOption("Refunded a sale");
  await expect(page.getByRole("row")).toHaveCount(2);
  await accessible(page);
  await page.getByRole("link", { name: "Drawer" }).click();
  await page.getByRole("button", { name: "Close Bilal's drawer" }).click();
  await page.getByLabel("Cash counted").fill("0");
  await page.getByRole("dialog").getByRole("button", { name: "Close drawer" }).click();
  await expect(page.getByRole("heading", { name: "Drawer closed" })).toBeVisible();
  await accessible(page);
  await page.keyboard.press("Escape");
  await signOut(page);
  await signIn(page, "bilal");
  await page.getByLabel("Starting cash").fill("0");
  await page.getByRole("button", { name: "Open drawer" }).click();
  await expect(page.getByRole("searchbox")).toBeVisible();
});

test("works in Urdu, right to left, on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, "bilal");
  await page.getByRole("button", { name: "اردو" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.getByRole("button", { name: /Sugar/ }).click();
  await accessible(page);
  await shot(page, "8-urdu-phone");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.setViewportSize({ width: 1280, height: 800 });
  await shot(page, "9-urdu-desktop");
});

test("sells from a tablet on the shop's network, over plain http", async ({ page }) => {
  await signIn(page, "bilal", "http://shop.lan:4310/");
  expect(await page.evaluate(() => isSecureContext)).toBe(false);
  await page.getByRole("button", { name: /Milk pack/ }).click();
  await page.keyboard.press("F9");
  await page.getByRole("button", { name: "Finish sale" }).click();
  await expect(page.getByRole("heading", { name: "Payment taken" })).toBeVisible();
});

test("fits a phone on every page, in both languages", async ({ page }) => {
  await signIn(page, "owner");
  await fitsPhone(page);
  await page.getByRole("button", { name: "اردو" }).click();
  await fitsPhone(page);
});
