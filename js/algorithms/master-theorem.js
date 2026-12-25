// The Master Theorem for T(n) = a T(n/b) + n^d. Each row is one recurrence.
(function () {
  const powerOf = (d) => (d === 0 ? "1" : d === 1 ? "n" : `n^${d}`);
  const round = (x) => Math.round(x * 100) / 100;
  const textOf = ({ a, b, d }) => `T(n) = ${a === 1 ? "" : a}T(n/${b}) + ${powerOf(d)}`;

  function solve({ a, b, d }, rules) {
    // Compare first and round last: log_2(3) is a little more than 1.58.
    let exact = Math.log(a) / Math.log(b);
    if (rules.exponent === "flipped" && a !== 1) exact = Math.log(b) / Math.log(a);
    if (rules.exponent === "divided") exact = a / b;
    const e = round(exact);
    const equal = Math.abs(exact - d) < 1e-9;
    const first = rules.compare === "larger" ? exact > d : exact < d;
    const bigger = equal ? "equal" : first ? "log_b(a)" : "d";
    const power = rules.power === "sum" ? round(e + d) : first === (rules.power === "larger") ? e : d;
    const log = { equal, always: true, never: false }[rules.log];
    return [e, bigger, power, log ? "yes" : "no"];
  }

  FWS.add({
    id: "master-theorem",
    title: "Master Theorem",
    group: "Analysis",
    chained: true,
    blurb: "Solve T(n) = aT(n/b) + n^d by comparing two exponents.",
    how: "Work out log_b(a), the power of b that gives a. Compare it with d. If they differ, the answer is n to the larger one. If they are equal, the answer is n^d times log n. For each recurrence, write log_b(a), which of the two is larger, the exponent of n in the answer, and whether the answer has a log. Round to two decimals.",
    step: (index, { cases }) => (cases[index] ? textOf(cases[index]) : "?"),
    fields: [{ name: "cases", label: "Recurrences, each as a, b, d (one per line)", type: "cases" }],

    rules: { exponent: "log", compare: "larger", power: "larger", log: "equal" },
    wrong: [
      {
        id: "log-upside-down",
        rules: { exponent: "flipped" },
        name: "You work out the log the wrong way round.",
        because: ({ input, index }) => `For a = ${input.cases[index].a} and b = ${input.cases[index].b}, you used the power of a that gives b.`,
        fix: "Ask: b to which power gives a?",
      },
      {
        id: "divides-a-by-b",
        rules: { exponent: "divided" },
        name: "You divide a by b instead of taking the log.",
        because: ({ input, index }) => `${input.cases[index].a} / ${input.cases[index].b} = ${round(input.cases[index].a / input.cases[index].b)}, and that is what you wrote.`,
        fix: "log_b(a) is a power, not a fraction. Ask: b to which power gives a?",
      },
      {
        id: "takes-smaller",
        rules: { power: "smaller" },
        name: "You take the smaller exponent.",
        because: ({ row: [e], input, index }) => `You compared ${e} with ${input.cases[index].d} and kept the smaller one.`,
        fix: "The part that grows faster decides, so the larger exponent wins.",
      },
      {
        id: "compares-the-wrong-way",
        rules: { compare: "smaller" },
        name: "You call the smaller exponent the larger one.",
        because: ({ row: [e], input, index }) => `You compared ${e} with ${input.cases[index].d} and picked the wrong one as larger.`,
        fix: "Compare the two numbers again. The larger one decides the answer.",
      },
      {
        id: "adds-exponents",
        rules: { power: "sum" },
        name: "You add the two exponents.",
        because: ({ row: [e], input, index }) => `You added ${e} and ${input.cases[index].d}.`,
        fix: "The two parts are not multiplied. Keep only the larger exponent.",
      },
      {
        id: "always-log",
        rules: { log: "always" },
        name: "You add a log every time.",
        because: () => "The two exponents are different here, and you still added a log.",
        fix: "The log appears only when both exponents are equal.",
      },
      {
        id: "never-log",
        rules: { log: "never" },
        name: "You leave out the log when the exponents are equal.",
        because: ({ input, index }) => `Both exponents are ${input.cases[index].d} here, and your answer has no log.`,
        fix: "When the exponents are equal, every level costs the same, and there are about log n levels.",
      },
    ],

    make(rng) {
      const one = (kind) => {
        for (;;) {
          const b = rng.int(2, 4);
          const e = rng.pick([0, 0.5, 1, 1, 2, 2, 3]);
          const a = b ** e;
          const d = rng.int(0, 3);
          if (Number.isInteger(a) && a <= 32 && Math.sign(e - d) === kind) return { a, b, d };
        }
      };
      return { cases: rng.shuffle([one(1), one(0), one(-1), one(rng.pick([-1, 1]))]) };
    },
    problemWith({ cases }) {
      if (!cases.length || cases.length > 8) return "Write 1 to 8 recurrences.";
      const unread = cases.findIndex(({ a, b, d }) => ![a, b, d].every(Number.isFinite));
      if (unread >= 0) return `Line ${unread + 1}: type three numbers for a, b and d, such as 2, 2, 1.`;
      const bad = cases.findIndex(({ a, b, d }) => !(a >= 1 && b > 1 && d >= 0));
      return bad < 0 ? "" : `Line ${bad + 1}: a must be at least 1, b more than 1, and d at least 0.`;
    },
    rows: ({ cases }) => cases.length,
    columns: () => [
      { label: "log_b(a)" },
      { label: "Larger", options: ["log_b(a)", "d", "equal"] },
      { label: "Exponent of n" },
      { label: "Log?", options: ["yes", "no"] },
    ],
    start: () => ({ done: 0 }),
    next: ({ done }, rules, { cases }) => (cases[done] ? { state: { done: done + 1 }, row: solve(cases[done], rules) } : null),
    adopt: (state) => state,
  });
})();
