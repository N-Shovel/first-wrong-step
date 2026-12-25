// The answer grid: one row per step, one box per value. Also draws the marks on it.
(function () {
  const { h, stepName } = FWS.ui;
  const MARKS = {
    right: ["good", "✓", "Right"],
    follows: ["good", "✓", "Follows from your own row", "follows from your row"],
    first: ["bad", "✗", "First wrong step", "first wrong step"],
    again: ["bad", "✗", "Same mistake again", "same mistake"],
    wrong: ["bad", "✗", "Another wrong step", "another mistake"],
    missing: ["bad", "✗", "A row is missing before this one", "a row is missing here"],
  };

  /**
   * values: rows to start with. blank: how many empty rows to show on paper.
   * locked: show the values as writing, without boxes to type in.
   */
  FWS.ui.grid = function ({ alg, input, values = [], blank = 0, locked = false, onChange = () => {} }) {
    const body = h("tbody");
    const columns = alg.columns(input, 0);
    const isList = columns.some((column) => column.list);
    const fixed = alg.rows?.(input);
    const lines = [];

    function control(column, index, value) {
      if (locked) return h("span", { class: "written" }, String(value ?? ""));
      const label = `${stepName(alg, index, input)}, ${column.list ? `position ${column.label}` : column.label}`;
      // Two or three choices get a menu. Longer lists, such as node names, are quicker to type.
      if (column.options?.length <= 3) {
        const menu = h("select", { "aria-label": label }, h("option", { value: "" }, ""), column.options.map((option) => h("option", { value: option }, option)));
        menu.value = value ?? "";
        return menu;
      }
      const box = h("input", { "aria-label": label, autocomplete: "off", autocapitalize: "characters", spellcheck: "false", inputmode: isList ? "numeric" : null });
      box.value = value ?? "";
      return box;
    }

    function addLine(value = []) {
      const index = lines.length;
      const cells = alg.columns(input, index).map((column, i) => h("td", {}, control(column, index, value[i])));
      const side = h("td", { class: "side" });
      const mark = h("span", { class: "mark" });
      const el = h("tr", {}, h("th", { scope: "row" }, mark, stepName(alg, index, input)), cells, side);
      lines.push({ el, cells, side, mark });
      clearMark(index);
      body.append(el);
    }

    const boxes = (index) => lines[index].cells.map((cell) => cell.firstElementChild);
    const rowAt = (index) => boxes(index).map((box) => (locked ? box.textContent : box.value).trim());

    function clearMark(index) {
      const { cells, side, mark } = lines[index];
      mark.replaceChildren();
      cells.forEach((cell) => {
        cell.classList.remove("wrong");
        cell.firstElementChild.removeAttribute("aria-invalid");
      });
      side.replaceChildren();
      if (!isList || locked) return;
      side.append(h("button", { type: "button", onclick: () => copyAbove(index), "aria-label": `copy row above into ${stepName(alg, index, input)}` }, "copy row above"));
    }

    function copyAbove(index) {
      const above = index ? rowAt(index - 1) : input.list;
      boxes(index).forEach((box, i) => { if (columns[i].list) box.value = above[i] ?? ""; });
      changed(index);
      boxes(index)[0].focus();
    }

    function changed(index) {
      // The rows below were checked against this one, so their marks no longer count.
      for (let i = index; i < lines.length; i++) clearMark(i);
      const full = lines.length >= (fixed ?? FWS.MAX_STEPS);
      if (!full && rowAt(lines.length - 1).some(Boolean)) addLine();
      onChange();
    }

    const find = (target) => {
      const line = lines.findIndex(({ el }) => el.contains(target));
      return [line, line < 0 ? -1 : boxes(line).indexOf(target)];
    };
    const go = (line, column) => {
      const box = lines[line] && boxes(line)[column];
      box?.focus();
      box?.select?.();
      return !!box;
    };

    body.addEventListener("input", ({ target }) => changed(find(target)[0]));
    body.addEventListener("keydown", (event) => {
      const [line, column] = find(event.target);
      if (column < 0 || event.ctrlKey || event.metaKey || event.altKey) return;
      const { key, target } = event;
      const isMenu = target.tagName === "SELECT";
      const atStart = isMenu || target.selectionStart === 0;
      const atEnd = isMenu || target.selectionEnd === target.value.length;
      const last = boxes(line).length - 1;
      const moved =
        (key === "ArrowUp" && !isMenu && go(line - 1, column)) ||
        (key === "ArrowDown" && !isMenu && go(line + 1, column)) ||
        (key === "ArrowLeft" && atStart && go(line, column - 1)) ||
        (key === "ArrowRight" && atEnd && go(line, column + 1)) ||
        (key === " " && !isMenu && (column < last ? go(line, column + 1) : go(line + 1, 0))) ||
        (key === "Enter" && !isMenu && go(line + 1, 0));
      if (moved || (isMenu ? ["ArrowLeft", "ArrowRight"].includes(key) : key === " ")) event.preventDefault();
    });
    // Pasting "3, 1, 2" fills three boxes, or three rows if there is one column. A new line goes to the next row.
    body.addEventListener("paste", (event) => {
      const [line, column] = find(event.target);
      let pasted = event.clipboardData.getData("text").trim().split(/\r?\n/).map((text) => text.split(/[\s,;]+/).filter(Boolean));
      if (column < 0 || (pasted.length === 1 && pasted[0].length < 2)) return;
      event.preventDefault();
      if (columns.length === 1) pasted = pasted.flat().map((value) => [value]);
      pasted.forEach((values, down) => {
        if (!lines[line + down]) return;
        boxes(line + down).slice(down ? 0 : column).forEach((box, i) => { if (values[i] !== undefined) box.value = values[i]; });
        changed(line + down);
      });
    });

    const start = Math.max(blank, fixed ?? 0, values.length + (locked ? 0 : 1));
    while (lines.length < Math.min(start, locked && !blank ? values.length : FWS.MAX_STEPS, fixed ?? Infinity)) addLine(values[lines.length]);

    const el = h("div", { class: "scroll", tabindex: locked ? "0" : null, role: locked ? "group" : null, "aria-label": locked ? `${alg.title}, steps` : null },
      h("table", { class: columns.length < 5 ? "answers few" : "answers" },
        h("caption", { class: "hidden-text" }, `${alg.title}, steps`),
        h("thead", {}, h("tr", {}, h("td", { class: "side" }), columns.map((column) => h("th", { scope: "col" }, column.label)), h("td", { class: "side" }))),
        isList && h("tbody", {}, h("tr", { class: "given" }, h("th", { scope: "row" }, "Start"),
          columns.map((column, i) => h("td", {}, column.list ? String(input.list[i]) : "")), h("td", { class: "side" }))),
        body));

    return {
      el,
      /** All rows up to the last one with something in it. */
      rows() {
        const rows = lines.map((_, i) => rowAt(i));
        while (rows.length && !rows.at(-1).some(Boolean)) rows.pop();
        return rows;
      },
      focus: go,
      /** Put ticks, crosses and red circles on the rows that were checked. */
      mark(result, count) {
        for (let i = 0; i < lines.length; i++) {
          clearMark(i);
          // Below a missing row, every row is one place too high, so marks would say nothing.
          const missing = result.verdict === "skipped";
          if (i >= (missing ? result.first + 1 : count)) continue;
          const wrong = result.wrongSteps?.includes(i);
          const explained = ["rule", "mixed", "repeat"].includes(result.verdict) && !result.unexplained.includes(i);
          const kind = wrong ? (missing ? "missing" : i === result.first ? "first" : explained ? "again" : "wrong")
            : result.status === "wrong" && i > result.first && !result.matches ? "follows" : "right";
          const [tone, sign, meaning, note] = MARKS[kind];
          lines[i].mark.className = `mark ${tone}`;
          lines[i].mark.replaceChildren(h("span", { "aria-hidden": "true" }, sign), h("span", { class: "hidden-text" }, `${meaning}: `));
          lines[i].side.replaceChildren(h("span", { class: `mark ${tone}`, "aria-hidden": "true" }, note ?? ""));
          if (kind === "first") (result.cells.length ? result.cells : lines[i].cells.map((_, c) => c)).forEach((c) => {
            lines[i].cells[c].classList.add("wrong");
            if (!locked) lines[i].cells[c].firstElementChild.setAttribute("aria-invalid", "true");
          });
        }
      },
    };
  };
})();
