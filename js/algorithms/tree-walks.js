// Preorder, inorder and postorder walks of a binary tree. Each row is the next node visited.
(function () {
  const walks = {
    pre: (t, first) => [t.key, ...sides(t, first).flatMap((side) => order(side, "pre", first))],
    in: (t, first) => {
      const [a, b] = sides(t, first);
      return [...order(a, "in", first), t.key, ...order(b, "in", first)];
    },
    post: (t, first) => [...sides(t, first).flatMap((side) => order(side, "post", first)), t.key],
    levels: (t) => levels(t).flat(),
    "bottom-up": (t) => levels(t).reverse().flat(),
  };
  const sides = (t, first) => (first === "left" ? [t.left, t.right] : [t.right, t.left]);
  const order = (tree, visit, first) => (tree ? walks[visit](tree, first) : []);
  function levels(tree) {
    const out = [];
    for (let level = [tree]; level.length; level = level.flatMap((t) => [t.left, t.right].filter(Boolean))) out.push(level.map((t) => t.key));
    return out;
  }

  /** A random tree that is not a search tree, so the walk can't be guessed by sorting. */
  function randomTree(rng) {
    const [root, ...rest] = rng.shuffle([..."ABCDEFGH"]).map((key) => ({ key }));
    const depth = new Map([[root, 0]]);
    for (const node of rest) {
      const free = [...depth].filter(([, d]) => d < 3).flatMap(([t]) => ["left", "right"].filter((side) => !t[side]).map((side) => [t, side]));
      const [parent, side] = rng.pick(free);
      parent[side] = node;
      depth.set(node, depth.get(parent) + 1);
    }
    return root;
  }

  const other = (visit, name, words) => ({
    id: `walks-${name}`,
    rules: { visit },
    name: `You use the order of ${/^[aeiou]/.test(name) ? "an" : "a"} ${name} walk.`,
    because: ({ row: [node] }) => `${node} comes next when the order is ${words}.`,
  });
  const PRE = other("pre", "preorder", "node, left side, right side");
  const IN = other("in", "inorder", "left side, node, right side");
  const POST = other("post", "postorder", "left side, right side, node");
  const LEVELS = {
    id: "walks-by-level",
    rules: { visit: "levels" },
    name: "You read the tree level by level.",
    because: ({ row: [node] }) => `${node} comes next when you read each level from left to right.`,
  };
  const BOTTOM_UP = {
    id: "walks-bottom-up",
    rules: { visit: "bottom-up" },
    name: "You read the levels from the bottom up.",
    because: ({ row: [node] }) => `${node} comes next when you start with the lowest level and move up.`,
  };
  const RIGHT_FIRST = {
    id: "right-side-first",
    rules: { first: "right" },
    name: "You do the right side before the left side.",
    because: ({ row: [node] }) => `${node} comes next when the right side goes first.`,
  };

  const keysOf = (tree) => order(tree, "levels");
  const asMap = (tree) => (tree ? { [tree.key]: { left: tree.left?.key, right: tree.right?.key }, ...asMap(tree.left), ...asMap(tree.right) } : {});

  const walk = (id, visit, words, wrong) => FWS.add({
    id,
    title: `${id[0].toUpperCase()}${id.slice(1)} walk`,
    group: "Trees and heaps",
    blurb: `Visit every node: ${words}.`,
    how: `For every node, the order is ${words}. A side means that whole branch, walked in the same way. Write the nodes in the order they are visited.`,
    step: "Visit",
    fields: [{ name: "tree", label: "Tree, level by level, with - for an empty place", type: "tree" }],
    rules: { visit, first: "left", missed: "back" },
    // After a forgotten node, a student can go back for it at once or carry on and add it at the end.
    alsoRight: [{ missed: "later" }],
    wrong: wrong.map((w) => ({ ...w, fix: `The order is ${words}, and the same again inside every branch.` })),
    make: (rng) => ({ tree: randomTree(rng) }),
    problemWith({ tree }) {
      if (!tree) return "Start with the root. Every other node needs a parent above it.";
      const keys = keysOf(tree);
      if (keys.length < 3 || keys.length > 15) return `Use 3 to 15 nodes. You have ${keys.length}.`;
      return new Set(keys.map((key) => String(key).toLowerCase())).size === keys.length ? "" : "Give every node a different name.";
    },
    rows: ({ tree }) => keysOf(tree).length,
    columns: ({ tree }) => [{ label: "Node", options: keysOf(tree) }],
    start: () => ({ seen: [], node: null }),
    repeats: ({ seen }, row) => seen.some((key) => FWS.same([key], [row[0]])),
    next({ seen, node: last }, rules, { tree }) {
      const all = order(tree, rules.visit, rules.first);
      const open = all.filter((key) => !seen.includes(key));
      const node = (rules.missed === "later" && open.find((key) => all.indexOf(key) > all.indexOf(last))) || open[0];
      return node === undefined ? null : { state: { seen: [...seen, node], node }, row: [node] };
    },
    adopt(state, row, { tree }) {
      const node = keysOf(tree).find((key) => FWS.same([key], [row[0] ?? ""]));
      const before = state.seen.slice(0, -1);
      if (node === undefined) return state;
      return before.includes(node) ? { seen: before, node: before.at(-1) } : { seen: [...before, node], node };
    },
    figure: ({ tree }, { seen }) => ({ type: "tree", root: tree.key, tree: asMap(tree), done: seen }),
  });

  walk("preorder", "pre", "node, left side, right side", [IN, POST, LEVELS, RIGHT_FIRST]);
  walk("inorder", "in", "left side, node, right side", [PRE, POST, LEVELS, RIGHT_FIRST]);
  walk("postorder", "post", "left side, right side, node", [PRE, IN, BOTTOM_UP, RIGHT_FIRST]);
})();
