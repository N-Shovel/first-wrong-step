// Opens every page in Chrome and checks it: accessibility (axe-core), sideways scrolling, script
// errors, and the visits in visits.js. Needs two packages that the site itself
// does not use:  npm install --no-save playwright-core axe-core
const path = require("node:path");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");

const visits = require("./visits.js");

const axe = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const home = process.env.SITE ?? `file:///${path.join(__dirname, "../index.html").replaceAll("\\", "/")}`;
const problems = [];
let checked = 0;

/** Fill the grid like a robot student with this wrong rule (or none), then press a button. */
async function answer(page, wrongId, button = "I'm finished") {
  await page.evaluate((id) => {
    const [, algId, seed, focus] = location.hash.split("/");
    const alg = FWS.find(algId);
    const input = seed === "own" ? FWS.readInput(alg, FWS.ui.store.own(algId)).input : FWS.problem(alg, FWS.rng(seed), focus?.split(","));
    const rules = id ? alg.wrong.find((wrong) => wrong.id === id).rules : {};
    FWS.trace(alg, input, rules).forEach(({ row }, r) => row.forEach((value, c) => {
      const box = document.querySelectorAll(".exercise .answers tbody:last-child tr")[r].querySelectorAll("input, select")[c];
      box.value = value;
      box.dispatchEvent(new Event("input", { bubbles: true }));
    }));
  }, wrongId);
  await page.getByRole("button", { name: button }).click();
}

const openAll = (page) => page.evaluate(() => document.querySelectorAll("details").forEach((details) => { details.open = true; }));

async function inspect(page, name) {
  await page.evaluate(axe);
  const found = await page.evaluate(() => axe.run(document, { resultTypes: ["violations"], preload: false }));
  for (const { id, nodes } of found.violations) problems.push(`${name}: ${id} (${nodes.length}) ${nodes[0].html.slice(0, 120)} ${nodes[0].any[0]?.message ?? ""}`);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (wide > 0) problems.push(`${name}: the page is ${wide}px too wide`);
  checked++;
}

const looks = [
  { name: "laptop light", viewport: { width: 1280, height: 800 }, colorScheme: "light" },
  { name: "laptop dark", viewport: { width: 1280, height: 800 }, colorScheme: "dark" },
  { name: "phone light", viewport: { width: 320, height: 640 }, colorScheme: "light" },
  { name: "phone dark", viewport: { width: 360, height: 740 }, colorScheme: "dark" },
];

/** Every page in one look, with every algorithm answered wrongly so that the marks are there too. */
async function tour(browser, { name, ...options }) {
  const { page, close } = await open(browser, name, options);
  await page.goto(`${home}#/`);
  const algorithms = await page.evaluate(() => FWS.algorithms.map((alg) => [alg.id, alg.wrong[0].id]));
  await inspect(page, `${name}, home`);
  for (const [id, wrong] of algorithms) {
    await page.goto(`${home}#/${id}/77`);
    await answer(page, wrong);
    await openAll(page);
    await inspect(page, `${name}, ${id}`);
  }
  await page.goto(`${home}#/mistakes`);
  await openAll(page);
  await inspect(page, `${name}, wrong rules`);
  await page.goto(`${home}#/teachers`);
  for (const box of await page.locator(".choices input").all()) await box.check();
  await page.getByLabel("Number of sheets").fill("1");
  await page.getByRole("button", { name: "Make the sheets" }).click();
  await inspect(page, `${name}, teachers`);
  await close();
}

async function open(browser, name, options = {}) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on("pageerror", (error) => problems.push(`${name}: ${error.message}`));
  page.on("console", (message) => message.type() === "error" && problems.push(`${name}: ${message.text()}`));
  return { page, context, close: () => context.close() };
}

async function story(browser, [name, act]) {
  const { page, close } = await open(browser, name);
  page.setDefaultTimeout(5000);
  try {
    await act(page);
    checked++;
  } catch (error) {
    problems.push(`${name}: ${error.message.split("\n").slice(0, 6).join(" ")}`);
  }
  await close();
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  await Promise.all([...looks.map((look) => tour(browser, look).catch((error) => problems.push(`${look.name}: ${error.message}`))), ...Object.entries(visits({ home, answer })).map((entry) => story(browser, entry))]);
  await browser.close();
  console.log(problems.length ? problems.join("\n") : "No problems.");
  console.log(`${checked} checks, ${problems.length} problems`);
  process.exitCode = problems.length ? 1 : 0;
})();
