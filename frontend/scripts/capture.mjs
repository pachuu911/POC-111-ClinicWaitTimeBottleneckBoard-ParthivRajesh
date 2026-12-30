/**
 * Retakes the screenshots in docs/screenshots and records docs/demo/demo.mp4.
 * Start the API and the web app first, then run: npm run capture
 * The video needs ffmpeg on your PATH. The screenshots do not.
 */
import { execFileSync } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = "../docs/screenshots", DEMO = "../docs/demo";
await mkdir(SHOTS, { recursive: true });
await mkdir(DEMO, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", args: ["--no-proxy-server"] });
const DESKTOP = { width: 1440, height: 900 }, PHONE = { width: 390, height: 844 };

async function ready(page, search = "") {
  await page.goto(`${BASE}/${search}`);
  await page.getByRole("heading", { level: 1 }).filter({ hasText: /^At / }).waitFor();
  await page.waitForTimeout(900);
}
async function shot(name, search, viewport = DESKTOP, act) {
  const page = await browser.newPage({ viewport });
  if (act?.before) await act.before(page);
  if (act?.before) await page.goto(`${BASE}/${search}`); else await ready(page, search);
  if (act?.after) await act.after(page);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
  await page.close();
  console.log(name);
}
const about = (page) => page.getByRole("button", { name: "About this board" }).click();
await shot("01-full-screen-board", "?clinic=AIR");
await shot("02-slide-over-panel", "?clinic=AIR&slot=vitals-0-10");
await shot("03-panel-evidence", "?clinic=AIR&slot=vitals-0-10", DESKTOP,
  { after: (p) => p.getByRole("complementary").evaluate((e) => e.scrollTo(0, 760)) });
await shot("04-developer-signature", "?clinic=AIR", DESKTOP, { after: about });
await shot("05-delay-hidden-by-average", "?clinic=HAR&slot=doctor-0-8");
await shot("06-department-isolated", "?clinic=HAR&department=Orthopaedics&slot=doctor-0-8");
await shot("07-slowest-1-in-10", "?clinic=UNI&measure=p90");
await shot("08-empty-state", "?clinic=AIR&department=Cardiology");
await shot("09-error-state", "", DESKTOP, {
  before: (p) => p.route("**/api/meta", (r) => r.fulfill({ status: 502, json: { detail: "The data service is not responding. Check that the API is running." } })),
});
await shot("10-phone-board", "?clinic=OLD", PHONE);
await shot("11-phone-panel", "?clinic=OLD&slot=checkout-0-19", PHONE);
await shot("13-check-in-to-doctor", "?clinic=AIR&board=arrival");
await shot("14-check-in-to-doctor-panel", "?clinic=AIR&slot=arrival-0-10");
await shot("12-tablet", "?clinic=OLD", { width: 820, height: 1180 });

// The demo: a caption bar and a visible pointer are added to the recording only.
const context = await browser.newContext({ viewport: DESKTOP });
await context.addInitScript(() => {
  window.addEventListener("DOMContentLoaded", () => {
    const bar = Object.assign(document.createElement("div"), { id: "demo-caption" });
    bar.style.cssText = "position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:2147483647;background:#f4f6ef;color:#1d0f08;padding:12px 20px;font-size:20px;font-weight:600;pointer-events:none;width:max-content;max-width:1100px;text-align:center;display:none";
    const dot = document.createElement("div");
    dot.style.cssText = "position:fixed;z-index:2147483647;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;border:3px solid #f4f6ef;background:#1d0f0866;pointer-events:none;left:-50px;top:-50px";
    document.documentElement.append(bar, dot);
    window.addEventListener("pointermove", (e) => { dot.style.left = `${e.clientX}px`; dot.style.top = `${e.clientY}px`; }, true);
  });
});
const page = await context.newPage();
const say = async (text, hold = 3200) => {
  await page.evaluate((t) => { const b = document.getElementById("demo-caption"); b.textContent = t; b.style.display = "block"; }, text);
  await page.waitForTimeout(hold);
  await page.evaluate(() => { document.getElementById("demo-caption").style.display = "none"; });
};
const click = async (target) => {
  const box = await target.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 28 });
  await page.waitForTimeout(350);
  await target.click();
  await page.waitForTimeout(700);
};
const panel = page.getByRole("complementary");
const clinic = (name) => page.getByRole("navigation", { name: "Clinic" }).getByRole("button", { name });
await ready(page);
const FRAMES = "test-results/frames";
await rm(FRAMES, { recursive: true, force: true });
await mkdir(FRAMES, { recursive: true });
const frames = [], writes = [];
const cdp = await context.newCDPSession(page);
cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
  const file = `${String(frames.length).padStart(5, "0")}.jpg`;
  frames.push({ file, at: metadata.timestamp });
  writes.push(writeFile(`${FRAMES}/${file}`, Buffer.from(data, "base64")));
  cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
});
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: DESKTOP.width, maxHeight: DESKTOP.height });
await say("Four stages of a clinic visit, each shown as a week. Warm slots are past their waiting target.", 4200);
await say("At Airport Road, half of patients wait over 19 minutes for vitals.");
await click(page.getByRole("button", { name: "Check-in to doctor" }));
await say("The main measure: median and 90th-percentile wait from check-in to consultation, by hour.", 4200);
await click(page.getByRole("button", { name: "By stage" }));
await click(page.getByRole("button", { name: "See why" }));
await say("The panel names the likely cause and the evidence for it.", 3800);
await say("It also replays the same patients with a second station open: 19 minutes becomes 2.", 4200);
await panel.evaluate((e) => e.scrollTo({ top: 640, behavior: "smooth" }));
await say("The spread of waits, whether it happens every week, and the visits behind it.", 3800);
await click(panel.getByRole("button", { name: "Close panel" }));
await click(clinic("Harbour"));
await say("Harbour looks calm, but small markers show a delay hidden by averaging departments.", 3800);
await click(page.locator("#doctor-0-8"));
await click(panel.getByRole("button", { name: "Show only Orthopaedics" }));
await say("Orthopaedics starts late on Monday and Wednesday, and the whole list waits.", 4000);
await click(panel.getByRole("button", { name: "Close panel" }));
await click(page.getByRole("button", { name: "Reset" }));
await click(clinic("University"));
await page.getByLabel("Show", { exact: true }).selectOption({ label: "Slowest 1 in 10" });
await say("Filters change every number together. This view shows the slowest 1 in 10 patients.", 3600);
await click(page.getByRole("button", { name: "Change targets" }));
await page.getByRole("slider", { name: "Doctor", exact: true }).fill("30");
await say("Targets are yours to set. The board recolours as they change.", 3400);
await page.keyboard.press("Escape");
await click(page.getByRole("button", { name: "About this board" }));
await page.evaluate(() => document.querySelector("dialog[open]").append(document.getElementById("demo-caption")));
await say("All data is synthetic. Developed by Parthiv Rajesh, POC-111.", 3600);
await cdp.send("Page.stopScreencast");
const end = Date.now() / 1000;
await Promise.all(writes);
// The browser only sends a frame when something changes, so each one is held until the next.
const list = frames.map((f, i) => `file '${f.file}'\nduration ${((frames[i + 1]?.at ?? end) - f.at).toFixed(3)}`).join("\n");
await writeFile(`${FRAMES}/list.txt`, `${list}\nfile '${frames.at(-1).file}'\n`);
execFileSync("ffmpeg", ["-y", "-v", "error", "-f", "concat", "-i", `${FRAMES}/list.txt`, "-vf", "fps=30,format=yuv420p",
  "-c:v", "libx264", "-crf", "20", "-preset", "slow", "-movflags", "+faststart", `${DEMO}/demo.mp4`], { stdio: "inherit" });
console.log("demo.mp4");
await browser.close();
