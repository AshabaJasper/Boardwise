# Decisions behind Boardwise

## Learning to see

The [FIDE Laws of Chess, articles 3, 5, 6 and 9](https://handbook.fide.com/chapter/E012023) are the reference for movement, attack, game endings and draw claims. The app counts positions with the side to move, castling rights and effective en passant opportunity. Three occurrences or 50 moves per player without a pawn move or capture allow a claim. Five occurrences or 75 moves per player end play automatically, with mate on the last move taking precedence. A dead position means that no sequence of legal play could yield mate. A player unable to force a win may still be able to mate with help. Boardwise covers common material cases and leaves exceptional adjudication, touch-move, penalties and tournament procedures to an arbiter.

[Lichess Learn](https://lichess.org/learn) starts with direct board interaction. [Practice](https://lichess.org/practice) separates tactical and endgame ideas. The [Chess.com lesson catalogue](https://www.chess.com/lessons) offers short named sequences for different levels. Boardwise starts with one straight path, names the move after the everyday instruction and then removes the destination cue for a capture. All chapters can be revisited. The small recall question checks the learner’s reason. A stored line is one training example.

[Lichess open data](https://database.lichess.org/#puzzles) identifies the raw setup move. In [the bundled positions](content/puzzles.json), the setup move has already been played. The first move of each stored solution belongs to the learner. Three six-decision solutions in the source’s mate-in-five bucket are labelled by their actual line length in the app. Every declared mate was replayed.

## Practice choices

The following are experiences from players. They suggest exercises, without establishing universal rules.

- [Lichess discussion on puzzle practice](https://lichess.org/forum/general-chess-discussion/what-is-the-most-effective-way-to-practice-solving-puzzles-in-order-to-improve?page=2) prompted the separation between taking a guess and visualising the full reply. Mixed sessions conceal the theme. Help and early retries stay separate from delayed independent recall.
- [Chess.com discussion on noticing threats](https://www.chess.com/forum/view/for-beginners/how-to-spot-the-threat) and its [pre-move checklist discussion](https://www.chess.com/forum/view/general/pre-move-checklist-2) suggested scanning both sides for checks, captures and threats. Quiet plans ask for two moves, a reply to each and a reason before starting Stockfish.
- [Beginners comparing time controls and review](https://www.reddit.com/r/chessbeginners/comments/1uxfaji) and [slower play](https://www.reddit.com/r/chessbeginners/comments/1txhsve) motivated an untimed option and a separate slow-game day. Review asks the player to explain a surprise before showing a variation.
- [Chess Stack Exchange on how far players calculate](https://chess.stackexchange.com/questions/1408/how-many-moves-ahead-does-anand-calculate-in-his-mind) distinguishes following one line from comparing candidates. Ten decisions here span 19 half-moves. The number is a training target and says nothing about a player’s rating or a fixed grandmaster habit.

## Implementation checks

- [chess.js 1.4.0](https://github.com/jhlywa/chess.js/tree/v1.4.0) supplies move generation, attack queries, move notation and positions. The project pins that version across JS and TypeScript. [Stockfish.js](https://github.com/nmrugg/stockfish.js/tree/v19.0.2) and the [Stockfish developer notes](https://official-stockfish.github.io/docs/stockfish-wiki/Developers.html) motivated a separate UCI process. The [engine adapter](desktop/engine.cjs) checks advertised options and validates returned variations. See the [UCI command reference](https://official-stockfish.github.io/docs/stockfish-wiki/UCI-%26-Commands.html).
- [Electron 45](https://www.electronjs.org/blog/electron-45-0) and [Electron security](https://www.electronjs.org/docs/latest/tutorial/security) informed the sandbox, context isolation, renderer permissions and IPC checks. [Node SQLite](https://nodejs.org/api/sqlite.html) provides transactional storage with a second recoverable slot. The [Vite guide](https://vite.dev/guide/) explains the build step. Boardwise loads the generated assets from disk using relative paths.
- [Windows installer configuration](https://www.electron.build/docs/api/app-builder-lib.interface.commonwindowsinstallerconfiguration/) describes the per-user NSIS target. The [installation helper](tools/install.ps1) preserves unrelated shortcuts.
- The [coach handoff](COACH.md) lets a learner choose which position and context to share. Built-in coaching stays offline. The [architecture guide](docs/architecture.md) traces how requests cross process boundaries.
