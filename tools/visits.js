// Visits to the site from start to end, as a student or a teacher would make them.
const assert = require("node:assert/strict");

const note = (page) => page.locator(".exercise .note");
module.exports = ({ home, answer }) => ({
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
    assert.equal(await page.locator(".key:visible").count(), 0, "plain Ctrl+P prints the sheets without the key");
    for (const [button, sheets, key] of [["Print the sheets", 3, 0], ["Print the answer key", 0, 1]]) {
      await page.evaluate((text) => [...document.querySelectorAll("button")].find((b) => b.textContent === text).click(), button);
      assert.equal(await page.locator(".sheet:visible").count(), sheets);
      assert.equal(await page.locator(".key:visible").count(), key);
      assert.equal(await page.locator("button:visible, nav:visible").count(), 0);
      await page.evaluate(() => dispatchEvent(new Event("afterprint")));
      assert.equal(await page.locator(".key:visible").count(), 0, "the next Ctrl+P prints the sheets again");
    }
  },
  "old suspects do not narrow a new answer": async (page) => {
    await page.goto(`${home}#/bst-insert/1003`);
    const type = async (rows) => {
      for (const [r, [parent, side]] of rows.entries()) {
        const row = page.locator(".exercise tbody:last-child tr").nth(r);
        await row.locator("input").fill(parent);
        await row.locator("select").selectOption(side);
      }
      await page.getByRole("button", { name: "Check so far" }).click();
    };
    await type([["36", "left"]]);
    assert.match(await note(page).innerText(), /2 different mistakes/);
    await page.goto(`${home}#/bst-insert/1015`);
    await type([["51", "left"], ["51", "right"], ["8", "left"]]);
    assert.match(await note(page).innerText(), /2 different mistakes/);
  },
  "a follow-up problem settles which mistake it was": async (page) => {
    await page.goto(`${home}#/bst-insert/1003`);
    await page.locator(".exercise input").first().fill("36");
    await page.locator(".exercise select").first().selectOption("left");
    await page.getByRole("button", { name: "Check so far" }).click();
    await page.getByRole("button", { name: "Find out which one" }).click();
    await page.waitForFunction(() => location.hash.split("/").length === 4 && !document.querySelector(".exercise .note"));
    await answer(page, "first-free-place");
    assert.match(await note(page).innerText(), /You fill the first empty place/);
    assert.doesNotMatch(await note(page).innerText(), /different mistakes/);
  },
  "own numbers work when nothing can be saved": async (page) => {
    await page.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } }));
    await page.goto(`${home}#/selection-sort/5`);
    await page.getByText("Check your own homework numbers").click();
    await page.getByLabel("List").fill("5 3 8 1");
    await page.getByRole("button", { name: "Use these" }).click();
    await page.waitForFunction(() => location.hash === "#/selection-sort/own");
    assert.match(await page.locator(".given").innerText(), /5\s+3\s+8\s+1/);
  },
  "own numbers twice in a row bring the focus back to the top": async (page) => {
    await page.goto(`${home}#/selection-sort/5`);
    for (const list of ["5 3 8 1", "9 3 8 1"]) {
      await page.getByText("Check your own homework numbers").click();
      await page.getByLabel("List").fill(list);
      await page.getByRole("button", { name: "Use these" }).click();
      await page.waitForFunction((first) => document.querySelector(".given td")?.textContent === first, list[0]);
      assert.equal(await page.evaluate(() => document.activeElement.tagName), "H1");
    }
  },
  "a worksheet code opens the same problem in small letters": async (page) => {
    const start = async (code) => {
      await page.goto(`${home}#/quick-sort/5`);
      await page.getByText("Open a problem by its number").click();
      await page.getByLabel("Problem number").fill(code);
      await page.getByRole("button", { name: "Open", exact: true }).click();
      await page.waitForFunction(() => !location.hash.endsWith("/5"));
      return page.locator(".given").innerText();
    };
    assert.equal(await start("cs2a-1"), await start("CS2A-1"));
  },
  "strange addresses show a page": async (page) => {
    for (const name of ["__proto__", "constructor", "toString", "%", "nothing/here"]) {
      await page.goto(`${home}#/mistakes`);
      await page.goto(`${home}#/${name}`);
      assert.equal(await page.locator("h1").innerText(), "Find the first wrong step", name);
    }
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto(`${home}#/quick-sort/${"x".repeat(60)}`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "a long number wraps");
  },
  "editing a row takes back the marks from there on": async (page) => {
    await page.goto(`${home}#/selection-sort/5`);
    await answer(page, "shifts-instead");
    const marks = () => page.locator(".exercise tbody:last-child tr").evaluateAll((rows) => rows.map((row) => row.querySelector(".mark").textContent !== ""));
    assert.ok((await marks())[0]);
    const circled = page.locator(".exercise tbody:last-child tr").first().locator("[aria-invalid=true]");
    assert.ok(await circled.count(), "screen readers hear which box is wrong");
    await circled.first().fill("7");
    assert.ok((await marks()).every((mark) => !mark));
    assert.equal(await circled.count(), 0);
  },
  "arrow keys pass a menu without changing it": async (page) => {
    await page.goto(`${home}#/bst-insert/5`);
    await page.locator(".exercise input").first().focus();
    for (const key of ["ArrowRight", "ArrowRight", "ArrowRight"]) await page.keyboard.press(key);
    assert.equal(await page.locator(".exercise select").first().inputValue(), "");
    await page.keyboard.press("ArrowLeft");
    assert.equal(await page.evaluate(() => document.activeElement.tagName), "INPUT");
  },
  "pasting a line into one column goes down the rows": async (page) => {
    await page.goto(`${home}#/bfs/5`);
    await page.locator(".answers input").first().evaluate((box) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text", "D B A C");
      box.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
    });
    assert.deepEqual(await page.locator(".answers input").evaluateAll((boxes) => boxes.slice(0, 4).map((box) => box.value)), ["D", "B", "A", "C"]);
  },
  "a drawing stays readable on a small phone": async (page) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(`${home}#/bst-delete/5`);
    const size = await page.locator(".exercise .figure text").first().evaluate((text) => 16 * text.getScreenCTM().a);
    assert.ok(size >= 12, `the numbers are ${size.toFixed(1)}px high`);
  },
  "forgetting the progress keeps the focus on the page": async (page) => {
    await page.goto(`${home}#/quick-sort/5`);
    await answer(page, "leaves-pivot-at-end");
    await page.goto(`${home}#/mistakes`);
    page.on("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Forget my progress" }).click();
    assert.match(await page.locator("main").innerText(), /Nothing here yet/);
    assert.equal(await page.evaluate(() => document.activeElement.tagName), "H1");
  },
});
