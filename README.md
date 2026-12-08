# AMC Showdown

**Pokémon Showdown, but every move has to be earned by solving a real AMC problem.**

Pick a move and a problem from the AMC 8, 10 or 12 appears. Get it right and your move goes through. Get it wrong and
a random move is used instead, and your opponent gets a stat boost. It started as a dumb idea and turned into a
surprisingly good way to practice contest math.

> Unofficial fan project. Not affiliated with Nintendo, The Pokémon Company, Smogon, the MAA, or AoPS.

## How a turn works

| You...                                          | What happens                                                                              |
|-------------------------------------------------|-------------------------------------------------------------------------------------------|
| Answer right (`/answer C`)                      | Your move goes through                                                                    |
| Answer wrong                                    | A random legal move is used, and **your opponent** gets +1 to a random Atk / Def / SpA / SpD |
| `/skip`, an empty `/answer`, or time runs out   | Random legal move, no boost                                                               |

Switching Pokémon is never gated, only moves. You get 45 seconds per problem (configurable).

## Features
- **Real contest problems**: about 3,100 from AMC 8 (1985-2026), AMC 10 (2000-2025, with gaps) and AMC 12 (2008-2025),
  shown as images so the math and diagrams look exactly as published.
- **Pick your difficulty**: `/quizlevel 8|10|12|mix`, per player, so a friend on AMC 8 can battle you on AMC 12.
- **Study mode built in**: no repeats within a battle, and when it ends you get a review of every problem, your answer,
  the right answer, and a link to the worked solutions on the AoPS Wiki (`/quizreview` also works mid-battle).
- **Server-side only**: nothing to install for players. The normal Showdown client works, and the official client
  supplies all the sprites.
- **Fails safe**: if the problem data is missing, the server logs an error and lets moves through.

## Quick start
    git clone <this repo> && cd <repo>
    npm install
    cp config/config-example.js config/config.js      # PowerShell: Copy-Item config\config-example.js config\config.js
    # add the problem data (next section), then:
    node pokemon-showdown start --no-security          # --no-security is for local play only
Open `https://play.pokemonshowdown.com/~~localhost:8000`, challenge a second window, and pick a move.
Needs Node.js 22.18 or newer. Settings (`quizgate`, `quizseconds`, `quizlevel`) are in `config/config-example.js`.

## About the problem data
The AMC problems are © the Mathematical Association of America, so **the images are not in this repo**. They are
generated from the Toomates Colección compendium PDFs (`ALLAMC8.pdf`, `ALLAMC10.pdf`, `ALLAMC12.pdf`) by the scripts in
[`tools/amc-importer/`](tools/amc-importer). Setup steps are in [AMC-QUIZ.md](AMC-QUIZ.md).

## How the PDF cropper works
The PDFs are web printouts and old booklets where the math is embedded as pictures, so plain text extraction loses
every number and answer choice. Instead the importer crops each problem out as an image, so there is no transcription
and diagrams survive. The short version:

1. Find each problem's top (its "Problem N" heading) and bottom (its "Solution" link) from the PDF's text and link
   positions, and stitch the pieces together when a problem spans a page break.
2. Split the stream of problems into exams wherever the numbering restarts at 1, then name each exam by majority vote
   of its page footers and links. Every exam must come out as exactly 25 problems in order.
3. For typeset booklets, find problems by their numbers (1., 2., 3., ...) accepted strictly in sequence.
4. Read the answer keys by position and by order, never by trusting the printed digits.

The full write-up is in [`tools/amc-importer/ALGORITHM.md`](tools/amc-importer/ALGORITHM.md).

## What the mod changes
| File | Change |
|---|---|
| `server/quiz-gate.ts` | New: problem bank, levels, picking, answer parsing, random-legal-move builder, rendering |
| `server/room-battle.ts` | The gate in `choose()`, `/answer`, per-player history, timeout, review, turn-timer hook |
| `sim/battle-stream.ts` | `>quizresult` command: public battle-log message and the stat boost (replay-safe) |
| `server/chat-commands/core.ts` | `/answer`, `/skip`, `/quizlevel`, `/quizreview` |

Showdown's original README is kept as [README-showdown.md](README-showdown.md).

## Credits and license
Code: MIT, same as Pokémon Showdown (see `LICENSE`). Problems: © MAA (AMC contests); solutions are on the AoPS Wiki;
the source compendiums are by Gerard Romo Garrido (Toomates Colección, CC BY-NC 4.0). Keep this project
**non-commercial**.
