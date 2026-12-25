// Worksheets for a class: a different problem per student, and an answer key that explains mistakes.
(function () {
  const { h, field, stepName, rowText } = FWS.ui;
  const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Without letters that look like numbers.
  const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join("");

  const sheet = (student, algs, title, withRules) => h("section", { class: "paper sheet" },
    h("header", {}, h("h2", {}, title), h("p", {}, `Name: ${student.name || "______________________________"}`)),
    algs.map((alg, i) => {
      const input = student.inputs[i];
      const blank = alg.rows?.(input) ?? Math.min(8, input.list.length);
      return h("div", { class: "task" },
        h("h3", {}, alg.title),
        withRules && h("p", {}, alg.how),
        FWS.ui.given(alg, input), FWS.ui.figure(alg, input),
        FWS.ui.grid({ alg, input, blank, locked: true }).el,
        !alg.rows && h("p", { class: "quiet" }, "You may not need every row."),
        h("p", { class: "quiet" }, `Problem ${FWS.sheetSeed(student.code, student.number)}${student.name && ` for ${student.name}`}`));
    }));

  const studentKey = (student, algs) => h("div", { class: "student stack" },
    h("h3", {}, student.name || `Sheet ${student.number}`),
    algs.map((alg, i) => {
      const input = student.inputs[i];
      const { rows, likely } = FWS.answerKey(alg, input);
      const label = `${alg.title}, ${student.name || `sheet ${student.number}`}`;
      return h("div", { class: "scroll", tabindex: 0, role: "group", "aria-label": label }, h("table", {},
        h("caption", { class: "hidden-text" }, label),
        h("thead", {}, h("tr", {}, [alg.title, "Right answer", "If you see this instead"].map((text) => h("th", { scope: "col" }, text)))),
        h("tbody", {}, Array.from({ length: Math.max(rows.length, ...likely.map(({ index }) => index + 1)) }, (_, i) => h("tr", {},
          h("th", { scope: "row" }, stepName(alg, i, input)),
          h("td", {}, rows[i] ? rowText(alg, input, i, rows[i]) : "(no step)"),
          h("td", {}, likely.filter(({ index }) => index === i).map(({ row, wrong }) =>
            h("p", {}, h("b", {}, row ? rowText(alg, input, i, row) : "(stops here)"), ` ${wrong.map((w) => w.name).join(" Or: ")}`))))))));
    }));

  FWS.ui.teachers = function () {
    const title = h("input", { autocomplete: "off" });
    title.value = "Trace the algorithm";
    const names = h("textarea", { rows: 5, autocomplete: "off", spellcheck: "false" });
    const count = h("input", { type: "number", min: 1, max: 60, value: 5 });
    const code = h("input", { autocomplete: "off", maxlength: 12, spellcheck: "false" });
    code.value = newCode();
    const withRules = h("input", { type: "checkbox", checked: true, id: "with-rules" });
    const boxes = FWS.algorithms.map((alg) => [alg, h("input", { type: "checkbox", id: `pick-${alg.id}` })]);
    const error = h("p", { class: "error", role: "alert" });
    const out = h("div");

    /** Printing gives the sheets. The key is only printed when a teacher asks for it. */
    const printKey = () => {
      document.body.dataset.print = "key";
      addEventListener("afterprint", () => delete document.body.dataset.print, { once: true });
      window.print();
    };

    function make(event) {
      event.preventDefault();
      const algs = boxes.filter(([, box]) => box.checked).map(([alg]) => alg);
      const list = names.value.split("\n").map((name) => name.trim()).filter(Boolean);
      const total = list.length || Number(count.value);
      const cleanCode = code.value.trim().replace(/[^\w-]/g, "").toUpperCase();
      error.textContent = !algs.length ? "Pick at least one algorithm."
        : !(Number.isInteger(total) && total >= 1 && total <= 60) ? "Make 1 to 60 sheets at a time."
        : !cleanCode ? "Write a sheet code, such as CS2A." : "";
      if (error.textContent) return;
      code.value = cleanCode;
      const students = Array.from({ length: total }, (_, i) => ({
        name: list[i] ?? "", number: i + 1, code: cleanCode, inputs: algs.map((alg) => FWS.sheet(cleanCode, i + 1, alg)),
      }));
      out.replaceChildren(
        h("section", { class: "paper stack no-print" },
          h("h2", { tabindex: "-1" }, `Sheets for ${total} ${total === 1 ? "student is" : "students are"} ready`),
          h("p", {}, "Every student has different numbers. The same code always makes the same sheets, so you can print the key later."),
          h("div", { class: "actions" },
            h("button", { type: "button", onclick: () => window.print() }, "Print the sheets"),
            h("button", { type: "button", class: "second", onclick: printKey }, "Print the answer key"))),
        ...students.map((student) => sheet(student, algs, title.value.trim(), withRules.checked)),
        h("section", { class: "paper key stack" },
          h("h2", {}, `Answer key, code ${cleanCode}`),
          h("p", {}, "The last column shows what each wrong rule writes at the first step where it goes wrong. Later rows may be right for the row above them. To check those, open the problem by its code on the practice page and type the answer in."),
          students.map((student) => studentKey(student, algs))));
      out.querySelector("h2").focus();
    }

    return {
      title: "Worksheets for teachers",
      body: [
        h("section", { class: "paper stack no-print" },
          h("h1", { tabindex: "-1" }, "Worksheets for a class"),
          h("p", {}, "Each student gets different numbers. The answer key tells you which wrong rule is behind a wrong answer. Names stay on this page and are not saved."),
          h("form", { class: "stack", onsubmit: make },
            h("fieldset", { class: "choices" }, h("legend", {}, "Algorithms on each sheet"), boxes.map(([alg, box]) => h("label", {}, box, alg.title))),
            h("div", { class: "fields" },
              field("Title", title),
              field("Student names", names, "One per line. Leave this empty to print sheets without names."),
              field("Number of sheets, if there are no names", count),
              field("Sheet code", code, "Write it down to make the same sheets again."),
              h("label", { class: "actions" }, withRules, "Print the rules on each sheet")),
            error,
            h("div", {}, h("button", {}, "Make the sheets")))),
        out,
      ],
    };
  };
})();
