// The student's own open wrong rules, then every wrong rule the site can recognise.
(function () {
  const { h, store } = FWS.ui;
  const practise = (alg, wrong) => h("a", { href: `#/${alg.id}/${1000 + Math.floor(Math.random() * 9000)}/${wrong.id}` }, `Practise ${alg.title.toLowerCase()}`);

  function mine() {
    const open = FWS.progress.open(store.progress());
    if (!open.length) return h("p", {}, `Nothing here yet. A wrong rule found in your steps stays on this list until you solve ${FWS.progress.CLEAN_TO_FORGET} problems without it.`);
    return [
      h("ul", { class: "rules", role: "list" }, open.map(({ alg, wrong, times, clean }) => h("li", {},
        h("p", { class: "name" }, wrong.name),
        h("p", {}, wrong.fix),
        h("p", { class: "quiet" }, `Found ${times === 1 ? "once" : `${times} times`}. ${clean ? "One more clean problem clears it." : ""}`),
        h("p", {}, practise(alg, wrong))))),
      h("div", {}, h("button", { type: "button", class: "second", onclick: () => {
        if (!confirm("Forget all solved problems and wrong rules on this device?")) return;
        store.saveProgress(FWS.progress.empty());
        FWS.ui.show();
      } }, "Forget my progress")),
    ];
  }

  FWS.ui.mistakes = () => ({
    title: "Wrong rules",
    body: [
      h("section", { class: "paper stack" }, h("h1", { tabindex: "-1" }, "Your wrong rules"), mine()),
      h("section", { class: "paper stack" },
        h("h2", {}, "All wrong rules"),
        h("p", {}, "These are the mistakes the checker can name. The ones marked as a different version are correct in some books."),
        FWS.algorithms.map((alg) => h("details", {}, h("summary", {}, `${alg.title} (${alg.wrong.length})`),
          h("ul", { class: "rules", role: "list" }, alg.wrong.map((wrong) => h("li", { class: wrong.kind === "convention" ? "elsewhere" : null },
            h("p", { class: "name" }, wrong.name),
            wrong.kind === "convention" && h("p", { class: "quiet" }, "A different version"),
            h("p", {}, wrong.fix)))),
          h("p", {}, h("a", { href: `#/${alg.id}` }, `Practise ${alg.title.toLowerCase()}`))))),
    ],
  });
})();
