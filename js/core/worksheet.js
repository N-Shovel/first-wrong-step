// Worksheets: a different problem for every student, and an answer key that explains wrong answers.
(function () {
  /** The seed of a sheet's problem. A student can type it on the practice page to open the same one. */
  FWS.sheetSeed = (code, number) => `${code}-${number}`;
  FWS.sheet = (code, number, alg) => FWS.problem(alg, FWS.rng(FWS.sheetSeed(code, number)));

  /**
   * The right rows, and for every wrong rule the first step where it differs and what it writes
   * there. Rules that write the same thing share one entry. A row of null means "stops here".
   */
  FWS.answerKey = function (alg, input) {
    const rows = FWS.trace(alg, input).map((step) => step.row);
    const likely = new Map();
    for (const wrong of alg.wrong) {
      const theirs = FWS.trace(alg, input, wrong.rules).map((step) => step.row);
      const length = Math.max(rows.length, theirs.length);
      const index = Array.from({ length }, (_, i) => i).find((i) => !rows[i] || !theirs[i] || !FWS.same(rows[i], theirs[i]));
      if (index === undefined) continue;
      const row = theirs[index] ?? null;
      const id = JSON.stringify([index, row]);
      if (!likely.has(id)) likely.set(id, { index, row, wrong: [] });
      likely.get(id).wrong.push(wrong);
    }
    return { rows, likely: [...likely.values()].sort((a, b) => a.index - b.index) };
  };
})();
