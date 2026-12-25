// The logic behind the pages: reading people's own problems, remembering wrong rules, worksheets.
const test = require("node:test");
const assert = require("node:assert/strict");
const FWS = require("./shared/load.js")();

const rowsOf = (alg, input, rules) => FWS.trace(alg, input, rules).map((s) => s.row);

// ---- Own numbers ----

test("every problem survives being written out and read back", () => {
  for (const alg of FWS.algorithms) for (let i = 0; i < 50; i++) {
    const input = alg.make(FWS.rng(`own ${i}`));
    const texts = Object.fromEntries(alg.fields.map((f) => [f.name, FWS.showField(f, input[f.name])]));
    const { at, ...plain } = input; // The drawing positions of a graph are not typed.
    assert.deepEqual(FWS.readInput(alg, texts), { input: plain, problem: "" }, alg.id);
  }
});

test("messy typing is read the way it was meant", () => {
  const sort = FWS.find("quick-sort");
  assert.deepEqual(FWS.readInput(sort, { list: " 5,3;  8\n1 " }).input, { list: [5, 3, 8, 1] });
  const graph = FWS.readInput(FWS.find("dijkstra"), { edges: "a-b:4\nb - c : 2", from: "a" });
  assert.deepEqual(graph, { input: { edges: [["A", "B", 4], ["B", "C", 2]], from: "A" }, problem: "" });
  const tree = FWS.readInput(FWS.find("inorder"), { tree: "A, B, C, -, D" }).input.tree;
  assert.deepEqual(tree, { key: "A", left: { key: "B", right: { key: "D" } }, right: { key: "C" } });
});

test("problems that can't be used are refused with a reason", () => {
  const refused = [
    ["quick-sort", { list: "" }],
    ["quick-sort", { list: "1 2 x" }],
    ["quick-sort", { list: "1 2 2" }],
    ["quick-sort", { list: "1.5 2 3" }],
    ["binary-search", { list: "3 1 2", target: "1" }],
    ["binary-search", { list: "1 2 3", target: "" }],
    ["linear-probing", { keys: "1 2 3", size: "0" }],
    ["double-hashing", { keys: "10 20 30", size: "10" }],
    ["bst-delete", { keys: "5 3 8", remove: "9" }],
    ["inorder", { tree: "" }],
    ["inorder", { tree: "-, A, B" }],
    ["inorder", { tree: "A, B, A" }],
    ["bfs", { edges: "A-B", from: "A" }],
    ["bfs", { edges: "A-B, B-C, D-E", from: "A" }],
    ["bfs", { edges: "A-B, B-C, B-A", from: "A" }],
    ["bfs", { edges: "A-B, B-C", from: "Z" }],
    ["dijkstra", { edges: "A-B, B-C:2", from: "A" }],
    ["dijkstra", { edges: "A-B:-3, B-C:2", from: "A" }],
    ["master-theorem", { cases: "" }],
    ["master-theorem", { cases: "4, 1, 1" }],
    ["master-theorem", { cases: "4, 2" }],
  ];
  for (const [id, texts] of refused) {
    const { problem } = FWS.readInput(FWS.find(id), texts);
    assert.match(problem, /^.{10,}\.$/, `${id} ${JSON.stringify(texts)} should be refused, got "${problem}"`);
    assert.doesNotMatch(problem, /undefined|NaN|null/);
  }
});

// ---- Progress ----

const sort = FWS.find("selection-sort");
const attempt = (progress, input, rows, visit) =>
  FWS.progress.after(progress, sort, input, FWS.check(sort, input, rows, { done: true }), FWS.progress.visit(visit)).progress;
const shifting = sort.wrong.find((w) => w.id === "shifts-instead");

test("a wrong rule is remembered, and forgotten after two clean problems that would have shown it", () => {
  const first = FWS.problem(sort, FWS.rng("a"), ["shifts-instead"]);
  let progress = attempt(FWS.progress.empty(), first, rowsOf(sort, first, shifting.rules));
  assert.deepEqual(FWS.progress.open(progress).map(({ alg, wrong, times }) => [alg.id, wrong.id, times]), [["selection-sort", "shifts-instead", 1]]);

  // A sorted list never shows this mistake, so solving it proves nothing.
  const easy = { list: [1, 2, 3, 4, 5, 6] };
  for (let i = 0; i < 3; i++) progress = attempt(progress, easy, rowsOf(sort, easy));
  assert.equal(FWS.progress.open(progress).length, 1);

  progress = attempt(progress, first, rowsOf(sort, first), { clean: false }); // Right only after a correction.
  progress = attempt(progress, first, rowsOf(sort, first));
  assert.equal(FWS.progress.open(progress).length, 1, "one clean problem is not enough");
  progress = attempt(progress, first, rowsOf(sort, first));
  assert.equal(FWS.progress.open(progress).length, 0);
  assert.equal(FWS.progress.solved(progress, sort), 6);
});

