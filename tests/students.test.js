// Things real students do that are not a wrong rule: an extra row, a missing row, one odd row.
// The problems come from a first-time visitor who got misleading marks for them.
const test = require("node:test");
const assert = require("node:assert/strict");
const FWS = require("./shared/load.js")();

const make = (id, seed) => {
  const alg = FWS.find(id);
  const input = FWS.problem(alg, FWS.rng(seed));
  return { alg, input, right: FWS.trace(alg, input).map((s) => s.row) };
};
const check = ({ alg, input }, rows, done = true) => FWS.check(alg, input, rows, { done });
const ids = (result) => result.causes.map((c) => c.wrong.map((w) => w.id).join("+"));

for (const [id, seed, startRow] of [["bfs", 7718, ({ from }) => [from]], ["dfs", 7968, ({ from }) => [from]], ["dijkstra", 4802, ({ from }) => [from, 0]]]) {
  test(`${id}: writing the start node first is named, not blamed on a wrong rule`, () => {
    const it = make(id, seed);
    const result = check(it, [startRow(it.input), ...it.right]);
    assert.deepEqual([result.status, result.verdict, result.wrongSteps, result.causes], ["wrong", "repeat", [0], []]);
  });
}

test("a node written again on the way back is one mistake, and the rest still counts", () => {
  for (const id of ["bfs", "dfs", "dijkstra", "preorder"]) {
    const it = make(id, 3);
    const rows = [...it.right.slice(0, 3), it.right[1], ...it.right.slice(3)];
    const result = check(it, rows);
    assert.deepEqual([result.verdict, result.wrongSteps, result.unexplained], ["repeat", [3], []], id);
  }
});

for (const id of ["preorder", "inorder", "postorder"]) {
  test(`${id}: a node that was forgotten and added at the end is marked once`, () => {
    for (let seed = 0; seed < 50; seed++) {
      const it = make(id, seed);
      const at = 1 + (seed % (it.right.length - 3));
      const rows = [...it.right.filter((_, i) => i !== at), it.right[at]];
      assert.deepEqual(check(it, rows).wrongSteps, [at], `problem ${seed}`);
    }
  });
}

test("quick sort: a wrong position beside a right list is one mistake", () => {
  for (let seed = 0; seed < 100; seed++) {
    const it = make("quick-sort", seed);
    const rows = it.right.map((row, i) => (i === 0 ? [...row.slice(0, -1), row.at(-1) + (row.at(-1) ? -1 : 1)] : row));
    assert.deepEqual(check(it, rows).wrongSteps, [0], `problem ${seed}`);
  }
});

test("versions from other books are recognised", () => {
  const quick = make("quick-sort", 5);
  assert.deepEqual(ids(check(quick, quick.right.map((row) => [...row.slice(0, -1), row.at(-1) + 1]))), ["pivot-from-one"]);
  assert.equal(quick.alg.wrong.find((w) => w.id === "copies-in-order").kind, "convention");

  const bubble = FWS.find("bubble-sort");
  const early = FWS.check(bubble, { list: [2, 1, 3, 4, 5] }, [[1, 2, 3, 4, 5], [1, 2, 3, 4, 5]], { done: true });
  assert.equal(early.status, "stopped-early");
  assert.deepEqual(ids(early), ["stops-after-quiet-pass"]);
});

test("master theorem: exponents are compared before they are rounded", () => {
  const alg = FWS.find("master-theorem");
  const rowOf = (a, b, d, rules) => FWS.trace(alg, { cases: [{ a, b, d }] }, rules)[0].row;
  assert.deepEqual(rowOf(3, 2, 1.58), [1.58, "log_b(a)", 1.58, "no"]);
  assert.deepEqual(rowOf(3, 2, 1.59), [1.58, "d", 1.59, "no"]);
  assert.deepEqual(rowOf(8, 2, 3), [3, "equal", 3, "yes"]);
  assert.equal(rowOf(2, 3, 0, { exponent: "flipped" })[0], 1.58, "log_2(3), rounded once");
});

