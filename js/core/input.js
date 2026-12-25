// Reads and checks numbers that people type in for their own problems.
(function () {
  /** "7, 2 9" becomes [7, 2, 9]. Anything that is not a whole number stays as text. */
  FWS.readList = (text) => String(text).split(/[\s,;]+/).filter(Boolean).map(FWS.toNumber);

  /** Returns what is wrong with a list, or "" if it can be used. */
  FWS.listProblem = function (list, { min = 3, max = 10, low = 0, high = 999 } = {}) {
    const bad = list.find((value) => !Number.isInteger(value));
    if (bad !== undefined) return `"${bad}" is not a whole number.`;
    if (list.length < min || list.length > max) return `Use ${min} to ${max} numbers. You have ${list.length}.`;
    if (list.some((value) => value < low || value > high)) return `Use numbers from ${low} to ${high}.`;
    if (new Set(list).size !== list.length) return "Use each number only once.";
    return "";
  };

  /** The student's list cells as numbers, keeping the computed value where a cell makes no sense. */
  FWS.takeList = (cells, fallback) => fallback.map((value, i) => {
    const typed = FWS.toNumber(cells[i] ?? "");
    return typeof typed === "number" ? typed : value;
  });

  FWS.listColumns = (list) => list.map((_, i) => ({ label: String(i), list: true }));
  FWS.words = (list, joiner = "and") =>
    list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} ${joiner} ${list.at(-1)}`;
})();
