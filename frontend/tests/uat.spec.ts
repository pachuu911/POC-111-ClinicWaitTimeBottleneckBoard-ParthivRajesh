import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// One test per row in docs/UAT_CHECKLIST.md. The IDs match.

const slot = (page: Page, stage: string, day: number, hour: number) => page.locator(`#${stage}-${day}-${hour}`);
const panel = (page: Page) => page.getByRole("complementary");

async function openBoard(page: Page, search = "") {
  await page.goto(`/${search}`);
  await expect(page.getByRole("grid").first()).toBeAttached();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/^At /);
}

test("U01 loads with the right branding and a clean console", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (m) => { if (["error", "warning"].includes(m.type())) problems.push(m.text()); });
  page.on("pageerror", (e) => problems.push(e.message));
  await openBoard(page);
  await expect(page).toHaveTitle("Infocreon Internship — Clinic Wait-Time Bottleneck Board");
  await expect(page.getByRole("grid")).toHaveCount(4);
  await page.getByRole("button", { name: "See why" }).click();
  await expect(panel(page)).toContainText("Likely cause");
  expect(await page.content()).not.toMatch(/real rails/i);
  expect(problems).toEqual([]);
});

const worst = [
  ["Airport Road", "wait over 19 minutes for vitals, Mon to Sat from 09:00 to 13:00", "too few vitals stations open"],
  ["Harbour", "Orthopaedics patients wait over 30 minutes for a doctor, Mon and Wed from 08:00 to 10:00", "the list starts late"],
  ["Old Town", "wait over 20 minutes at checkout, Mon to Thu from 17:00 to 21:00", "too few checkout desks open"],
  ["University", "wait over 19 minutes at registration, Sat from 09:00 to 12:00", "more patients than the stage can take"],
];
for (const [clinic, headline, cause] of worst) {
  test(`U02 ${clinic}: headline, cause and replay`, async ({ page }) => {
    await openBoard(page);
    await page.getByRole("navigation", { name: "Clinic" }).getByRole("button", { name: clinic }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(headline);
    await page.getByRole("button", { name: "See why" }).click();
    await expect(panel(page)).toContainText(`Likely cause: ${cause}`);
    await expect(panel(page)).toContainText("Replayed with nothing changed");
  });
}

test("U03 the panel is hidden until a slot is picked, and matches the slot", async ({ page }) => {
  await openBoard(page);
  await expect(panel(page)).toHaveCount(0);
  await expect(slot(page, "vitals", 2, 11)).toHaveText("30");
  await slot(page, "vitals", 2, 11).click();
  await expect(panel(page).getByRole("heading", { level: 2 })).toHaveText("Vitals, Wed 11:00");
  await expect(panel(page)).toContainText("Half of patients waited over 30 min for vitals. The target is 10.");
  await slot(page, "checkout", 0, 9).click(); // another slot can be picked while it is open
  await expect(panel(page)).toContainText("This slot is within target");
  await panel(page).getByRole("button", { name: "Close panel" }).click();
  await expect(panel(page)).toHaveCount(0);
});

test("U04 every filter changes the board, and Reset restores it", async ({ page }) => {
  await openBoard(page, "?clinic=AIR");
  const cell = slot(page, "vitals", 0, 10);
  await expect(cell).toHaveText("32");
  const before = await page.getByRole("grid", { name: "Vitals waits" }).innerText();
  for (const [label, option] of [["Period", "Last 2 weeks"], ["Department", "Paediatrics"], ["Booking", "Walk-in only"], ["Show", "Slowest 1 in 10"]]) {
    await page.getByLabel(label, { exact: true }).selectOption({ label: option });
    await expect.poll(() => page.getByRole("grid", { name: "Vitals waits" }).innerText()).not.toBe(before);
    await page.getByRole("button", { name: "Reset" }).click();
    await expect(cell).toHaveText("32");
    await expect.poll(() => page.getByRole("grid", { name: "Vitals waits" }).innerText()).toBe(before);
  }
});

test("U05 raising a target clears the slots that now meet it", async ({ page }) => {
  await openBoard(page, "?clinic=AIR");
  await expect(slot(page, "vitals", 0, 9)).toHaveText("16");
  await page.getByRole("button", { name: "Change targets" }).click();
  const box = (await page.getByRole("group", { name: "Targets" }).boundingBox())!;
  const value = (await page.getByRole("group", { name: "Targets" }).locator("output").first().boundingBox())!;
  expect(value.x + value.width).toBeLessThanOrEqual(box.x + box.width);
  await page.getByRole("slider", { name: "Vitals" }).fill("20");
  await expect(slot(page, "vitals", 0, 9)).toHaveText("");
  await expect(slot(page, "vitals", 0, 10)).toHaveText("32");
});

test("U06 a delay hidden by pooling departments is marked and can be isolated", async ({ page }) => {
  await openBoard(page, "?clinic=HAR");
  const cell = slot(page, "doctor", 0, 8);
  await expect(cell).toHaveAccessibleName(/past target in Orthopaedics/);
  await cell.click();
  await expect(panel(page)).toContainText("This average hides a delay");
  await panel(page).getByRole("button", { name: "Show only Orthopaedics" }).click();
  await expect(page.getByLabel("Department")).toHaveValue("Orthopaedics");
  await expect(cell).toHaveText("31");
  await expect(panel(page)).toContainText("Likely cause: the list starts late");
});

test("U07 an empty result explains itself and offers a way out", async ({ page }) => {
  await openBoard(page, "?clinic=HAR&department=Cardiology");
  await page.getByRole("navigation", { name: "Clinic" }).getByRole("button", { name: "Airport Road" }).click();
  await expect(page.getByText("Airport Road has no Cardiology clinic")).toBeVisible();
  await page.getByRole("button", { name: "Show all departments" }).click();
  await expect(page.getByRole("grid")).toHaveCount(4);
});

test("U08 the full list of delays opens any of them", async ({ page }) => {
  await openBoard(page);
  await page.getByRole("button", { name: /^Show all \d+$/ }).click();
  await expect(panel(page).getByRole("listitem")).toHaveCount(35);
  await panel(page).getByRole("button", { name: /Old Town Checkout/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("At Old Town");
  await expect(panel(page).getByRole("heading", { level: 2 })).toHaveText(/^Checkout, /);
});

test("U09 a shared address reopens the same view", async ({ page, context }) => {
  await openBoard(page, "?clinic=UNI");
  await page.getByLabel("Booking", { exact: true }).selectOption({ label: "Walk-in only" });
  await slot(page, "registration", 5, 10).click();
  await expect(panel(page)).toContainText("Half of patients waited");
  const other = await context.newPage();
  await other.goto(page.url());
  await expect(other.getByLabel("Booking", { exact: true })).toHaveValue("walk_in");
  await expect(panel(other).getByRole("heading", { level: 2 })).toHaveText("Registration, Sat 10:00");
});

test("U10 the CSV holds every visit in the slot", async ({ page }) => {
  await openBoard(page, "?clinic=AIR&slot=vitals-0-10");
  const button = panel(page).getByRole("button", { name: /Download all 73 visits/ });
  const [download] = await Promise.all([page.waitForEvent("download"), button.click()]);
  const lines = (await readFile(await download.path(), "utf8")).trim().split("\n");
  expect(download.suggestedFilename()).toBe("synthetic-waits-airport-road-vitals-mon-1000.csv");
  expect(lines).toHaveLength(74);
  expect(lines[0]).toBe("appointment_id,date,department,doctor_id,booking_type,queued_at,started_at,wait_min");
});

test("U11 a failed request shows an error, and Try again recovers", async ({ page }) => {
  await page.route("**/api/meta", (route) => route.fulfill({ status: 502, json: { detail: "The data service is not responding. Check that the API is running." } }));
  await page.goto("/");
  const alert = page.getByRole("alert").filter({ hasText: "The board could not load" });
  await expect(alert).toContainText("The data service is not responding");
  await page.unroute("**/api/meta");
  await alert.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("grid")).toHaveCount(4);
});

test("U12 a loading state shows while data is on its way", async ({ page }) => {
  await page.route("**/api/board**", async (route) => { await new Promise((r) => setTimeout(r, 800)); await route.continue(); });
  await page.goto("/");
  await expect(page.getByText("Loading waits")).toBeAttached();
  await expect(page.getByRole("grid")).toHaveCount(4);
  await expect(page.getByText("Loading waits")).toHaveCount(0);
});

test("U13 About shows the developer signature and data notes", async ({ page }) => {
  await openBoard(page);
  await page.getByRole("button", { name: "About this board" }).click();
  const about = page.getByRole("dialog");
  for (const text of ["Parthiv Rajesh", "POC-111", "@pachuu911", "Batch 7 Interns", "Phase 1, version 1.1.0", "102 were set aside", "12 seen before check-in", "fictional UAE clinic network"]) {
    await expect(about).toContainText(text);
  }
  await page.keyboard.press("Escape");
  await expect(about).toBeHidden();
});

test("U14 the board works from the keyboard", async ({ page }) => {
  await openBoard(page, "?clinic=AIR");
  await slot(page, "vitals", 0, 9).focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  await expect(slot(page, "vitals", 1, 10)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(panel(page).getByRole("heading", { level: 2 })).toHaveText("Vitals, Tue 10:00");
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(slot(page, "vitals", 1, 10)).toBeFocused();
});

for (const [name, width, height] of [["phone", 390, 844], ["tablet", 820, 1180], ["laptop", 1280, 720], ["wide", 1920, 1080]] as const) {
  test(`U15 fits a ${name} screen`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openBoard(page, "?clinic=OLD");
    const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(await sideways()).toBeLessThanOrEqual(0);
    if (name === "phone") {
      await expect(page.getByRole("grid", { name: "Checkout waits" })).toBeVisible(); // opens on the worst stage
      await expect(page.getByRole("grid", { name: "Vitals waits" })).toBeHidden();
      await page.getByRole("group", { name: "Stage shown" }).getByRole("button", { name: "Vitals" }).click();
      await expect(page.getByRole("grid", { name: "Vitals waits" })).toBeVisible();
    }
    await page.getByRole("button", { name: "See why" }).click();
    await expect(panel(page)).toContainText("Likely cause");
    expect(await sideways()).toBeLessThanOrEqual(0);
  });
}

test("U16 automated accessibility scan finds no WCAG A or AA failures", async ({ page }) => {
  const scan = async () => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze())
    .violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).slice(0, 3).join(" | ")}`);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openBoard(page, "?clinic=OLD");
  expect(await scan()).toEqual([]);
  await page.getByRole("button", { name: "See why" }).click();
  await expect(panel(page)).toContainText("Likely cause");
  expect(await scan()).toEqual([]);
  await page.getByRole("button", { name: "About this board" }).click();
  expect(await scan()).toEqual([]);
});

test("U17 shows the catalog KPI: median and 90th-percentile check-in to consultation", async ({ page }) => {
  await openBoard(page, "?clinic=AIR");
  await expect(page.getByText("SYNTHETIC DATA")).toBeVisible();
  await expect(page.getByText(/median 27 min, 90th percentile 55 min/)).toBeVisible();
  await expect(page.getByText(/102 records excluded across all clinics, 12 for a negative wait/)).toBeVisible();
  await page.getByRole("button", { name: "Check-in to doctor" }).click();
  await expect(page.getByRole("grid")).toHaveCount(1);
  await expect(page.getByRole("img", { name: /Visits by wait/ })).toBeVisible();
  await slot(page, "arrival", 0, 10).click();
  await expect(panel(page)).toContainText("Waiting for vitals adds 26 min here");
  await page.getByLabel("Department", { exact: true }).selectOption({ label: "Paediatrics" });
  await expect(page.getByText(/median 27 min, 90th percentile 55 min/)).toHaveCount(0);
  const scan = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(scan.violations.map((v) => v.id)).toEqual([]);
});
