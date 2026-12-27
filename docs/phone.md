# Boardwise on your phone

[**Play Boardwise**](https://ashabajasper.github.io/Boardwise/) or scan this code from another screen.

[![QR code for the Boardwise phone app](phone-qr.png)](https://ashabajasper.github.io/Boardwise/)

## Install once

Boardwise is an installable web app. The first visit downloads about 10 MB of lessons, pieces, art, sounds and the Stockfish engine.

| Device | Steps |
| --- | --- |
| Android | Open the link in Chrome. Tap **Install Boardwise** if offered. You can also open Chrome’s menu and look for **Install app** or **Add to Home screen**. [Chrome help](https://support.google.com/chrome/answer/9658361?hl=en&co=GENIE.Platform%3DAndroid) |
| iPhone or iPad | Open the link in Safari. Tap **Share → Add to Home Screen**. Enable **Open as Web App** if offered, then tap **Add**. [Apple help](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios) |

Launch the new icon while you still have a connection. Wait for **Ready offline** on the first screen or under **More → Settings**. If the download pauses, reconnect and tap **Retry**. Boardwise reuses completed files when the browser keeps them. Keep opening that same icon for practice. A browser tab and a Home Screen app can have separate saves.

## Try a two-minute session

1. Tap the rook, then the black pawn. Watch the capture and choose **Learn the basics**.
2. Move the rook from **d4** to **d7**. Tap the piece and its destination or drag it. Choose **Show me why** to see the path again.
3. Tap **More → Think Ahead**. Your knight can attack two pieces at once. Choose a move for Black, then see which white move wins the queen.

| First capture | Find a strong move | More tools |
| --- | --- | --- |
| ![Tap the rook on the small board.](screenshots/phone-intro.png) | ![A puzzle with Black at the bottom and a hint under the board.](screenshots/phone-puzzles.png) | ![Open More to visit Think Ahead, Review, Settings and the Challenge room.](screenshots/phone-menu.png) |

- **Puzzles** includes all 6,000 positions. **More → Challenge room** offers six skills and a shuffle option.
- **Play** offers six levels and local two-player games. The engine runs on your device. To conserve battery, phone searches have a 1.2 second limit. Avoid switching apps during a timed game.
- In a friendly game tap **Why?** or **Show on board**. Open **History** to replay a move.
- **More → Review** lets you open PGN or FEN files. Tap the arrow tool and drag between squares. Trace it again to erase it. Turn off the tool to move a piece.
- **More → Settings** includes sound previews, volume, reduced motion, text size and board colours. Tap the owl’s speaker button to mute lesson cues.
- The owl answers chess questions locally. To share a position, review the text and use the clipboard. The optional local Codex folder is a desktop feature.

## Continue a lesson on your phone

Update both devices to **1.14.0 or later** for game sync. If you already paired them, skip to [Review a game on your phone](#review-a-game-on-your-phone).

1. On your configured laptop, open **Settings → Sync progress** and choose **Enable sync** if needed. Wait for **Synced**, then choose **Pair a phone**.
2. For a browser, scan the QR with your camera and tap **Connect**. For an installed app, open it from its icon. Choose **Link this device** on the welcome screen or in **More → Settings**, enter the private code and tap **Connect**. You can also scan the QR and use **Using the Home Screen app?** to copy the code.
3. Open **Learn**. Your last board, moves and question follow you. Play a move, then return to the laptop and open **Learn** to see it there.

A browser tab and a home screen installation can use separate storage. Pair the one you play in. If the sync controls are missing, open Boardwise online, close all its windows and reopen it to finish updating.

**While offline**, keep playing. Reopen the app with an internet connection on the device you used so it can send your changes. Wait for **Synced** before closing it. The other device checks when you return to it. **Sync now** checks immediately.

## Review a game on your phone

1. Finish the game on your laptop. Look for **Synced** in **Settings → Sync progress**.
2. On your phone, open **More → Review**. Tap **Review last game** if offered. To pick a game, open **Files → Finished games**, select it and tap **Review with owl**.
3. Choose your colour. Tap **See the reply** to follow the threat, then **Try again** to play from the same position. Your original result stays intact.

| Your move in Review | Their reply | A fresh try on Today |
| --- | --- | --- |
| ![White played g4 and opened the diagonal to the king.](screenshots/game-played.png) | ![Black’s queen can now give checkmate on h4.](screenshots/game-reply.png) | ![The same position on Today, solved by playing g3.](screenshots/game-solved.png) |

When the owl picks a focus on **Today**, tap **Retry my move** to practise it. Solving the same position on another device keeps your credit. You can improve a guided result by solving it without help.

The owl shares up to three analysed turns for each of the latest 12 games. If the analysis hasn’t arrived, the phone can check the moves locally. To keep a particular exercise, choose **Save to Puzzles** in Review. The saved position and solution sync separately.

### What travels?

- **Finished games** include the starting position, moves, side, mode, level, clock times and result. Sync carries the newest 100 games that fit within 500 KB. A large learning record can leave room for fewer. Games outside that window stay in local history.
- **Practice** includes lesson checkpoints, bookmarks, results, attempts, Puzzles, Think Ahead, King’s escape and challenge progress. The owl also shares skill tags by game, event IDs, dates and solo or assisted retry results.
- **Local only** includes live games, private notes, imported studies, coach files and preferences such as sound and appearance.

Separate attempts combine. When both devices edit the same lesson board offline, the latest edit wins. Keep the time settings on both devices accurate.

**Keep the code private.** Anyone with it can connect. The QR disappears after two minutes but the code remains valid. **Turn off sync → Turn off here** disconnects just this installation. Clearing learning data or restoring a backup also disconnects this installation. Other devices and the encrypted remote copy are unaffected. Reconnecting can bring the saved progress back. [Private service setup, limits and key rotation](sync.md)

## Move a whole profile manually

Use a backup to move your full game history, notes or preferences. A backup replaces the destination profile when you confirm. It doesn’t combine two histories. Pairing is separate.

1. On the device with the progress you want, open **Settings → Save backup**.
2. Transfer that file privately. It contains your games and notes. Keep it out of public repositories.
3. Open Boardwise from the icon on the other device. If you already have games there, save a separate backup first.
4. Use **More → Settings → Preview backup** on a phone, or **Settings → Preview backup** on desktop. Check the summary before you choose **Confirm restore**.

Keep an occasional backup outside the app. Clearing browser data, uninstalling the app or running low on storage can remove local data. Connect again to refresh cached resources after an update. Close all Boardwise tabs and reopen the icon to switch to a newly downloaded version.

## Run the phone build locally

Use Node.js 26 and the locked packages from the repository root.

```sh
npm ci
npm run phone:build
npm run phone:preview
```

Visit [the local preview](http://127.0.0.1:4178/Boardwise/?offline=1). The query enables the service worker on localhost for testing. The public site enables it automatically. Open a separate terminal to run the checks.

```sh
npx playwright install chromium webkit
npm run phone:test
```

The checks use temporary browser profiles and synthetic saves. They exercise touch moves and arrows, portrait and landscape, offline relaunch, Stockfish, animation and Web Audio. The Windows build of Playwright WebKit lacks Web Audio. The deployment job runs the sound check on macOS. Emulation cannot confirm the behaviour of a physical device’s speakers or system install menu.

[Mobile workflow](../.github/workflows/phone.yml) · [Architecture](architecture.md#phone-runtime) · [Sources and licences](../SOURCES.md)
