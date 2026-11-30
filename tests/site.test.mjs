// Browser tests for the portfolio. Run: npm test   (screenshots land in test-results/)
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { serve } from "../scripts/serve.mjs";

const VIEWPORTS = { phone: { width: 375, height: 812 }, tablet: { width: 768, height: 1024 }, desktop: { width: 1440, height: 900 } };
let server, browser, base;

before(async () => {
  server = await serve(0);
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
  await mkdir("test-results", { recursive: true });
});
after(async () => { await browser?.close(); server?.close(); });

async function open(viewport, opts = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, ...opts });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("requestfailed", (r) => { if (!r.url().includes("fonts.g")) errors.push(`failed: ${r.url()}`); });
  await page.goto(base, { waitUntil: "networkidle" });
  return { page, errors, close: () => context.close() };
}

async function loadAllImages(page) {
  // Scroll through so lazy images load, then wait for every <img> to finish.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) { scrollTo({ top: y, behavior: "instant" }); await new Promise((r) => setTimeout(r, 60)); }
    await Promise.all([...document.images].map((i) => i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; })));
    scrollTo({ top: 0, behavior: "instant" });
  });
  await page.waitForTimeout(900);
}

for (const [name, viewport] of Object.entries(VIEWPORTS)) {
  test(`${name}: renders with no errors, no sideways scroll, every image loaded and never upscaled`, async () => {
    const { page, errors, close } = await open(viewport);
    await loadAllImages(page);
    const report = await page.evaluate(async () => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      // naturalWidth is scaled by the srcset density, so measure the file's real pixel width instead.
      images: await Promise.all([...document.querySelectorAll("main img")].map(async (i) => {
        const file = new Image();
        file.src = i.currentSrc;
        await file.decode().catch(() => {});
        return { src: i.currentSrc.split("/").pop(), natural: file.naturalWidth, shown: Math.round(i.getBoundingClientRect().width), alt: i.alt };
      })),
    }));
    assert.deepEqual(errors, []);
    assert.ok(report.overflow <= 0, `page scrolls sideways by ${report.overflow}px`);
    const photos = report.images.filter((i) => !i.src.includes("-thumb"));
    assert.equal(photos.length, 12);
    for (const img of report.images) {
      assert.ok(img.natural > 0, `${img.src} did not load`);
      assert.ok(img.shown <= img.natural + 1, `${img.src} upscaled: shown ${img.shown}px from ${img.natural}px`);
    }
    for (const img of photos) assert.ok(img.alt.length > 20, `${img.src} needs descriptive alt text`);
    await page.screenshot({ path: `test-results/${name}-hero.png` });
    await page.screenshot({ path: `test-results/${name}-full.png`, fullPage: true });
    await close();
  });
}

test("rack: 12 frame links plus the 8-ball; Break scatters it and lands on chapter 01", async () => {
  const { page, close } = await open(VIEWPORTS.desktop);
  assert.equal(await page.locator(".rack a").count(), 12);
  assert.equal(await page.locator(".rack .eight").count(), 1);
  await page.getByRole("button", { name: /break/i }).click();
  await page.waitForTimeout(1600);
  assert.ok(await page.locator(".rack").evaluate((r) => r.classList.contains("is-broken")));
  const picsTop = await page.locator("#pics").evaluate((s) => Math.round(s.getBoundingClientRect().top));
  assert.ok(Math.abs(picsTop) < 80, `Break should scroll to chapter 01, top was ${picsTop}`);
  await close();
});

test("rack: stays racked through the Break scroll, re-racks at the top, and hidden balls leave the tab order", async () => {
  const { page, close } = await open(VIEWPORTS.phone);
  await page.getByRole("button", { name: /break/i }).click();
  // Sample during the smooth scroll: once broken it must stay broken.
  const states = [];
  for (let i = 0; i < 12; i++) { states.push(await page.locator(".rack").evaluate((r) => r.classList.contains("is-broken"))); await page.waitForTimeout(100); }
  assert.ok(states.every(Boolean), `rack re-racked mid-scroll: ${states}`);
  await page.waitForTimeout(800);
  assert.equal(await page.locator(".rack a").first().evaluate((a) => getComputedStyle(a).visibility), "hidden");
  assert.match(await page.locator("[data-break]").textContent(), /Re-rack/);
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForTimeout(1100);
  assert.equal(await page.locator(".rack").evaluate((r) => r.classList.contains("is-broken")), false);
  assert.equal(await page.locator(".rack a").first().evaluate((a) => getComputedStyle(a).visibility), "visible");
  await close();
});

test("desktop shows every caption beside its photo, with no 8-ball buttons", async () => {
  const { page, close } = await open(VIEWPORTS.desktop);
  assert.equal(await page.locator("#c11").isVisible(), true);
  assert.equal(await page.locator(".ask").first().isVisible(), false);
  await close();
});

