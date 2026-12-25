// What the browser remembers on this device. When storage is blocked, it lasts until the page closes.
(function () {
  const memory = {};
  const get = (name) => {
    if (name in memory) return memory[name];
    try { return localStorage.getItem(`first-wrong-step ${name}`); } catch { return null; }
  };
  const set = (name, value) => {
    memory[name] = JSON.stringify(value);
    try { localStorage.setItem(`first-wrong-step ${name}`, memory[name]); } catch { /* Kept in memory only. */ }
  };
  const parse = (text) => {
    try { return JSON.parse(text); } catch { return null; }
  };

  let progress = FWS.progress.read(get("progress"));

  FWS.ui.store = {
    progress: () => progress,
    saveProgress(next) {
      progress = next;
      set("progress", next);
    },
    /** The answer to one problem and what already counted on it, so a reload does not lose them. */
    draft(place) {
      const saved = parse(get("draft"));
      const here = saved?.place === place && Array.isArray(saved.rows) && saved.rows.every(Array.isArray);
      return { rows: here ? saved.rows : [], visit: FWS.progress.visit(here ? saved.visit : null) };
    },
    saveDraft: (place, rows, visit) => set("draft", { place, rows, visit }),
    /** The texts of a student's own problem. */
    own: (algId) => parse(get(`own ${algId}`)),
    saveOwn: (algId, texts) => set(`own ${algId}`, texts),
  };
})();
