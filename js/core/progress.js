// Remembers which wrong rules a student has used, and when they have got past them.
// Shape: { solved: { algorithm: count }, rules: { "algorithm/rule": { times, clean } } }.
(function () {
  const CLEAN_TO_FORGET = 2;
  const isObject = (value) => !!value && typeof value === "object" && !Array.isArray(value);

  const empty = () => ({ solved: {}, rules: {} });

  function read(text) {
    try {
      const saved = JSON.parse(text);
      const rules = Object.entries(isObject(saved?.rules) ? saved.rules : {}).filter(([, rule]) => Number.isInteger(rule?.times) && Number.isInteger(rule.clean));
      return { solved: isObject(saved?.solved) ? saved.solved : {}, rules: Object.fromEntries(rules) };
    } catch {
      return empty();
    }
  }

  const answer = (alg, input, rules) => JSON.stringify(FWS.trace(alg, input, rules).map((step) => step.row));

  /** What already counted on one problem. `clean` means the student needed no correction so far. */
  const visit = (saved) => ({
    solved: saved?.solved === true,
    clean: saved?.clean !== false,
    counted: Array.isArray(saved?.counted) ? saved.counted : [],
  });

  /** Progress after one checked answer, and the wrong rules it cleared. A problem is solved once, and shows each wrong rule once. */
  function after(progress, alg, input, result, seen) {
    if (seen.solved) return { progress, visit: seen, cleared: [] };
    if (result.status === "right") return { ...solve(progress, alg, input, seen.clean), visit: { ...seen, solved: true } };
    const sure = ["rule", "mixed"].includes(result.verdict) && result.causes.length === 1;
    const found = sure ? result.causes[0].wrong.map((wrong) => wrong.id).filter((id) => !seen.counted.includes(id)) : [];
    const rules = { ...progress.rules };
    for (const wrongId of found) {
      const id = `${alg.id}/${wrongId}`;
      rules[id] = { times: (rules[id]?.times ?? 0) + 1, clean: 0 };
    }
    return {
      progress: { ...progress, rules },
      visit: { ...seen, clean: seen.clean && result.status !== "wrong", counted: [...seen.counted, ...found] },
      cleared: [],
    };
  }

  function solve(progress, alg, input, clean) {
    const cleared = [];
    const next = { solved: { ...progress.solved, [alg.id]: solved(progress, alg) + 1 }, rules: { ...progress.rules } };
    if (clean) {
      for (const wrong of alg.wrong) {
        const id = `${alg.id}/${wrong.id}`;
        // Only a problem on which this wrong rule changes the answer shows that it is gone.
        if (!next.rules[id] || answer(alg, input) === answer(alg, input, wrong.rules)) continue;
        const count = next.rules[id].clean + 1;
        if (count >= CLEAN_TO_FORGET) {
          delete next.rules[id];
          cleared.push(wrong);
        } else next.rules[id] = { ...next.rules[id], clean: count };
      }
    }
    return { progress: next, cleared };
  }

  /** The wrong rules that are still open, most frequent first. */
  const open = (progress) =>
    Object.entries(progress.rules).flatMap(([id, { times, clean }]) => {
      const [algId, wrongId] = id.split("/");
      const alg = FWS.find(algId);
      const wrong = alg?.wrong.find((w) => w.id === wrongId);
      return wrong ? [{ alg, wrong, times, clean }] : [];
    }).sort((a, b) => b.times - a.times);

  const solved = (progress, alg) => Number(progress.solved[alg.id]) || 0;

  FWS.progress = { empty, read, visit, after, open, solved, CLEAN_TO_FORGET };
})();
