<div align="center">

<img src="public/mark.svg" width="72" alt="Boardwise knight">

# Boardwise

**Learn chess one move at a time. Then play the rematch.**

Learn on the board, practise tactics and play six computer levels. Available offline on Android, iPhone, Windows, macOS and Linux.

[**Play on your phone**](https://ashabajasper.github.io/Boardwise/) · [**Download for desktop**](https://github.com/AshabaJasper/Boardwise/releases/latest) · [**Watch a lesson with sound**](https://github.com/AshabaJasper/Boardwise/releases/download/v1.6.0/Boardwise-practice.webm) · [**Screenshot tour**](docs/tour.md)

[![Phone checks](https://github.com/AshabaJasper/Boardwise/actions/workflows/phone.yml/badge.svg)](https://github.com/AshabaJasper/Boardwise/actions/workflows/phone.yml)
[![Desktop packages](https://github.com/AshabaJasper/Boardwise/actions/workflows/desktop.yml/badge.svg?event=push)](https://github.com/AshabaJasper/Boardwise/actions/workflows/desktop.yml)
[![Windows checks](https://github.com/AshabaJasper/Boardwise/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/AshabaJasper/Boardwise/actions/workflows/ci.yml)
[![Licence](https://img.shields.io/badge/license-GPL--3.0-19664c)](LICENSE)

</div>

![Boardwise Today in dark mode. Continue a lesson, train for a rematch or start a short daily routine.](docs/screenshots/today-dark.png)

## Why I built it

My cousin calls himself a grandmaster. I built Boardwise because I want to beat him.

I’ll keep track of my progress here in this repository until I become a grandmaster myself.

## Take the next lesson with you

<a href="https://ashabajasper.github.io/Boardwise/"><img align="right" src="docs/phone-qr.png" width="138" alt="Scan to open Boardwise on your phone" /></a>

[**Open Boardwise**](https://ashabajasper.github.io/Boardwise/) on your phone, or scan the code. There’s no account to set up.

- **Android** — Open the link in Chrome. Tap **Install Boardwise** if offered, or choose **Install app** or **Add to Home screen** from the menu.
- **iPhone** — Open the link in Safari. Tap **Share → Add to Home Screen**. Turn on **Open as Web App** if shown and tap **Add**.

Open the new icon once while online. Wait for **Ready offline** before leaving Wi-Fi. [Phone guide and progress transfer](docs/phone.md)

<br clear="right" />

| Learn a move | See the fork | Play a game |
| --- | --- | --- |
| ![The rook reached d7. A green arrow shows the path and the next lesson is ready.](docs/screenshots/phone-lesson.png) | ![Black must escape the knight check. The knight also attacks the queen.](docs/screenshots/phone-fork.png) | ![The computer has answered e4 with a central pawn move.](docs/screenshots/phone-game.png) |

## Try a move right here

The rook is on **d4**. Can it reach **d7** in one turn?

![Rd7 broken into its three parts. R means rook, d names the column, and 7 names the row. An arrow runs straight up from d4 to d7.](docs/rook.svg)

<details>
<summary><strong>See the answer and a follow-up question</strong></summary>

Yes. A rook slides along a row or column until something blocks it. The two squares in between, **d5** and **d6**, are empty. Say the move out loud as “rook to d seven.”

Now look at the black king on **g8**. Could it step down to **g7**?

![Boardwise draws the rook’s attack across the seventh row, through g7.](docs/screenshots/film-effect.png)

No. The rook now guards that whole row. The king can stay on g8 for the moment, but it can’t step into the rook’s path.

</details>

## Inside a lesson

Tap a numbered square, press **1**, **2** or **3**, or move a piece yourself. A missed attempt gives you a clue. **Show me why** breaks a move into three frames so you can see what changed. The owl responds with expressions and optional sound effects. There’s no voice narration.

| Find the piece | Play the move |
| --- | --- |
| [![Choose the rook on a four-by-four practice board.](docs/screenshots/find-rook.png)](docs/screenshots/find-rook.png) | [![Numbered destinations, a rook and a guide to the meaning of Rd7.](docs/screenshots/tap.png)](docs/screenshots/tap.png) |

**103 lessons across 12 chapters** take you from piece movement to calculation and endgames. Guided turns count as practice. Chapter tests start without numbered destinations, and Progress keeps independent solves separate.

### What if I try a different move?

In **Special moves → Catch a passing pawn**, watch Black move two squares. Can you land on the square it crossed? Pause the replay to see why White lands on a different square from the pawn it captures.

| Find the square | Rehearse the capture |
| --- | --- |
| [![Find the empty square Black crossed between d7 and d5.](docs/screenshots/en-passant.png)](docs/screenshots/en-passant.png) | [![The practice board shows a move from e5 to d6 and identifies the pawn that leaves d5.](docs/screenshots/practice-board.png)](docs/screenshots/practice-board.png) |

Use **Practise this position → Free play** to move both sides and undo a move. Back in the lesson, **Next lesson** takes you to the next unfinished position. The [chapter map](docs/tour.md#catch-a-passing-pawn) remembers where you paused.

## Learn to see the reply

**Calculation** means thinking through a short sequence before you move. Here White’s knight can attack the king and queen at once. Try to picture which piece Black must save and what White can take next.

| You move | They reply |
| --- | --- |
| [![Pick the square where the knight can attack both pieces.](docs/screenshots/calculation-intro.png)](docs/screenshots/calculation-intro.png) | [![The knight checks Black’s king while attacking the queen. Find the only escape.](docs/screenshots/calculation-reply.png)](docs/screenshots/calculation-reply.png) |

**Try it yourself** in Calculation. You’ll play both sides of three short examples. Choose **How to calculate** to bring them back. In a Guided drill, stop and predict the reply before you reveal it.

## Train for the game you actually play

| If this sounds familiar | Open | What you’ll do |
| --- | --- | --- |
| “I missed the threat.” | **Challenge room** | Find the square under attack, defend it and watch the reply your move allowed. |
| “I keep giving away pieces.” | **Puzzles** | Work through 6,000 positions from the Lichess puzzle database. Missed positions come back for review. |
| “I can see my move, but what comes next?” | **Calculation** | Predict both sides. Freeze the board to practise visualising up to ten of your own decisions. |
| “How did my king get trapped?” | **King’s escape** | Compare three endings from the same position and test the king’s exits. |
| “Can I play a whole game?” | **Play** | Face a local opponent or take turns on one device. Competitive games lock coaching until the result. |
| “Where did it go wrong?” | **Review** | Import a PGN, compare a move with local Stockfish, try a new line and save a mistake for tomorrow. |

In **Puzzles**, switch between nine sets, from **Quick wins** to **Long lines**. Adaptive selection varies skills, colours and difficulty while keeping track of recent positions.

The **2,000 challenges** include 16 original scenarios and 1,984 exercises built from the puzzle collection. Choose **Shuffle skills** to change the task each round. The challenge packs cover traps, forced escapes, avoiding mate, captures and mating attacks. Save a mistake from your own games to start a personal pack.

| Spot a trap | Retry the turn before checkmate |
| --- | --- |
| [![Six packs in the Challenge room.](docs/screenshots/challenge-room.png)](docs/screenshots/challenge-room.png) | [![In Review a pawn on g3 blocks the queen’s route to the king.](docs/screenshots/cousin-retry.png)](docs/screenshots/cousin-retry.png) |

### Pick an opponent

Choose **Easy**, **Casual**, **Club**, **Hard**, **Expert** or **Grandmaster**. Each level keeps a separate record. Easy uses local beginner move selection. The others use Stockfish 19 Lite. Grandmaster sets the engine to maximum skill with up to 4.2 seconds per move. Clocks and battery power can shorten that time. The phone version limits searches to 1.2 seconds per move. The names describe practice difficulty and carry no official rating.

| Choose a skill | Set up a rematch |
| --- | --- |
| [![Nine overlapping puzzle sets, including defence and forks.](docs/screenshots/puzzle-sets-dark.png)](docs/screenshots/puzzle-sets-dark.png) | [![Six computer opponents and optional starting positions.](docs/screenshots/computer-opponents.png)](docs/screenshots/computer-opponents.png) |

Start on a full board, or use **Shuffle start** for one of 12 openings, three tactical positions and three endings. Each one has a goal you can try as either colour.

```mermaid
flowchart LR
  A["Play a game"] --> B["Find the first surprise"]
  B --> C["Replay the turn before it"]
  C --> D{"Can you stop the threat?"}
  D -->|Try again| E["Watch their reply"]
  E --> C
  D -->|Yes| F["Save it for practice"]
  F --> G["Play the rematch"]
```

[Take the illustrated tour](docs/tour.md) · [Plan your first week](FIRST_WEEK.md) · [Ask the owl](COACH.md) · [Read the design notes](RESEARCH.md)

## Install Boardwise

On Android and iPhone use the [installable web app](docs/phone.md). The downloads below are for desktop computers.

Open [Releases](https://github.com/AshabaJasper/Boardwise/releases/latest) and choose the file for your computer. Checksums accompany the downloads. No sign-in, server or API key is required.

| Desktop | Download | How to open |
| --- | --- | --- |
| Windows x64 | `Boardwise-Setup-….exe` | Run the per-user installer. Use the Desktop or Start menu shortcut. The installer is unsigned. |
| macOS | `…-macOS-arm64.zip` for Apple silicon or `…-macOS-x64.zip` for Intel | Unzip and move Boardwise.app to Applications. These builds are ad hoc signed and lack Apple notarization. macOS may block the first launch. |
| Linux | `…-Linux-x64.tar.gz` or `…-Linux-arm64.tar.gz` | Extract the archive, keep the folder intact and run `./Boardwise/boardwise` from its parent directory. Use a graphical desktop with Electron’s required libraries and sandbox support. |

Find the rook, take the pawn and choose **Learn the basics**. For a short challenge try **Train for a rematch → Beat the trap**.

**Settings → Replay introduction** brings back the mini board without changing your progress. You can also turn on **Move first**, mute the sounds, reduce motion or change the board colours.

### Saves and privacy

Each device keeps its own progress. The phone app uses local browser storage. Move between devices with **Save backup** and **Preview backup**. There is no automatic account sync.

On desktop, games, lessons and notes live in a local `boardwise.sqlite` file. **Settings → Where are my games saved?** shows the exact path. Use **Settings → Save backup** before moving computers. Use **Preview backup** to check a copy before restoring it. **Clear learning data** asks for confirmation and resets the profile. It leaves separately exported files in place.

The local coach handles common English chess questions. Optional sharing creates a clipboard copy or a file you choose to share. Check the contents first, especially if the destination folder syncs to the cloud.

## Run from source

Use Git and Node.js 26 with npm on your target desktop. Run these commands in a terminal. On Windows use `npm.cmd` if PowerShell disallows npm scripts.

```sh
git clone https://github.com/AshabaJasper/Boardwise.git
cd Boardwise
npm ci
node node_modules/electron/install.js
npm run dev
```

Development uses a separate profile. The first build downloads tools and dependencies. The installed app reads the renderer, engine and course from disk.

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | Check the TypeScript project. |
| `npm test` | Validate the course, run the Stockfish smoke test and exercise the chess and storage logic. |
| `npm run phone:build` | Build the installable app with its offline cache list in `phone-dist/`. |
| `npm run phone:preview` | Preview it locally at `http://127.0.0.1:4178/Boardwise/?offline=1`. |
| `npm run phone:test` | Run [mobile browser checks](docs/phone.md#run-the-phone-build-locally) against the preview. |
| `npm run build` | Produce the local renderer and refresh icons and notices. |
| `npm run ui` | Run ten Electron suites against a built renderer with disposable profiles. |
| `npm run release` | Build the current desktop’s native package and unpacked app under `release/`. |
| `npm run test:unpacked` | Run the interface checks on the packaged executable. |

### How it works

React and TypeScript render the board. Chess.js handles legal moves. Electron’s main process manages SQLite, file operations and a local Stockfish.js 19 Lite worker. Evaluations are estimates at a limited search depth. Boardwise is a practice tool, and unusual tournament draw or clock disputes may need an arbiter.

[Architecture and data-flow diagrams](docs/architecture.md) · [Course format and examples](CONTENT.md) · [Contributing](CONTRIBUTING.md)

## Help improve a lesson

Found a confusing clue? [Open an issue](https://github.com/AshabaJasper/Boardwise/issues/new/choose) with the lesson name, the move you tried and what you expected. A plain description like “I tried to move my rook diagonally” is enough. Please leave private games, backups and personal details out of reports.

## Licence and credits

Boardwise’s original code and lessons are available under the [GNU GPL version 3](LICENSE). The project includes [Stockfish.js](https://github.com/nmrugg/stockfish.js), [chess.js](https://github.com/jhlywa/chess.js), [Lichess puzzles](https://database.lichess.org/#puzzles), Cburnett chess pieces and sound effects by [Kenney](https://kenney.nl/). Third-party materials retain their own terms. See [sources, artwork credits and engine build files](SOURCES.md).
