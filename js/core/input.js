// Reads and checks numbers that people type in for their own problems.
(function () {
  /** "7, 2 9" becomes [7, 2, 9]. Anything that is not a whole number stays as text. */
  FWS.readList = (text) => String(text).split(/[\s,;()[\]{}]+/).filter(Boolean).map(FWS.toNumber);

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

  /** One typed cell of the answer grid, and why it can't be meant, if so. */
  FWS.readCell = function (column, typed) {
    const cell = typed.trim().replace(/^(-?\d+),(\d+)$/, "$1.$2");
    if (column.orNothing && ["nothing", "none", "-"].includes(cell.toLowerCase())) return { cell: "nothing", problem: "" };
    const known = column.options ? column.options.some((option) => FWS.same([option], [cell])) : Number.isFinite(Number(cell));
    return { cell, problem: known ? "" : column.options ? `There is no ${column.label.toLowerCase()} "${cell}" here.` : `"${cell}" is not a number.` };
  };

  /** A whole typed row. `at` is the box with the problem. */
  FWS.readRow = function (alg, input, index, row) {
    const columns = alg.columns(input, index);
    const read = columns.map((column, i) => FWS.readCell(column, row[i] ?? ""));
    const cells = read.map(({ cell }) => cell);
    const odd = read.findIndex(({ problem }) => problem);
    if (odd >= 0) return { cells, problem: read[odd].problem, at: odd };
    // Every step of a sort keeps the same numbers, so another number is a copying mistake.
    const list = cells.filter((_, i) => columns[i].list).map(Number);
    const strange = list.findIndex((value) => !input.list.includes(value));
    if (strange >= 0) return { cells, problem: `${list[strange]} is not in the list.`, at: strange };
    const twice = list.findIndex((value, i) => list.indexOf(value) !== i);
    if (twice >= 0) return { cells, problem: `${list[twice]} is there twice, and ${FWS.words(input.list.filter((value) => !list.includes(value)))} is missing.`, at: twice };
    return { cells, problem: "", at: 0 };
  };

  FWS.listColumns = (list) => list.map((_, i) => ({ label: String(i), list: true }));
  FWS.words = (list, joiner = "and") =>
    list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} ${joiner} ${list.at(-1)}`;
})();

// Each kind of field: how to read typed text, and how to write a value back as text.
(function () {
  const lines = (text) => String(text).split(/[\n,;]+/).map((part) => part.trim()).filter(Boolean);

  /** Level by level. Every node takes the next two places below it, and "-" leaves a place empty. */
  function readTree(text) {
    const [top, ...rest] = String(text).split(/[\s,;]+/).filter(Boolean);
    if (!top || top === "-") return null;
    const root = { key: top };
    const parents = [root];
    for (let i = 0; i < rest.length; i++) {
      const parent = parents[Math.floor(i / 2)];
      if (!parent) return null;
      if (rest[i] === "-") continue;
      const node = { key: rest[i] };
      parent[i % 2 ? "right" : "left"] = node;
      parents.push(node);
    }
    return root;
  }

  function showTree(root) {
    const out = [root.key];
    for (const node of nodesByLevel(root)) out.push(node.left?.key ?? "-", node.right?.key ?? "-");
    while (out.at(-1) === "-") out.pop();
    return out.join(", ");
  }
  function nodesByLevel(root) {
    const all = [root];
    for (const node of all) all.push(...[node.left, node.right].filter(Boolean));
    return all;
  }

  function readEdge(text) {
    const [ends, weight] = text.toUpperCase().split(":");
    const edge = ends.split("-").map((name) => name.trim());
    if (edge.length !== 2) return ["", ""];
    return weight === undefined ? edge : [...edge, FWS.toNumber(weight)];
  }

  const kinds = {
    list: { read: FWS.readList, show: (list) => list.join(", ") },
    number: { read: FWS.toNumber, show: String },
    name: { read: (text) => String(text).trim().toUpperCase(), show: String },
    tree: { read: readTree, show: showTree },
    edges: {
      read: (text) => lines(text).map(readEdge),
      show: (edges) => edges.map(([a, b, weight]) => `${a}-${b}${weight === undefined ? "" : `:${weight}`}`).join(", "),
    },
    cases: {
      read: (text) => String(text).split("\n").filter((line) => line.trim()).map((line) => {
        const [a, b, d] = FWS.readList(line);
        return { a, b, d };
      }),
      show: (cases) => cases.map(({ a, b, d }) => `${a}, ${b}, ${d}`).join("\n"),
    },
  };

  FWS.showField = (field, value) => kinds[field.type].show(value);

  /** Turn typed texts into a problem. `problem` says what is wrong with it, or is empty. */
  FWS.readInput = function (alg, texts) {
    const input = Object.fromEntries(alg.fields.map((field) => [field.name, kinds[field.type].read(texts[field.name] ?? "")]));
    return { input, problem: alg.problemWith(input) };
  };
})();
