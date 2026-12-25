// Small helpers to build elements. Text always goes in as text, never as HTML.
FWS.ui = {};
(function () {
  const build = (make) => function h(tag, props = {}, ...children) {
    const el = make(tag);
    for (const [name, value] of Object.entries(props)) {
      if (value === undefined || value === null || value === false) continue;
      if (name.startsWith("on")) el.addEventListener(name.slice(2), value);
      else el.setAttribute(name, value === true ? "" : value);
    }
    el.append(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false));
    return el;
  };

  FWS.ui.h = build((tag) => document.createElement(tag));
  FWS.ui.svg = build((tag) => document.createElementNS("http://www.w3.org/2000/svg", tag));

  let ids = 0;
  /** A labelled field. `control` is an input, select or textarea element. */
  FWS.ui.field = function (label, control, hint) {
    const { h } = FWS.ui;
    control.id ||= `field-${++ids}`;
    const note = hint && h("span", { class: "quiet", id: `${control.id}-hint` }, hint);
    if (note) control.setAttribute("aria-describedby", note.id);
    return h("div", { class: "field" }, h("label", { for: control.id }, label), note, control);
  };

  FWS.ui.stepName = (alg, index, input) => (typeof alg.step === "function" ? alg.step(index, input) : `${alg.step} ${index + 1}`);
})();
