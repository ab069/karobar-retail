import { expect, test } from "@playwright/test";
import { accessible, savePicture, send, shot, signIn, signOut } from "./helpers.ts";

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ browser }) => {
  const page = await browser.newPage();
  await signIn(page, "owner");
  await send(page, "/staff", { code: "bilal", name: "Bilal", role: "cashier", secret: "246810" });
  for (const [name, unit, price, stock, barcode] of [["Milk pack 1L", "pc", 34_000, 40_000, null], ["Sugar", "kg", 15_250, 50_000, null], ["Tapal", "pc", 45_000, 24_000, "8961014001"]]) {
    await send(page, "/items", { name, unit, price, stock, barcode, cost: 0, taxRate: 0, reorderLevel: 0 });
  }
  await signOut(page);
  await signIn(page, "bilal");
  await send(page, "/shift/open", { openingFloat: 0 });
  await page.close();
});

test("sells on account, stops at the limit, and takes the money later", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 }); // a counter tablet
  await signIn(page, "owner");
  await page.getByRole("link", { name: "Customers" }).click();
  await page.getByRole("button", { name: "Add customer" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Imran Traders");
  await page.getByLabel("Phone", { exact: true }).fill("0300 1234567");
  await page.getByLabel("Credit limit").fill("500");
  await accessible(page);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog", { name: "Imran Traders" })).toBeVisible();
  await page.keyboard.press("Escape");
  await signOut(page);

  await signIn(page, "bilal");
  await page.getByRole("button", { name: /Milk pack/ }).click();
  await shot(page, "10-sell-tablet");
  await page.keyboard.press("F9");
  await page.getByLabel("On account").check();
  await page.getByLabel("Whose account").fill("imran");
  await page.getByRole("button", { name: /Imran Traders/ }).click();
  await accessible(page);
  await shot(page, "11-on-account");
  await page.getByRole("button", { name: "Finish sale" }).click();
  await expect(page.getByRole("heading", { name: "Payment taken" })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: /Milk pack/ }).click();
  await page.keyboard.press("F9");
  await page.getByLabel("On account").check();
  await page.getByLabel("Whose account").fill("0300");
  await page.getByRole("button", { name: /Imran Traders/ }).click();
  await expect(page.getByText("Already owes")).toContainText("Rs 340");
  await page.getByRole("button", { name: "Finish sale" }).click();
  await expect(page.getByText("over the customer's credit limit")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Clear bill" }).click();

  await page.getByRole("link", { name: "Customers" }).click();
  await page.getByRole("button", { name: "Imran Traders" }).click();
  await page.getByRole("button", { name: "Take money" }).click();
  await page.getByLabel("Amount").fill("500");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog", { name: "Imran Traders" })).toContainText("Paid ahead");
  await accessible(page);
  await shot(page, "12-khata");
});

test("Escape closes only the inner box, and Enter never picks from an old search", async ({ page }) => {
  await signIn(page, "owner");
  await send(page, "/customers", { id: "0197c000-0000-7000-8000-0000000000a1", name: "Ali Khan", phone: "" });
  await page.getByRole("navigation").getByRole("link", { name: "Sell" }).click();
  if (await page.getByLabel("Starting cash").isVisible()) {
    await page.getByLabel("Starting cash").fill("0");
    await page.getByRole("button", { name: "Open drawer" }).click();
  }
  await page.locator(".goods button").first().click();
  await page.getByRole("button", { name: /Take payment/ }).click();
  await page.getByLabel("On account").check();
  const search = page.getByLabel("Whose account");
  await search.fill("Ali K");
  await expect(page.getByRole("button", { name: "Ali Khan" })).toBeVisible();
  await search.fill("Alina");
  await search.press("Enter");
  await expect(page.getByRole("button", { name: "Change customer" })).toHaveCount(0);
  await page.getByRole("button", { name: "Add Alina as new" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(1);
});

test("imports a spreadsheet, and says which row is wrong", async ({ page }) => {
  await signIn(page, "owner");
  await page.getByRole("link", { name: "Items" }).click();
  await page.getByRole("button", { name: "Import a spreadsheet" }).click();
  const file = (text: string) => ({ name: "items.csv", mimeType: "text/csv", buffer: Buffer.from(text) });
  await page.getByLabel("CSV file").setInputFiles(file("Name,Price\nRooh Afza,cheap"));
  await expect(page.getByText("Row 1: Price: cheap")).toBeVisible();
  await accessible(page);
  await page.getByLabel("CSV file").setInputFiles(file('Name,Price,Barcode,Category,Stock\n"Rooh Afza, 800ml",490,8964001,Drinks,12\nTapal,455,8961014001,Tea,99'));
  await page.getByRole("button", { name: "Import 2 items" }).click();
  await expect(page.getByText("Added 1, updated 1")).toBeVisible();
  await expect(page.getByRole("row", { name: /Rooh Afza/ })).toContainText("12 pc");
});

test("sends stock to a second branch", async ({ page }) => {
  await signIn(page, "owner");
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Add branch" }).click();
  await page.getByRole("dialog").getByLabel("Name").fill("Saddar");
  await accessible(page);
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await page.getByRole("link", { name: "Items" }).click();
  await page.getByRole("button", { name: "Send Sugar to another branch" }).click();
  await page.getByLabel("Quantity to send").fill("10");
  await accessible(page);
  await page.getByRole("dialog").getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("row", { name: /^Sugar/ })).toContainText("40 kg");
  await page.getByRole("link", { name: "Reports" }).click();
  await page.getByLabel("Branch", { exact: true }).selectOption("Saddar");
  await expect(page.getByText("Sales: 0. Refunds: 0.")).toBeVisible();
});

test("prints a receipt on a thermal printer, in Urdu too", async ({ page }) => {
  await signIn(page, "owner");
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByLabel("Receipt printer address").fill("8.8.8.8");
  await page.getByRole("button", { name: "Save" }).first().click();
  await expect(page.getByText("address on your own network")).toBeVisible();
  await page.getByLabel("Receipt printer address").fill("192.168.1.50");
  await page.getByRole("button", { name: "Save" }).first().click();
  await expect(page.getByRole("button", { name: "Print a test" })).toBeVisible();

  const jobs: { picture?: string; openDrawer?: boolean }[] = [];
  await page.route("**/api/print", async (route) => { jobs.push(route.request().postDataJSON()); await route.fulfill({ status: 204 }); });
  await page.getByRole("link", { name: "Sales" }).click();
  for (const language of ["en", "ur"]) {
    await page.getByRole("button", { name: "#1", exact: true }).click();
    await page.getByRole("button", { name: language === "en" ? "Print receipt" : "رسید پرنٹ کریں" }).click();
    await expect.poll(() => jobs.length).toBe(language === "en" ? 1 : 2);
    const bits = Buffer.from(jobs.at(-1)!.picture!, "base64");
    expect(bits.length % 72).toBe(0);
    const ink = bits.reduce((n, b) => n + b.toString(2).replaceAll("0", "").length, 0) / (bits.length * 8);
    expect(ink).toBeGreaterThan(0.02);
    expect(ink).toBeLessThan(0.3);
    await savePicture(page, bits, `13-thermal-${language}`);
    await page.keyboard.press("Escape");
    if (language === "en") await page.getByRole("button", { name: "اردو" }).click();
  }
});
