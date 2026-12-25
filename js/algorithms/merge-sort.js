// Merge sort, top down. Each row is the whole list after one merge.
(function () {
  /** Every merge as [low, middle, high, depth], in the order the rules do them. */
  function plan(count, { bigger, order }) {
    const merges = [];
    const visit = (low, high, depth) => {
      if (low >= high) return;
      const half = (low + high) / 2;
      const middle = bigger === "left" ? Math.floor(half) : Math.ceil(half) - 1;
      visit(low, middle, depth + 1);
      visit(middle + 1, high, depth + 1);
      merges.push([low, middle, high, depth]);
    };
    if (order === "pairs-first") {
      for (let width = 1; width < count; width *= 2)
        for (let low = 0; low + width < count; low += width * 2)
          merges.push([low, low + width - 1, Math.min(low + width * 2, count) - 1, 0]);
      return merges.map((merge) => [merge]);
    }
    visit(0, count - 1, 0);
    if (order !== "levels") return merges.map((merge) => [merge]);
    const depths = [...new Set(merges.map((merge) => merge[3]))].sort((a, b) => b - a);
    return depths.map((depth) => merges.filter((merge) => merge[3] === depth));
  }

  function mergeParts(left, right, way) {
    if (way === "join") return [...left, ...right];
    if (way === "whole-half") return left[0] <= right[0] ? [...left, ...right] : [...right, ...left];
    const out = [];
    const a = [...left];
    const b = [...right];
    let takeLeft = a[0] <= b[0];
    while (a.length && b.length) {
      if (way === "smallest") takeLeft = a[0] <= b[0];
      if (way === "largest") takeLeft = a[0] >= b[0];
      out.push(takeLeft ? a.shift() : b.shift());
      if (way === "turns") takeLeft = !takeLeft;
    }
    return [...out, ...a, ...b];
  }

  const changed = ({ before, row }) => FWS.words(row.filter((value, i) => value !== before.list[i]));

  FWS.add({
    id: "merge-sort",
    title: "Merge sort",
    group: "Sorting",
    blurb: "Split in halves, then merge the halves back in order.",
    how: "Split the list in half until each part has one number. When a part has an odd count, the left half gets the extra number. Finish the left half completely before the right half. Write the whole list after each merge, even if nothing moved.",
    step: "Merge",
    fields: [{ name: "list", label: "List", type: "list" }],

    rules: { bigger: "left", order: "left-half-first", take: "smallest" },
    wrong: [
      {
        id: "joins-without-comparing",
        rules: { take: "join" },
        name: "You put the halves side by side without comparing.",
        because: () => "Nothing changed place in this merge, but the two halves were out of order.",
        fix: "Compare the first number of each half, take the smaller one, and repeat.",
      },
      {
        id: "copies-whole-half",
        rules: { take: "whole-half" },
        name: "You compare only the first numbers, then copy a whole half.",
        because: ({ row }) => `After the first comparison, the rest of that half was copied at once: ${row.join(", ")}.`,
        fix: "Compare again after every number you take.",
      },
      {
        id: "takes-turns",
        rules: { take: "turns" },
        name: "You take turns between the halves.",
        because: ({ row }) => `You took one number from each half in turn: ${row.join(", ")}.`,
        fix: "Always take the smaller first number, even if it comes from the same half twice.",
      },
      {
        id: "descending",
        rules: { take: "largest" },
        name: "You sort from largest to smallest.",
        because: (c) => `This merge put the larger number first, so ${changed(c) || "nothing"} changed place.`,
        fix: "This exercise sorts from smallest to largest.",
      },
      {
        id: "pairs-first",
        kind: "convention",
        rules: { order: "pairs-first" },
        name: "You merge all the pairs first. That is bottom-up merge sort.",
        because: () => "You moved on to the next pair before the left half was finished. Some books teach it this way.",
        fix: "This exercise finishes the whole left half first.",
      },
      {
        id: "level-at-once",
        kind: "convention",
        rules: { order: "levels" },
        name: "You write several merges in one row.",
        because: (c) => `${changed(c) || "More than one part"} changed in one row, and that takes more than one merge.`,
        fix: "Write one row for each merge.",
      },
      {
        id: "right-half-bigger",
        kind: "convention",
        rules: { bigger: "right" },
        name: "You give the extra number to the right half.",
        because: ({ input }) => `With ${input.list.length} numbers the halves can't always be equal, and you made the right one bigger. Some books do this.`,
        fix: "This exercise gives the extra number to the left half.",
      },
    ],

    make: (rng) => ({ list: rng.distinct(rng.int(6, 7), 1, 40) }),
    problemWith: ({ list }) => FWS.listProblem(list),
    columns: ({ list }) => FWS.listColumns(list),
    start: ({ list }) => ({ list, merges: 0 }),
    next(state, rules) {
      const group = plan(state.list.length, rules)[state.merges];
      if (!group) return null;
      const list = [...state.list];
      for (const [low, middle, high] of group)
        list.splice(low, high - low + 1, ...mergeParts(list.slice(low, middle + 1), list.slice(middle + 1, high + 1), rules.take));
      return { state: { list, merges: state.merges + 1 }, row: list };
    },
    adopt: (state, row) => ({ ...state, list: FWS.takeList(row, state.list) }),
  });
})();
