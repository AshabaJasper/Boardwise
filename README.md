<div align="center">

<img src="public/mark.svg" width="72" alt="Boardwise knight">

# Boardwise

**Learn chess one move at a time. Then play the rematch.**

Learn on the board, practise tactics and play six computer levels. Available offline on Android, iPhone, Windows, macOS and Linux.

[**Play now**](https://ashabajasper.github.io/Boardwise/) · [**Download for desktop**](https://github.com/AshabaJasper/Boardwise/releases/latest) · [**Take the tour**](docs/tour.md)

[![Phone checks](https://github.com/AshabaJasper/Boardwise/actions/workflows/phone.yml/badge.svg)](https://github.com/AshabaJasper/Boardwise/actions/workflows/phone.yml)
[![Desktop packages](https://github.com/AshabaJasper/Boardwise/actions/workflows/desktop.yml/badge.svg?event=push)](https://github.com/AshabaJasper/Boardwise/actions/workflows/desktop.yml)
[![Windows checks](https://github.com/AshabaJasper/Boardwise/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/AshabaJasper/Boardwise/actions/workflows/ci.yml)
[![Licence](https://img.shields.io/badge/license-GPL--3.0-19664c)](LICENSE)

</div>

## Start playing

Open [**Boardwise in your browser**](https://ashabajasper.github.io/Boardwise/) to play immediately. No account required. On a phone, scan the code to jump in.

<a href="https://ashabajasper.github.io/Boardwise/"><img align="right" src="docs/phone-qr.png" width="144" alt="Scan to open Boardwise"></a>

| Device | How to get started |
| --- | --- |
| **Android** | Open in Chrome. Tap **Install Boardwise** or use the menu to add it to your home screen. |
| **iPhone or iPad** | Open in Safari. Tap **Share → Add to Home Screen**. If offered, turn on **Open as Web App**. |
| **Windows** | Download the [x64 installer](https://github.com/AshabaJasper/Boardwise/releases/latest) and run it. Launch **Boardwise** from Start or the desktop. |
| **Mac** | Choose the [Mac ZIP](https://github.com/AshabaJasper/Boardwise/releases/latest) for Apple silicon (`arm64`) or Intel (`x64`). Unzip it and drag Boardwise.app into Applications. |
| **Linux** | Get the [Linux archive](https://github.com/AshabaJasper/Boardwise/releases/latest) for Intel or AMD (`x64`) or ARM (`arm64`). Extract it and run `./Boardwise/boardwise` from the parent folder. |
| **Chromebook** | Open the [browser app](https://ashabajasper.github.io/Boardwise/) in Chrome. |

<br clear="right" />

**Going offline?** Open the new home screen icon while connected. Wait for **Ready offline** before leaving Wi-Fi. [Phone setup and sync guide](docs/phone.md) · [Desktop download details](#install-boardwise)

The Windows installer is unsigned. Mac builds are ad hoc signed and lack Apple notarization. If your system blocks a download, you can play in the browser.

## Why I built it

My cousin calls himself a grandmaster. I built Boardwise because I want to beat him.

I’ll keep track of my progress here in this repository until I become a grandmaster myself.

## Your first game

**Play → Computer → Easy → Start game**. Make a move. The two diagrams show where your piece went and how your opponent replied. Choose **Why?** for the idea or **Show on board** for an arrow. Open **History** when you want to replay a turn.

Stuck in a friendly computer game? **Restart on Easy** keeps your moves in Review. Choose **Keep game** to cancel. After a finished computer game, **Rematch on Easy** starts again from the same position.

![A friendly game with a piece, starting square and destination for each side.](docs/screenshots/owl-friendly.png)

| Learn a move | See a fork | Play a game |
| --- | --- | --- |
| ![An arrow shows the rook’s path and the owl asks why it worked.](docs/screenshots/phone-lesson.png) | ![The knight attacks the king and queen.](docs/screenshots/phone-fork.png) | ![A computer reply on a phone.](docs/screenshots/phone-game.png) |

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

**Blue · Spot** asks about a square. Tap its number and your piece stays put. **Green · Play** moves your piece. **Purple · Predict** asks where the other side will go. Choose a number, then tap **Show reply**.

Your final move saves the lesson. The quick check is optional. **Why that square?** brings back the exact position the owl asked about.

Need a clue? **Which piece?** marks the starting square. **Show arrow** points to the landing square in gold. After the move, **Show me why** replays the starting position, the move and its effect.

| Spot the move | Check your idea |
| --- | --- |
| ![The rook’s path and three choices.](docs/screenshots/spot.png) | ![A quick question checks why the move worked.](docs/screenshots/check.png) |

There are **103 lessons across 12 chapters**. Use **Practise this position** to try both sides without losing your place. [Watch a passing capture with sound](https://github.com/AshabaJasper/Boardwise/releases/download/v1.6.0/Boardwise-practice.webm) · [See the chapter map](docs/tour.md#catch-a-passing-pawn)

## Learn from your own games

Open **Today** after a few games. A gold mark means the owl spotted that pattern in one game. In this example, White left the king exposed in three of the last five games.

![Today shows Guard your king with three practice choices, the games that prompted it and progress toward two solo solves.](docs/screenshots/today-focus.png)

- **Retry my move** rewinds to your turn. Try your own solution and compare it with your original move.
- **Fresh puzzle** gives you a different position that tests the same skill.
- **Start lesson** opens a matching lesson. Boardwise keeps your place in your previous lesson.

The owl checks your side of up to 12 recent finished games. Two different solo solves complete a focus. A new mistake can bring it back. Tap **Why this?** to see how the count works. [Follow the example on a phone](docs/tour.md#your-focus)

## Review with the owl

After a game, choose **Review game**. Pick your side and the owl will look for up to three moves worth another try. For a two-minute example, open **? → Review → Live tour**.

1. **See the reply** to follow the arrows. The owl tells you whether the opponent played that move or could have played it.
2. **Try again** to rewind the board. Play your own idea. A different move can work too.
3. Compare **Original** with **Your retry**. Choose **Save to Puzzles** to practise the position later.

![The owl shows how White’s pawn on g3 closes the path to the king. Switch between the original move and your retry.](docs/screenshots/owl-game-review.png)

Your game and result stay intact. Stockfish checks the position on your device. This quick pass can miss deeper tactics. [Walk through a checkmate on a phone](docs/tour.md#retry-the-turn)

## Find your way around

Open **?** in the top bar or press **?** on your keyboard. On a phone, tap **Guide** in the navigation bar, then **All topics** to switch sections. You can also open the guide from the introduction.

- Choose **Live tour** to try it yourself. Follow the owl’s gold arrow and tap the real control or square. The owl waits for you. These practice moves stay out of your scores and saved games.
- Prefer pictures? Tap the gold outline or **Next** to follow a walkthrough. Tap outside the outline to enlarge the picture.
- Search for a control or a chess term like **clock**, **Rd7** or **arrow**. Try **Board basics** for the icons above the board.
- Close with **×** or **Esc**. You keep your place and your unaided score. A live game pauses until you choose **Resume game**.

![In a Learn tour, the owl points at d7 and waits for you to move the rook.](docs/screenshots/live-tour.png)

All 13 topics work offline. During competitive or two-player games you can browse the pictures, then try the live tour when the game ends. [How to refresh the guide screenshots](docs/tour.md#refresh-the-in-app-guide)

## Find your next exercise

Open **Progress** and switch between **7 days** and **28 days**. Green marks independent solves. Gold marks other tries. Tap the owl’s suggested exercise to practise a theme or open a game to replay it.

![A sample week of practice with a suggested fork exercise, chapter progress and puzzle results.](docs/screenshots/progress.png)

## Learn to see the reply

In **Think Ahead**, choose a move, predict the reply and plan your next move. What can White take once Black’s king moves?

| Predict a reply | Find the escape squares |
| --- | --- |
| ![A knight forks the king and queen.](docs/screenshots/calculation-reply.png) | ![In the Challenge room, tap the king’s neighbours to see what covers them.](docs/screenshots/why-mate-a8b8.png) |

On a phone, open **More → Think Ahead**. Start with two decisions and try **Guided**. Green is your move and blue is their reply. The solid tile shows whose turn it is. Wait to tap **Show reply** until you have a guess.

**Found a different move?** Boardwise checks your idea locally. If it works, play on from your position. In Puzzles, tap **Why this move worked** to see what changed. In Think Ahead, tap a move under **Yours** or **Training** to compare the two positions. [How alternatives are checked](CONTENT.md#other-solutions)

## Train for the game you actually play

| If this sounds familiar | Open | What you’ll do |
| --- | --- | --- |
| “I missed the threat.” | **Challenge room** | Find the square under attack, defend it and watch the reply your move allowed. |
| “I keep giving away pieces.” | **Puzzles** | Work through 6,000 positions from the Lichess puzzle database. Missed positions come back for review. |
| “I can see my move, but what comes next?” | **Think Ahead** | Predict both sides. Freeze the board to practise visualising up to ten of your own decisions. |
| “How did my king get trapped?” | **King’s escape** | Compare three endings from the same position and test the king’s exits. |
| “Can I play a whole game?” | **Play** | Face a local opponent or take turns on one device. Competitive games lock coaching until the result. |
| “Where did it go wrong?” | **Review** | Follow the owl’s arrows, retry a turn and save a puzzle. You can also import a PGN and analyse a line. |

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

Look above the board for **White to move** or **Black to move**. In History, the label follows the position you’re viewing, even if you flip the board.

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

Choose one file from [the latest release](https://github.com/AshabaJasper/Boardwise/releases/latest). Leave the Stockfish source archive and network file there unless you want to rebuild the engine. Every player download already includes it.

| Computer | File name | Notes |
| --- | --- | --- |
| Windows | `Boardwise-Setup-….exe` | Installs for the current user. |
| Mac | `…-macOS-arm64.zip` or `…-macOS-x64.zip` | Check **Apple menu → About This Mac** for your chip. |
| Linux | `…-Linux-x64.tar.gz` or `…-Linux-arm64.tar.gz` | Keep the extracted folder together. Use a graphical desktop with Electron’s libraries and sandbox support. |

### First launch

Find the rook, take the black pawn and choose **Learn the basics**. Use **Settings → Replay introduction** to try again. Turn on **Move first** to skip the opening question.

### Continue a lesson or review a game on your phone

Update both devices to **1.14.0 or later**. Already paired? Finished games will sync automatically.

To pair for the first time, you’ll need a [private sync service](docs/sync.md). On your laptop, open **Settings → Sync progress → Enable sync**. Choose **Pair a phone** and scan the QR code. Tap **Connect** on the phone. For the Home Screen app, enter the pairing code in **More → Settings → Link this device** instead.

![Sync progress in Settings](docs/screenshots/sync.png)

Wait for **Synced** on your laptop, then open Boardwise on your phone.

- **Learn** takes you back to the question or move you were working on.
- **More → Review → Review last game** opens your latest game. For another game, choose **Files → Finished games**, pick the game and tap **Review with owl**. Choose **Try again** to replay a turning point.

Paired devices share up to 100 recent finished games (500 KB) and up to three analysed turns per game for the latest 12. Older games stay in your local history. [Pairing, limits and offline play](docs/phone.md#continue-a-lesson-on-your-phone)

### Saves and privacy

Sync is optional. Public downloads work offline, and you can [host your own service](docs/sync.md). Keep your pairing key private. Paired devices share learning progress, the owl’s skill topics, retry results and recent finished games. Live games, private notes, imported studies and preferences stay on each device.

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
| `npm run test:lessons` | Render every lesson in Chromium and check the pieces, answer numbers, hints, arrow endpoints, replays and quiz feedback. Run `npx playwright install chromium` once first. |
| `npm run test:puzzles` | Check the rendered board, owl, move arrows and highlights for every puzzle in Puzzles and Think Ahead, including alternate checkmates. Uses the same Chromium install. |
| `npm run phone:build` | Build the installable app with its offline cache list in `phone-dist/`. |
| `npm run phone:preview` | Preview it locally at `http://127.0.0.1:4178/Boardwise/?offline=1`. |
| `npm run test:gamesync` | Play a timed game in Chromium, reopen the same turns in WebKit and send a solo retry back. Uses the local preview and an isolated test relay. |
| `npm run test:today` | Check automatic coaching across two games, assisted and solo retries, lesson selection and a defensive puzzle in offline WebKit with the phone preview running. |
| `npm run test:review` | Check offline game review, arrows, alternate solutions and puzzle saving in Chromium and WebKit with the phone preview running. |
| `npm run test:tours` | Follow all 90 owl prompts offline in Chromium and WebKit with the phone preview running. Check the target, resulting action and saved profile. |
| `npm run test:guide` | Check every visual guide picture and arrow in Chromium and WebKit with the phone preview running. |
| `npm run phone:test` | Run [mobile browser checks](docs/phone.md#run-the-phone-build-locally) against the preview. |
| `npm run build` | Produce the local renderer and refresh icons and notices. |
| `npm run ui` | Run ten Electron suites against a built renderer with disposable profiles. |
| `npm run release` | Build the current desktop’s native package and unpacked app under `release/`. |
| `npm run test:unpacked` | Run the interface checks on the packaged executable. |

### How it works

The same React board and chess.js rules run on phone and desktop. Electron stores desktop games in SQLite. The browser version keeps progress in IndexedDB and caches the course and engine for offline play. Stockfish runs locally in both versions. Its estimates depend on the search time.

[Architecture and data-flow diagrams](docs/architecture.md) · [Course format and examples](CONTENT.md) · [Contributing](CONTRIBUTING.md)

## Help improve a lesson

Found a confusing clue? [Open an issue](https://github.com/AshabaJasper/Boardwise/issues/new/choose) with the lesson name, the move you tried and what you expected. A plain description like “I tried to move my rook diagonally” is enough. Please leave private games, backups and personal details out of reports.

## Licence and credits

Boardwise’s original code and lessons are available under the [GNU GPL version 3](LICENSE). The project includes [Stockfish.js](https://github.com/nmrugg/stockfish.js), [chess.js](https://github.com/jhlywa/chess.js), [Lichess puzzles](https://database.lichess.org/#puzzles), Cburnett chess pieces and sound effects by [Kenney](https://kenney.nl/). Third-party materials retain their own terms. See [sources, artwork credits and engine build files](SOURCES.md).
