// Opens every page in Chrome and checks it: accessibility (axe-core), sideways scrolling, script
// errors, and the main things a student or teacher does. Needs two packages that the site itself
// does not use:  npm install --no-save playwright-core axe-core
const path = require("node:path");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");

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

const note = (page) => page.locator(".exercise .note");
const stories = {
  "a right answer": async (page) => {
    await page.goto(`${home}#/insertion-sort/5`);
    await answer(page);
    assert.match(await note(page).innerText(), /^All correct\./);
    await page.getByRole("button", { name: "Next problem" }).click();
    assert.equal(await note(page).count(), 0);
    assert.equal(await page.evaluate(() => document.activeElement.tagName), "H1");
  },
  "a wrong rule is named, listed, practised and cleared": async (page) => {
    await page.goto(`${home}#/quick-sort/5`);
    await answer(page, "leaves-pivot-at-end");
    assert.match(await note(page).innerText(), /You leave the pivot at the end/);
    await page.goto(`${home}#/mistakes`);
    assert.match(await page.locator(".rules").first().innerText(), /You leave the pivot at the end/);
    for (let i = 0; i < 2; i++) {
      await page.goto(`${home}#/mistakes`);
      await page.getByRole("link", { name: "Practise quick sort" }).first().click();
      await page.waitForSelector(".exercise");
      await answer(page);
      assert.match(await note(page).innerText(), /^All correct\./);
    }
    await page.goto(`${home}#/mistakes`);
    assert.match(await page.locator("main").innerText(), /Nothing here yet/);
  },
  "typing with the keyboard alone": async (page) => {
    await page.goto(`${home}#/selection-sort/5`);
    const rows = await page.evaluate(() => FWS.trace(FWS.find("selection-sort"), FWS.problem(FWS.find("selection-sort"), FWS.rng("5"))).map((s) => s.row));
    await page.locator(".answers input").first().focus();
    for (const row of rows) await page.keyboard.type(`${row.join(" ")} `);
    await page.getByRole("button", { name: "I'm finished" }).press("Enter");
    assert.match(await note(page).innerText(), /^All correct\./);
  },
  "a reload keeps the answer": async (page) => {
    await page.goto(`${home}#/bfs/5`);
    await page.locator(".answers input").first().fill("B");
    await page.reload();
    assert.equal(await page.locator(".answers input").first().inputValue(), "B");
    await page.goto(`${home}#/bfs/6`);
    assert.equal(await page.locator(".answers input").first().inputValue(), "");
  },
  "own numbers": async (page) => {
    await page.goto(`${home}#/quick-sort/5`);
    await page.getByText("Check your own homework numbers").click();
    await page.getByLabel("List").fill("8 3 x");
    await page.getByRole("button", { name: "Use these" }).click();
    assert.match(await page.locator("form .error").first().innerText(), /"x" is not a whole number/);
    await page.getByLabel("List").fill("8 3 6 1");
    await page.getByRole("button", { name: "Use these" }).click();
    await page.waitForFunction(() => location.hash === "#/quick-sort/own");
    assert.match(await page.locator(".given").innerText(), /8\s+3\s+6\s+1/);
    await answer(page);
    assert.match(await note(page).innerText(), /^All correct\./);
  },
  "worksheets print one page per student, without controls": async (page) => {
    await page.goto(`${home}#/teachers`);
    await page.getByLabel("Student names").fill("Ana\nBen\n\nCara");
    await page.getByRole("button", { name: "Make the sheets" }).click();
    assert.equal(await page.locator(".sheet").count(), 3);
    assert.match(await page.locator(".sheet").nth(1).innerText(), /Name: Ben/);
    await page.evaluate(() => { window.print = () => {}; });
    await page.emulateMedia({ media: "print" });
    const shift = await page.evaluate(() => {
      const left = (selector) => document.querySelector(`.sheet .answers ${selector}`).getBoundingClientRect().left;
      return left("thead th") - left("tbody td");
    });
    assert.ok(Math.abs(shift) < 6, `on paper the column headings are ${shift}px beside their columns`);
    for (const [button, sheets, key] of [["Print the sheets", 3, 0], ["Print the answer key", 0, 1]]) {
      await page.evaluate((text) => [...document.querySelectorAll("button")].find((b) => b.textContent === text).click(), button);
      assert.equal(await page.locator(".sheet:visible").count(), sheets);
      assert.equal(await page.locator(".key:visible").count(), key);
      assert.equal(await page.locator("button:visible, nav:visible").count(), 0);
    }
  },
};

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
  await Promise.all([...looks.map((look) => tour(browser, look).catch((error) => problems.push(`${look.name}: ${error.message}`))), ...Object.entries(stories).map((entry) => story(browser, entry))]);
  await browser.close();
  console.log(problems.length ? problems.join("\n") : "No problems.");
  console.log(`${checked} checks, ${problems.length} problems`);
  process.exitCode = problems.length ? 1 : 0;
})();
