// Turns a diagnosis into words. The words themselves live beside each wrong rule.
(function () {
  /**
   * What in the student's own numbers shows this wrong rule. Points at the first step it explains,
   * and leaves the right answer out, so the student can still fix it.
   */
  FWS.explain = function (alg, input, rows, result, cause) {
    if (result.status === "stopped-early") return "With this rule there is nothing left to do here, so you stopped too soon.";
    const seen = FWS.follow(alg, input, rows, cause.rules);
    const right = FWS.follow(alg, input, rows);
    let index = right.fits.findIndex((fit, i) => !fit && seen.fits[i]);
    if (index < 0) index = result.first;
    const before = right.before[index];
    return cause.wrong
      .map((wrong) => wrong.because({ input, index, before, row: (rows[index] ?? []).map(toNumber), rows }))
      .join(" ");
  };

  const toNumber = (cell) => (String(cell).trim() !== "" && Number.isFinite(Number(cell)) ? Number(cell) : String(cell).trim());
  FWS.toNumber = toNumber;
})();
