// Remembers which wrong rules a student has used, and when they have got past them.
// Shape: { solved: { algorithm: count }, rules: { "algorithm/rule": { times, clean } } }.
(function () {
  const CLEAN_TO_FORGET = 2;
  const isObject = (value) => !!value && typeof value === "object" && !Array.isArray(value);

  const empty = () => ({ solved: {}, rules: {} });

  function read(text) {
    try {
      const saved = JSON.parse(text);
      return { solved: isObject(saved?.solved) ? saved.solved : {}, rules: isObject(saved?.rules) ? saved.rules : {} };
    } catch {
      return empty();
    }
  }

  const answer = (alg, input, rules) => JSON.stringify(FWS.trace(alg, input, rules).map((step) => step.row));

  /** Progress after one checked answer. `clean` means the student needed no correction on this problem. */
  function after(progress, alg, input, result, clean) {
    const next = { solved: { ...progress.solved }, rules: { ...progress.rules } };
    if (result.status === "right") {
      next.solved[alg.id] = (next.solved[alg.id] ?? 0) + 1;
      if (!clean) return next;
      for (const wrong of alg.wrong) {
        const id = `${alg.id}/${wrong.id}`;
        // Only a problem on which this wrong rule changes the answer shows that it is gone.
        if (!next.rules[id] || answer(alg, input) === answer(alg, input, wrong.rules)) continue;
        const count = next.rules[id].clean + 1;
        if (count >= CLEAN_TO_FORGET) delete next.rules[id];
        else next.rules[id] = { ...next.rules[id], clean: count };
      }
      return next;
    }
    const sure = ["rule", "mixed"].includes(result.verdict) && result.causes.length === 1;
    if (!sure) return progress;
    for (const wrong of result.causes[0].wrong) {
      const id = `${alg.id}/${wrong.id}`;
      next.rules[id] = { times: (next.rules[id]?.times ?? 0) + 1, clean: 0 };
    }
    return next;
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

  FWS.progress = { empty, read, after, open, solved, CLEAN_TO_FORGET };
})();
