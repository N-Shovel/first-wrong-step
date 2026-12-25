# First Wrong Step

Read `docs/reports/INDEX.md` first, then `README.md` for the file map. `docs/DESIGN.md` explains the choices.

- Plain HTML, CSS and JS. No build step, no framework, no packages for the site itself.
- Small files with one job. Colours, fonts and sizes live only in `css/tokens.css`.
- Wording is plain. No middle dots. Every `because` sentence must be literally true for the student's numbers; add a check to `tests/claims.test.js` when it depends on the situation.
- Never show a whole solution to a student.
- Before a commit: `node --test "tests/*.test.js"`. After a change to a page: `node tools/check-pages.js` too, and look at it.
- Pushing to `main` updates the public site.