test("nothing is remembered while two wrong rules are still possible, or after a slip", () => {
  const two = { list: [2, 1, 3, 4, 5, 6] };
  const result = { status: "wrong", verdict: "rule", causes: sort.wrong.slice(0, 2).map((w) => ({ wrong: [w] })) };
  assert.deepEqual(FWS.progress.after(FWS.progress.empty(), sort, two, result, FWS.progress.visit()).progress, FWS.progress.empty());
  assert.deepEqual(FWS.progress.after(FWS.progress.empty(), sort, two, { ...result, verdict: "slip", causes: [{ wrong: [shifting] }] }, FWS.progress.visit()).progress, FWS.progress.empty());
});

test("one problem counts once, however often it is checked", () => {
  const input = FWS.problem(sort, FWS.rng("a"), ["shifts-instead"]);
  let progress = FWS.progress.empty();
  let visit = FWS.progress.visit();
  const check = (rows, done = true) => ({ progress, visit } = FWS.progress.after(progress, sort, input, FWS.check(sort, input, rows, { done }), visit));
  const reload = () => { visit = FWS.progress.visit(JSON.parse(JSON.stringify(visit))); };

  const wrong = rowsOf(sort, input, shifting.rules);
  for (let n = 1; n <= wrong.length; n++) check(wrong.slice(0, n), false);
  reload();
  check(wrong);
  assert.equal(FWS.progress.open(progress)[0].times, 1, "one mistake, checked after every row");

  for (let i = 0; i < 3; i++) { check(rowsOf(sort, input)); reload(); }
  assert.equal(FWS.progress.solved(progress, sort), 1);
  assert.equal(FWS.progress.open(progress)[0].clean, 0, "a corrected answer never counts as clean, also after a reload");
});

test("damaged or outdated saved progress is ignored", () => {
  for (const damaged of [null, 3, [], { rules: 5 }, { clean: "x" }]) assert.deepEqual(FWS.progress.visit(damaged), FWS.progress.visit());
  for (const entry of [null, 4, "x", {}, { times: "a", clean: 0 }])
    assert.deepEqual(FWS.progress.open(FWS.progress.read(JSON.stringify({ rules: { "selection-sort/shifts-instead": entry } }))), []);
  for (const text of [null, "", "nope", "[]", "3", '{"rules":5}', '{"rules":{"gone/rule":{"times":2,"clean":0}},"solved":{"gone":1}}'])
    assert.deepEqual(FWS.progress.open(FWS.progress.read(text)), []);
  const saved = attempt(FWS.progress.empty(), { list: [4, 2, 5, 1] }, [[1, 4, 2, 5], [1, 2, 4, 5], [1, 2, 4, 5]]);
  assert.deepEqual(FWS.progress.read(JSON.stringify(saved)), saved);
});

// ---- Worksheets ----

test("a class of 40 gets 40 different problems, the same ones for the same code", () => {
  for (const alg of FWS.algorithms) {
    const sheets = () => Array.from({ length: 40 }, (_, i) => JSON.stringify(FWS.sheet("CS2A", i + 1, alg)));
    assert.equal(new Set(sheets()).size, 40, alg.id);
    assert.deepEqual(sheets(), sheets());
  }
});

test("the answer key lists the right answer and what each wrong rule would write first", () => {
  for (const alg of FWS.algorithms) for (let n = 1; n <= 10; n++) {
    const input = FWS.sheet("KEY", n, alg);
    const key = FWS.answerKey(alg, input);
    assert.equal(FWS.check(alg, input, key.rows, { done: true }).status, "right");
    assert.ok(key.likely.length, alg.id);
    for (const { index, row, wrong } of key.likely) {
      assert.ok(wrong.length);
      if (!row) continue; // This wrong rule stops early.
      const result = FWS.check(alg, input, [...key.rows.slice(0, index), row]);
      assert.equal(result.first, index, `${alg.id} ${wrong.map((w) => w.id)}`);
      for (const w of wrong) assert.deepEqual(rowsOf(alg, input, w.rules)[index], row);
    }
  }
});
