// usage: node layout/shots.mjs pre|post outdir
import fs from "node:fs";
import { chromium } from "playwright";
const [phase, out] = process.argv.slice(2);
const base = "http://localhost:3100";
fs.mkdirSync(out, { recursive: true });
const ck = (f) => { const [name, value] = fs.readFileSync(f, "utf8").trim().split("="); return [{ name, value, url: base }]; };
const angus = ck("layout/cookie.txt"), fresh = ck("layout/cookie-new.txt");
const pages = phase === "pre"
  ? [["home-in", "/", angus], ["home-new", "/", fresh, "search"], ["home-out", "/", null], ["login", "/login", null], ["rules", "/rules", angus], ["board-pre", "/leaderboard", angus]]
  : [["day-in", "/day/2026-08-15", angus], ["day-out", "/day/2026-08-15", null], ["board", "/leaderboard", angus], ["board-day", "/leaderboard?date=2026-08-15", angus], ["no-games", "/", angus]];
const browser = await chromium.launch();
for (const [tag, vp] of [["phone", { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }], ["desk", { width: 1440, height: 900, deviceScaleFactor: 1 }]]) {
  for (const [name, path, cookies, extra] of pages) {
    const { width, height, ...rest } = vp;
    const ctx = await browser.newContext({ viewport: { width, height }, ...rest });
    if (cookies) await ctx.addCookies(cookies);
    const page = await ctx.newPage();
    await page.goto(base + path, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    if (extra === "search") {
      const input = page.locator("input").first();
      await input.click(); await input.fill("ju");
      await page.waitForTimeout(400);
    }
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    await page.screenshot({ path: `${out}/${name}-${tag}.png`, fullPage: true });
    console.log(name, tag, "scrollWidth", sw, "viewport", width);
    fs.appendFileSync(`${out}/widths.txt`, `${name} ${tag} scrollWidth=${sw} viewport=${width}\n`);
    await ctx.close();
  }
}
await browser.close();
