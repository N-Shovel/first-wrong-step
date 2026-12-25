# First version, 26 December 2026

**Asked for:** a tool that finds the first wrong step in a hand trace and names the wrong rule behind it.

**Built:** 19 algorithms with 103 wrong rules, a practice page, a page of the student's own wrong rules, a worksheet and answer key printer, tests, and a browser check.

**Checked:**
- `node --test "tests/*.test.js"`: every algorithm against an independent method, robot students for every wrong rule, slips, right answers, typed problems, progress, worksheets, and the odd things people type.
- `node tools/check-pages.js`: every page in light and dark on a laptop and a small phone, for accessibility, sideways scrolling and script errors, plus 21 visits by a student or a teacher.
- 57,000 random answers: no crash, and no sentence with a missing value.
- Three separate automated reviews: one wrote all 19 algorithms again from the printed rules and compared the answers, one reviewed the code, one used the pages like a student. What they found was fixed, with a test for each fault where a test was possible.
- Looked at by eye: home, practice, wrong rules, teachers, the printed sheet and the key.

**Not checked:** real students, screen readers used by a person, Safari and Firefox, a real printer.

**Where to look first:** `js/core/engine.js` for the diagnosis, then any file in `js/algorithms/`.
