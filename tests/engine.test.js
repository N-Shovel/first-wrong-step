// The diagnosis engine, tested on a toy algorithm: start at a number and keep adding.
const test = require("node:test");
const assert = require("node:assert/strict");
const FWS = require("./shared/load.js")();

const toy = {
  id: "toy",
  rules: { add: "by", stop: "limit" },
  wrong: [
    { id: "adds-one-more", rules: { add: "by+1" } },
    { id: "doubles", rules: { add: "double" } },
    { id: "adds-first", rules: { add: "start" } },
    { id: "never-stops", rules: { stop: "never" } },
    { id: "stops-early", rules: { stop: "early" } },
  ],
  make: (r) => ({ start: r.int(1, 9), by: r.int(1, 9), limit: 5 }),
  start: (input) => ({ value: input.start, count: 0 }),
  next(state, rules, input) {
    const limit = { limit: input.limit, never: Infinity, early: input.limit - 2 }[rules.stop];
    if (state.count >= limit) return null;
    const add = { by: input.by, "by+1": input.by + 1, double: state.value, start: input.start }[rules.add];
    const value = state.value + add;
    return { state: { value, count: state.count + 1 }, row: [value] };
  },
  adopt: (state, row) => ({ ...state, value: Number(row[0]) }),
};
const input = { start: 1, by: 3, limit: 5 };
const rows = (...values) => values.map((v) => [v]);
const ids = (result) => result.causes.map((c) => c.wrong.map((w) => w.id).join("+"));

test("trace lists every step of the correct algorithm", () => {
  assert.deepEqual(FWS.trace(toy, input).map((s) => s.row[0]), [4, 7, 10, 13, 16]);
});

test("trace of a rule that never ends is cut off", () => {
  const steps = FWS.trace(toy, input, { stop: "never" });
  assert.equal(steps.length, FWS.MAX_STEPS);
});

test("a full correct answer is right and complete", () => {
  const result = FWS.check(toy, input, rows(4, 7, 10, 13, 16));
  assert.equal(result.status, "right");
});

test("typed text counts the same as numbers", () => {
  const result = FWS.check(toy, input, [["4 "], ["07"], [" 10"], ["13"], ["16"]]);
  assert.equal(result.status, "right");
});

test("a correct start is right so far", () => {
  assert.equal(FWS.check(toy, input, rows(4, 7)).status, "so-far");
});

test("stopping early is reported only when the student says they are finished", () => {
  const result = FWS.check(toy, input, rows(4, 7, 10), { done: true });
  assert.equal(result.status, "stopped-early");
  assert.deepEqual(ids(result), ["stops-early"]);
});

test("a wrong rule is named, with the first wrong step", () => {
  const result = FWS.check(toy, input, rows(5, 9, 13, 17, 21));
  assert.equal(result.status, "wrong");
  assert.equal(result.first, 0);
  assert.equal(result.verdict, "rule");
  assert.deepEqual(ids(result), ["adds-one-more"]);
  assert.equal(result.causes[0].evidence, 5);
});

test("when two wrong rules fit, both are listed", () => {
  // 1 + 1 = 2 fits doubling and adding the start number.
  assert.deepEqual(ids(FWS.check(toy, input, rows(2))), ["doubles", "adds-first"]);
});

test("later steps rule out the wrong rules that do not fit", () => {
  assert.deepEqual(ids(FWS.check(toy, input, rows(2, 4))), ["doubles"]);
});

test("one bad step that no rule explains is a slip, and later steps carry on from it", () => {
  const result = FWS.check(toy, input, rows(4, 7, 11, 14, 17));
  assert.equal(result.verdict, "slip");
  assert.equal(result.first, 2);
  assert.deepEqual(result.wrongSteps, [2]);
  assert.equal(result.carried, 2);
  assert.deepEqual(result.expected, [10]);
});

test("a rule used once but not elsewhere is a slip that names what it looks like", () => {
  const result = FWS.check(toy, input, rows(4, 8, 11, 14, 17)); // Step 2 only: 4 + 4.
  assert.equal(result.verdict, "slip");
  assert.ok(ids(result).includes("adds-one-more"));
});

test("steps after the end are wrong, and a rule that keeps going explains them", () => {
  const result = FWS.check(toy, input, rows(4, 7, 10, 13, 16, 19));
  assert.equal(result.first, 5);
  assert.equal(result.expected, null);
  assert.deepEqual(ids(result), ["never-stops"]);
});

