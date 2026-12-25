// Breadth-first search, depth-first search and Dijkstra on undirected graphs.
(function () {
  /** Alphabetical, and nodes named by numbers from small to large. */
  const inOrder = new Intl.Collator("en", { numeric: true }).compare;
  const names = (edges) => [...new Set(edges.flatMap(([a, b]) => [a, b]))].sort(inOrder);
  /** Neighbours of a node as [name, weight], in alphabetical order. */
  const around = (edges, node) =>
    edges.flatMap(([a, b, weight]) => (a === node ? [[b, weight]] : b === node ? [[a, weight]] : [])).sort(([a], [b]) => inOrder(a, b));

  function reached(edges, from) {
    const seen = [from];
    for (const node of seen) for (const [next] of around(edges, node)) if (!seen.includes(next)) seen.push(next);
    return seen;
  }

  /** Eight nodes on a small grid. Only neighbours are joined, so no two lines cross. */
  function randomGraph(rng, weighted) {
    const spots = rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(1).sort();
    const letters = rng.shuffle([..."ABCDEFGH"]);
    const at = Object.fromEntries(spots.map((spot, i) => [letters[i], [spot % 3, Math.floor(spot / 3)]]));
    const nodeAt = (x, y) => letters.find((name) => at[name]?.[0] === x && at[name]?.[1] === y);
    const possible = [];
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
      const slant = rng.next() < 0.5 ? [[x, y], [x + 1, y + 1]] : [[x + 1, y], [x, y + 1]];
      for (const [a, b] of [[[x, y], [x + 1, y]], [[x, y], [x, y + 1]], slant]) {
        const ends = [nodeAt(...a), nodeAt(...b)];
        if (ends[0] && ends[1]) possible.push(ends.sort());
      }
    }
    const edges = [];
    const spare = [];
    for (const [a, b] of rng.shuffle(possible)) {
      const joined = edges.length && reached(edges, a).includes(b);
      (joined ? spare : edges).push([a, b]);
    }
    edges.push(...spare.slice(0, 4));
    edges.sort((a, b) => (a.join() < b.join() ? -1 : 1));
    if (weighted) edges.forEach((edge) => edge.push(rng.int(1, 12)));
    return { edges, from: weighted ? rng.pick(letters) : [...letters].sort()[0], at };
  }

  function graphProblem({ edges, from }, weighted) {
    const bad = edges.find(([a, b, weight]) => !a || !b || a === b || (weighted && !(Number.isInteger(weight) && weight > 0)));
    if (bad || !edges.length) return weighted ? "Write each line as A-B:4, with a whole number above 0." : "Write each line as A-B.";
    const pairs = edges.map(([a, b]) => [a, b].sort().join("-"));
    const twice = pairs.find((pair, i) => pairs.indexOf(pair) !== i);
    if (twice) return `${twice} is there twice.`;
    const all = names(edges);
    if (all.length < 3 || all.length > 12) return `Use 3 to 12 nodes. You have ${all.length}.`;
    if (!all.includes(from)) return "Start at one of the nodes in the graph.";
    const missing = all.filter((name) => !reached(edges, from).includes(name));
    return missing.length ? `${FWS.words(missing)} can't be reached from ${from}.` : "";
  }

  const graph = (alg, weighted = false) => FWS.add({
    group: "Graphs",
    fields: [
      { name: "edges", label: weighted ? "Lines, such as A-B:4, B-C:2" : "Lines, such as A-B, B-C", type: "edges", weighted },
      { name: "from", label: "Start at", type: "name" },
    ],
    problemWith: (input) => graphProblem(input, weighted),
    rows: ({ edges }) => names(edges).length - 1,
    repeats: ({ seen }, row, { edges }) => seen.includes(nameIn(edges, row[0])),
    ...alg,
  });
  const nameIn = (edges, typed) => names(edges).find((name) => FWS.same([name], [typed ?? ""]));

  // ---- Searches. `seen` is the student's own order, so the next node always follows from it. ----

  const REVERSED = {
    id: "last-letter-first",
    kind: "convention",
    rules: { pick: "last" },
    name: "You take the neighbours in reverse alphabetical order.",
    because: ({ row: [node] }) => `You took ${node} although a neighbour with an earlier letter was free. Some books do this.`,
    fix: "This exercise takes neighbours in alphabetical order.",
  };
  const ANY_LETTER = {
    id: "next-letter-anywhere",
    rules: { from: "anywhere" },
    name: "You take the earliest letter next to any visited node.",
    because: ({ row: [node] }) => `You went on to ${node}, but it is not the turn of the node beside it.`,
  };

  const search = (alg) => graph({
    step: "Visit",
    make: (rng) => randomGraph(rng),
    columns: ({ edges }) => [{ label: "Node", options: names(edges) }],
    start: ({ from }) => ({ seen: [from] }),
    next({ seen }, rules, { edges, from }) {
      const free = (node) => around(edges, node).map(([name]) => name).filter((name) => !seen.includes(name));
      const open = seen.filter((node) => free(node).length);
      if (!open.length) return null;
      let choices;
      if (rules.from === "anywhere") choices = [...new Set(open.flatMap(free))].sort(inOrder);
      else if (rules.from === "level") choices = byDistance(edges, from).filter((name) => !seen.includes(name));
      else if (rules.from === "start-again") choices = free(free(seen.at(-1)).length ? seen.at(-1) : open[0]);
      else choices = free(rules.from === "oldest" ? open[0] : open.at(-1));
      const node = rules.pick === "last" ? choices.at(-1) : choices[0];
      return { state: { seen: [...seen, node] }, row: [node] };
    },
    adopt(state, row, { edges }) {
      const node = nameIn(edges, row[0]);
      const before = state.seen.slice(0, -1);
      if (node === undefined || !before.length) return state;
      return { seen: before.includes(node) ? before : [...before, node] };
    },
    figure: ({ edges, at }, { seen }) => ({ type: "graph", edges, at, done: seen }),
    ...alg,
  });

  /** Every node, nearest level first and alphabetical inside a level. */
  function byDistance(edges, from) {
    const seen = [from];
    for (let level = [from]; level.length; seen.push(...level))
      level = [...new Set(level.flatMap((node) => around(edges, node).map(([name]) => name)))].filter((name) => !seen.includes(name)).sort(inOrder);
    return seen;
  }

  search({
    id: "bfs",
    title: "Breadth-first search",
    blurb: "Visit all neighbours first, then their neighbours.",
    how: "The start node is already visited. Take the visited nodes in the order you reached them. For each one, visit all its unvisited neighbours in alphabetical order before you move on. Write the nodes in the order you reach them, without the start node.",
    rules: { from: "oldest", pick: "first" },
    wrong: [
      {
        id: "goes-deep",
        rules: { from: "newest" },
        name: "You go deeper from the newest node. That is depth-first search.",
        because: ({ row: [node] }) => `You went on from a newer node to ${node}, although an older one still had unvisited neighbours.`,
        fix: "Use a queue: finish all neighbours of the oldest node first.",
      },
      {
        id: "sorts-whole-level",
        rules: { from: "level" },
        name: "You sort each whole level alphabetically.",
        because: ({ row: [node] }) => `${node} is on the right level, but another node of that level was reached first.`,
        fix: "Inside a level, the neighbours of the node you reached first come first.",
      },
      { ...ANY_LETTER, fix: "Finish the neighbours of the oldest visited node before you look at the next one." },
      REVERSED,
    ],
  });

  search({
    id: "dfs",
    title: "Depth-first search",
    blurb: "Go as deep as you can, then step back.",
    how: "The start node is already visited. From the current node, go to its unvisited neighbour with the earliest letter. If there is none, step back to the node you came from. Write the nodes in the order you reach them, without the start node.",
    rules: { from: "newest", pick: "first" },
    wrong: [
      {
        id: "goes-wide",
        rules: { from: "oldest" },
        name: "You visit all neighbours of one node first. That is breadth-first search.",
        because: ({ row: [node] }) => `You went to ${node}, next to an older node, although a newer one still had unvisited neighbours.`,
        fix: "Always continue from the newest node that still has unvisited neighbours.",
      },
      {
        id: "restarts-at-start",
        rules: { from: "start-again" },
        name: "At a dead end you go back to the start, not back one step.",
        because: ({ row: [node], before }) => `${before.seen.at(-1)} was a dead end, and you went on from an early node to ${node}.`,
        fix: "Step back one node at a time, and take the first one that still has an unvisited neighbour.",
      },
      { ...ANY_LETTER, fix: "Look only at the neighbours of the newest node." },
      REVERSED,
    ],
  });

  // ---- Dijkstra. `far` holds the distances of the finished nodes, `seen` their order. ----

  function candidates({ far, seen }, { edges }, rules) {
    const open = names(edges).filter((name) => far[name] === undefined);
    const list = open.flatMap((node) => {
      const ways = seen.flatMap((via) => around(edges, via).filter(([name]) => name === node).map(([, weight]) => ({
        node, via, weight, total: rules.add === "edge" ? weight : far[via] + weight,
      })));
      if (!ways.length) return [];
      if (rules.update === "never") return [ways[0]];
      return [ways.reduce((a, b) => (b[rules.pick] < a[rules.pick] ? b : a))];
    });
    if (rules.from !== "last") return list;
    const last = seen.at(-1);
    const near = around(edges, last).filter(([name]) => far[name] === undefined)
      .map(([node, weight]) => ({ node, via: last, weight, total: far[last] + weight }));
    return near.length ? near : list;
  }

  graph({
    id: "dijkstra",
    title: "Dijkstra's shortest paths",
    chained: true,
    blurb: "Finish the nearest node, then update its neighbours.",
    how: "The start node is finished with distance 0. In each step, finish the unfinished node with the smallest total distance from the start, then see if it gives its neighbours a shorter way. If two nodes tie, take the earlier letter. Write each node as you finish it, with its total distance, but not the start node.",
    step: "Step",
    rules: { pick: "total", add: "path", update: "always", from: "all" },
    wrong: [
      {
        id: "shortest-line-first",
        rules: { pick: "weight" },
        name: "You follow the shortest single line.",
        because: ({ row: [node] }) => `The line to ${node} is the shortest one you could take, but that does not make it the shortest way from the start.`,
        fix: "Compare total distances from the start, not single lines.",
      },
      {
        id: "forgets-to-add",
        rules: { add: "edge" },
        name: "You write only the last line, not the whole distance.",
        because: ({ row: [node, total] }) => `${total} is the length of one line to ${node}. The way to get to that line is missing.`,
        fix: "Add the distance of the node you came from.",
      },
      {
        id: "never-updates",
        rules: { update: "never" },
        name: "You keep the first distance you find.",
        because({ before, input }) {
          const rules = { pick: "total", add: "path", from: "all" };
          const now = candidates(before, input, { ...rules, update: "always" });
          const old = candidates(before, input, { ...rules, update: "never" }).find(({ total }, i) => total > now[i].total);
          // Beside another wrong rule there may be no longer distance to point at.
          if (!old) return "You did not look again at a node after you found a second way to it.";
          return `You still count ${old.node} as ${old.total} away, the first way you found. A node you finished after that gives a shorter way.`;
        },
        fix: "Each time you finish a node, check again whether its neighbours can be reached in a shorter way.",
      },
      {
        id: "only-from-last",
        rules: { from: "last" },
        name: "You only look at neighbours of the last node.",
        because: ({ row: [node], before }) => `You went on from ${before.seen.at(-1)} to ${node}, without a look at the nodes beside your earlier ones.`,
        fix: "Compare all unfinished nodes that you have a distance for.",
      },
    ],
    make(rng) {
      for (;;) {
        const input = randomGraph(rng, true);
        const totals = FWS.trace(FWS.find("dijkstra"), input).map((step) => step.row[1]);
        if (new Set(totals).size === totals.length) return input;
      }
    },
    columns: ({ edges }) => [{ label: "Node", options: names(edges) }, { label: "Distance" }],
    start: ({ from }) => ({ far: { [from]: 0 }, seen: [from], previous: null }),
    next(state, rules, input) {
      const list = candidates(state, input, rules);
      if (!list.length) return null;
      const { node, total } = list.reduce((a, b) => (b[rules.pick] < a[rules.pick] ? b : a));
      return { state: { far: { ...state.far, [node]: total }, seen: [...state.seen, node], previous: { far: state.far, seen: state.seen } }, row: [node, total] };
    },
    adopt(state, row, { edges }) {
      if (!state.previous) return state;
      const { far, seen } = state.previous;
      const last = state.seen.at(-1);
      const node = nameIn(edges, row[0]) ?? last;
      const total = FWS.toNumber(row[1] ?? "");
      if (far[node] !== undefined) return { ...state, far, seen };
      return { ...state, far: { ...far, [node]: typeof total === "number" ? total : state.far[last] }, seen: [...seen, node] };
    },
    figure: ({ edges, at }, { far }) => ({ type: "graph", edges, at, done: Object.keys(far), notes: far }),
  }, true);
})();
