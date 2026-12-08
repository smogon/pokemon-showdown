# Pokémon Showdown: answer an AMC problem to move

This fork of the Pokémon Showdown **server** adds a "quiz gate": every time a player picks a move, they first get a
real AMC 8 / 10 / 12 problem (shown as an image). Players use the normal Showdown client.

| You...                                          | What happens                                                                                     |
|-------------------------------------------------|--------------------------------------------------------------------------------------------------|
| Answer right (`/answer C`)                      | Your move goes through                                                                           |
| Answer wrong                                    | A random legal move is used, and **your opponent** gets a random +1 Atk / Def / SpA / SpD        |
| `/skip`, an empty `/answer`, or time runs out   | Random legal move, no boost                                                                      |

Switching Pokémon is never gated. Re-picking a move while a problem is open keeps the same problem.

## Commands
- `/answer A-E`, `/skip`
- `/quizlevel 8|10|12|mix` sets your difficulty (AMC 8 easiest, AMC 12 hardest)
- `/quizreview` lists every problem you were asked, your answers, and links to the AoPS worked solutions.
  It also appears automatically when a battle ends.

## Install
    git clone <this repo> && cd <repo>
    npm install
    cp config/config-example.js config/config.js     # Windows PowerShell: Copy-Item config\config-example.js config\config.js
    # add the problem data (see below) so that data/amc/problems.idx and data/amc/images/ exist
    node pokemon-showdown start --no-security        # --no-security is for local play only
Open `https://play.pokemonshowdown.com/~~localhost:8000` (the official client supplies all sprites).
If `data/amc/` is missing, the server logs an error and simply lets moves through.

## Settings (config/config.js, all optional)
    exports.quizgate = true;     // false turns the mod off
    exports.quizseconds = 45;    // seconds per problem
    exports.quizlevel = '10';    // default difficulty ('8' | '10' | '12' | 'mix')

## The problem data is NOT in this repo
The AMC problems are © the Mathematical Association of America, so the images are not committed here.
Build them yourself from the three Toomates Colección compendium PDFs (`ALLAMC8.pdf`, `ALLAMC10.pdf`, `ALLAMC12.pdf`;
Gerard Romo Garrido, CC BY-NC 4.0):

    pip install -r tools/amc-importer/requirements.txt
    AMC_PDF_DIR=/folder/with/pdfs python3 tools/amc-importer/build_dataset.py out 8     # then 10, then 12 (~1.5 min each)
    python3 tools/amc-importer/merge.py out
    mkdir -p data/amc && cp out/problems.idx data/amc/ && cp -r out/images data/amc/
Or copy an existing `data/amc/` folder from another install. Results: about 3,100 problems (AMC 8 1985-2026, AMC 10
2000-2025 with some gaps, AMC 12 2008-2025).

## What the mod changes
- `server/quiz-gate.ts` (new): problem bank, levels, picking, answer parsing, random-legal-move builder, rendering
- `server/room-battle.ts`: the gate in `choose()`, `/answer`, per-player history, timeout, review, turn-timer hook
- `sim/battle-stream.ts`: `>quizresult` command (public battle-log message + the boost; replay-safe)
- `server/chat-commands/core.ts`: `/answer`, `/skip`, `/quizlevel`, `/quizreview`
- `tools/amc-importer/`: scripts that crop the PDFs into problem images and parse the answer keys

## License and credits
Showdown's code is MIT-licensed (see LICENSE). Keep this project **non-commercial**: the AMC problems belong to the
MAA, and the source compendiums are CC BY-NC. Solutions are linked from the AoPS Wiki.
