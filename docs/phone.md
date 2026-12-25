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
3. Tap **More → Calculation**. Your knight can attack two pieces at once. Choose a move for Black, then see which white move wins the queen.

| First capture | Find a strong move | More tools |
| --- | --- | --- |
| ![Tap the rook on the small board.](screenshots/phone-intro.png) | ![A puzzle with Black at the bottom and a hint under the board.](screenshots/phone-puzzles.png) | ![Open More to visit Calculation, Review, Settings and the Challenge room.](screenshots/phone-menu.png) |

- **Puzzles** includes all 6,000 positions. **More → Challenge room** offers six skills and a shuffle option.
- **Play** offers six levels and local two-player games. The engine runs on your device. To conserve battery, phone searches have a 1.2 second limit. Avoid switching apps during a timed game.
- In a friendly game tap **Why?** or **Show on board**. Open **History** to replay a move.
- **More → Review** lets you open PGN or FEN files. Tap the arrow tool and drag between squares. Trace it again to erase it. Turn off the tool to move a piece.
- **More → Settings** includes sound previews, volume, reduced motion, text size and board colours. Tap the owl’s speaker button to mute lesson cues.
- The owl answers chess questions locally. To share a position, review the text and use the clipboard. The optional local Codex folder is a desktop feature.

## Carry your progress over

There is no automatic sync. A backup replaces the destination profile when you confirm. It doesn’t combine two histories.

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
