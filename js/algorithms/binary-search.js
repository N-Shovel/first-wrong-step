// Binary search. Each row is low, high and middle.
FWS.add({
  id: "binary-search",
  title: "Binary search",
  group: "Searching",
  blurb: "Halve a sorted list until you find the number.",
  how: "Positions count from 0. The middle is (low + high) / 2, rounded down. If the middle is too small, low moves to middle + 1. If it is too big, high moves to middle - 1. Stop when the middle holds the number, or when low is larger than high. Write low, high and middle for each look.",
  step: "Look",
  fields: [
    { name: "list", label: "Sorted list", type: "list" },
    { name: "target", label: "Find", type: "number" },
  ],

  rules: { start: "zero", middle: "down", right: "past", left: "past", half: "right-way" },
  wrong: [
    {
      id: "keeps-middle-going-right",
      rules: { right: "middle" },
      name: "You keep the middle when you move right.",
      because: ({ before }) => `The middle was ${before.middle}, and you made it the new low.`,
      fix: "You already looked at the middle, so low moves one past it.",
    },
    {
      id: "keeps-middle-going-left",
      rules: { left: "middle" },
      name: "You keep the middle when you move left.",
      because: ({ before }) => `The middle was ${before.middle}, and you made it the new high.`,
      fix: "You already looked at the middle, so high moves one before it.",
    },
    {
      id: "wrong-half",
      rules: { half: "wrong-way" },
      name: "You keep the wrong half.",
      because: ({ before, input }) =>
        `Position ${before.middle} holds ${input.list[before.middle]}, and you are looking for ${input.target}. You went the other way.`,
      fix: "If the middle is too small, go right. If it is too big, go left.",
    },
    {
      id: "middle-forgets-low",
      rules: { middle: "half-width" },
      name: "You halve the distance but forget to add low.",
      because: ({ row: [low, high] }) => `(${high} - ${low}) / 2 is how far the middle is from low, not its position.`,
      fix: "The middle is (low + high) / 2.",
    },
    {
      id: "high-is-length",
      rules: { start: "length" },
      name: "You start high at the number of items.",
      because: ({ input }) => `There are ${input.list.length} items, but there is no position ${input.list.length}.`,
      fix: "Positions start at 0, so the last one is the number of items minus 1.",
    },
    {
      id: "counts-from-one",
      kind: "convention",
      rules: { start: "one" },
      name: "You count positions from 1.",
      because: () => "Your first low is 1. Some books do this, and it works there.",
      fix: "This exercise counts positions from 0.",
    },
    {
      id: "rounds-up",
      kind: "convention",
      rules: { middle: "up" },
      name: "You round the middle up.",
      because: ({ row: [low, high] }) => `(${low} + ${high}) / 2 ends in a half, and you rounded it up. Some books do this.`,
      fix: "This exercise rounds the middle down.",
    },
  ],

  make(rng) {
    const list = rng.distinct(rng.int(9, 12), 2, 60).sort((a, b) => a - b);
    const target = rng.next() < 0.75 ? rng.pick(list) : rng.int(2, 60);
    return { list, target };
  },
  problemWith({ list, target }) {
    if (!Number.isInteger(target)) return "Type the whole number to find.";
    if (list.some((value, i) => i && value < list[i - 1])) return "Binary search needs a sorted list.";
    return FWS.listProblem(list, { max: 15 });
  },

  columns: () => [{ label: "low" }, { label: "high" }, { label: "middle" }],
  figure: ({ list }) => ({ type: "list", list }),
  start: () => ({ low: null, high: null, middle: null }),
  next(state, rules, { list, target }) {
    const base = rules.start === "one" ? 1 : 0;
    let { low, high } = state;
    if (state.middle === null) {
      low = base;
      high = { zero: list.length - 1, one: list.length, length: list.length }[rules.start];
    } else {
      const value = list[state.middle - base] ?? Infinity;
      if (value === target) return null;
      const goRight = (value < target) === (rules.half === "right-way");
      if (goRight) low = rules.right === "past" ? state.middle + 1 : state.middle;
      else high = rules.left === "past" ? state.middle - 1 : state.middle;
    }
    if (low > high) return null;
    const middle = {
      down: Math.floor((low + high) / 2),
      up: Math.ceil((low + high) / 2),
      "half-width": Math.floor((high - low) / 2),
    }[rules.middle];
    // Looking at the same place with the same ends again would never stop.
    if (low === state.low && high === state.high && middle === state.middle) return null;
    return { state: { low, high, middle }, row: [low, high, middle] };
  },
  adopt(state, row) {
    const [low, high, middle] = FWS.takeList(row, [state.low, state.high, state.middle]);
    return { low, high, middle };
  },
});
