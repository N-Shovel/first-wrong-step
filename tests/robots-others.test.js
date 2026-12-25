// Everything the other robots-*.test.js files leave out, so a new group is always covered.
require("./shared/robots.js")((alg) => !["Graphs", "Sorting"].includes(alg.group));
