# How the AMC PDFs become problem images

Input: three PDF compendiums (AMC 8, AMC 10, AMC 12). Output: one cropped PNG per problem plus its exam, number,
answer letter(s) and a solutions link. Nothing is transcribed: a problem is a picture, so math and diagrams are exact.

## Why not extract text?
Most pages are web printouts where every equation, fraction and answer choice is an embedded image. The PDF text
layer is full of holes ("the sides of the triangle are ___, ___ and ___"). Cropping avoids the problem entirely.

## The sources are not uniform
| Source layout | Where | Handled by |
|---|---|---|
| AoPS Wiki printouts (each problem followed by a "Solution" link) | AMC 8, AMC 12, newest AMC 10 | `aops_crop.py` |
| Typeset booklet pages (numbered problems, 396x612 or 2-up landscape) | AMC 10, 2000-2018 | `typeset10.py` |
| Image-only scans (no text layer) | AMC 10 2015-16, 2019 | not handled (skipped) |

## 1. AoPS-print cropper (`aops_crop.py`)
For every page, collect two kinds of events with their y-positions:
- **H** (heading): a line like `Problem 12` or `Problem 12 [edit]` set larger than the page's dominant text size.
  The threshold is `min(1.2 * body size, 10.5pt)`, which covers every print scale in the files.
- **S** (solution): a link annotation to `...Problem_N` whose visible text really is "Solution". This matters because
  each page also has a footer nav row ("1 • 2 • 3 ...") linking to the same URLs.

A small state machine walks the pages in order:

    on H:  start problem N just below the heading
    on S:  end the problem just above the Solution label; render and emit it
    end of page, problem still open: render down to the page's bottom edge, continue at the top of the next page
    stitch all pieces vertically, then trim surrounding whitespace

Details that made it robust:
- **Per-page content bands.** Page size varies (Letter vs A4), and some prints have a banner and footer that would
  otherwise be pasted into the middle of a problem that crosses a page break.
- **Prints with no Solution links.** A problem then ends at the next heading, or at a "See Also", copyright or "Link
  back to original" line, or a bare "Solution" label. One page also had a stray inline answer line (`D.5`) that
  would have leaked the answer, so it is treated as an end marker too.
- **Cross-listed problems.** In the AMC 12 file, problems shared with AMC 10 link to the *other* exam's page. If the
  link's problem number matches the heading it is trusted; if not, the exam name comes from the page footer and the
  number from the heading.

## 2. Naming exams (`resolve.py`)
Footers and links are individually unreliable (stale footers, cross-links), but numbering is not: heading numbers
restart at 1 for each exam. So the stream of cropped problems is cut wherever the number does not increase, and each
segment is named by majority vote over its footer and link evidence (a consistent link counts double). A segment is
"complete" only if it holds exactly problems 1..25 in order, which catches almost every mislabel.

## 3. Typeset booklets (`typeset10.py`)
- The PDF's index page gives each exam's problem and solution page ranges (parsed as a token stream, because the
  table cells come out one per line with non-breaking spaces).
- A problem starts at a line like `7. ...` near the left margin. Anchors are accepted **only in sequence** (the next
  expected number), which removes false hits without per-layout x thresholds.
- Each problem runs from its anchor to the next anchor, continuing across page breaks. Wide 2-up landscape sheets
  are split into two half-page views first. Text-free scanned pages are skipped.

## 4. Answer keys
- **AMC 8**: one grid page. Each letter is assigned to the nearest year column (by x) and the nearest row number (by y).
  The letter count (1,025) matching the cropped problem count (1,025) was the first sanity check.
- **AoPS "Answer Key" pages**: read the 25 letters **in order**. The printed digits are unreliable because the font
  renders 6 and 8 as other glyphs.
- **Other key pages** are matched by their exam header, or by their known position in the compendium when unlabeled.
- **Solution booklets** (typeset era): patterns like `N. Answer (E)` and `N. (E)`.
- Special cases: a problem that officially accepted two answers (2012 AMC 12B #12: D or E) keeps both; a problem with
  no correct choice (2025 AMC 12A #25) is dropped.

## 5. Checks
- Every complete exam yields exactly 25 problems in order (a few partial exams are listed in `AMC-QUIZ.md`).
- Tall or odd-looking crops were reviewed by eye.
- 20 sample problems across every source layout were solved by hand against their stored keys, with no mismatches.

## Known limitations
Image-only scans are skipped, a few exams are partial, and the whole thing is tuned to these three specific PDFs
rather than being a general-purpose tool.
