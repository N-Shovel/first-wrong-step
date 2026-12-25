// Explanations make claims about the student's own numbers. These tests check the claims that
// depend on the situation, on many problems, by working the fact out again in a simpler way.
const test = require("node:test");
const assert = require("node:assert/strict");
const FWS = require("./shared/load.js")();

/** Call `check` with every explanation of one wrong rule and the state it talks about. */
function claims(algId, wrongId, check) {
  test(`${algId}: the words for "${wrongId}" are true`, () => {
    const alg = FWS.find(algId);
    const wrong = alg.wrong.find((w) => w.id === wrongId);
    let seen = 0;
    for (let i = 0; i < 300; i++) {
      const input = alg.make(FWS.rng(`claim ${i}`));
      const rows = FWS.trace(alg, input, wrong.rules).map((s) => s.row);
      const result = FWS.check(alg, input, rows, { done: true });
      const cause = result.causes.find((c) => c.wrong[0] === wrong);
      if (result.status !== "wrong" || !cause) continue;
      seen++;
      check({ input, rows, index: result.first, text: FWS.explain(alg, input, rows, result, cause), before: result.before });
    }
    assert.ok(seen > 30, `only ${seen} cases`);
  });
}
const linesAt = (edges, node) => edges.flatMap(([a, b, w]) => (a === node ? [[b, w]] : b === node ? [[a, w]] : []));

claims("dijkstra", "never-updates", ({ input, text, before }) => {
  const [, node, old] = text.match(/^You still count ([A-Z]) as (\d+) away/);
  const ways = Object.keys(before.far).flatMap((via) => linesAt(input.edges, via).filter(([n]) => n === node).map(([, w]) => before.far[via] + w));
  assert.equal(before.far[node], undefined, `${node} is unfinished`);
  assert.equal(ways[0], Number(old), "that was the first way found");
  assert.ok(Math.min(...ways) < Number(old), "there is a shorter way by now");
});

claims("dijkstra", "shortest-line-first", ({ input, text, before }) => {
  const [, node] = text.match(/^The line to ([A-Z]) is the shortest/);
  const open = Object.keys(before.far).flatMap((via) => linesAt(input.edges, via).filter(([n]) => before.far[n] === undefined));
  assert.equal(Math.min(...open.filter(([n]) => n === node).map(([, w]) => w)), Math.min(...open.map(([, w]) => w)));
});

for (const [algId, wrongId, older] of [["bfs", "goes-deep", false], ["dfs", "goes-wide", true]]) {
  claims(algId, wrongId, ({ input, rows, index, before }) => {
    // The chosen node hangs on an older (or newer) node than another one that still has free neighbours.
    const free = before.seen.filter((n) => linesAt(input.edges, n).some(([m]) => !before.seen.includes(m)));
    const chosen = older ? free[0] : free.at(-1);
    assert.ok(linesAt(input.edges, chosen).some(([n]) => n === rows[index][0]));
    assert.ok(free.length > 1);
  });
}

claims("heapify", "min-heap", ({ input, rows, index }) => {
  const parent = Math.floor(input.list.length / 2) - 1 - index;
  const children = [2 * parent + 1, 2 * parent + 2].filter((i) => i < input.list.length);
  assert.ok(children.every((i) => rows[index][i] > rows[index][parent]), "the smaller number is on top");
});

claims("heapify", "sinks-once", ({ input, rows, index, before }) => {
  const parent = Math.floor(input.list.length / 2) - 1 - index;
  const now = rows[index].indexOf(before.list[parent]);
  assert.ok([2 * now + 1, 2 * now + 2].some((i) => rows[index][i] > rows[index][now]));
});

claims("selection-sort", "shifts-instead", ({ rows, index, text, before }) => {
  const [, front, others] = text.match(/^You put (\d+) in front, and (.+) moved along/);
  assert.equal(Number(front), rows[index][index]);
  assert.deepEqual(others.match(/\d+/g).map(Number), rows[index].filter((value, i) => i > index && value !== before.list[i]));
});

claims("bubble-sort", "largest-straight-to-end", ({ rows, index, text, before }) => {
  const changed = rows[index].filter((value, i) => value !== before.list[i]);
  assert.match(text, changed.length ? new RegExp(`^Only ${FWS.words(changed)} moved`) : /you changed nothing/);
});

claims("quick-sort", "slides-pivot-in", ({ rows, index, text, before, input }) => {
  const now = index ? rows[index - 1].slice(0, -1) : input.list;
  const pivot = Number(text.match(/^You slid (\d+)/)[1]);
  assert.ok(now.indexOf(pivot) > rows[index].indexOf(pivot), "the pivot moved to the left");
});

claims("bst-delete", "takes-right-child", ({ rows, index, before }) => {
  assert.notEqual(before.tree.nodes[rows[index][0]].left, undefined, "the right child has a smaller key below it");
});

/** Robots that follow two wrong rules at once. Call `check` with each explanation of such a pair. */
function pairs(alg, check) {
  for (const a of alg.wrong) for (const b of alg.wrong.slice(alg.wrong.indexOf(a) + 1)) {
    if (Object.keys(a.rules).some((key) => key in b.rules)) continue;
    for (let i = 0; i < 40; i++) {
      const input = alg.make(FWS.rng(`pair ${i}`));
      const rows = FWS.trace(alg, input, { ...a.rules, ...b.rules }).map((s) => s.row);
      const result = FWS.check(alg, input, rows, { done: true });
      for (const cause of result.causes) if (cause.wrong.length === 2) check({ input, rows, text: FWS.explain(alg, input, rows, result, cause) });
    }
  }
}

for (const alg of FWS.algorithms) {
  test(`${alg.id}: two wrong rules together are explained in words`, () => {
    pairs(alg, ({ text }) => {
      assert.doesNotMatch(text, /undefined|NaN|null/);
      assert.match(text, /[.?!]$/);
    });
  });
}

for (const id of ["linear-probing", "quadratic-probing", "double-hashing"]) {
  test(`${id}: with two wrong rules, a slot that "already holds" a key really does`, () => {
    let seen = 0;
    pairs(FWS.find(id), ({ input, rows, text }) => {
      const [, key, slot, holds] = text.match(/(?:Insert (\d+): )?Slot (\d+) already holds (\S+)\.$/) ?? [];
      if (slot === undefined) return;
      seen++;
      const index = key === undefined ? rows.length : input.keys.indexOf(Number(key));
      assert.ok(rows.slice(0, index).some(([s], i) => s === Number(slot) && input.keys[i] === Number(holds)), text);
    });
    assert.ok(seen > 5, `only ${seen} cases`);
  });
}

test("with two wrong rules, the earlier step is explained first", () => {
  let later = 0;
  pairs(FWS.find("binary-search"), ({ text }) => {
    if (!text.includes("Look ")) return;
    later++;
    assert.doesNotMatch(text, /^Look /, "the first wrong step has no label, so it must come first");
  });
  assert.ok(later > 5, `only ${later} cases`);
});
