// The practice page for one algorithm: the problem, the answer grid, and the marker's note.
(function () {
  const { h, field, store, stepName } = FWS.ui;

  const go = (alg, seed, focus) => { location.hash = `#/${alg.id}/${seed}${focus?.length ? `/${focus.join(",")}` : ""}`; };
  const newSeed = () => String(1000 + Math.floor(Math.random() * 9000));

  /** On a problem picked to tell some wrong rules apart, keep only those, if any fits. */
  function narrow(result, focus = []) {
    if (result.verdict !== "rule" || focus.length < 2) return result;
    const causes = result.causes.filter((cause) => cause.wrong.every((wrong) => focus.includes(wrong.id)));
    return causes.length ? { ...result, causes } : result;
  }

  function answerForm(alg, input, place, focus) {
    const message = h("p", { class: "error", role: "alert" });
    const reply = h("div", { role: "status" });
    const drawing = h("div", { class: "scroll", tabindex: 0, role: "group", "aria-label": "Drawing" });
    const draw = (state) => {
      const figure = FWS.ui.figure(alg, input, state);
      drawing.hidden = !figure;
      if (figure) drawing.replaceChildren(figure);
    };
    const draft = store.draft(place);
    let { visit } = draft;
    const grid = FWS.ui.grid({
      alg, input, values: draft.rows,
      onChange: () => { store.saveDraft(place, grid.rows(), visit); message.textContent = ""; },
    });

    function check(done) {
      let rows = grid.rows();
      message.textContent = "";
      const gap = rows.findIndex((row) => row.some((cell) => !cell));
      if (gap >= 0 && (done || gap < rows.length - 1)) {
        message.textContent = `${stepName(alg, gap, input)} has an empty box.`;
        grid.focus(gap, rows[gap].findIndex((cell) => !cell));
        return;
      }
      if (gap >= 0) {
        rows = rows.slice(0, gap);
        message.textContent = `${stepName(alg, gap, input)} is not complete yet, so it was not checked.`;
      }
      if (!rows.length) {
        message.textContent = "Fill in at least one whole row first.";
        grid.focus(0, 0);
        return;
      }
      const read = rows.map((row, i) => FWS.readRow(alg, input, i, row));
      const odd = read.findIndex(({ problem }) => problem);
      if (odd >= 0) {
        message.textContent = `${stepName(alg, odd, input)}: ${read[odd].problem} Check what you typed.`;
        grid.focus(odd, read[odd].at);
        return;
      }
      rows = read.map(({ cells }) => cells);

      const result = narrow(FWS.check(alg, input, rows, { done }), focus);
      const after = FWS.progress.after(store.progress(), alg, input, result, visit);
      visit = after.visit;
      store.saveProgress(after.progress);
      store.saveDraft(place, grid.rows(), visit);

      grid.mark(result, rows.length);
      reply.replaceChildren(FWS.ui.note({ alg, input, rows, result, cleared: after.cleared, next: (ids) => go(alg, newSeed(), ids) }));
      // The drawing stops before the first wrong step, so it never gives an answer away.
      draw(result.before ?? FWS.follow(alg, input, rows).state);
    }

    draw();
    return h("div", { class: "exercise" },
      h("div", { class: "stack" },
        FWS.ui.given(alg, input), drawing, grid.el, message,
        h("div", { class: "actions" },
          h("button", { type: "button", onclick: () => check(false) }, "Check so far"),
          h("button", { type: "button", class: "second", onclick: () => check(true) }, "I'm finished"))),
      reply);
  }

  function ownForm(alg, input) {
    const saved = store.own(alg.id);
    const boxes = Object.fromEntries(alg.fields.map((f) => {
      const box = h(["cases", "edges"].includes(f.type) ? "textarea" : "input", { rows: f.type === "cases" ? 4 : null, autocomplete: "off", spellcheck: "false" });
      box.value = saved?.[f.name] ?? FWS.showField(f, input[f.name]);
      return [f.name, box];
    }));
    const error = h("p", { class: "error", role: "alert" });
    return h("form", { class: "fields", onsubmit: (event) => {
      event.preventDefault();
      const texts = Object.fromEntries(Object.entries(boxes).map(([name, box]) => [name, box.value]));
      error.textContent = FWS.readInput(alg, texts).problem;
      if (error.textContent) return;
      store.saveOwn(alg.id, texts);
      store.saveDraft("", []);
      if (location.hash === `#/${alg.id}/own`) FWS.ui.show();
      else go(alg, "own");
    } }, alg.fields.map((f) => field(f.label, boxes[f.name])), error, h("div", {}, h("button", { class: "second" }, "Use these")));
  }

  function numberForm(alg) {
    const box = h("input", { autocomplete: "off", spellcheck: "false", required: true });
    return h("form", { class: "fields", onsubmit: (event) => {
      event.preventDefault();
      go(alg, encodeURIComponent(box.value.trim().toUpperCase())); // Worksheet codes are in capitals.
    } }, field("Problem number", box, "The number at the top of a problem, or the code on a worksheet."), h("div", {}, h("button", { class: "second" }, "Open")));
  }

  FWS.ui.practice = function (alg, seed, focusText) {
    if (!seed) {
      history.replaceState(null, "", `#/${alg.id}/${newSeed()}`);
      return FWS.ui.practice(alg, location.hash.split("/")[2]);
    }
    const own = seed === "own" && FWS.readInput(alg, store.own(alg.id) ?? {});
    if (own && own.problem) return FWS.ui.practice(alg);
    const focus = focusText?.split(",").filter((id) => alg.wrong.some((wrong) => wrong.id === id));
    const input = own ? own.input : FWS.problem(alg, FWS.rng(seed), focus?.length ? focus : undefined);
    const place = `${alg.id}/${seed}/${focus ?? ""}${own ? JSON.stringify(input) : ""}`;
    return {
      title: alg.title,
      body: [
        h("article", { class: "paper stack" },
          h("header", { class: "stack" },
            h("h1", { tabindex: "-1" }, alg.title),
            h("p", { class: "quiet" }, own ? "Your own problem" : `Problem ${seed}`),
            h("details", { open: true }, h("summary", {}, "The rules used here"), h("p", {}, alg.how))),
          answerForm(alg, input, place, focus)),
        h("section", { class: "paper stack" },
          h("h2", {}, "Another problem"),
          h("div", {}, h("button", { type: "button", class: "second", onclick: () => go(alg, newSeed()) }, "New numbers")),
          h("details", {}, h("summary", {}, "Check your own homework numbers"), ownForm(alg, input)),
          h("details", {}, h("summary", {}, "Open a problem by its number"), numberForm(alg))),
      ],
    };
  };
})();
