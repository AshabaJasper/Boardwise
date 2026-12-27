# Boardwise architecture

Desktop and phone share the React board, lesson state, chess rules, animation and audio code. Desktop runs in Electron. The renderer owns the chessboard and learning state. The main process owns persistence, native dialogs and one Stockfish worker. Vite bundles the course, images, sounds and UI so the installed application opens from disk.

## Phone runtime

[The mobile entry](../mobile/entry.ts) installs a browser implementation of `window.bw` before starting the shared React app. [The bridge](../src/mobileBridge.ts) leaves native folder access to Electron. The local coach and clipboard exchange remain available.

```mermaid
flowchart LR
  Site["GitHub Pages"] -->|Static files| SW["Service worker"]
  SW --> Cache[("Offline lessons, art, sounds and engine")]
  Cache --> App["React chessboard"]
  App <--> Bridge["Phone bridge"]
  Bridge <--> Save[("IndexedDB on the phone")]
  Bridge <-->|UCI| Engine["Stockfish Web Worker"]
  Bridge <-->|User selects a file| Export["Backup, PGN or FEN"]
```

- [Build](../tools/phone.mjs) hashes all public assets to name the cache. [The service worker](../mobile/offline.js) downloads a bundle of small assets and seven larger files. It checks the larger files against build-time hashes, retries failed downloads and reuses files that survived a failed install. Only those assets and the entry URL are served from its cache. A new worker waits for open sessions to close before clearing its own old caches. Profiles stay outside the cache.
- [Storage](../src/mobileStore.ts) serializes saves, detects stale writes from another tab and keeps the previous profile for recovery. Reset clears both slots. JSON backups share the desktop format and checksum.
- [The worker bridge](../src/mobileEngine.ts) validates positions and replies, cancels stale searches and frees idle workers. The single-threaded engine runs locally with a 1,200 ms cap.
- [Phone verification](phone.md#run-the-phone-build-locally) uses Playwright device profiles. The [deployment workflow](../.github/workflows/phone.yml) publishes only the checked output directory from main.

## Optional progress sync

```mermaid
flowchart LR
  DB[("Laptop · SQLite")] <--> A["Progress merge"]
  A <-->|"Encrypted changes"| API["Private sync API"]
  API <--> Store[("Private Blob store")]
  API <-->|"Encrypted changes"| B["Progress merge"]
  B <--> IDB[("Phone · IndexedDB")]
```

[SyncController](../src/useSync.ts) waits for local saves, coalesces updates, retries temporary failures and checks for new progress on launch, visibility changes and focus. The [progress model](../src/syncProgress.ts) selects training fields and validates incoming positions. Each lesson has its own edit time. Unchanged boards retain that time, so reopening an old device cannot by itself move the student backwards. Separate attempts are deduplicated. A new connection merges with the remote checkpoint before opening Learn.

[The game archive](../src/gameArchive.ts) selects finished games, replays their legal moves from the starting position and merges them by ID. It keeps the latest 100 that fit in 500 KB, with a limit of 2,048 plies per game. [Game handoff](../src/gameHandoff.ts) reserves space for training and recent analysis first, targeting 2.9 MB before encryption. The receiving device keeps older local games and any game in progress. Study notes, imported files and preferences stay local.

[The transport](../src/syncTransport.ts) encrypts the record before transmission. [The service](../sync-service/api/sync.mjs) uses conditional writes. When two devices save against the same version, the second pulls, merges and retries. Only the local profile is required for play. [Configuration and privacy](sync.md)

## Board display

[The turn indicator](../src/turnDisplay.ts) reads the visible board, including during replay. It shows whose move it is and flags check or the result. In a frozen **Think Ahead** exercise it hides the predicted side until the board is revealed.

[BoardLine](../src/boardLine.ts) reuses a game’s unchanged prefix when a move is added, undone or replaced. The display can start from the last matching position. The game rules still use the full history to evaluate repetition. [History](../src/MoveHistory.tsx) mounts its move list and notation explainer on demand. Review starts with the list open.

## Runtime boundaries

```mermaid
flowchart TB
  subgraph UI["Sandboxed renderer"]
    View["React views and board"]
    State["Desk context and profile"]
    Rules["Chess rules and training logic"]
    View <--> State
    View <--> Rules
  end
  Course["Bundled lessons and puzzles"] --> Rules
  State <-->|"window.bw"| Bridge["Isolated preload"]
  Bridge <-->|"Named IPC requests"| Main["Electron main process"]
  Main <--> Store[("Local SQLite profile")]
  Main <-->|"Explicit file operations"| Files["Backups, chess files and coach snapshots"]
  Main <-->|"UCI over standard streams"| Worker["Stockfish.js and WebAssembly"]
```

| Boundary | Code to read | Responsibility |
| --- | --- | --- |
| Window | [desktop/main.cjs](../desktop/main.cjs) | Opens the built entry point, enables sandboxing and context isolation, and limits requests to local application assets and data URLs. |
| Desktop API | [desktop/preload.cjs](../desktop/preload.cjs) · [src/desk.ts](../src/desk.ts) | Exposes named operations on `window.bw`. The main process verifies the sender, frame and entry URL before dispatch. |
| Profile | [src/main.tsx](../src/main.tsx) · [desktop/storage.cjs](../desktop/storage.cjs) | Loads saved state, merges defaults, routes views and persists profile updates. |
| Position | [src/Stage.tsx](../src/Stage.tsx) · [desktop/position.cjs](../desktop/position.cjs) | Handles input and drawing in the renderer. The desktop side independently replays positions submitted for analysis and sharing. |

## How the tutorial follows a move

[Lesson plans](../src/teachPlan.ts) choose the question, candidates and feedback for the current position. [Replay frames](../src/lessonFilm.ts) describe the board before the move, its route and the effects. The [tutorial player](../src/MoveTutorial.tsx) handles the timer, pacing and manual navigation.

[Arrow geometry](../src/boardRoutes.ts) trims each route to leave room for pieces and answer badges. The [board](../src/Stage.tsx) draws the same paths on either orientation. A knight follows a curve, and castling uses separate paths for the king and rook.

[Practice](../src/PracticeRoom.tsx) holds two temporary move lists. Rehearsal checks the active lesson step. Free play uses [position reactions](../src/gameReactions.ts). Returning discards both lists. The [course navigator](../src/journey.ts) chooses the next unfinished lesson and keeps saved attempts by lesson ID.

## From a tap to the next review

A position is reconstructed from a starting FEN, an ordered list of coordinate moves and a cursor. FEN describes the board and turn. A move such as `d4d7` identifies its starting and ending squares. The interface can display the same move as `Rd7`, or “rook to d7.”

```mermaid
flowchart TD
  Input["Board, keyboard or numbered choice"] --> Legal{"Legal move?"}
  Legal -->|No| Rule["Explain the rule and keep the position"]
  Legal -->|Yes| Goal{"Matches the exercise?"}
  Goal -->|No| Retry["Explain the difference and allow another try"]
  Goal -->|Yes| Move["Append the move and show its effect"]
  Move --> More{"More steps?"}
  More -->|Yes| Next["Prompt for a move or a prediction"]
  Next --> Input
  More -->|No| Credit{"Eligible for independent credit?"}
  Credit -->|Yes| Solo["Record independent completion"]
  Credit -->|No| Assisted["Keep practice status"]
  Rule --> History["Attempt history and lesson state"]
  Retry --> History
  Solo --> History
  Assisted --> History
  History --> Save["Save profile"]
  History --> Due["Today and scheduled recall"]
```

This flow describes a guided lesson. Other modes reuse the board with different goals.

- [Training](../src/Training.tsx) checks the lesson step and accepted alternatives. [Teaching plans](../src/teachPlan.ts) supply questions and explanations. [Move choices](../src/round.ts) and the [three-stage replay](../src/lessonFilm.ts) use the position on the board. A legal move outside an exercise can still be a good chess move.
- [Practice](../src/Practice.tsx) starts each puzzle **after** the opponent’s setup move. [Academy](../src/academy.ts) combines course data, filters puzzles and schedules the latest attempt for each ID. A hint, miss or reveal changes eligibility for independent credit. Keep IDs stable across content updates.
- [Challenge room](../src/Arena.tsx) draws from [challenge decks](../src/arenaBank.ts), including retries saved in Review. It tracks clean solves and practice separately. [Think Ahead](../src/Lab.tsx) can hold the displayed position still while the learner enters a line.
- [Play](../src/Games.tsx) uses [match rules](../src/match.ts) for clocks, repetition, results and local two-player games. Competitive mode limits assistance until the result. [Review](../src/Review.tsx) keeps branches and annotations through the [notation module](../src/notation.ts).

See [Training content](../CONTENT.md) for the pack format and [design notes](../RESEARCH.md) for the rationale.

## One analysis request

[The search adapter](../src/desk.ts) creates a request ID and forwards cancellation by ID. [The engine bridge](../desktop/engine.cjs) starts a hidden child process for the bundled [Stockfish script](../engine/stockfish-19-lite-single.js). It communicates through the Universal Chess Interface (UCI).

```mermaid
sequenceDiagram
  participant R as Review
  participant M as Desktop engine bridge
  participant S as Stockfish worker
  R->>M: Position, moves, budget and search ID
  M->>M: Replay position and validate limits
  opt New worker
    M->>S: uci
    S-->>M: Options and uciok
  end
  M->>S: Configure supported options, ucinewgame, isready
  S-->>M: readyok
  M->>S: position and go
  alt Search completes
    S-->>M: Score and principal variation
    S-->>M: bestmove
    M->>M: Replay returned moves and orient score to White
    M-->>R: Validated result
  else Cancelled or superseded
    M->>S: Retire worker
    M-->>R: Reject cancelled request
  end
```

The bridge reuses a healthy worker between searches. It requests one thread and 16 MiB of hash space when supported. On battery the requested search time is capped at 1,200 ms. A worker failure gets one retry. Cancelling a job retires its worker so a late result cannot answer another request.

The principal variation is the sequence the engine expects after its preferred move. If a lower skill setting selects a different move, the bridge drops the unrelated score and continuation. [Review analysis](../src/analysis.ts) can restrict a second search to the played move. It tries to equalize depth before comparing scores and suppresses the numerical comparison if depths still differ. A bounded search can miss a stronger reply.

## Personal practice on Today

[Game scanning](../src/useGameMemory.ts) runs on the result screen and on Today. It yields the engine when the learner leaves, opens a guide or starts practice. A completed [Review](../src/OwlReview.tsx) can supply the same analysis for the recorded game and the player’s own colour. Imported studies, explored variations and unfinished games do not enter the history.

[Pattern checks](../src/patternFacts.ts) inspect the legal moves in the two engine lines. [Personal practice](../src/personalPlan.ts) counts a topic once per game, ranks recent topics and matches an unseen puzzle and a lesson. The local cache keeps up to three annotated turns for each of the last 12 games. [Retry](../src/PatternRetry.tsx) uses the full move history to check alternative solutions.

Optional sync includes up to 40 game observations and 120 retry results with identifiers and timestamps. These let both devices deduplicate evidence. The ranking window uses the latest 12 observations. For the latest 12 finished games with moves, the app also shares up to three analysed turns per game. It checks the side, move index and both engine lines against the game before rebuilding each retry. Missing analysis can be recomputed locally. Positions saved with **Save to Puzzles** sync independently.

## Saving and sharing

The main process keeps `boardwise.sqlite` in the Boardwise application data directory. A transaction saves the current JSON profile in slot 0 and normally moves the previous save to slot 1. On startup, checksum and format checks let Boardwise recover a valid previous save. A reset clears both profile slots before writing a fresh profile.

**Settings → Save backup** exports a versioned JSON file. **Preview backup** checks it before confirmation. The separate [coach handoff](../COACH.md) uses a selected position, a question and optional context. [Share](../src/Share.tsx) prepares the preview and [the desktop validator](../desktop/coach.cjs) checks snapshot IDs, age and move legality. Sending a copied question to an external service is a separate user action.

## Where to test a change

| Change | Relevant tests |
| --- | --- |
| Lesson rules, alternatives and recall | [training](../tests/training.test.ts), [teaching plans](../tests/teachPlan.test.ts), [board interactions](../tests/teaching.mjs) |
| Challenge selection and scoring | [arena](../tests/arena.test.ts), [challenge flow](../tests/sprint.mjs) |
| Game history, review and analysis | [games](../tests/games.test.ts), [desktop flows](../tests/flows.mjs) |
| Storage, worker failures and coach messages | [desktop](../tests/desktop.test.cjs), [settings and sharing](../tests/journal.mjs) |

The Electron suites pass a unique `--bw-test` name to select a temporary profile. With `--bw-dialog-fixtures`, file dialogs and clipboard writes use test files inside that profile.
