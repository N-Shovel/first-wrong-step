# Design notes

Built on 26 December 2026. The owner chose the idea, a trace checker that names the wrong rule, and left the rest open. The choices below were made during the build and can be changed.

## Goal

A student who gets a trace wrong usually learns only that it is wrong. A teacher with 40 papers rarely has time to work out why. This page answers "why" for the usual mistakes, straight away.

Not a goal: solving homework. The page never shows a whole solution. It shows one step, on request, after the student has tried it.

## How a diagnosis is made

1. Follow the student's rows with the right rules. After each row, take over the student's row as the new state. Rows that don't fit are the wrong steps.
2. Do the same with every wrong rule. A wrong rule fits if it explains every wrong step and contradicts no right one.
3. If the first wrong step is a node that was already done, say that and stop. No wrong rule is needed.
4. If no single rule fits, look for two harmless reasons: a missing row where nothing moved, or one odd row while all others match the right answer.
5. If there are still two or more wrong steps, try pairs of wrong rules that change different things.
6. Otherwise decide between:
   - **slip:** one wrong step among right ones
   - **mixed:** one wrong rule explains the first wrong step and at least one more, and something else explains the rest
   - **unknown:** nothing fits

Typing mistakes are caught before all this: a word where a number belongs, a node that is not in the drawing, or a number that is missing from the list or there twice.

If several wrong rules fit, all are named. The next problem is then picked so that each of them leads to a different answer.

## Choices

| Choice | Reason |
|---|---|
| No AI at run time | Same answer, same marks. It costs nothing, works offline and sends nothing away |
| No build step, no framework | The page opens by double-click and runs on GitHub Pages as it is |
| Rows, not free drawing | Rows can be compared exactly. Trees are written as "parent and side" |
| Two decimals | 0.333 and 0.33 are the same answer |
| Each number only once in a list | With equal numbers, two different steps can look the same |
| A wrong rule is forgotten after two clean problems | One can be luck. Only problems that would have shown the mistake count |
| Exam paper in light mode, chalkboard in dark mode | It looks like the thing it does |

## Limits

- It knows the mistakes listed in `js/algorithms/`. They come from general teaching knowledge and the study linked in the README, not from data on real students here.
- With one wrong step, a slip and a wrong rule can look alike. It then names what the step looks like, or asks for more steps.
- The two-rule search only runs with two or more wrong steps. With less, almost any pair would fit.
- A node that was forgotten and added later counts as one mistake in the tree walks. In BFS, DFS and Dijkstra it can count as more than one, because the steps after it change.
- Books differ. The rules shown at the top of each page are the ones that count.
