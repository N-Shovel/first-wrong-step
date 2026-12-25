// Selection, insertion and bubble sort. Each row is the whole list after one pass.
(function () {
  const swap = (list, i, j) => {
    const out = [...list];
    [out[i], out[j]] = [out[j], out[i]];
    return out;
  };
  const move = (list, from, to) => {
    const out = [...list];
    out.splice(to, 0, ...out.splice(from, 1));
    return out;
  };
  /** Position of the smallest (or largest) number from low to high. */
  const best = (list, low, high, largest = false) => {
    let at = low;
    for (let i = low + 1; i <= high; i++) if (largest ? list[i] > list[at] : list[i] < list[at]) at = i;
    return at;
  };
  const moved = (before, row) => FWS.words(row.filter((value, i) => value !== before[i]));

  /** What the three sorts share. Each one supplies pass(list, passNumber, rules, quiet): `quiet` if the last pass moved nothing. */
  const sort = (alg) => FWS.add({
    group: "Sorting",
    step: "Pass",
    fields: [{ name: "list", label: "List", type: "list" }],
    make: (rng) => ({ list: rng.distinct(6, 1, 40) }),
    problemWith: ({ list }) => FWS.listProblem(list),
    columns: ({ list }) => FWS.listColumns(list),
    start: ({ list }) => ({ list, passes: 0, was: [] }),
    next(state, rules) {
      if (state.passes >= state.list.length - 1) return null;
      const list = alg.pass(state.list, state.passes, rules, FWS.same(state.was, state.list));
      return list && { state: { list, passes: state.passes + 1, was: state.list }, row: list };
    },
    adopt: (state, row) => ({ ...state, list: FWS.takeList(row, state.list) }),
    ...alg,
  });

  const descending = {
    id: "descending",
    rules: { way: "down" },
    name: "You sort from largest to smallest.",
    because: () => "You put larger numbers before smaller ones.",
    fix: "This exercise sorts from smallest to largest.",
  };

  sort({
    id: "selection-sort",
    title: "Selection sort",
    blurb: "Find the smallest number left and swap it to the front.",
    how: "In each pass, find the smallest number in the unsorted part and swap it with the first unsorted number. Do one pass fewer than there are numbers. Write the whole list after each pass, even if nothing moved.",
    rules: { way: "up", exchange: "swap", side: "front" },
    wrong: [
      {
        id: "shifts-instead",
        rules: { exchange: "shift" },
        name: "You slide the other numbers along instead of swapping.",
        because: ({ before, row, index }) =>
          `You put ${row[index]} in front, and ${FWS.words(row.filter((value, i) => i > index && value !== before.list[i]))} moved along. A swap moves only two numbers.`,
        fix: "Swap the smallest number with the first unsorted one. Everything else stays where it is.",
      },
      {
        id: "swaps-every-smaller",
        rules: { exchange: "each" },
        name: "You swap every time you meet a smaller number.",
        because: ({ before, row }) => `In one pass you moved ${moved(before.list, row)}. That takes more than one swap.`,
        fix: "Look through the whole unsorted part first. Swap once, at the end of the pass.",
      },
      descending,
      {
        id: "largest-to-the-back",
        kind: "convention",
        rules: { side: "back" },
        name: "You move the largest number to the back.",
        because: () => "You filled the list from the back, with the largest number first. Some books sort this way.",
        fix: "This exercise moves the smallest number to the front.",
      },
    ],
    pass(list, passes, { way, exchange, side }) {
      const end = list.length - 1;
      if (side === "back") return swap(list, best(list, 0, end - passes, way === "up"), end - passes);
      if (exchange === "each") {
        let out = list;
        for (let j = passes + 1; j <= end; j++) if (way === "up" ? out[j] < out[passes] : out[j] > out[passes]) out = swap(out, passes, j);
        return out;
      }
      const at = best(list, passes, end, way === "down");
      return exchange === "shift" ? move(list, at, passes) : swap(list, passes, at);
    },
  });

  sort({
    id: "insertion-sort",
    title: "Insertion sort",
    blurb: "Take the next number and slide it into the sorted part.",
    how: "The first number starts as the sorted part. In each pass, take the next number and move it left past every larger number. Write the whole list after each pass, even if nothing moved.",
    rules: { way: "up", exchange: "shift", take: "next" },
    wrong: [
      {
        id: "swaps-into-place",
        rules: { exchange: "swap" },
        name: "You swap the number into its place instead of sliding the others.",
        because: ({ before, row }) => `Only ${moved(before.list, row)} changed place, so the sorted part is now out of order.`,
        fix: "Every larger number in the sorted part moves one place right to make room.",
      },
      {
        id: "one-place-only",
        rules: { exchange: "once" },
        name: "You move the number only one place left.",
        because: ({ before, index }) => `You compared ${before.list[index + 1]} with its neighbour and then stopped.`,
        fix: "Keep moving it left until the number beside it is smaller.",
      },
      {
        id: "takes-smallest",
        rules: { take: "smallest" },
        name: "You look for the smallest number left. That is selection sort.",
        because: ({ before, row, index }) => `The next number was ${before.list[index + 1]}, but you brought ${row[index]} to position ${index}.`,
        fix: "Insertion sort always takes the next number, whatever it is.",
      },
      descending,
    ],
    pass(list, passes, { way, exchange, take }) {
      const from = passes + 1;
      const before = (a, b) => (way === "up" ? a < b : a > b);
      if (take === "smallest") return swap(list, passes, best(list, passes, list.length - 1, way === "down"));
      let to = from;
      while (to > 0 && before(list[from], list[to - 1])) to--;
      if (exchange === "once") to = Math.max(to, from - 1);
      return exchange === "swap" ? swap(list, from, to) : move(list, from, to);
    },
  });

  sort({
    id: "bubble-sort",
    title: "Bubble sort",
    blurb: "Compare neighbours and let the largest rise to the end.",
    how: "In each pass, go through the whole list from left to right and swap two neighbours whenever the left one is larger. Do one pass fewer than there are numbers, even if the list looks sorted. Write the whole list after each pass.",
    rules: { way: "up", swaps: "all", from: "left", stop: "never" },
    wrong: [
      {
        id: "first-swap-only",
        rules: { swaps: "first" },
        name: "You stop the pass after the first swap.",
        because: ({ before, row }) => `Only ${moved(before.list, row) || "one pair"} moved in the whole pass.`,
        fix: "Keep comparing neighbours until you reach the end of the list.",
      },
      {
        id: "separate-pairs",
        rules: { swaps: "pairs" },
        name: "You compare separate pairs, so no number is carried along.",
        because: () => "You compared the 1st with the 2nd, and skipped the 2nd with the 3rd.",
        fix: "Move one place at a time: 1st and 2nd, 2nd and 3rd, 3rd and 4th.",
      },
      {
        id: "largest-straight-to-end",
        rules: { swaps: "largest" },
        name: "You swap the largest number straight to the end. That is selection sort.",
        because({ before, row }) {
          const names = moved(before.list, row);
          return names ? `Only ${names} moved. The numbers between them did not.` : "The largest number left was already in place, and you changed nothing.";
        },
        fix: "Only neighbours swap, so the numbers in between each move one place left.",
      },
      descending,
      {
        id: "from-the-right",
        kind: "convention",
        rules: { from: "right" },
        name: "You go from right to left.",
        because: () => "You started at the right end, so the small numbers reach their place first. Some books do this.",
        fix: "This exercise goes from left to right.",
      },
      {
        id: "stops-when-sorted",
        kind: "convention",
        rules: { stop: "sorted" },
        name: "You stop as soon as the list is sorted.",
        because: () => "Real programs often do this, and it saves time.",
        fix: "This exercise writes every pass, even when nothing changes.",
      },
      {
        id: "stops-after-quiet-pass",
        kind: "convention",
        rules: { stop: "quiet" },
        name: "You stop after a pass without swaps.",
        because: () => "Real programs often do this, and it saves time.",
        fix: "This exercise writes every pass, even when nothing changes.",
      },
    ],
    pass(list, passes, { way, swaps, from, stop }, quiet) {
      const wrongOrder = (a, b) => (way === "up" ? a > b : a < b);
      if (stop === "sorted" && !list.some((value, i) => i && wrongOrder(list[i - 1], value))) return null;
      if (stop === "quiet" && quiet) return null;
      const end = list.length - 1;
      if (swaps === "largest") return swap(list, best(list, 0, end - passes, way === "up"), end - passes);
      let out = list;
      for (let step = 0; step < end; step++) {
        const i = from === "left" ? step : end - 1 - step;
        if (swaps === "pairs" && i % 2) continue;
        if (!wrongOrder(out[i], out[i + 1])) continue;
        out = swap(out, i, i + 1);
        if (swaps === "first") break;
      }
      return out;
    },
  });
})();
