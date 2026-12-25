# First Wrong Step

Trace an algorithm by hand, one step per row. The page finds the first step that went wrong and names the wrong rule behind it.

**Open it:** https://n-shovel.github.io/first-wrong-step/ or double-click `index.html`. There is nothing to install and no account.

![A marked selection sort: three red circles in pass 1, and a note that says the student slides numbers along instead of swapping](docs/images/example.png)

## What it does

- **Names the wrong rule.** "71 mod 7 = 1. You divided by the 7 keys, not the 11 slots." It knows 103 wrong rules in 19 algorithms.
- **Marks a mistake once.** Later steps are checked against the student's own previous row, so steps that follow correctly from a mistake are not marked wrong.
- **Knows that books differ.** 23 of the 103 are other correct versions, such as rounding the middle up or counting from 1. They are reported as "not the version used here".
- **Doesn't guess.** One odd step among right ones is called a slip. If several wrong rules fit, it says so and offers one more problem that tells them apart. If nothing fits, it says that too.
- **Tells typing from thinking.** A number that is not in the list, a missing row or a start node written as a step gets its own message, not a wrong rule.
- **Checks homework numbers.** Students can type their own problem. The page shows one step at most, never the whole solution.
- **Prints worksheets.** Every student gets different numbers. The answer key lists what each wrong rule would write.

Algorithms: binary search; selection, insertion, bubble, quick and merge sort; building a heap; search tree insert and delete; preorder, inorder and postorder; linear, quadratic and double hashing; BFS, DFS and Dijkstra; the Master Theorem.

Everything runs in the browser. Nothing a student types is sent anywhere. Progress is saved on the device only.

## How it finds the wrong rule

Each algorithm is a small stepper with named rules. A wrong rule is the same stepper with one rule changed:

```js
rules: { child: "best", depth: "all" },
wrong: [{ id: "sinks-once", rules: { depth: "one" }, name: "You stop after one swap.", ... }],
```

To check an answer, the engine runs every wrong rule beside the student, always from the student's own previous row, and keeps the ones that explain every wrong step without contradicting a right one. No AI is involved, so the same answer always gets the same marks. The idea of simulating misconceptions comes from [research at Aalto University](https://acris.aalto.fi/ws/portalfiles/portal/4371035/Observations_final.pdf).

## Where things are

| Path | What it holds |
|---|---|
| `index.html` | The page shell and the list of scripts, in order |
| `js/core/engine.js` | Tracing, diagnosis, choosing problems, random numbers |
| `js/core/explain.js` | Turns a diagnosis into a sentence |
| `js/core/input.js` | Reads typed problems and typed rows |
| `js/core/progress.js` | Which wrong rules a student still has |
| `js/core/worksheet.js` | Sheets and answer keys |
| `js/algorithms/` | One file per family of algorithms: steps, wrong rules, wording |
| `js/ui/` | One file per page or part: `home`, `practice`, `mistakes`, `teachers`, `grid`, `note`, `figure` |
| `css/tokens.css` | Every colour, font and size. Start here to change the look |
| `css/base.css`, `grid.css`, `pages.css`, `print.css` | Text and buttons, the answer grid, page layouts, paper |
| `tests/` | Tests for Node. `tests/shared/robots.js` holds the robot students, `students.test.js` the things real people type |
| `tools/check-pages.js` | Opens every page in Chrome and checks it |
| `tools/visits.js` | The visits it makes: a student or a teacher using the pages from start to end |
| `docs/DESIGN.md` | Why it works this way, and its limits |

## Add a wrong rule or an algorithm

**A wrong rule:** open the algorithm's file, give the rule a new value in its stepper, and add an entry to `wrong` with an `id`, the changed `rules`, a `name`, a `because` that uses the student's own numbers, and a `fix`. Add `kind: "convention"` if some books do it that way.

**An algorithm:** copy the closest file in `js/algorithms/`, and add a script line in `index.html`. It needs:

| Part | Purpose |
|---|---|
| `how` | The exact rules, as the student reads them |
| `fields`, `make`, `problemWith` | What the problem is made of, a random one, and what is wrong with a typed one |
| `columns` | The boxes in a row. `list: true` marks list positions, `options` lists the choices |
| `start`, `next` | The first state, and one step under the given rules (`null` when finished) |
| `adopt` | The state after the student's row, so that later steps follow from it |
| `repeats` (optional) | Whether a row writes a node that was already done |
| `alsoRight` (optional) | Other right ways to carry on after a mistake |

The robot students test it without further work: each wrong rule must be found, right answers must never be corrected, and slips must land on the right step.

## Run the tests

Needs Node 22 or newer and no packages:

```
node --test "tests/*.test.js"
```

The browser check needs Chrome and two packages that the site itself does not use:

```
npm install --no-save playwright-core axe-core
node tools/check-pages.js
```

## Credits

The handwriting is [Patrick Hand](https://github.com/google/fonts/tree/main/ofl/patrickhand) by Patrick Wagesreiter, under the SIL Open Font License (`assets/fonts/LICENSE.txt`).
