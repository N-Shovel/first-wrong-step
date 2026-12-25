// Quick sort with the Lomuto partition and the last number as pivot.
// Each row is the whole list after one partition, then the position where the pivot landed.
(function () {
  const swap = (list, i, j) => ([list[i], list[j]] = [list[j], list[i]]);

  /** Partition list[low..high] in place and return where the pivot ends up. */
  function partition(list, low, high, { pivot, finish }) {
    if (pivot === "first") {
      let edge = low;
      for (let j = low + 1; j <= high; j++) if (list[j] < list[low]) swap(list, ++edge, j);
      swap(list, low, edge);
      return edge;
    }
    if (pivot === "middle") swap(list, Math.floor((low + high) / 2), high);
    const value = list[high];
    if (finish === "copy") {
      const part = list.slice(low, high);
      const small = part.filter((x) => x <= value);
      list.splice(low, high - low + 1, ...small, value, ...part.filter((x) => x > value));
      return low + small.length;
    }
    let edge = low - 1;
    for (let j = low; j < high; j++) if (list[j] <= value) swap(list, ++edge, j);
    if (finish === "none") return high;
    if (finish === "insert") {
      list.splice(high, 1);
      list.splice(edge + 1, 0, value);
      return edge + 1;
    }
    const place = finish === "one-short" ? Math.max(edge, low) : edge + 1;
    swap(list, place, high);
    return place;
  }

  FWS.add({
    id: "quick-sort",
    title: "Quick sort",
    group: "Sorting",
    blurb: "Split the list around a pivot, then do the same to each side.",
    how: "The pivot is the last number of the part. Go through the part from left to right and swap each number that is not larger than the pivot into the front section. Then swap the pivot with the first larger number. Do the left part first, then the right part. Skip parts with one number. Write the whole list after each partition, and the position where the pivot landed. Positions count from 0.",
    step: "Partition",
    fields: [{ name: "list", label: "List", type: "list" }],

    rules: { pivot: "last", finish: "swap", order: "left", count: "zero" },
    wrong: [
      {
        id: "copies-in-order",
        kind: "convention",
        rules: { finish: "copy" },
        name: "You copy the numbers into a small group and a large group, in their old order.",
        because: ({ row }) => `The numbers after ${row[row.at(-1)]} kept their old order. Swapping usually mixes them. Some books copy like this.`,
        fix: "This exercise swaps inside the list, so the larger numbers can change order.",
      },
      {
        id: "leaves-pivot-at-end",
        rules: { finish: "none" },
        name: "You leave the pivot at the end.",
        because: ({ row }) => `The pivot ${row[row.at(-1)]} is still in the last place of its part.`,
        fix: "After the pass, swap the pivot with the first number that is larger than it.",
      },
      {
        id: "pivot-one-short",
        rules: { finish: "one-short" },
        name: "You swap the pivot with the last smaller number.",
        because: ({ row }) => `The pivot ${row[row.at(-1)]} landed one place too early, and a smaller number is now to its right.`,
        fix: "The pivot belongs one place after the last smaller number.",
      },
      {
        id: "slides-pivot-in",
        rules: { finish: "insert" },
        name: "You slide the pivot in and push the larger numbers along.",
        because: ({ row }) => `You slid ${row[row.at(-1)]} in front of the larger numbers. A swap exchanges it with only the first of them.`,
        fix: "Swap the pivot with the first larger number. The other larger numbers stay where they are.",
      },
      {
        id: "first-as-pivot",
        kind: "convention",
        rules: { pivot: "first" },
        name: "You use the first number as pivot.",
        because: ({ row }) => `You split around ${row[row.at(-1)]}. Many books do this.`,
        fix: "This exercise uses the last number of each part as pivot.",
      },
      {
        id: "middle-as-pivot",
        kind: "convention",
        rules: { pivot: "middle" },
        name: "You use the middle number as pivot.",
        because: ({ row }) => `You split around ${row[row.at(-1)]}. Some books do this.`,
        fix: "This exercise uses the last number of each part as pivot.",
      },
      {
        id: "right-part-first",
        kind: "convention",
        rules: { order: "right" },
        name: "You do the right part before the left part.",
        because: ({ row }) => `This step places ${row[row.at(-1)]}, from the right part. The list still ends up sorted.`,
        fix: "This exercise finishes the left part first.",
      },
      {
        id: "pivot-from-one",
        kind: "convention",
        rules: { count: "one" },
        name: "You count positions from 1.",
        because: ({ row, before }) => `The list has ${before.list.length} numbers, and you count the place of ${row[row.at(-1) - 1]} as ${row.at(-1)}. Some books do this.`,
        fix: "This exercise counts positions from 0.",
      },
    ],

    make: (rng) => ({ list: rng.distinct(7, 1, 40) }),
    problemWith: ({ list }) => FWS.listProblem(list),
    columns: ({ list }) => [...FWS.listColumns(list), { label: "pivot at" }],

    // `split` is the part that was just partitioned. Its two sides are added when the next step
    // starts, because they depend on where the student put the pivot.
    start: ({ list }) => ({ list, split: null, at: 0, todo: [[0, list.length - 1]] }),
    next(state, rules) {
      const todo = [...state.todo];
      if (state.split) {
        const [low, high] = state.split;
        const sides = [[low, state.at - 1], [state.at + 1, high]];
        todo.unshift(...(rules.order === "left" ? sides : sides.reverse()));
      }
      while (todo.length && todo[0][0] >= todo[0][1]) todo.shift();
      if (!todo.length) return null;
      const split = todo.shift();
      const list = [...state.list];
      const at = partition(list, ...split, rules);
      return { state: { list, split, at, todo }, row: [...list, rules.count === "one" ? at + 1 : at] };
    },
    adopt(state, row) {
      // With the right list, a wrong position is only a wrong position.
      if (FWS.same(row.slice(0, -1), state.list)) return state;
      const typed = FWS.toNumber(row.at(-1));
      const [low, high] = state.split ?? [0, -1];
      const at = Number.isInteger(typed) && typed >= low && typed <= high ? typed : state.at;
      return { ...state, list: FWS.takeList(row, state.list), at };
    },
  });
})();
