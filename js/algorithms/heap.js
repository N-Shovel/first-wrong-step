// Building a max heap from the bottom up. Each row is the whole list after fixing one parent.
(function () {
  function sink(list, from, { child, depth, type, numbering }) {
    const wins = (a, b) => (type === "max" ? a > b : a < b);
    let at = from;
    for (;;) {
      const first = numbering === "zero" ? 2 * at + 1 : 2 * at;
      const children = [first, first + 1].filter((i) => i < list.length && i !== at);
      if (!children.length) return;
      let pick = children[0];
      if (children.length > 1) {
        const [left, right] = children;
        if (child === "best") pick = wins(list[right], list[left]) ? right : left;
        else pick = wins(list[left], list[at]) ? left : right;
      }
      if (!wins(list[pick], list[at])) return;
      [list[at], list[pick]] = [list[pick], list[at]];
      if (depth === "one") return;
      at = pick;
    }
  }

  function rise(list, from, type) {
    let at = from;
    while (at > 0) {
      const parent = (at - 1) >> 1;
      if (type === "max" ? list[at] <= list[parent] : list[at] >= list[parent]) return;
      [list[at], list[parent]] = [list[parent], list[at]];
      at = parent;
    }
  }

  FWS.add({
    id: "heapify",
    title: "Build a max heap",
    group: "Trees and heaps",
    blurb: "Turn a list into a heap, one parent at a time.",
    how: "Positions count from 0, so the children of i are 2i + 1 and 2i + 2. Start at the last parent and go back to position 0. Let each parent sink: swap it with its larger child until no child is larger. Write the whole list after each parent, even if nothing moved.",
    step: "Parent",
    fields: [{ name: "list", label: "List", type: "list" }],

    rules: { child: "best", depth: "all", type: "max", order: "last-first", numbering: "zero" },
    wrong: [
      {
        id: "first-larger-child",
        rules: { child: "first" },
        name: "You swap with the first child that is larger, not the largest one.",
        because: () => "You swapped with the left child although the right child was larger.",
        fix: "Compare both children first, and swap with the larger one.",
      },
      {
        id: "sinks-once",
        rules: { depth: "one" },
        name: "You stop after one swap.",
        because: () => "The number you moved down still has a larger child below it.",
        fix: "Keep sinking the same number until no child is larger.",
      },
      {
        id: "min-heap",
        rules: { type: "min" },
        name: "You build a min heap.",
        because: () => "You moved the smaller number up.",
        fix: "In a max heap the larger number goes up, and the largest ends at position 0.",
      },
      {
        id: "starts-at-the-top",
        rules: { order: "first-first" },
        name: "You start at the top.",
        because: ({ row }) => `Your first step already fixes position 0: ${row.join(", ")}.`,
        fix: "Start at the last parent. The parts below must be heaps before you fix the top.",
      },
      {
        id: "children-of-one-based",
        rules: { numbering: "one" },
        name: "You use 2i and 2i + 1 for the children.",
        because: () => "That works when positions count from 1. Here they count from 0.",
        fix: "Counting from 0, the children of i are 2i + 1 and 2i + 2.",
      },
      {
        id: "inserts-one-by-one",
        kind: "convention",
        rules: { order: "insert" },
        name: "You add the numbers one at a time and let each one rise.",
        because: () => "This also builds a heap, and some books teach it, but the steps are different.",
        fix: "This exercise starts with the full list and lets each parent sink.",
      },
    ],

    make: (rng) => ({ list: rng.distinct(rng.int(8, 9), 1, 60) }),
    problemWith: ({ list }) => FWS.listProblem(list, { max: 12 }),
    columns: ({ list }) => FWS.listColumns(list),
    start: ({ list }) => ({ list, done: 0 }),
    next(state, rules) {
      const list = [...state.list];
      const parents = Math.floor(list.length / 2);
      if (state.done >= (rules.order === "insert" ? list.length - 1 : parents)) return null;
      if (rules.order === "insert") rise(list, state.done + 1, rules.type);
      else sink(list, rules.order === "last-first" ? parents - 1 - state.done : state.done, rules);
      return { state: { list, done: state.done + 1 }, row: list };
    },
    adopt: (state, row) => ({ ...state, list: FWS.takeList(row, state.list) }),
  });
})();
