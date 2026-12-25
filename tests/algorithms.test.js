// The correct version of each algorithm, checked against a separate, simpler method.
const test = require("node:test");
const assert = require("node:assert/strict");
const FWS = require("./shared/load.js")();

const RUNS = 300;
const sorted = (list) => [...list].sort((a, b) => a - b);

/** Run a check on many made-up problems. */
function many(id, check) {
  test(id, () => {
    const alg = FWS.find(id);
    assert.ok(alg, `${id} is missing`);
    for (let i = 0; i < RUNS; i++) {
      const input = alg.make(FWS.rng(`${id} ${i}`));
      assert.equal(alg.problemWith(input), "", "a made-up problem must pass its own input check");
      const steps = FWS.trace(alg, input);
      assert.ok(steps.length > 0 && steps.length < FWS.MAX_STEPS, "must end");
      check(input, steps, alg);
    }
  });
}

const last = (steps) => steps.at(-1);

many("binary-search", ({ list, target }, steps) => {
  const middle = last(steps).row[2];
  if (list.includes(target)) assert.equal(list[middle], target);
  else assert.ok(steps.every((s) => list[s.row[2]] !== target));
  assert.ok(steps.length <= Math.ceil(Math.log2(list.length + 1)));
});

for (const id of ["selection-sort", "insertion-sort", "bubble-sort"]) {
  many(id, ({ list }, steps) => {
    assert.deepEqual(last(steps).row, sorted(list));
    assert.equal(steps.length, list.length - 1);
  });
}

many("quick-sort", ({ list }, steps) => {
  assert.deepEqual(last(steps).row.slice(0, list.length), sorted(list));
  for (const { row } of steps) {
    // After a partition, everything left of the pivot is no larger and everything right is larger.
    const at = row.at(-1);
    const pivot = row[at];
    assert.equal(sorted(list)[at], pivot, "a pivot lands on its final place");
  }
});

many("merge-sort", ({ list }, steps) => {
  assert.deepEqual(last(steps).row, sorted(list));
  assert.equal(steps.length, list.length - 1);
});

many("heapify", ({ list }, steps) => {
  const heap = last(steps).row;
  assert.deepEqual(sorted(heap), sorted(list));
  heap.forEach((value, i) => i && assert.ok(heap[(i - 1) >> 1] >= value, "every parent is at least its child"));
  assert.equal(steps.length, Math.floor(list.length / 2));
});

// ---- Trees ----

/** A plain search tree to compare with: { key, left, right }. */
const grow = (keys) => {
  const add = (node, key) => {
    if (!node) return { key };
    const side = key < node.key ? "left" : "right";
    node[side] = add(node[side], key);
    return node;
  };
  return keys.reduce(add, null);
};
const inOrder = (node) => (node ? [...inOrder(node.left), node.key, ...inOrder(node.right)] : []);
const findIn = (node, key) => (!node || node.key === key ? node : findIn(key < node.key ? node.left : node.right, key));

many("bst-insert", ({ keys }, steps) => {
  const tree = grow(keys);
  steps.forEach(({ row: [parent, side] }, i) => assert.equal(findIn(tree, parent)[side].key, keys[i + 1]));
  assert.equal(steps.length, keys.length - 1);
});

many("bst-delete", ({ keys, remove }, steps, alg) => {
  const left = new Set(keys);
  steps.forEach(({ row, state }, i) => {
    left.delete(remove[i]);
    assert.deepEqual(alg.keysInOrder(state.tree), sorted([...left]), "still a search tree after deleting");
    assert.ok(row[0] === "nothing" || left.has(row[0]));
  });
  assert.equal(steps.length, remove.length);
});

const walk = {
  preorder: (t) => (t ? [t.key, ...walk.preorder(t.left), ...walk.preorder(t.right)] : []),
  inorder: (t) => (t ? [...walk.inorder(t.left), t.key, ...walk.inorder(t.right)] : []),
  postorder: (t) => (t ? [...walk.postorder(t.left), ...walk.postorder(t.right), t.key] : []),
};
for (const id of Object.keys(walk)) {
  many(id, ({ tree }, steps) => assert.deepEqual(steps.map((s) => s.row[0]), walk[id](tree)));
}

// ---- Hashing ----

function slots(keys, size, place) {
  const table = Array(size).fill(null);
  return keys.map((key) => {
    for (let i = 0; i < size * size; i++) {
      const slot = place(key, i) % size;
      if (table[slot] === null) {
        table[slot] = key;
        return slot;
      }
    }
    throw new Error(`no free slot for ${key}`);
  });
}
const hashing = {
  "linear-probing": (size) => (key, i) => (key % size) + i,
  "quadratic-probing": (size) => (key, i) => (key % size) + i * i,
  "double-hashing": (size) => (key, i) => (key % size) + i * (7 - (key % 7)),
};
for (const [id, place] of Object.entries(hashing)) {
  many(id, ({ keys, size }, steps) => {
    assert.deepEqual(steps.map((s) => s.row[0]), slots(keys, size, place(size)));
    assert.ok(new Set(keys.map((key) => key % size)).size < keys.length, "needs at least one collision");
  });
}

// ---- Graphs ----

const nodesOf = (edges) => [...new Set(edges.flatMap(([a, b]) => [a, b]))].sort();
const nextTo = (edges, node) => edges.flatMap(([a, b]) => (a === node ? [b] : b === node ? [a] : [])).sort();

many("bfs", ({ edges, from }, steps) => {
  const seen = [from];
  for (const node of seen) for (const other of nextTo(edges, node)) if (!seen.includes(other)) seen.push(other);
  assert.deepEqual([from, ...steps.map((s) => s.row[0])], seen);
  assert.equal(seen.length, nodesOf(edges).length);
});

many("dfs", ({ edges, from }, steps) => {
  const seen = [];
  const visit = (node) => {
    seen.push(node);
    for (const other of nextTo(edges, node)) if (!seen.includes(other)) visit(other);
  };
  visit(from);
  assert.deepEqual([from, ...steps.map((s) => s.row[0])], seen);
});

many("dijkstra", ({ edges, from }, steps) => {
  // Bellman-Ford: relax every edge until nothing changes.
  const distance = Object.fromEntries(nodesOf(edges).map((node) => [node, node === from ? 0 : Infinity]));
  for (const _ of nodesOf(edges)) for (const [a, b, weight] of edges) {
    distance[b] = Math.min(distance[b], distance[a] + weight);
    distance[a] = Math.min(distance[a], distance[b] + weight);
  }
  for (const { row: [node, total] } of steps) assert.equal(total, distance[node]);
  const totals = steps.map((s) => s.row[1]);
  assert.deepEqual(totals, sorted(totals), "nodes are settled nearest first");
  assert.equal(steps.length, nodesOf(edges).length - 1);
});

// ---- Master Theorem ----

many("master-theorem", ({ cases }, steps) => {
  steps.forEach(({ row: [exponent, bigger, power, log] }, i) => {
    const { a, b, d } = cases[i];
    assert.ok(Math.abs(b ** exponent - a) < 1e-9, "b to that power is a");
    assert.equal(bigger, exponent > d ? "log_b(a)" : exponent < d ? "d" : "equal");
    assert.equal(power, Math.max(exponent, d));
    assert.equal(log, exponent === d ? "yes" : "no");
  });
  assert.deepEqual(new Set(steps.map((s) => s.row[1])).size, 3, "one of each case");
});