test("two wrong rules at once are found together", () => {
  const result = FWS.check(toy, input, rows(5, 9, 13, 17, 21, 25, 29));
  assert.equal(result.verdict, "rule");
  assert.deepEqual(ids(result), ["adds-one-more+never-stops"]);
});

test("a rule that explains most errors is reported beside another mistake", () => {
  const result = FWS.check(toy, input, rows(5, 9, 13, 50, 54));
  assert.equal(result.verdict, "mixed");
  assert.deepEqual(ids(result), ["adds-one-more"]);
  assert.deepEqual(result.unexplained, [3]);
});

test("steps that follow no known rule are reported as unknown", () => {
  const result = FWS.check(toy, input, rows(90, 20, 75));
  assert.equal(result.verdict, "unknown");
  assert.equal(result.causes.length, 0);
});

test("a single wrong step on its own is unknown, not a slip", () => {
  assert.equal(FWS.check(toy, input, rows(90)).verdict, "unknown");
});

test("wrong cells of the first wrong step are listed", () => {
  const wide = {
    ...toy,
    wrong: [],
    next: (s) => (s.count ? null : { state: { ...s, count: 1 }, row: [1, 2, 3] }),
    adopt: (s) => s,
  };
  assert.deepEqual(FWS.check(wide, input, [[1, 9, 3]]).cells, [1]);
});

test("the same seed always gives the same problem", () => {
  assert.deepEqual(FWS.problem(toy, FWS.rng("a")), FWS.problem(toy, FWS.rng("a")));
});

test("a follow-up problem tells the remaining causes apart", () => {
  for (let i = 0; i < 50; i++) {
    const next = FWS.problem(toy, FWS.rng(i), ["doubles", "adds-first"]);
    const traces = [{}, { add: "double" }, { add: "start" }].map((r) => JSON.stringify(FWS.trace(toy, next, r).map((s) => s.row)));
    assert.equal(new Set(traces).size, 3);
  }
});

test("when the student is finished, a rule that also ends there beats one that keeps going", () => {
  // Both rules double the first number. Only one of them stops after that.
  const stops = { ...toy, wrong: [toy.wrong[1], { id: "doubles-once", rules: { add: "double", stop: "one" } }] };
  stops.next = (state, rules, i) => (rules.stop === "one" && state.count >= 1 ? null : toy.next(state, { ...rules, stop: "limit" }, i));
  const start = { start: 4, by: 3, limit: 5 };
  assert.deepEqual(ids(FWS.check(stops, start, rows(8))), ["doubles", "doubles-once"]);
  assert.deepEqual(ids(FWS.check(stops, start, rows(8), { done: true })), ["doubles-once"]);
});

test("in a chained row only the first wrong cell is marked", () => {
  const pair = {
    id: "pair", rules: {}, wrong: [], start: () => 0, adopt: (s) => s,
    next: (s) => (s < 2 ? { state: s + 1, row: [1, 2, 3] } : null),
  };
  assert.deepEqual(FWS.check(pair, {}, [[1, 5, 6], [1, 2, 3]]).cells, [1, 2]);
  assert.deepEqual(FWS.check({ ...pair, chained: true }, {}, [[1, 5, 6], [1, 2, 3]]).cells, [1]);
});

test("the names of the nodes make no difference to a Dijkstra diagnosis", () => {
  const alg = FWS.find("dijkstra");
  const digit = Object.fromEntries([..."ABCDEFGH"].map((letter, i) => [letter, String(i + 1)]));
  for (let i = 0; i < 100; i++) {
    const input = alg.make(FWS.rng(`names ${i}`));
    const renamed = { from: digit[input.from], edges: input.edges.map(([a, b, weight]) => [digit[a], digit[b], weight]) };
    for (const wrong of alg.wrong) {
      const rows = FWS.trace(alg, input, wrong.rules).map((s) => s.row);
      const ids = (result) => [result.status, result.verdict, result.causes.map((c) => c.wrong.map((w) => w.id))];
      assert.deepEqual(
        ids(FWS.check(alg, renamed, rows.map(([node, total]) => [digit[node], total]), { done: true })),
        ids(FWS.check(alg, input, rows, { done: true })), `${wrong.id}, problem ${i}`);
    }
  }
});
