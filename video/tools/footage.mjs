// Screenshots of the real console for the How it works video.
//
// I drive the console in mock mode (Meridian Health's credential-dumping alert, alr_0xC1;
// Northwind's tampered evidence pack) with HyperFrames' own Chrome Headless Shell, so the
// footage and the render come from the same browser build. Every shot is a 2x PNG plus the
// boxes, in CSS pixels, of the things the voice talks about; tools/compose.py points the
// camera at those boxes. Nothing here is mocked up: if a selector stops matching, the
// script fails and names it rather than shooting a frame that shows the wrong thing.
//
// Writes build/footage/<shot>.png and build/footage/footage.json:
//   { shot: { png, w, h, rects: { name: [x, y, w, h] } } }

import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import puppeteer from "puppeteer-core";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, "build", "footage");
const BASE = process.env.CONSOLE_URL ?? "http://localhost:5174";
const WIDTH = 1600;
const HEIGHT = 1000;
const SCALE = 2;
const ALERT = "alr_0xC1";

// The preview login is an unsigned JWT in the vyrox-impersonation cookie, which mock mode
// accepts. The banner it brings is for real operators, not for a video, so I hide it and
// the space it reserves; Next's dev badge goes too.
const HIDE = `.imp-bar{display:none!important} .imp-bar ~ .app{--chrome-top:0px!important}
nextjs-portal{display:none!important}`;

/**
 * The newest Chrome Headless Shell HyperFrames has installed.
 *
 * @returns {string} absolute path to the binary.
 * @throws when `./build.sh setup` hasn't fetched one yet.
 */
function chromePath() {
  const dir = join(homedir(), ".cache", "hyperframes", "chrome", "chrome-headless-shell");
  let builds = [];
  try {
    builds = readdirSync(dir).filter((d) => d.startsWith("linux-"));
  } catch {
    // Falls through to the error below with the path I looked in.
  }
  if (builds.length === 0) throw new Error(`no Chrome Headless Shell in ${dir}; run ./build.sh setup`);
  // Version strings sort correctly once each part is compared as a number.
  builds.sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  return join(dir, builds.at(-1), "chrome-headless-shell-linux64", "chrome-headless-shell");
}

/**
 * The impersonation cookie the console's preview login reads: an unsigned token that
 * expires in a day, plus the org and user it stands for.
 *
 * @returns {string} the cookie value, URI-encoded the way the console writes it.
 */
function impersonation() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64").replace(/=+$/, "");
  const token = `${b64({ alg: "none" })}.${b64({ exp: Math.floor(Date.now() / 1000) + 86400 })}.x`;
  return encodeURIComponent(JSON.stringify({ token, org: "Demo MSSP", target: "demo" }));
}

/**
 * Find one element on the page and return its box in CSS pixels (page coordinates, so a
 * full-height shot and the box agree). Runs inside the page.
 *
 * A target is a CSS selector, optionally narrowed by text: `{ css, text }` keeps the first
 * match whose text contains `text`; `{ panel }` finds the panel whose title is exactly that.
 */
function boxIn(target) {
  let el = null;
  if (target.panel) {
    el = [...document.querySelectorAll("section.panel")].find(
      (p) => p.querySelector(".panel-title")?.textContent.trim() === target.panel,
    );
  } else {
    const all = [...document.querySelectorAll(target.css)];
    el = target.text ? all.find((e) => e.textContent.includes(target.text)) : all[0];
  }
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return [r.x + scrollX, r.y + scrollY, r.width, r.height].map((v) => Math.round(v * 10) / 10);
}

/**
 * Wait until the target exists, then measure it.
 *
 * @param {import("puppeteer-core").Page} page
 * @param {string} name what the rect is called in footage.json (and in the error).
 * @param {object} target see boxIn.
 * @returns {Promise<number[]>} [x, y, w, h] in CSS pixels.
 * @throws naming the shot's rect when it never appears.
 */
async function rect(page, name, target) {
  try {
    await page.waitForFunction(boxIn, { timeout: 10_000 }, target);
  } catch {
    throw new Error(`footage: ${name} never appeared (${JSON.stringify(target)}) at ${page.url()}`);
  }
  return page.evaluate(boxIn, target);
}

/**
 * Click the first element matching `css` whose text contains `text`.
 *
 * @throws naming the button when it isn't there, so a renamed control fails loudly.
 */
async function click(page, css, text) {
  const ok = await page.evaluate(
    (c, t) => {
      const el = [...document.querySelectorAll(c)].find((e) => e.textContent.trim().includes(t));
      el?.click();
      return Boolean(el);
    },
    css,
    text,
  );
  if (!ok) throw new Error(`footage: no ${css} with text ${JSON.stringify(text)} at ${page.url()}`);
}

/**
 * Let the page settle before a shot: fonts in, the hide style applied (React drops head
 * nodes added before hydration, so it goes in after load), and the 150-250 ms UI
 * transitions done.
 */
async function settle(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: HIDE });
  await new Promise((r) => setTimeout(r, 600));
}