test("anchor links land below the sticky bar, not under it", async () => {
  const { page, close } = await open({ width: 320, height: 640 });
  await page.locator('.bar nav a[href="#pics"]').click();
  await page.waitForTimeout(900);
  const [bar, label] = await page.evaluate(() => [document.querySelector(".bar").getBoundingClientRect().bottom, document.querySelector("#pics .chapter-head .meta").getBoundingClientRect().top]);
  assert.ok(label >= bar, `chapter label at ${label}px is under the ${bar}px bar`);
  await close();
});

test("HUD counter follows the frame in view", async () => {
  const { page, close } = await open(VIEWPORTS.phone);
  await page.locator("#f04").scrollIntoViewIfNeeded();
  await page.evaluate(() => document.getElementById("f04").scrollIntoView({ block: "center" }));
  await page.waitForTimeout(400);
  assert.equal(await page.locator(".hud-frame").textContent(), "04/12 · Roll Bounce · 2.19.19");
  await close();
});

test("8-ball reveals and hides the caption, by click and by keyboard", async () => {
  const { page, close } = await open(VIEWPORTS.phone);
  const caption = page.locator("#c11");
  const ask = page.locator('[aria-controls="c11"]');
  assert.equal(await caption.isVisible(), false);
  await ask.click();
  assert.equal(await caption.isVisible(), true);
  assert.equal(await ask.getAttribute("aria-expanded"), "true");
  assert.match(await caption.textContent(), /Abdoulaye and Kandice/);
  // The answer sits over the photo, inside its bounds.
  const [shot, cap] = await Promise.all([page.locator("#f11 .shot").boundingBox(), caption.boundingBox()]);
  assert.ok(cap.y >= shot.y && cap.y + cap.height <= shot.y + shot.height + 1, "caption should overlay the photo");
  await page.locator("#f11").screenshot({ path: "test-results/caption-open.png" });
  await ask.focus();
  await page.keyboard.press("Enter");
  assert.equal(await caption.isVisible(), false);
  await close();
});

test("lightbox never upscales, steps with arrow keys, closes with Escape and returns focus to the photo in view", async () => {
  // A landscape frame on a wide screen: the case where a stretch-to-fit viewer would upscale.
  const { page, close } = await open({ width: 1600, height: 1000 });
  await page.locator("#f04 .photo").click();
  const dialog = page.locator("dialog.lightbox");
  assert.equal(await dialog.isVisible(), true);
  assert.match(await page.locator(".lb-cap").textContent(), /^04\/12/);
  await page.waitForFunction(() => document.querySelector(".lb-img").complete);
  const shown = await page.locator(".lb-img").evaluate((i) => [i.getBoundingClientRect().width, i.naturalWidth]);
  assert.ok(shown[0] <= shown[1] + 1, `lightbox upscaled ${shown[1]}px to ${shown[0]}px`);
  await page.screenshot({ path: "test-results/lightbox.png" });
  await page.keyboard.press("ArrowRight");
  assert.match(await page.locator(".lb-cap").textContent(), /^05\/12/);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  assert.match(await page.locator(".lb-cap").textContent(), /^03\/12/);
  await page.keyboard.press("Escape");
  assert.equal(await dialog.isVisible(), false);
  await page.waitForFunction(() => document.activeElement === document.querySelector("#f03 .photo"), null, { timeout: 2000 });
  await close();
});

test("Instagram DM is one tap away from anywhere on the page", async () => {
  const { page, close } = await open(VIEWPORTS.phone);
  for (const y of [0, 0.5, 1]) {
    await page.evaluate((f) => scrollTo({ top: document.body.scrollHeight * f, behavior: "instant" }), y);
    const dm = page.locator(".hud-dm");
    assert.equal(await dm.isVisible(), true);
    assert.equal(await dm.getAttribute("href"), "https://ig.me/m/8ball_visuals");
  }
  await close();
});

test("reduced motion: no reveal hiding, rack stays put", async () => {
  const { page, close } = await open(VIEWPORTS.desktop, { reducedMotion: "reduce" });
  await page.evaluate(() => document.getElementById("f07").scrollIntoView());
  await page.waitForTimeout(300);
  const opacity = await page.locator("#f07 .shot").evaluate((el) => getComputedStyle(el).opacity);
  assert.equal(opacity, "1");
  assert.equal(await page.locator(".rack").evaluate((r) => r.classList.contains("is-broken")), false);
  await close();
});

test("works without JavaScript: all photos and captions are in the HTML", async () => {
  const { page, close } = await open(VIEWPORTS.phone, { javaScriptEnabled: false });
  assert.equal(await page.locator("main .photo img").count(), 12);
  assert.equal(await page.locator("#c11").isVisible(), true);
  assert.equal(await page.locator(".ask").first().isVisible(), false, "8-ball buttons do nothing without JS, so they must not show");
  await page.locator("#f04 .photo").click();
  assert.match(page.url(), /assets\/img\/roll-bounce-full\.jpg$/, "photo link should open the full-size image");
  await close();
});
