# Private game and progress sync

[Pair an existing device](phone.md#continue-a-lesson-on-your-phone) · [Review a game on your phone](phone.md#review-a-game-on-your-phone) · [How sync works](architecture.md#optional-progress-sync)

Boardwise works without a server. The published builds can connect to the maintainer’s personal sync service only with that profile’s private code. There is no shared account, registration page or master key in the repository. To run a separate household profile, deploy your own instance and build your clients with its address.

## What paired devices share

Update **both devices to 1.14.0 or later**. Existing pairs start sharing recent finished games automatically. Anyone with the pairing code can read the moves and retry positions as well as the profile’s learning progress.

- **Game history** includes up to 100 recent finished games, newest first, within 500 KB before encryption. Each game can contain up to 2,048 individual moves by White or Black. Devices share the starting position, moves, side, mode, level, timestamps, clock data, result and reason. A large learning record can reduce the number that fit. Local history is preserved.
- **Owl reviews** include up to three analysed turns for each of the latest 12 games when available. Each device rebuilds the board from the moves. If the analysis is missing, the device can run a local check.
- **Training** includes lesson checkpoints, puzzle and Think Ahead progress, challenge results, the owl’s skill topics and retry results. **Save to Puzzles** shares a retry position and solution independently of game history.
- **Local only** includes games still in play, study notes, imported files, coach files and preferences.

## What the owner controls

- The pairing code grants access to read and edit that one learning record. Treat the QR code, any browser history or clipboard copies and the desktop key file as private. Generate a new key if one is exposed.
- The app encrypts the record with Web Crypto. The server checks a separate access credential and stores a single encrypted object in private Vercel Blob storage. The host can see request metadata such as timing, IP address and message size. The pairing secret stays on the devices. Use a trusted, dedicated origin for your web build. Apps on the same origin can access browser storage.
- The desktop owner file is `sync.key` beside `boardwise.sqlite`. After first use, Electron protects the file with the system key store where available. Additional clients store the code in their local app or browser storage. JSON backups exclude sync credentials.
- Sync runs while Boardwise is open. The client waits for a local save before sending changes and checks the server again on return. If both devices change the same lesson board, the later edit wins. Finished games, lesson completions and separate attempts are combined. Check the time settings on both devices.
- The service limits an encrypted record to 3.9 MB. The app reports a sync problem if the record exceeds this or storage is unavailable. It keeps local saves. Monitor [Vercel usage and limits](https://vercel.com/docs/vercel-blob/usage-and-pricing) for your account.

## Set up a separate instance

1. From the repository root on the owner's desktop, run `node tools/provision-sync.mjs`. This writes a new, random private key to the user profile and prints only the verifier. It refuses to replace an existing key. The development profile from `npm run dev` is isolated. Use the installed app for the owner's profile.
2. In `sync-service/`, run `npm ci`. Create a separate Vercel project with this directory as the root, Node.js 24 and no framework. Connect a [private Blob store](https://vercel.com/docs/vercel-blob/private-storage) to production. Set the sensitive production variable `BOARDWISE_VERIFIER` to the printed verifier and `BOARDWISE_ORIGIN` to the origin of your own web app, such as `https://chess.example.org`. Deploy this directory. Never deploy your local profile or key.
3. Replace `https://boardwise-progress.vercel.app/api/sync` in `src/syncTransport.ts`, `desktop/main.cjs`, `index.html`, `mobile/index.html` and the isolated route in `tests/phone-sync.mjs` with your production URL. Change the pairing link in `src/SyncCard.tsx` to your own HTTPS app URL, retaining the `#pair=` fragment.
4. [Build both apps](../README.md#run-from-source) and publish the contents of `phone-dist/` at that URL. Install the desktop build. Choose **Settings → Sync progress → Enable sync** and pair from the other device. Only one device needs the owner file.

## Disconnect, erase or rotate

**Turn off here** or a local reset disconnects that client. The other installations retain their local copies. A confirmed backup restore also disconnects the client. Pair again to merge learning records.

To revoke a compromised code, disconnect the clients, disable the old service deployments, securely move the old key out of the desktop profile and generate a new one. Update the production verifier, redeploy, and pair again from a device with the desired local progress. Delete the old encrypted object in the private store. To erase all remote progress, turn off sync everywhere and remove the stored object and service credentials. Local learning data is independent.

## Checks

`npm test` exercises checkpoint validation, merge rules and encryption. With the phone build and preview running, `node tests/phone-sync.mjs` opens isolated Chromium and WebKit profiles, intercepts the API and exercises offline practice, a competing write, reconnection, restart and disconnect. It uses synthetic credentials and sends no records to production.
