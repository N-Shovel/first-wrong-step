// Loads the browser scripts into Node in the same order as index.html, minus the page code.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "../..");

module.exports = function load() {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const files = [...html.matchAll(/<script defer src="(js\/(?:core|algorithms)\/[^"]+)"/g)].map((m) => m[1]);
  for (const file of files) {
    vm.runInThisContext(fs.readFileSync(path.join(root, file), "utf8"), { filename: file });
  }
  return globalThis.FWS;
};
