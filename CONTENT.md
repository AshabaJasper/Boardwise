# Boardwise training content

## Play the course

Open **Learn → All lessons** to jump to any subject. Each of the 12 chapters ends in a playable test. The default course has 103 lessons with 260 learner decisions, 160 opponent replies and five accepted alternatives. Every lesson has a short recall question. In a trap reconstruction the text warns when you are intentionally playing a mistake. Use the corresponding defence exercise to repair it.

**Next lesson** selects the next unfinished lesson, wrapping around to earlier gaps. The map saves unfinished attempts when you change lessons. Choose **Rehearse** inside **Practise this position** to retry a decision with a separate move list. **Free play** lets you test another idea. Neither board completes the lesson for you. Asking to see the solution to an unfinished exercise counts as help.

For a practical endgame, find **Lucena** or **Philidor**. Open **Practise this position**, choose **Play it out** from the starting diagram and select your colour. The point of Lucena is to prepare a rook shield before leaving the pawn. In Philidor, delay the rear checks until the pawn removes its own king’s shelter. Both starting diagrams are classical examples. The [Lucena method](https://en.wikipedia.org/wiki/Lucena_position) and [Philidor defence](https://en.wikipedia.org/wiki/Philidor_position) illustrate why they work. During development the two public example diagrams were checked against [Lichess Syzygy](https://lichess.org/analysis). White can win Lucena and draw Philidor with best play. No live tablebase is needed. A particular defence in the demonstration may be one of several options.

In **Puzzles**, start from the position you see. The nine skill sets overlap. The original 1,200 Lichess IDs and the 4,800 supplementary IDs remain separate in [the first bank](content/puzzles.json) and [the expansion](content/variety.json). The [sampler](tools/select-puzzles.mjs) takes a local decompressed Lichess CSV, applies the setup move and selects across colours, skills and lengths. The shipped JSON is the fixed snapshot for offline builds. A wrong attempt, hint, reveal or skip brings a position back in 20 minutes. A first independent solution returns in 90 minutes. Successful scheduled recalls extend the next interval to 1, 3, 7, 14 and finally 30 calendar days. Early replays do not add independent credit. Progress counts logged attempts. An initial miss and a later reveal can both be recorded.

**Calculation** introduces the idea through three playable examples and counts your own decisions. The 27 longest drills contain 19 half-moves each, split into ten decisions and nine replies. Try a different continuation, then compare **Yours** with **Training** one move at a time.

### Other solutions

A different checkmate wins immediately. In a mate-in-two exercise Boardwise can also try every defence to check a different first move. After a verified alternative the next reply, hints and arrows follow that continuation. Moving through history shows the board as it was at that point.

For other moves, [the local check](src/solutions.ts) compares Stockfish searches at the same depth. It can credit a forced mate within the exercise or a winning continuation within 0.35 pawns of the best evaluation when both scores are at least 1.5 pawns ahead. Searches are short and can miss good moves. An inconclusive check is marked unverified, without a miss. Unverified Calculation attempts stay out of the score. **Review** lets you explore a line further.

**King’s escape** counts Black’s moves from the position after Qe8+. All three examples end in mate. The study treats the piece on h1 as a black rook. The counts describe the three example lines. Other replies may change the length of the game.

**Today → Challenge room** offers 2,000 short rounds on traps, checks, captures and mating patterns. **Shuffle skills** switches between the six packs, prioritising fresh positions. The [challenge selector](tools/select-challenges.mjs) indexes the expansion by testing the legal moves and replies. **From my games** uses retries saved in Review. The [challenge bank](src/arenaBank.ts) defines the checks for each exercise type.

## Edit or import a pack

Keep a copy of any original pack outside the generated build. From the editable project folder, with the locked development dependencies installed, run the following commands. Substitute your own JSON file path.

```powershell
node tools/content.mjs
node tools/content.mjs --check ".\my-pack.json"
node tools/content.mjs --import ".\my-pack.json"
npm.cmd test
npm.cmd run release
```

The first command checks all sources. The second validates a proposed addition without writing. Import validates again, then atomically replaces [`content/custom.json`](content/custom.json) with the combined packs. Use the rebuilt installer to apply changes to the installed app. Training history lives separately. Keep IDs stable so old progress resolves to the intended lesson. To undo a content change, restore your previous custom JSON and rebuild.

A pack contains both arrays. Either can be empty. This example has one new lesson and one puzzle.

```json
{
  "version": 1,
  "chapters": [
    {
      "name": "Rook practice",
      "lessons": [
        {
          "id": "local-rook-01",
          "title": "Find the loose bishop",
          "fen": "6k1/8/8/6b1/8/8/6R1/1K6 w - - 0 1",
          "intro": "Trace the rook’s file until it reaches a piece.",
          "steps": [
            {
              "move": "g2g5",
              "auto": false,
              "prompt": "Take the bishop.",
              "hint": "Stay on the g-file.",
              "why": "The path is clear. The rook now gives check."
            }
          ],
          "quiz": ["Why did that capture work?", "The file was clear.", "A rook jumps over pieces."],
          "takeaway": "A rook can capture along a clear file."
        }
      ]
    }
  ],
  "puzzles": [
    {
      "id": "local-mate-01",
      "fen": "7k/8/5KQ1/8/8/8/8/R7 w - - 0 1",
      "moves": ["g6g7"],
      "rating": 900,
      "themes": ["mate", "mateIn1"]
    }
  ]
}
```

- Use UTF-8 JSON up to 4 MiB per import. IDs are unique across lessons and puzzles. Start them with a letter or digit. Continue with letters, digits, underscores or hyphens. Keep each under 81 characters.
- The FEN must have all six fields and both kings. A move is lowercase UCI, such as `d4d7` or `a7a8n`. The final letter chooses a queen, rook, bishop or knight with `q`, `r`, `b` or `n`. Write castling as a king move.
- Give a learner step a prompt, hint and explanation. An automatic reply requires `auto` set to true and a `why`. A final lesson step may include `any`, an array of other accepted UCI moves. Use `test` set to true for a chapter test. Optional `quiz` is an array of the question, correct answer and distractor in that order. A matching chapter name appends lessons to that chapter.
- Puzzle solutions have odd length, with the learner moving first and last. Apply the setup half-move to raw [Lichess puzzle data](https://database.lichess.org/#puzzles) and remove it from the solution exactly once. The bundled bank already has this adjustment. Give your own puzzle a positive integer difficulty and at least one theme. Record reuse permissions externally for all additional materials.
- Tag mate puzzles with `mate` and, optionally, the exact number of learner turns in the example, such as `mateIn3`. The original `mateIn5` bucket also contains three six-decision examples, IDs 0KlmR, 0Ngid and 0K4vt. Boardwise displays six for those positions and keeps the raw source intact.
- Validation replays every line and alternate move, checks explicit mate claims and rejects duplicate puzzle positions or repeated lesson objectives. It cannot prove every diagram reachable from the initial position, certify prose, or establish that a line is optimal. Test new explanations manually. Consult the [FIDE Laws of Chess](https://handbook.fide.com/chapter/E012023) for tournament procedures, including claims and arbiter decisions.

## Source map

- [`content/lessons.json`](content/lessons.json), [`content/puzzles.json`](content/puzzles.json) and [`content/kh7.json`](content/kh7.json) contain the base course, puzzle bank and King’s escape lines. See [sources and licences](SOURCES.md).
- [`tools/course.mjs`](tools/course.mjs) produces [`content/extension.json`](content/extension.json) from authored drills, classical endgame positions and game records. Running it replaces the generated extension. The closing sequence of the Opera Game uses the annotations in the base course. A few simplified tactics develop motifs from the CC0 puzzles including 0BtUA, 0EkrH, 0FuFJ, 02wKw and 01zpX.
- [`src/academy.ts`](src/academy.ts) combines the base and extension lessons, provides puzzle filtering and schedules recalls. [`src/recall.ts`](src/recall.ts) supplies the short questions where the source has no inline quiz.
- [`tests/training.test.ts`](tests/training.test.ts) checks the complete course, mate results, the three King’s escape lines, independent-credit rules and long calculation lines.
