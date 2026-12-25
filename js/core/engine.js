// The diagnosis engine. It knows nothing about any single algorithm.
//
// An algorithm steps from one state to the next under a set of rules. A wrong rule is the same
// algorithm with one rule changed. To diagnose an answer, the engine runs every wrong rule beside
// the student, carries on from the student's own previous step, and keeps the rules that fit.
globalThis.FWS = globalThis.FWS || {};

(function () {
  const MAX_STEPS = 40;
  const clean = (cell) => {
    const text = String(cell ?? "").trim();
    // Two decimals, so that 0.333 and 0.33 count as the same answer.
    return text !== "" && Number.isFinite(Number(text)) ? String(Math.round(Number(text) * 100) / 100) : text.toLowerCase();
  };
  const same = (a, b) => a.length === b.length && a.every((cell, i) => clean(cell) === clean(b[i]));

  /** Every step of the algorithm under the given rules: [{ row, state, ... }]. */
  function trace(alg, input, rules = {}) {
    const all = { ...alg.rules, ...rules };
    const steps = [];
    let state = alg.start(input);
    while (steps.length < MAX_STEPS) {
      const step = alg.next(state, all, input);
      if (!step) break;
      steps.push(step);
      state = step.state;
    }
    return steps;
  }

  /** Follow the student's rows under some rules, always from the student's own previous row. */
  function follow(alg, input, rows, rules = {}) {
    const all = { ...alg.rules, ...rules };
    const fits = [];
    const steps = [];
    const before = [];
    let state = alg.start(input);
    for (const row of rows) {
      const step = alg.next(state, all, input);
      before.push(state);
      steps.push(step);
      fits.push(!!step && same(step.row, row));
      state = alg.adopt(step ? step.state : state, row, input);
    }
    return { fits, steps, before, state, ended: !alg.next(state, all, input) };
  }

  /** Pairs of wrong rules that change different parts of the algorithm. */
  function pairs(wrong) {
    return wrong.flatMap((a, i) =>
      wrong.slice(i + 1)
        .filter((b) => !Object.keys(a.rules).some((key) => key in b.rules))
        .map((b) => ({ wrong: [a, b], rules: { ...a.rules, ...b.rules } })),
    );
  }

  const misses = (fits) => fits.flatMap((fit, i) => (fit ? [] : [i]));

  /** The right rules, or another right way to carry on after a mistake (`alsoRight`) if that fits better. */
  function followRight(alg, input, rows) {
    const ways = [{}, ...(alg.alsoRight ?? [])].map((rules) => ({ rules, ...follow(alg, input, rows, rules) }));
    return ways.reduce((a, b) => (misses(b.fits).length < misses(a.fits).length ? b : a));
  }

  /** If the rows are right except that steps where nothing moves have no row: which steps those are. */
  function skippedSteps(alg, input, rows) {
    const skipped = [];
    let at = 0;
    let above = input.list ?? [];
    for (const [i, { row }] of trace(alg, input).entries()) {
      if (at === rows.length) break;
      if (same(row, rows[at])) at++;
      else if (same(row, above)) skipped.push(i);
      else return [];
      above = row;
    }
    return at === rows.length ? skipped : [];
  }

  /**
   * Check a student's rows.
   * status: right, so-far, stopped-early or wrong.
   * verdict (when wrong):
   *   rule     one wrong rule, or two together, explain every wrong step
   *   mixed    a wrong rule explains the first wrong step and more, but not all of them
   *   slip     one wrong step among right ones
   *   repeat   the first wrong step is a node that was already done
   *   skipped  the rows are right, but steps where nothing moves are missing
   *   unknown  none of these
   */
  function check(alg, input, rows, { done = false } = {}) {
    const right = followRight(alg, input, rows);
    const wrongSteps = misses(right.fits);
    const singles = alg.wrong.map((w) => ({ wrong: [w], rules: w.rules }));
    const judge = (option) => {
      const seen = follow(alg, input, rows, { ...right.rules, ...option.rules });
      return {
        ...option,
        explained: wrongSteps.filter((i) => seen.fits[i]),
        against: seen.fits.filter((fit, i) => !fit && right.fits[i]).length,
        ended: seen.ended,
        steps: seen.steps,
      };
    };
    const cause = (j) => ({ wrong: j.wrong, rules: j.rules, evidence: j.explained.length, steps: j.steps });

    if (!wrongSteps.length) {
      if (right.ended) return { status: "right", causes: [] };
      if (!done) return { status: "so-far", causes: [] };
      const early = singles.map(judge).filter((j) => !j.against && j.ended);
      return { status: "stopped-early", first: rows.length, causes: early.map(cause) };
    }

    const first = wrongSteps[0];
    const expected = right.steps[first] ? right.steps[first].row : null;
    const cells = expected ? expected.flatMap((cell, i) => (clean(cell) === clean(rows[first][i]) ? [] : [i])) : [];
    const answer = trace(alg, input);
    const matchesAnswer = (row, i) => !!answer[i] && same(row, answer[i].row);
    const base = {
      status: "wrong",
      first,
      wrongSteps,
      expected,
      // In a chained row each cell follows from the ones before it, so only the first one is to blame.
      cells: alg.chained ? cells.slice(0, 1) : cells,
      carried: rows.length - 1 - first - (wrongSteps.length - 1),
      // Whether the later right steps equal the right answer, or only follow from the student's own row.
      matches: rows.every((row, i) => i <= first || wrongSteps.includes(i) || matchesAnswer(row, i)),
      before: right.before[first],
      base: right.rules,
      unexplained: [],
    };
    const repeats = (i) => !!alg.repeats?.(right.before[i], rows[i], input);
    if (repeats(first)) return { ...base, verdict: "repeat", causes: [], unexplained: wrongSteps.filter((i) => !repeats(i)) };

    const fitsAll = (j) => !j.against && j.explained.length === wrongSteps.length;
    const judged = singles.map(judge);

    let causes = judged.filter(fitsAll);
    if (!causes.length) {
      const skipped = skippedSteps(alg, input, rows);
      if (skipped.length) return { ...base, verdict: "skipped", causes, skipped };
      // All other rows match the right answer, so the student carried on from there and not from this row.
      if (wrongSteps.length > 1 && rows.every((row, i) => i === first || matchesAnswer(row, i)))
        return { ...base, verdict: "slip", wrongSteps: [first], carried: rows.length - 1 - first, matches: true, causes: judged.filter((j) => j.explained[0] === first).map(cause) };
    }
    // Two rules at once need at least two wrong steps as evidence, or almost anything would fit.
    if (!causes.length && wrongSteps.length > 1) causes = pairs(alg.wrong).map(judge).filter(fitsAll);
    // A finished student stopped here on purpose, so prefer the rules that also stop here.
    if (done && causes.some((j) => j.ended)) causes = causes.filter((j) => j.ended);
    if (causes.length) return { ...base, verdict: "rule", causes: causes.map(cause) };

    if (wrongSteps.length === 1) {
      if (rows.length === 1) return { ...base, verdict: "unknown", causes: [] };
      return { ...base, verdict: "slip", causes: judged.filter((j) => j.explained.length).map(cause) };
    }

    const partly = judged.filter((j) => !j.against && j.explained[0] === first);
    const most = Math.max(0, ...partly.map((j) => j.explained.length));
    if (most > 1) {
      const best = partly.filter((j) => j.explained.length === most);
      const unexplained = wrongSteps.filter((i) => !best[0].explained.includes(i));
      return { ...base, verdict: "mixed", causes: best.map(cause), unexplained };
    }
    return { ...base, verdict: "unknown", causes: [] };
  }

  /**
   * Make a problem on which wrong rules show themselves. With `focus`, only those wrong rules
   * matter: the problem is picked so that each of them leads to a different answer.
   */
  function problem(alg, rng, focus) {
    const wrong = focus ? alg.wrong.filter((w) => focus.includes(w.id)) : alg.wrong;
    let best = null;
    for (let i = 0; i < 80; i++) {
      const input = alg.make(rng);
      const answers = [{}, ...wrong.map((w) => w.rules)].map((rules) => JSON.stringify(trace(alg, input, rules).map((s) => s.row)));
      const right = answers[0];
      const score = new Set(answers).size + answers.filter((a) => a !== right).length;
      if (!best || score > best.score) best = { score, input };
      if (score === wrong.length * 2 + 1) break;
    }
    return best.input;
  }

  /** Repeatable random numbers from a seed (mulberry32). */
  function rng(seed) {
    let h = 2166136261;
    for (const c of String(seed)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
    const next = () => {
      h = (h + 0x6d2b79f5) | 0;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const int = (low, high) => low + Math.floor(next() * (high - low + 1));
    const pick = (list) => list[int(0, list.length - 1)];
    const shuffle = (list) => {
      const out = [...list];
      for (let i = out.length - 1; i > 0; i--) {
        const j = int(0, i);
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    };
    /** Different whole numbers from low to high. */
    const distinct = (count, low, high) => {
      const all = Array.from({ length: high - low + 1 }, (_, i) => low + i);
      return shuffle(all).slice(0, count);
    };
    return { next, int, pick, shuffle, distinct };
  }

  const algorithms = [];
  Object.assign(FWS, {
    MAX_STEPS,
    algorithms,
    add: (alg) => algorithms.push(alg),
    find: (id) => algorithms.find((alg) => alg.id === id),
    trace,
    follow,
    check,
    problem,
    rng,
    same,
  });
})();
