// Hash tables with open addressing. Each row is the slot where the next key goes.
(function () {
  const second = (key, prime) => prime - (key % prime);

  /** How far from the home slot try number i lands. */
  const jumps = {
    linear: (key, i) => i,
    left: (key, i) => -i,
    squares: (key, i) => i * i,
    "added-squares": (key, i) => (i * (i + 1) * (2 * i + 1)) / 6,
    doubles: (key, i) => 2 * i,
    "both-sides": (key, i) => (i % 2 ? 1 : -1) * Math.ceil(i / 2) ** 2,
    second: (key, i) => i * second(key, 7),
    remainder: (key, i) => i * (key % 7),
    "size-minus": (key, i, size) => i * second(key, size),
  };

  function findSlot(full, key, { divide, jump, crash, wrap, count }, { keys, size }) {
    const low = count === "one" ? 1 : 0;
    const home = (key % (divide === "keys" ? keys.length : size)) + low;
    if (crash === "ignore" || full[home] === undefined) return home;
    if (crash === "first-free") return Array.from({ length: size }, (_, i) => i + low).find((slot) => full[slot] === undefined);
    for (let i = 1; i <= size * 2; i++) {
      const place = (crash === "forget-home" ? low : home) + jumps[jump](key, i, size);
      const slot = wrap === "never" ? place : ((((place - low) % size) + size) % size) + low;
      if (full[slot] === undefined) return slot;
    }
    return undefined;
  }

  const DIVIDES_BY_KEYS = {
    id: "divides-by-keys",
    rules: { divide: "keys" },
    name: "You divide by the number of keys.",
    because: ({ input: { keys, size }, index }) =>
      `${keys[index]} mod ${keys.length} = ${keys[index] % keys.length}. You divided by the ${keys.length} keys, not the ${size} slots.`,
    fix: "Divide by the number of slots in the table. The remainder is the home slot.",
  };
  const IGNORES_CRASH = {
    id: "ignores-collisions",
    rules: { crash: "ignore" },
    name: "You put two keys in the same slot.",
    because: ({ row: [slot], before }) => `Slot ${slot} already holds ${before.full[slot]}.`,
    fix: "One slot holds one key. When it is taken, keep looking until a slot is empty.",
  };
  const FIRST_FREE = {
    id: "first-free-slot",
    rules: { crash: "first-free" },
    name: "After a collision you take the first empty slot of the whole table.",
    because: ({ row: [slot], input, index }) => `The home slot of ${input.keys[index]} was taken, and slot ${slot} is the first empty one from the top.`,
    fix: "Search from the home slot, not from slot 0.",
  };
  const ONLY_LINEAR = {
    id: "moves-one-slot",
    rules: { jump: "linear" },
    name: "You move one slot at a time. That is linear probing.",
    because: ({ row: [slot], input, index }) => `The home slot of ${input.keys[index]} was taken, and you went along one slot at a time to ${slot}.`,
  };

  const FROM_ONE = {
    id: "counts-from-one",
    kind: "convention",
    rules: { count: "one" },
    name: "You count slots from 1.",
    because: ({ input }) => `Your slots run from 1 to ${input.size}. Some books do this.`,
    fix: "This exercise counts slots from 0, so the remainder is the home slot itself.",
  };

  const table = (alg) => FWS.add({
    group: "Hashing",
    step: (index, { keys }) => `Insert ${keys[index] ?? "?"}`,
    fields: [
      { name: "keys", label: "Keys, in order", type: "list" },
      { name: "size", label: "Number of slots", type: "number" },
    ],
    make(rng) {
      for (;;) {
        const input = { keys: rng.distinct(7, 10, 99), size: 11 };
        if (new Set(input.keys.map((key) => key % 11)).size < 6 && fits(input, alg.rules)) return input;
      }
    },
    problemWith({ keys, size }) {
      if (!Number.isInteger(size) || size < 5 || size > 23) return "Use 5 to 23 slots.";
      if (alg.primeSize && ![11, 13, 17, 19, 23].includes(size)) return "Double hashing needs a prime number of slots larger than 7: 11, 13, 17, 19 or 23.";
      return FWS.listProblem(keys, { max: Math.min(size, 12) }) || (fits({ keys, size }, alg.rules) ? "" : "One of these keys never finds an empty slot. Use fewer keys or more slots.");
    },
    rows: ({ keys }) => keys.length,
    columns: () => [{ label: "Slot" }],
    start: () => ({ full: {}, done: 0, slot: null, previous: {} }),
    next({ full, done }, rules, input) {
      const key = input.keys[done];
      const slot = key === undefined ? undefined : findSlot(full, key, rules, input);
      return slot === undefined ? null : { state: put(full, slot, key, done), row: [slot] };
    },
    adopt(state, row, { keys, size }) {
      const slot = FWS.toNumber(row[0] ?? "");
      if (!state.done || !Number.isInteger(slot) || slot < 0 || slot >= size * 2) return state;
      return put(state.previous, slot, keys[state.done - 1], state.done - 1);
    },
    figure: ({ size }, { full }) => ({ type: "slots", size, full }),
    ...alg,
  });

  const put = (full, slot, key, done) => ({
    full: full[slot] === undefined ? { ...full, [slot]: key } : full,
    done: done + 1,
    slot,
    previous: full,
  });
  const fits = (input, rules) => {
    let full = {};
    return input.keys.every((key) => {
      const slot = findSlot(full, key, rules, input);
      if (slot !== undefined) full = { ...full, [slot]: key };
      return slot !== undefined;
    });
  };

  table({
    id: "linear-probing",
    title: "Hashing: linear probing",
    blurb: "When a slot is taken, try the next one.",
    how: "The home slot is the key mod the number of slots. If it is taken, try the next slot, then the next. After the last slot, continue at slot 0. Slots count from 0. Write the slot where each key ends up.",
    rules: { divide: "size", jump: "linear", crash: "probe", wrap: "around", count: "zero" },
    wrong: [
      DIVIDES_BY_KEYS,
      IGNORES_CRASH,
      FROM_ONE,
      FIRST_FREE,
      {
        id: "no-wrap",
        rules: { wrap: "never" },
        name: "You go past the end of the table.",
        because: ({ row: [slot], input }) => `There is no slot ${slot}. The last one is ${input.size - 1}.`,
        fix: "After the last slot, continue at slot 0.",
      },
      {
        id: "uses-squares",
        rules: { jump: "squares" },
        name: "You jump 1, 4, 9 slots. That is quadratic probing.",
        because: ({ row: [slot], input, index }) => `The home slot of ${input.keys[index]} was taken, and you jumped ahead to ${slot}.`,
        fix: "Linear probing tries every slot in turn: 1 further, 2 further, 3 further.",
      },
      {
        id: "probes-left",
        kind: "convention",
        rules: { jump: "left" },
        name: "You look to the left after a collision.",
        because: ({ row: [slot], input, index }) => `The home slot of ${input.keys[index]} was taken, and you went left, to slot ${slot}. Some books do this.`,
        fix: "This exercise looks to the right.",
      },
    ],
  });

  table({
    id: "quadratic-probing",
    title: "Hashing: quadratic probing",
    blurb: "When a slot is taken, jump 1, 4, then 9 slots.",
    how: "The home slot is the key mod the number of slots. If it is taken, try home + 1, then home + 4, then home + 9, always counted from the home slot. Take the result mod the number of slots. Slots count from 0. Write the slot where each key ends up.",
    rules: { divide: "size", jump: "squares", crash: "probe", wrap: "around", count: "zero" },
    wrong: [
      DIVIDES_BY_KEYS,
      IGNORES_CRASH,
      FROM_ONE,
      { ...ONLY_LINEAR, fix: "The jumps are 1, 4 and 9 slots from the home slot." },
      {
        id: "adds-squares-up",
        rules: { jump: "added-squares" },
        name: "You count each jump from the last slot you tried.",
        because: ({ row: [slot] }) => `You reached slot ${slot} by adding 1, then 4 more, and so on.`,
        fix: "Every jump starts again at the home slot: home + 1, home + 4, home + 9.",
      },
      {
        id: "doubles-instead",
        rules: { jump: "doubles" },
        name: "You double the try number instead of squaring it.",
        because: ({ row: [slot] }) => `You reached slot ${slot} with jumps of 2, 4, 6 and so on.`,
        fix: "Square the try number: 1, 4, 9.",
      },
      {
        id: "both-sides",
        kind: "convention",
        rules: { jump: "both-sides" },
        name: "You try both sides: +1, -1, +4, -4.",
        because: ({ row: [slot] }) => `You reached slot ${slot} by looking left as well. Some books do this.`,
        fix: "This exercise only looks to the right: +1, +4, +9.",
      },
    ],
  });

  table({
    id: "double-hashing",
    title: "Hashing: double hashing",
    primeSize: true,
    blurb: "A second hash decides how far to jump.",
    how: "The home slot is the key mod the number of slots. The jump is 7 - (key mod 7). If the home slot is taken, move ahead by the jump, again and again, until a slot is empty. Take the result mod the number of slots. Slots count from 0. Write the slot where each key ends up.",
    rules: { divide: "size", jump: "second", crash: "probe", wrap: "around", count: "zero" },
    wrong: [
      DIVIDES_BY_KEYS,
      IGNORES_CRASH,
      FROM_ONE,
      { ...ONLY_LINEAR, fix: "Move by the jump of this key: 7 - (key mod 7)." },
      {
        id: "jump-is-remainder",
        rules: { jump: "remainder" },
        name: "You use key mod 7 as the jump.",
        because: ({ input, index }) => `${input.keys[index]} mod 7 = ${input.keys[index] % 7}, and you jumped by that.`,
        fix: "Subtract the remainder from 7. That way the jump is never 0.",
      },
      {
        id: "second-hash-as-slot",
        rules: { crash: "forget-home" },
        name: "You use the second hash as a slot number.",
        because: ({ row: [slot], input, index }) => `You counted the jump of ${input.keys[index]} from slot 0 and reached slot ${slot}.`,
        fix: "The second hash is a distance. Add it to the home slot.",
      },
      {
        id: "size-in-second-hash",
        rules: { jump: "size-minus" },
        name: "You use the number of slots in the second hash.",
        because: ({ input, index }) => `You took the jump of ${input.keys[index]} from ${input.size}, not from 7.`,
        fix: "The second hash uses its own number, 7.",
      },
    ],
  });
})();