test("nodes named by numbers go from small to large", () => {
  const input = { edges: [["1", "10"], ["1", "2"], ["2", "3"]], from: "1" };
  assert.deepEqual(FWS.trace(FWS.find("bfs"), input).map((s) => s.row[0]), ["2", "10", "3"]);
});

for (const [id, seed] of [["merge-sort", 7538], ["heapify", 4145], ["selection-sort", 4860]]) {
  test(`${id}: a missing row where nothing moved is named`, () => {
    const it = make(id, seed);
    const rows = [it.input.list, ...it.right];
    const still = it.right.findIndex((row, i) => FWS.same(row, rows[i]));
    assert.ok(still >= 0, "this problem has a step where nothing moves");
    const result = check(it, it.right.filter((_, i) => i !== still));
    assert.equal(result.verdict, "skipped");
    // Two such steps in a row look the same, so either may be named.
    assert.deepEqual(result.skipped.map((i) => it.right[i]), [it.right[still]]);
    assert.equal(result.first, result.skipped[0]);
  });
}

test("one odd row is a slip when all other rows match the right answer", () => {
  const it = make("bst-insert", 4942);
  const at = it.right.findIndex(([parent, side], i) => i < 4 && side === "left" && check(it, it.right.map((row, r) => (r === i ? [parent, "right"] : row))).status === "wrong"
    && FWS.follow(it.alg, it.input, it.right.map((row, r) => (r === i ? [parent, "right"] : row))).fits.filter((fit) => !fit).length > 1);
  assert.ok(at >= 0, "a wrong side that later keys pass by");
  const result = check(it, it.right.map((row, r) => (r === at ? [row[0], "right"] : row)));
  assert.deepEqual([result.verdict, result.first, result.wrongSteps, result.matches], ["slip", at, [at], true]);
});

test("a named rule always explains the first wrong step", () => {
  for (const alg of FWS.algorithms) {
    for (let i = 0; i < 60; i++) {
      const rng = FWS.rng(`first ${i}`);
      const input = alg.make(rng);
      const rows = FWS.trace(alg, input, rng.pick(alg.wrong).rules).map((s) => s.row);
      if (rows.length < 3) continue;
      const rowOf = rng.pick(rows);
      rows[0] = [...rowOf];
      const result = FWS.check(alg, input, rows, { done: true });
      if (result.status !== "wrong") continue;
      if (result.verdict === "mixed") assert.ok(!result.unexplained.includes(result.first), `${alg.id}, problem ${i}`);
    }
  }
});

test("bubble sort: every pass goes through the whole list, also after a slip", () => {
  const it = make("bubble-sort", 1951);
  const slip = [29, 32, 33, 3, 38, 35];
  const result = check(it, [slip, [29, 32, 3, 33, 35, 38]], false);
  assert.ok(!result.wrongSteps.includes(1), "the second pass follows the printed rule");
});

test("bubble sort: one swap in every pass is one idea", () => {
  const it = make("bubble-sort", 1951);
  let list = it.input.list;
  const rows = it.right.map(() => {
    const i = list.findIndex((value, at) => value > list[at + 1]);
    if (i >= 0) list = list.map((value, at) => (at === i ? list[i + 1] : at === i + 1 ? list[i] : value));
    return list;
  });
  assert.deepEqual(ids(check(it, rows)), ["first-swap-only"]);
});

test("master theorem: the smaller exponent is noticed beside a right comparison", () => {
  const it = make("master-theorem", 2020);
  const rows = it.right.map(([e, larger, power, log], i) => [e, larger, larger === "equal" ? power : Math.min(e, it.input.cases[i].d), log]);
  assert.deepEqual(ids(check(it, rows)), ["takes-smaller"]);
});

for (const id of ["linear-probing", "quadratic-probing", "double-hashing"]) {
  test(`${id}: slots counted from 1 are a different version`, () => {
    const it = make(id, 1742);
    const result = check(it, it.right.map(([slot]) => [slot + 1]));
    assert.deepEqual(ids(result), ["counts-from-one"]);
    assert.equal(result.causes[0].wrong[0].kind, "convention");
  });
}

