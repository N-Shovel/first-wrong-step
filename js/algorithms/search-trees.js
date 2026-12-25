// Binary search trees: inserting keys, and deleting them.
(function () {
  const known = (tree, key) => typeof key === "number" && Object.hasOwn(tree, key);

  // ---- Insert. A tree is { key: { left, right } }. Each row is the new key's parent and side. ----

  function findPlace(state, key, { compare, from, look }) {
    const { tree, order } = state;
    if (look === "first-free") {
      for (const parent of order) for (const side of ["left", "right"]) if (tree[parent][side] === undefined) return [parent, side];
    }
    const sideOf = (node) => ((key < node) === (compare === "smaller-left") ? "left" : "right");
    let node = from === "root" ? order[0] : order.at(-1);
    let side = sideOf(node);
    while (tree[node][side] !== undefined) {
      node = tree[node][side];
      if (look === "every-node") side = sideOf(node);
    }
    return [node, side];
  }

  const attach = ({ tree, order }, key, [parent, side]) => ({
    tree: { ...tree, [parent]: { ...tree[parent], [side]: key }, [key]: {} },
    order: [...order, key],
  });

  FWS.add({
    id: "bst-insert",
    title: "Search tree: insert",
    group: "Trees and heaps",
    blurb: "Find where each new key hangs in the tree.",
    how: "Start every key at the root. Go left if it is smaller, right if it is larger, until you reach an empty place. The first key is the root. For each key after it, write its parent and which side it hangs on.",
    step: (index, { keys }) => `Insert ${keys[index + 1] ?? "?"}`,
    fields: [{ name: "keys", label: "Keys, in order", type: "list" }],

    rules: { compare: "smaller-left", from: "root", look: "every-node" },
    wrong: [
      {
        id: "sides-swapped",
        rules: { compare: "smaller-right" },
        name: "You send smaller keys to the right.",
        because: ({ input, index, row: [parent, side] }) => `You compared ${input.keys[index + 1]} with ${parent} and hung it on the ${side}.`,
        fix: "Smaller keys go left, larger keys go right.",
      },
      {
        id: "starts-at-last-key",
        rules: { from: "last" },
        name: "You start from the key you inserted last.",
        because: ({ input, index }) => `You started at ${input.keys[index]}, the key before this one.`,
        fix: "Every key starts at the root, even if the last one is close by.",
      },
      {
        id: "compares-only-with-root",
        rules: { look: "root-only" },
        name: "You compare only with the root, then keep going the same way.",
        because: ({ input, index, row: [parent, side] }) => `You put ${input.keys[index + 1]} on the ${side} of ${parent} without comparing the two.`,
        fix: "Compare again at every node you reach.",
      },
      {
        id: "first-free-place",
        rules: { look: "first-free" },
        name: "You fill the first empty place, level by level.",
        because: ({ row: [parent, side] }) => `The ${side} of ${parent} was the first empty place, reading from the top. That is how a heap fills up.`,
        fix: "In a search tree the key's size decides the place, not the order.",
      },
    ],

    make: (rng) => ({ keys: rng.distinct(8, 1, 60) }),
    problemWith: ({ keys }) => FWS.listProblem(keys, { max: 12 }),
    rows: ({ keys }) => keys.length - 1,
    columns: () => [{ label: "Parent" }, { label: "Side", options: ["left", "right"] }],
    start: ({ keys }) => ({ tree: { [keys[0]]: {} }, order: [keys[0]], place: null, previous: null }),
    next(state, rules, { keys }) {
      const key = keys[state.order.length];
      if (key === undefined) return null;
      const place = findPlace(state, key, rules);
      return { state: { ...attach(state, key, place), place, previous: state }, row: place };
    },
    adopt(state, row, { keys }) {
      const { previous } = state;
      if (!previous) return state;
      const parent = FWS.toNumber(row[0]);
      const side = row[1];
      if (!known(previous.tree, parent) || !["left", "right"].includes(side) || previous.tree[parent][side] !== undefined) return state;
      return { ...attach(previous, keys[previous.order.length], [parent, side]), place: [parent, side], previous };
    },
    figure: ({ keys }, state) => ({ type: "tree", root: keys[0], tree: state.tree }),
  });

  // ---- Delete. Each row is the key that takes the deleted key's place. ----

  const parentOf = (tree, key) => {
    for (const [parent, sides] of Object.entries(tree)) for (const side of ["left", "right"]) if (sides[side] === key) return [Number(parent), side];
    return null;
  };
  const edge = (tree, from, side) => {
    let node = from;
    while (tree[node][side] !== undefined) node = tree[node][side];
    return node;
  };
  const below = (tree, key) => (key === undefined ? [] : [key, ...below(tree, tree[key].left), ...below(tree, tree[key].right)]);
  const inOrder = ({ root, nodes }) => {
    const visit = (key) => (key === undefined ? [] : [...visit(nodes[key].left), key, ...visit(nodes[key].right)]);
    return visit(root);
  };

  function replacement(tree, key, rule) {
    const { left, right } = tree[key];
    if (left === undefined || right === undefined) return left ?? right ?? "nothing";
    return {
      successor: () => edge(tree, right, "left"),
      predecessor: () => edge(tree, left, "right"),
      "right-child": () => right,
      "left-child": () => left,
      "largest-right": () => edge(tree, right, "right"),
    }[rule]();
  }

  /** Put `key` where `gone` was. `key` leaves its old place first, and its own child moves up. */
  function removeKey({ root, nodes }, gone, key) {
    const out = structuredCloneOf(nodes);
    const hang = (from, to) => {
      const parent = parentOf(out, from);
      if (parent) out[parent[0]][parent[1]] = to;
      return parent;
    };
    let top = root;
    if (key === "nothing") {
      if (!hang(gone, undefined)) top = undefined;
      delete out[gone];
      return { root: top, nodes: out };
    }
    const own = out[key];
    if (out[gone].left === undefined || out[gone].right === undefined) {
      // One child: its whole branch moves up.
      if (!hang(gone, key)) top = key;
      delete out[gone];
      return { root: top, nodes: out };
    }
    if (own.left === undefined || own.right === undefined) hang(key, own.left ?? own.right);
    else {
      const next = edge(out, own.right, "left");
      const inside = removeKey({ root: key, nodes: pickBranch(out, key) }, key, next);
      hang(key, inside.root);
      for (const node of below(out, key)) delete out[node];
      Object.assign(out, inside.nodes);
    }
    out[key] = { ...out[gone] };
    if (!hang(gone, key)) top = key;
    delete out[gone];
    return { root: top, nodes: out };
  }
  const structuredCloneOf = (nodes) => Object.fromEntries(Object.entries(nodes).map(([key, sides]) => [key, { ...sides }]));
  const pickBranch = (nodes, key) => Object.fromEntries(below(nodes, key).map((node) => [node, { ...nodes[node] }]));

  const build = (keys) => {
    const insert = FWS.find("bst-insert");
    const steps = FWS.trace(insert, { keys });
    return { root: keys[0], nodes: steps.at(-1).state.tree };
  };

  FWS.add({
    id: "bst-delete",
    title: "Search tree: delete",
    group: "Trees and heaps",
    blurb: "Decide which key takes the empty place.",
    how: "A key without children leaves nothing behind. A key with one child is replaced by that child. A key with two children is replaced by the next larger key in the tree: go right once, then left as far as you can. The keys are deleted one after another, from the same tree. For each one, write the key that takes its place, or \"nothing\".",
    step: (index, { remove }) => `Delete ${remove[index] ?? "?"}`,
    fields: [
      { name: "keys", label: "Keys, in the order they were inserted", type: "list" },
      { name: "remove", label: "Keys to delete, in order", type: "list" },
    ],

    rules: { two: "successor" },
    wrong: [
      {
        id: "takes-right-child",
        rules: { two: "right-child" },
        name: "You move the right child up.",
        because: ({ input, index, row: [key] }) => `${key} is the right child of ${input.remove[index]}, but it has smaller keys on its left.`,
        fix: "From the right child, keep going left as far as you can.",
      },
      {
        id: "takes-left-child",
        rules: { two: "left-child" },
        name: "You move the left child up.",
        because: ({ input, index, row: [key] }) => `${key} is the left child of ${input.remove[index]}.`,
        fix: "The replacement is the smallest key on the right side.",
      },
      {
        id: "takes-largest-key",
        rules: { two: "largest-right" },
        name: "You take the largest key on the right side.",
        because: ({ row: [key] }) => `${key} is larger than everything on that side, so the others would hang on the wrong side of it.`,
        fix: "Take the smallest key on the right side.",
      },
      {
        id: "takes-predecessor",
        kind: "convention",
        rules: { two: "predecessor" },
        name: "You use the next smaller key.",
        because: ({ row: [key] }) => `${key} is the largest key on the left side. The tree stays correct, and some books do this.`,
        fix: "This exercise uses the next larger key.",
      },
    ],

    make(rng) {
      const keys = rng.distinct(11, 1, 60);
      const both = [];
      let tree = build(keys);
      const remove = [];
      // Mostly keys with two children, because that is where the rules differ.
      for (let i = 0; i < 3; i++) {
        both.length = 0;
        for (const key of inOrder(tree)) if (tree.nodes[key].left !== undefined && tree.nodes[key].right !== undefined) both.push(key);
        const key = both.length && i < 2 ? rng.pick(both) : rng.pick(inOrder(tree));
        remove.push(key);
        tree = removeKey(tree, key, replacement(tree.nodes, key, "successor"));
      }
      return { keys, remove };
    },
    problemWith({ keys, remove }) {
      const missing = remove.find((key) => !keys.includes(key));
      if (missing !== undefined) return `${missing} is not in the tree.`;
      if (remove.length >= keys.length) return "Leave at least one key in the tree.";
      return FWS.listProblem(keys, { max: 12 }) || FWS.listProblem(remove, { min: 1, max: 6 });
    },
    rows: ({ remove }) => remove.length,
    columns: () => [{ label: "Takes its place", orNothing: true }],
    keysInOrder: inOrder,
    start: ({ keys }) => ({ tree: build(keys), done: 0, previous: null }),
    next(state, rules, { remove }) {
      const key = remove[state.done];
      if (key === undefined) return null;
      const next = replacement(state.tree.nodes, key, rules.two);
      return { state: { tree: removeKey(state.tree, key, next), done: state.done + 1, previous: state.tree }, row: [next] };
    },
    adopt(state, row, { remove }) {
      if (!state.previous) return state;
      const key = remove[state.done - 1];
      const chosen = FWS.toNumber(row[0]);
      const { nodes } = state.previous;
      const { left, right } = nodes[key];
      // Only a key with two children leaves a choice. Anything impossible falls back to the rule's own step.
      if (left === undefined || right === undefined || !below(nodes, key).includes(chosen) || chosen === key) return state;
      return { ...state, tree: removeKey(state.previous, key, chosen) };
    },
    figure: (_, state) => ({ type: "tree", root: state.tree.root, tree: state.tree.nodes }),
  });
})();