/**
 * Grow the viewport so everything a shot needs is above the fold, then take the shot.
 * The sidebar is 100vh tall, so a taller viewport keeps the page whole, where a full-page
 * capture would leave the rail stopping at 1000 px.
 *
 * @param {Record<string, number[]>} rects the shot's boxes, measured at the default height.
 * @returns {Promise<{png: string, w: number, h: number, rects: object}>}
 */
async function shoot(page, name, rects) {
  const bottom = Math.max(...Object.values(rects).map(([, y, , h]) => y + h));
  const h = Math.min(1800, Math.max(HEIGHT, Math.ceil(bottom + 48)));
  if (h !== HEIGHT) {
    await page.setViewport({ width: WIDTH, height: h, deviceScaleFactor: SCALE });
    await settle(page);
  }
  const png = `${name}.png`;
  await page.screenshot({ path: join(OUT, png) });
  if (h !== HEIGHT) await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: SCALE });
  console.log(`  ${name.padEnd(10)} ${WIDTH * SCALE}x${h * SCALE}  ${Object.keys(rects).join(", ")}`);
  return { png, w: WIDTH, h, rects };
}

/**
 * Generate and verify one client's evidence pack, then measure the verdict.
 *
 * @param {string} client the option label in the Client select ("Meridian", "Northwind").
 * @param {string} verdict the class the banner must carry (verify-pass / verify-fail).
 */
async function pack(page, client, verdict) {
  await page.goto(`${BASE}/evidence`, { waitUntil: "networkidle0" });
  await page.waitForSelector("main select");
  const value = await page.evaluate((c) => {
    const sel = document.querySelector("main select");
    return [...sel.options].find((o) => o.text.includes(c))?.value ?? null;
  }, client);
  if (value === null) throw new Error(`footage: no ${client} in the evidence client select`);
  await page.select("main select", value);
  await click(page, "main button", "Generate pack");
  await page.waitForFunction(() => [...document.querySelectorAll("main button")].some((b) => b.textContent.includes("Verify chain")), { timeout: 10_000 });
  await click(page, "main button", "Verify chain");
  await settle(page);
  return {
    banner: await rect(page, "banner", { css: `.verify-banner.${verdict}` }),
    cover: await rect(page, "cover", { panel: "Pack cover" }),
    chain: await rect(page, "chain", { panel: "Chain" }),
  };
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: chromePath(),
    headless: true,
    args: ["--hide-scrollbars", "--font-render-hinting=none"],
  });
  const shots = {};
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: SCALE });
    await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "dark" }]);
    await browser.setCookie({ name: "vyrox-impersonation", value: impersonation(), url: BASE });

    // 1. The work queue, with Meridian's alert waiting on a person.
    await page.goto(`${BASE}/queue`, { waitUntil: "networkidle0" });
    await settle(page);
    shots.queue = await shoot(page, "queue", {
      stats: await rect(page, "stats", { css: ".stat-grid" }),
      table: await rect(page, "table", { css: ".queue-table" }),
      row: await rect(page, "row", { css: ".queue-table tbody tr", text: "Meridian" }),
    });

    // 2. The decision page: the verdict, then why (rules, then the model's reasoning). The
    // page needs the alert's tenant, which only the queue's link carries, so I follow it.
    const href = await page.evaluate((id) => document.querySelector(`a[href^="/alerts/${id}"]`)?.getAttribute("href"), ALERT);
    if (!href) throw new Error(`footage: the queue has no link to ${ALERT}`);
    await page.goto(`${BASE}${href}`, { waitUntil: "networkidle0" });
    await settle(page);
    shots.decision = await shoot(page, "decision", {
      head: await rect(page, "head", { css: "section.panel" }),
      approve: await rect(page, "approve", { css: ".actions-row .btn-primary", text: "Approve" }),
      reasoning: await rect(page, "reasoning", { panel: "LLM reasoning" }),
      heuristics: await rect(page, "heuristics", { panel: "Heuristic score contributions" }),
    });

    // 3. A person approves: Approve, the confirm step, and the recorded result.
    await click(page, ".actions-row .btn-primary", "Approve");
    await click(page, '[role="alertdialog"] .btn-primary', "Confirm");
    await page.waitForFunction(() => document.body.textContent.includes("Recorded. Status is now"), { timeout: 10_000 });
    await settle(page);
    shots.approved = await shoot(page, "approved", {
      head: await rect(page, "head", { css: "section.panel" }),
      meta: await rect(page, "meta", { css: ".alert-meta" }),
      result: await rect(page, "result", { css: "p.note", text: "Recorded. Status is now" }),
    });

    // 4. The evidence packs: Meridian's verifies, Northwind's was tampered with.
    shots.pack_pass = await shoot(page, "pack_pass", await pack(page, "Meridian", "verify-pass"));
    shots.pack_fail = await shoot(page, "pack_fail", await pack(page, "Northwind", "verify-fail"));
  } finally {
    await browser.close();
  }
  writeFileSync(join(OUT, "footage.json"), `${JSON.stringify(shots, null, 1)}\n`);
  console.log(`footage: ${Object.keys(shots).length} shots -> ${OUT}`);
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