// ---- Typing ----

test("typed cells are read the way they were meant", () => {
  const [place] = FWS.find("bst-delete").columns({});
  for (const text of ["none", "-", "Nothing", "nothing"]) assert.deepEqual(FWS.readCell(place, text), { cell: "nothing", problem: "" });
  assert.equal(FWS.readCell({ label: "Exponent" }, "1,58").cell, "1.58");
  assert.deepEqual(FWS.readCell({ label: "Slot" }, " 7 "), { cell: "7", problem: "" });
});

test("cells that can't be meant are refused with a reason, not marked wrong", () => {
  assert.equal(FWS.readCell({ label: "low" }, "abc").problem, '"abc" is not a number.');
  assert.equal(FWS.readCell({ label: "Node", options: ["A", "B", "C", "D"] }, "z").problem, 'There is no node "z" here.');
  assert.equal(FWS.readCell({ label: "Node", options: ["A", "B", "C", "D"] }, "b").problem, "");
  const sort = FWS.find("selection-sort");
  const input = { list: [5, 3, 8] };
  assert.match(FWS.readRow(sort, input, 0, ["3", "77", "8"]).problem, /^77 is not in the list/);
  assert.match(FWS.readRow(sort, input, 0, ["3", "3", "8"]).problem, /^3 is there twice, and 5 is missing/);
  assert.deepEqual(FWS.readRow(sort, input, 0, ["3", " 5", "8"]), { cells: ["3", "5", "8"], problem: "", at: 0 });
});

test("no answer of a wrong rule is refused as a typing mistake", () => {
  for (const alg of FWS.algorithms) for (const rules of [{}, ...alg.wrong.map((w) => w.rules)]) for (let i = 0; i < 20; i++) {
    const input = alg.make(FWS.rng(`cells ${i}`));
    FWS.trace(alg, input, rules).forEach(({ row }, n) => assert.equal(FWS.readRow(alg, input, n, row.map(String)).problem, "", `${alg.id}: ${row}`));
  }
});

test("homework in brackets is read, and a formula gets a helpful reason", () => {
  assert.deepEqual(FWS.readList("[12, 5, 9, 1]"), [12, 5, 9, 1]);
  const read = FWS.readInput(FWS.find("master-theorem"), { cases: "T(n)=2T(n/2)+n" });
  assert.equal(read.problem, "Line 1: type three numbers for a, b and d, such as 2, 2, 1.");
});

test("a cleared wrong rule is reported once", () => {
  const alg = FWS.find("selection-sort");
  const input = FWS.problem(alg, FWS.rng("a"), ["shifts-instead"]);
  const solve = (progress) => FWS.progress.after(progress, alg, input, { status: "right", causes: [] }, FWS.progress.visit());
  const wrong = alg.wrong.find((w) => w.id === "shifts-instead");
  let after = FWS.progress.after(FWS.progress.empty(), alg, input, { status: "wrong", verdict: "rule", causes: [{ wrong: [wrong] }] }, FWS.progress.visit());
  after = solve(after.progress);
  assert.deepEqual(after.cleared, []);
  after = solve(after.progress);
  assert.deepEqual(after.cleared, [wrong]);
});

test("later steps count as plainly right only if they equal the right answer", () => {
  const master = make("master-theorem", 1);
  const oneOff = master.right.map((row, i) => (i === 0 ? [row[0] + 1, ...row.slice(1)] : row));
  assert.equal(check(master, oneOff).matches, true, "recurrences do not depend on each other");

  const sort = FWS.find("selection-sort");
  const own = FWS.check(sort, { list: [4, 3, 2, 1, 5] }, [[3, 4, 2, 1, 5], [3, 1, 2, 4, 5]], { done: false });
  assert.deepEqual([own.wrongSteps, own.carried, own.matches], [[0], 1, false], "this row follows from the student's own");
});
