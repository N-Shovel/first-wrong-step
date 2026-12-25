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
