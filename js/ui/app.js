// Shows the page that belongs to the address: #/, #/mistakes, #/teachers or #/algorithm/number/rules.
(function () {
  const main = document.querySelector("main");
  const pages = { "": FWS.ui.home, mistakes: FWS.ui.mistakes, teachers: FWS.ui.teachers };

  function render() {
    const [name = "", seed, focus] = location.hash.replace(/^#\/?/, "").split("/").map(decode);
    const alg = FWS.find(name);
    const { title, body } = alg ? FWS.ui.practice(alg, seed, focus) : (Object.hasOwn(pages, name) ? pages[name] : FWS.ui.home)();
    document.title = `${title} | First Wrong Step`;
    main.replaceChildren(...body);
    for (const link of document.querySelectorAll(".top nav a")) {
      const here = link.getAttribute("href").slice(2);
      const current = here === name || (here === "" && !Object.hasOwn(pages, name));
      if (current) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
  }
  function decode(part) {
    try { return decodeURIComponent(part); } catch { return part; }
  }

  /** Show the page anew, from the top, with the focus on its heading. */
  FWS.ui.show = function () {
    render();
    scrollTo(0, 0);
    main.querySelector("h1")?.focus({ preventScroll: true });
  };
  addEventListener("hashchange", FWS.ui.show);
  document.querySelector(".skip").addEventListener("click", (event) => {
    event.preventDefault();
    main.querySelector("h1")?.focus();
  });
  render();
})();
