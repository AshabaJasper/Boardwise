# Learn with the owl

The owl joins you in **Learn**. Tap a number on the board or use the matching key. A missed answer gives you a clue. You can try again or choose **Go to move**. When you see **Show me why**, use it to step through what happened. **Back to lesson** brings you back to the same task.

Click the speaker to mute or restore short sound effects. Turn on **Move first** in **Settings** to begin each turn on the board. You can also switch pace with **Guided** in a lesson.

**Ask the owl** answers common chess questions about the current position. Try “What does Rd7 mean?” or “Is g7 safe?” Try **Test me** for a question you can answer on the board. Help can count as practice. In a frozen calculation exercise, the owl keeps the hidden line private. In competition you can review the game after it ends.

## Explore on a separate board

Choose **Open full Coach** or **Ask about this position**. You’ll get a short explanation and a question on the board. Everything in this view works offline.

1. Try **Watch** under the board to replay the last move.
2. Tap a numbered square or press **1**, **2** or **3**. If you miss, follow the highlighted path and try again. If you find another legal square for the same piece, you can click that square too.
3. Choose **Why?**, **Hint** or a suggested question. You can also type one question at a time. Try “What does Rd7 mean?” after your first rook move. Tap **d** to light up a column and **7** to light up a row.
4. Use **Try a move** to experiment on a copy. **Reset** goes back to the position you asked about. **Return to study** takes you back to the lesson.

The local coach understands common English questions about chess rules, threats, pieces, squares and candidate moves. It can offer examples if the wording is unfamiliar. For an engine suggestion, open **More questions → Show a verified line**. A legal move can still lose. A short engine search can also miss an idea.

## Ask ChatGPT if you want a second opinion

1. Choose **Share**. Try “Why can’t the black king go to g7?” Keep **One hint, no spoilers** on to ask for a clue.
2. Check the diagram and preview. Open **See exactly what will be copied** to inspect the clipboard text. Keep optional context off to share just the current board and question. Remove any names or personal details you typed.
3. **Copy for ChatGPT** puts text on the Windows clipboard. Paste it into a chat when ready. The chat receives only what you submit. Clipboard history or sync may retain a copy. Boardwise cannot read your chats.

## Work with a local Codex client

1. Choose **Share → Local Codex → Save for local Codex**. Boardwise replaces one file, `latest.json`, in the Windows Documents folder under `Boardwise\Coach`. It creates a fresh request ID and a UTC timestamp for each snapshot. The app shows the exact path.
2. Choose **Copy Codex request** and paste it into a Codex session that can access the saved file. The request includes the path, so review it for personal information first. A client with permission to open that file can verify the moves and write `reply.json` beside it. Codex may send the selected data to its provider and use your plan allowance.
3. Return to Boardwise and choose **Load coach reply**. The optional **Paste a reply** section is available for a response supplied as text. Step through a variation on a separate board. Go back to the original game to make a different choice.
4. Delete the snapshot when finished. This deletes `latest.json` only. Use the folder button to inspect or remove `reply.json` and any copies. Saving another question invalidates the previous reply, even on the same square layout.

Cloud storage can sync a Documents folder independently of Boardwise. Use **Choose folder** before saving if you prefer a directory outside cloud sync. To keep a position entirely inside Boardwise, use the built-in coach.

## File contract

- [Snapshot schema](snapshot.schema.json) and [example request](samples/latest.json). A minimal request repeats the current FEN as `startingFen` and leaves `moves` empty. With history selected the app includes the original starting FEN and the legal UCI moves through the chosen point only. UCI uses start square, destination and optional promotion, for example `a7a8n`.
- [Answer schema](reply.schema.json) and [example response](samples/reply.json). Return a single UTF-8 JSON object. Match `schemaVersion`, `snapshotId` and `fen` exactly. Begin each variation at `fen` and include both sides’ moves. Use one to four variations of one to 32 half-moves each. A mate has no legal continuation. Ask about the preceding position to study how it happened.
- Files may contain at most 64 KiB. Use short plain text without code, links or markup. The examples illustrate the format. Their dates and IDs are deliberately separate from your active position.
- A reply expires seven days after the snapshot. On a mismatch or stale reply, save a fresh request. For illegal lines, ask the client to replay every move locally. A legal variation may still be strategically poor. Ask what the opponent could improve.

## Local verification

In the source directory, use the following PowerShell commands for the default folder. If you chose another location, set `$file` to the exact snapshot path shown in Boardwise. Run `--check` after a client has written the reply.

```powershell
$file = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Boardwise\Coach\latest.json'
node tools/verify-coach.cjs "$file"
node tools/verify-coach.cjs "$file" --check
```

The first Node command checks the history and lists legal moves. The second checks the reply on disk. Passing `--write` instead of `--check` accepts a candidate reply as UTF-8 JSON on standard input, verifies it and atomically replaces the sibling reply only on success. See the [verification helper](tools/verify-coach.cjs) and [desktop tests](tests/desktop.test.cjs) for the round trip.
