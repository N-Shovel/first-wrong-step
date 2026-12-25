// The front page: a marked example, then every algorithm.
(function () {
  const { h } = FWS.ui;

  /** A real answer, marked by the real engine. */
  function example() {
    const alg = FWS.find("selection-sort");
    const input = { list: [6, 4, 8, 1, 5] };
    const rows = [[1, 6, 4, 8, 5], [1, 4, 6, 8, 5], [1, 4, 5, 6, 8], [1, 4, 5, 6, 8]];
    const result = FWS.check(alg, input, rows, { done: true });
    const grid = FWS.ui.grid({ alg, input, values: rows, locked: true });
    grid.mark(result, rows.length);
    return h("figure", { class: "example" },
      h("figcaption", { class: "quiet" }, "An example: selection sort, one row per pass. The student wrote in blue or yellow."),
      grid.el, FWS.ui.note({ alg, input, rows, result }));
  }

  FWS.ui.home = function () {
    const progress = FWS.ui.store.progress();
    const groups = [...new Set(FWS.algorithms.map((alg) => alg.group))];
    return {
      title: "Check your algorithm trace",
      body: [
        h("section", { class: "paper hero" },
          h("div", { class: "stack" },
            h("h1", { tabindex: "-1" }, "Find the first wrong step"),
            h("p", {}, "Trace an algorithm by hand, one step per row. You see the first step that went wrong, and the wrong rule that led to it."),
            h("p", {}, "Later steps are checked against your own work, so one mistake is not marked again and again."),
            h("div", { class: "actions" },
              h("a", { class: "button", href: "#/binary-search" }, "Start with binary search"),
              h("a", { class: "button second", href: "#/teachers" }, "Print worksheets"))),
          example()),
        h("section", { class: "paper stack" },
          h("h2", {}, "Pick an algorithm"),
          h("div", { class: "groups" }, groups.map((group) => h("div", {},
            h("h3", {}, group),
            h("ul", { role: "list" }, FWS.algorithms.filter((alg) => alg.group === group).map((alg) => {
              const solved = FWS.progress.solved(progress, alg);
              return h("li", {}, h("a", { href: `#/${alg.id}` }, alg.title), h("p", { class: "quiet" }, alg.blurb),
                solved > 0 && h("p", { class: "count" }, `✓ ${solved} solved`));
            })))))),
      ],
    };
  };
})();
