// Turns a diagnosis into words. The words themselves live beside each wrong rule.
(function () {
  const stepName = (alg, index, input) => (typeof alg.step === "function" ? alg.step(index, input) : `${alg.step} ${index + 1}`);

  /**
   * What in the student's own numbers shows these wrong rules. Each rule points at the first step
   * that it alone can explain, and leaves the right answer out, so the student can still fix it.
   */
  FWS.explain = function (alg, input, rows, result, cause) {
    if (result.status === "stopped-early") return "With this rule there is no next step here, so you stopped too soon.";
    const right = FWS.follow(alg, input, rows, result.base);
    const seen = FWS.follow(alg, input, rows, { ...result.base, ...cause.rules });
    const found = cause.wrong.flatMap((wrong) => {
      const others = Object.assign({ ...result.base }, ...cause.wrong.filter((other) => other !== wrong).map((other) => other.rules));
      const without = FWS.follow(alg, input, rows, others);
      const index = right.fits.findIndex((fit, i) => !fit && seen.fits[i] && !without.fits[i]);
      if (index < 0) return [];
      const said = wrong.because({ input, index, before: right.before[index], row: rows[index].map(toNumber), rows });
      return [{ index, text: index === result.first ? said : `${stepName(alg, index, input)}: ${said}` }];
    });
    return found.sort((a, b) => a.index - b.index).map(({ text }) => text).join(" ") || "Neither rule explains all your steps alone.";
  };

  const toNumber = (cell) => (String(cell).trim() !== "" && Number.isFinite(Number(cell)) ? Number(cell) : String(cell).trim());
  Object.assign(FWS, { toNumber, stepName });
})();
