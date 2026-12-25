# Contributing to Boardwise

A confusing hint is worth reporting. If you can point to the lesson, whose turn it was and what you expected to happen, you have enough to start an issue. You can write “move the rook from d4 to d7” even if you’re still learning chess notation.

Issues and pull requests are public. Use a built-in exercise or an invented position. Keep real games, player names, local paths, coaching exports, logs and backups private. If you suspect a security problem, avoid describing it in a public issue.

## Get a local checkout ready

Use Node.js 26 with npm on Windows, macOS or Linux. Open the repository root in a terminal. Substitute `npm` for `npm.cmd` outside Windows. Run these commands one at a time and check that each succeeds.

```powershell
npm.cmd ci
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

The [Windows workflow](.github/workflows/ci.yml) runs these four checks on pushes and pull requests. The test command validates the chess content, runs the local Stockfish check and exercises the rules and storage code. The build creates the renderer in `dist/`.

## Try a change

- **Improve a hint.** Find the lesson in [content](content/), keep its ID stable and describe one visible clue. For the rook, “Keep the letter d and count up one row” gives the learner something to try. See [the content guide](CONTENT.md) for the pack format and validation commands.
- **Fix a chess decision.** Add a test with a starting position, the attempted move and the expected result. [The arena tests](tests/arena.test.ts) show how to check alternatives with chess.js. A legal move outside a teaching line may still be good.
- **Change an interaction.** Check the result with both a click and a keyboard if applicable. Try a small window and reduced motion. Keep help unavailable during competitive play.

## Check the desktop interface

The desktop checks use Electron. Fetch its matching runtime once after a clean dependency install.

```powershell
node node_modules/electron/install.js
npm.cmd run dev
```

The development command rebuilds the app and uses a separate development profile. Close that window before running the automated interface checks. After further edits, rebuild first.

```powershell
npm.cmd run build
node tests/sprint.mjs
```

The sprint covers the introduction, challenges and progress. For all ten interface suites, use `npm.cmd run ui`. The suites use temporary profiles and save screenshots under `test-results/`. Review any image before sharing it. The automated Windows workflow runs the command-line checks only.

## Send a focused pull request

Explain the change in terms of what a player can do. Include a short example, the checks you ran and any remaining gaps. For new exercises, artwork or sounds, include the source and licence. Update the lockfile when you change dependencies. Keep generated screenshots, installers and profile data out of commits.
