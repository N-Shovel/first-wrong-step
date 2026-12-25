// The marker's note under an answer: the first wrong step, the rule behind it, and a way forward.
(function () {
  const { h, stepName } = FWS.ui;

  FWS.ui.rowText = function (alg, input, index, row) {
    const columns = alg.columns(input, index);
    if (columns.length === 1) return String(row[0]);
    const list = row.filter((_, i) => columns[i].list);
    const rest = row.flatMap((cell, i) => (columns[i].list ? [] : [`${columns[i].label.toLowerCase()} ${cell}`]));
    return [list.join(", "), rest.join(", ")].filter(Boolean).join("; ");
  };

  const one = (cause) => cause.wrong.length === 1;
  const isConvention = (cause) => cause.wrong.every((wrong) => wrong.kind === "convention");

  /** One wrong rule in full: its name, what shows it, and the fix behind a click. */
  const explained = (alg, input, rows, result, cause) => [
    isConvention(cause) && h("p", {}, "This is not wrong everywhere, but it is not the version used here."),
    h("h3", { class: "says" }, cause.wrong.map((wrong) => wrong.name).join(" ")),
    h("p", {}, FWS.explain(alg, input, rows, result, cause)),
    h("details", {}, h("summary", {}, "How to fix it"), cause.wrong.map((wrong) => h("p", { class: "fix" }, wrong.fix))),
  ];

  function wrongNote({ alg, input, rows, result }) {
    const { causes, verdict, first, wrongSteps, carried, expected } = result;
    const name = (i) => stepName(alg, i, input);
    const parts = [];

    if (verdict === "rule" && causes.length === 1) {
      if (!one(causes[0])) parts.push(h("p", {}, "Two wrong rules together explain your steps."));
      parts.push(explained(alg, input, rows, result, causes[0]));
    } else if (verdict === "rule") {
      parts.push(h("p", {}, `${causes.length} different mistakes give exactly these steps. One more problem can tell which one is yours.`));
      parts.push(h("ul", {}, causes.map((cause) => h("li", {}, cause.wrong.map((wrong) => wrong.name).join(" ")))));
    } else if (verdict === "slip") {
      parts.push(h("p", {}, "This looks like a slip. Your other steps follow the rules."));
      if (causes.length) parts.push(h("p", {}, `Taken alone, this step looks like this mistake: ${causes[0].wrong[0].name}`));
    } else if (verdict === "mixed") {
      parts.push(explained(alg, input, rows, result, causes[0]));
    } else if (verdict === "repeat") {
      const atStart = FWS.same([rows[first][0]], [input.from ?? ""]);
      parts.push(h("h3", { class: "says" }, atStart ? "You wrote the start node as a step." : `You wrote ${rows[first][0]} a second time.`));
      parts.push(h("p", {}, atStart ? "The start node is already done. Leave it out, and move the other rows up." : "Write every node once, when you first reach it. Leave this row out, and move the other rows up."));
    } else if (verdict === "skipped") {
      parts.push(h("p", {}, `Your numbers are right, but nothing moves in ${FWS.words(result.skipped.map(name))}, and that needs a row too. Write the list again there, and move your other rows down.`));
      return parts;
    } else if (rows.length === 1) {
      parts.push(h("p", {}, "One step is not enough to tell which rule went wrong. Fix it, or write another step and check again."));
    } else {
      parts.push(h("p", {}, "No known wrong rule gives these steps. Read the rules again, and redo this step."));
    }

    const again = wrongSteps.slice(1).filter((i) => !result.unexplained.includes(i));
    if (result.unexplained.length) parts.push(h("p", {}, `That does not explain ${FWS.words(result.unexplained.map(name))}. There is another mistake there.`));
    if (["rule", "repeat"].includes(verdict) && again.length) parts.push(h("p", {}, `The same thing happens in ${FWS.words(again.map(name))}.`));
    if (carried) {
      const single = carried === 1;
      const why = result.matches ? "right" : "right, counted from your own row";
      parts.push(h("p", { class: "quiet" }, `${carried} later ${single ? "step is" : "steps are"} ${why}, so ${single ? "it is" : "they are"} not marked wrong.`));
    }
    parts.push(expected
      ? h("details", {}, h("summary", {}, `Show ${name(first)}`), h("p", { class: "says given-row" }, FWS.ui.rowText(alg, input, first, expected)))
      : h("p", {}, "The algorithm had already ended before this step."));
    return parts;
  }

  /** `next` is called with the wrong rules the following problem should show. */
  FWS.ui.note = function ({ alg, input, rows, result, cleared = [], next }) {
    const { status, causes } = result;
    const good = status !== "wrong";
    const headline = {
      right: () => "All correct.",
      "so-far": () => "Right so far.",
      "stopped-early": () => "Right so far, but not finished.",
      wrong: () => (result.verdict === "skipped" ? "A row is missing." : `First wrong step: ${stepName(alg, result.first, input)}`),
    }[status]();
    const ids = [...new Set(causes.flatMap((cause) => cause.wrong.map((wrong) => wrong.id)))];
    const settled = status === "wrong" && ["rule", "mixed"].includes(result.verdict) && causes.length === 1;
    const open = status === "wrong" && result.verdict === "rule" && causes.length > 1;

    return h("section", { class: good ? "note good" : "note" },
      h("h2", {}, headline),
      cleared.map((wrong) => h("p", {}, `This is off your list now: ${wrong.name}`)),
      status === "so-far" && h("p", {}, "Go on with the next step."),
      status === "stopped-early" && h("p", {}, `There is at least one more step after ${stepName(alg, rows.length - 1, input)}.`),
      status === "stopped-early" && causes.length === 1 && explained(alg, input, rows, result, causes[0]),
      status === "wrong" && wrongNote({ alg, input, rows, result }),
      next && h("div", { class: "actions" },
        status === "right" && h("button", { type: "button", onclick: () => next() }, "Next problem"),
        settled && h("button", { type: "button", onclick: () => next(ids) }, "Practise this rule"),
        open && h("button", { type: "button", onclick: () => next(ids) }, "Find out which one")));
  };
})();
