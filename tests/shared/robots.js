// Robot students. Each robot follows one rule exactly, right or wrong, and the engine must work out
// which one. The robots-*.test.js files share the algorithms out, so that they run side by side.
const test = require("node:test");
const assert = require("node:assert/strict");
const FWS = require("./load.js")();

const RUNS = 200;
const rowsOf = (steps) => steps.map((s) => s.row);
const ids = (result) => result.causes.flatMap((c) => c.wrong.map((w) => w.id));

/** Run every robot on the algorithms that pass `pick`. */
module.exports = function robots(pick) {
  const algorithms = FWS.algorithms.filter(pick);
  for (const alg of algorithms) {
    test(`${alg.id}: a robot that is right is never corrected`, () => {
      for (let i = 0; i < RUNS; i++) {
        const input = FWS.problem(alg, FWS.rng(i));
        const rows = rowsOf(FWS.trace(alg, input));
        assert.equal(FWS.check(alg, input, rows, { done: true }).status, "right");
        for (let n = 1; n < rows.length; n++) assert.equal(FWS.check(alg, input, rows.slice(0, n)).status, "so-far");
      }
    });

    for (const wrong of alg.wrong) {
      test(`${alg.id}: finds "${wrong.id}"`, () => {
        let shown = 0;
        let alone = 0;
        for (let i = 0; i < RUNS; i++) {
          const input = FWS.problem(alg, FWS.rng(i));
          const rows = rowsOf(FWS.trace(alg, input, wrong.rules));
          const result = FWS.check(alg, input, rows, { done: true });
          if (result.status === "right") continue; // The wrong rule happened to give the right answer.
          shown++;
          assert.ok(ids(result).includes(wrong.id), `problem ${i} blamed ${ids(result)} instead`);
          const others = ids(result).filter((id) => id !== wrong.id);
          if (!others.length) alone++;
          else {
            // One more problem, picked for these causes, must settle it.
            const next = FWS.problem(alg, FWS.rng(`next ${i}`), [wrong.id, ...others]);
            const answer = FWS.check(alg, next, rowsOf(FWS.trace(alg, next, wrong.rules)), { done: true });
            assert.deepEqual(ids(answer), [wrong.id], `the follow-up to problem ${i} did not settle it`);
          }
        }
        assert.ok(shown >= RUNS * 0.9, `only ${shown} of ${RUNS} problems showed this wrong rule`);
      });
    }

    test(`${alg.id}: one slip is placed on the right step`, () => {
      let slips = 0;
      let blamed = 0;
      for (let i = 0; i < RUNS; i++) {
        const rng = FWS.rng(`slip ${i}`);
        const input = FWS.problem(alg, rng);
        const { rows, at } = slipOnce(alg, input, rng);
        if (!rows) continue;
        const result = FWS.check(alg, input, rows);
        slips++;
        assert.equal(result.first, at, `problem ${i}`);
        assert.deepEqual(result.wrongSteps, [at], "the steps after a slip follow from it");
        if (result.verdict === "rule") blamed++;
      }
      // A slip can look like a wrong rule by chance, but not often.
      assert.ok(slips > RUNS / 2, `only ${slips} slips were made`);
      assert.ok(blamed <= slips * 0.25, `${blamed} of ${slips} slips were blamed on a wrong rule`);
    });

    test(`${alg.id}: every wrong rule is explained in words`, () => {
      for (const wrong of alg.wrong) {
        assert.ok(wrong.name && wrong.fix, `${wrong.id} needs a name and a fix`);
        for (let i = 0; i < 40; i++) {
          const input = FWS.problem(alg, FWS.rng(i));
          const rows = rowsOf(FWS.trace(alg, input, wrong.rules));
          const result = FWS.check(alg, input, rows, { done: true });
          if (result.status === "right") continue;
          const text = FWS.explain(alg, input, rows, result, result.causes.find((c) => c.wrong[0].id === wrong.id));
          for (const line of [wrong.name, wrong.fix, text]) {
            assert.equal(typeof line, "string");
            assert.ok(line.length > 8, `${wrong.id}: "${line}" is too short`);
            assert.doesNotMatch(line, /undefined|NaN|null|\[object|\u00b7/, `${wrong.id}: ${line}`);
            assert.match(line, /[.?!]$/, `${wrong.id}: "${line}" needs an ending`);
          }
        }
      }
    });
  }

  for (const alg of algorithms) {
    test(`${alg.id}: nonsense answers never crash it`, () => {
      for (let i = 0; i < RUNS; i++) {
        const rng = FWS.rng(`junk ${i}`);
        const input = alg.make(rng);
        const rows = Array.from({ length: rng.int(1, 9) }, (_, n) =>
          alg.columns(input, n).map(() => rng.pick(["", "x", "-5", "999", "1", "3", "A", "left", "0.5"])));
        assert.equal(typeof FWS.check(alg, input, rows, { done: true }).status, "string");
      }
    });
  }
};

/** A student who knows the rule, writes one wrong thing, then carries on correctly from it. */
function slipOnce(alg, input, rng) {
  const length = FWS.trace(alg, input).length;
  if (length < 2) return {};
  const at = rng.int(0, length - 2);
  const rows = [];
  let state = alg.start(input);
  for (let i = 0; i < FWS.MAX_STEPS; i++) {
    const step = alg.next(state, alg.rules, input);
    if (!step) break;
    let row = step.row;
    if (i === at) {
      row = slipRow(alg, rng, step.row, input, i);
      if (!row || FWS.same(row, step.row)) return {};
    }
    rows.push(row);
    state = alg.adopt(step.state, row, input);
  }
  return rows.length > 1 ? { rows, at } : {};
}

/** One believable mistake: two list numbers swapped, a number a little off, or the other choice. */
function slipRow(alg, rng, row, input, index) {
  const columns = alg.columns(input, index);
  const out = [...row];
  const inList = columns.flatMap((c, i) => (c.list ? [i] : []));
  if (inList.length) {
    const [i, j] = rng.shuffle(inList);
    [out[i], out[j]] = [out[j], out[i]];
    return out;
  }
  const i = rng.int(0, columns.length - 1);
  out[i] = columns[i].options
    ? rng.pick(columns[i].options.filter((option) => !FWS.same([option], [row[i]])))
    : Math.max(0, Number(row[i]) + rng.pick([-2, -1, 1, 2, 3]));
  return out;
}
