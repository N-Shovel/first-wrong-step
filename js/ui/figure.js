// Draws the tree, graph, hash table or list that belongs to a problem.
(function () {
  const { h, svg } = FWS.ui;

  const node = (x, y, label, done, note) => svg("g", { class: done ? "done" : null },
    svg("circle", { cx: x, cy: y, r: 19 }),
    svg("text", { x, y }, String(label)),
    note !== undefined && svg("text", { class: "note", x: x + 28, y: y - 20 }, String(note)));

  const frame = (width, height, label, ...parts) =>
    // It may shrink on a phone, but not so far that the numbers can't be read.
    svg("svg", { class: "figure", viewBox: `0 0 ${width} ${height}`, width, height, style: `--readable: ${width * 0.8}px`, role: "img", "aria-label": label }, ...parts);

  function drawTree({ root, tree, done = [] }) {
    const at = {};
    let column = 0;
    let deepest = 0;
    const place = (key, depth) => {
      if (key === undefined) return;
      place(tree[key].left, depth + 1);
      at[key] = [column++ * 46 + 24, depth * 62 + 24];
      deepest = Math.max(deepest, depth);
      place(tree[key].right, depth + 1);
    };
    place(root, 0);
    const keys = Object.keys(at);
    const children = (key) => [tree[key].left, tree[key].right].filter((child) => child !== undefined);
    const words = keys.map((key) => {
      const { left, right } = tree[key];
      const sides = [left !== undefined && `left ${left}`, right !== undefined && `right ${right}`].filter(Boolean);
      return sides.length ? `${key} has ${sides.join(" and ")}.` : "";
    });
    return frame(column * 46 + 4, deepest * 62 + 48, `Tree with root ${root}. ${words.filter(Boolean).join(" ")}`,
      keys.flatMap((key) => children(key).map((child) => svg("line", { x1: at[key][0], y1: at[key][1], x2: at[child][0], y2: at[child][1] }))),
      keys.map((key) => node(...at[key], key, done.some((name) => String(name) === key))));
  }

  function drawGraph({ edges, at, done = [], notes = {} }) {
    const names = [...new Set(edges.flatMap(([a, b]) => [a, b]))].sort();
    // Made-up graphs come with a place for every node. Typed ones go on a circle.
    const spot = (name, i) => {
      if (at) return [at[name][0] * 130 + 30, at[name][1] * 105 + 45];
      const angle = (i / names.length) * 2 * Math.PI - Math.PI / 2;
      return [165 + 130 * Math.cos(angle), 165 + 120 * Math.sin(angle)];
    };
    const place = Object.fromEntries(names.map((name, i) => [name, spot(name, i)]));
    const words = edges.map(([a, b, weight]) => `${a} to ${b}${weight === undefined ? "" : `, ${weight}`}`).join("; ");
    return frame(330, at ? 285 : 330, `Graph with these lines: ${words}.`,
      edges.map(([a, b]) => svg("line", { x1: place[a][0], y1: place[a][1], x2: place[b][0], y2: place[b][1] })),
      edges.filter((edge) => edge.length > 2).map(([a, b, weight]) =>
        svg("text", { class: "weight", x: place[a][0] * 0.5 + place[b][0] * 0.5, y: place[a][1] * 0.5 + place[b][1] * 0.5 }, String(weight))),
      names.map((name) => node(...place[name], name, done.includes(name), notes[name])));
  }

  const row = (cells, label) => h("ul", { class: "slots", role: "list", "aria-label": label },
    cells.map((cell, i) => h("li", {}, h("b", {}, cell === undefined ? "" : String(cell)), h("small", {}, String(i)))));

  const draw = {
    tree: drawTree,
    graph: drawGraph,
    slots: ({ size, full }) => row(Array.from({ length: size }, (_, i) => full[i]), "Hash table, slot numbers below"),
    list: ({ list }) => row(list, "List, positions below"),
  };

  /** The drawing for a problem in a given state, or null if it has none. */
  FWS.ui.figure = function (alg, input, state = alg.start(input)) {
    const figure = alg.figure?.(input, state);
    return figure ? draw[figure.type](figure) : null;
  };

  /** What the problem gives you, in words, leaving out what is drawn or shown in the grid. */
  FWS.ui.given = function (alg, input) {
    const inGrid = alg.columns(input, 0).some((column) => column.list);
    const shown = alg.fields.filter(({ name, type }) => !["tree", "edges", "cases"].includes(type) && !(inGrid && name === "list"));
    return shown.length ? h("dl", { class: "given-list" }, shown.flatMap((field) => [
      h("dt", {}, field.label), h("dd", {}, FWS.showField(field, input[field.name])),
    ])) : null;
  };
})();
