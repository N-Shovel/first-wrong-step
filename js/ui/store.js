// What the browser remembers on this device. The pages still work when storage is blocked.
(function () {
  const get = (name) => {
    try { return localStorage.getItem(`first-wrong-step ${name}`); } catch { return null; }
  };
  const set = (name, value) => {
    try { localStorage.setItem(`first-wrong-step ${name}`, JSON.stringify(value)); } catch { /* Nothing is saved. */ }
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
    /** The unfinished answer for one problem, so a reload does not lose it. */
    draft(place) {
      const saved = parse(get("draft"));
      return saved?.place === place && Array.isArray(saved.rows) && saved.rows.every(Array.isArray) ? saved.rows : [];
    },
    saveDraft: (place, rows) => set("draft", { place, rows }),
    /** The texts of a student's own problem. */
    own: (algId) => parse(get(`own ${algId}`)),
    saveOwn: (algId, texts) => set(`own ${algId}`, texts),
  };
})();
