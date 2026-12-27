# Boardwise materials and notices

Boardwise’s original application code, lesson text and original teaching interactions are offered under the GNU General Public License version 3 only (GPL-3.0-only). Read the [full licence](https://github.com/AshabaJasper/Boardwise/blob/main/LICENSE). The installed application also contains the licence in resources/docs. Third-party works retain their own notices and licences.

## Code, course and chess positions

- **Puzzles** come from the [Lichess open database](https://database.lichess.org/#puzzles), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Boardwise contains 6,000 unique positions, including 4,800 added from the December 24, 2026 export. The setup move was applied and removed from each solution. Each ID can be appended to https://lichess.org/training/ to visit the original. The local ratings are a snapshot of puzzle difficulty.
- **Rules library** uses the chess.js 1.4.0 ES distribution by Jeff Hlywa. See [upstream source](https://github.com/jhlywa/chess.js/tree/v1.4.0) and vendor/chess-LICENSE.txt for the BSD license.
- **Engine** uses unmodified stockfish npm 19.0.2 files stockfish-19-lite-single.js and stockfish-19-lite-single.wasm. Stockfish.js 19 is by Chess.com and contributors, based on Stockfish by T. Romstad, M. Costalba, J. Kiiski, G. Linscott and other contributors. See engine/Copying.txt for GPLv3. Get the [corresponding source code and build scripts](https://github.com/nmrugg/stockfish.js/tree/v19.0.2) or [source archive](https://github.com/nmrugg/stockfish.js/archive/refs/tags/v19.0.2.zip), [release](https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.2) and [upstream network](https://tests.stockfishchess.org/nns?network_name=nn-61e7af4bb97d). Preserve these notices and make matching sources available alongside redistributed builds.
- **King’s escape** is a reconstruction of the Kh7 chess position and three study lines. Piece drawings are by [Cburnett](https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), as provided in python-chess. Reuse with attribution and share adapted piece artwork under the same license.
- **Teaching** uses original explanations and standard chess motifs. Reference points include the [FIDE laws](https://handbook.fide.com/chapter/E012023), [Lichess practice](https://lichess.org/practice), and the 1858 [Opera Game](https://www.chesscenter.net/files/NotationANOperaHse.pdf#page=2). [Design notes](https://github.com/AshabaJasper/Boardwise/blob/main/RESEARCH.md) include discussions of training and calculation. Community advice informs the design and is distinct from the rules of play.

## Application assets

- Boardwise knight mark and interface are original project assets. The twelve standalone piece SVGs in public are wrapped extracts of the Cburnett drawings in the supplied replay and retain [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
- The three owl expressions in public/coach-owl.png were generated for Boardwise using OpenAI image generation. The motion, trails, badges and feedback effects use local CSS and SVG.
- [DM Sans](https://fontsource.org/fonts/dm-sans) is bundled locally under SIL OFL 1.1. [Source Serif 4](https://fontsource.org/fonts/source-serif-4) remains in the development lockfile and notices from the original design. [Lucide](https://lucide.dev/license) supplies UI icons. React and React DOM are MIT licensed. License text is in notices and installed under resources/notices.
- The renderer, tutor and desktop code use the same pinned chess.js release. A reference distribution and licence are in vendor/.
- The unmodified engine in resources/engine runs in a separate process over UCI. That directory includes the engine’s licence.
- [Electron](https://github.com/electron/electron/tree/v45.8.2) and Chromium notices are supplied beside the executable. Additional original course content and calculation tasks are described in CONTENT.md.
- Kenney’s [Casino Audio 1.1](https://kenney.nl/assets/casino-audio) supplies the board taps (`chip-lay-1`, `chip-lay-3`), [UI Audio](https://kenney.nl/assets/ui-audio) supplies the step click (`click1`), and [Interface Sounds 1.0](https://kenney.nl/assets/interface-sounds) supplies the hint, retry and answer cues (`question_004`, `minimize_008`, `confirmation_001`, `confirmation_002`). All seven recordings use [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Their original Ogg files are bundled in `src/effects/` and credits are in `notices/Kenney-*-LICENSE.txt`. The phone build bundles 16-bit PCM WAV copies of these same effects from `mobile/effects/` for playback on devices without Ogg support. Web Audio adjusts playback levels, timing and speed locally. Original synthesized effects in `src/sound.ts` add a second impact to captures, mark completion and play if a recording is unavailable.

- The chapter route, markers and miniature exercises use local SVG, CSS and the existing piece set. The [rook diagram](https://github.com/AshabaJasper/Boardwise/blob/main/docs/rook.svg) arranges Cburnett’s pieces on a new annotated board. This diagram is available under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Screenshots show the same piece set in the application.

- The illustrated woodland and facing chess knights in `public/woodland.png` and `public/duel.png` are original AI-generated Boardwise background art, designed to match the existing owl sprite. They contain no user game data.

## Matching engine source for Boardwise 1.13.0 and the phone app

The [phone app source](https://github.com/AshabaJasper/Boardwise) builds with `npm ci` and `npm run phone:build`. It uses the same single-threaded Stockfish engine as the 1.13.0 desktop release. The service worker stores the game assets and attribution files for offline use.

The [Boardwise 1.13.0 release](https://github.com/AshabaJasper/Boardwise/releases/tag/v1.13.0) provides the application source, [Stockfish.js v19.0.2 source with build scripts](https://github.com/AshabaJasper/Boardwise/releases/download/v1.13.0/stockfish.js-19.0.2-source.zip) and [the Lite evaluation network](https://github.com/AshabaJasper/Boardwise/releases/download/v1.13.0/nn-61e7af4bb97d.nnue). The source archive is the unmodified upstream tag. The network is from the [official Stockfish network service](https://tests.stockfishchess.org/api/nn/nn-61e7af4bb97d.nnue).

To rebuild the engine separately, extract the source, put the network in its `src/` directory and follow the build prerequisites in the archive’s README, including Emscripten 6.0.9. Use `node build.js --single-threaded --lite --no-split` from that source tree. Boardwise’s own build uses the precompiled upstream files.

| Component | SHA-256 |
| --- | --- |
| stockfish-19-lite-single.js | `2ecba87750dc4dbd47085c1975610980f0cedba87ebab2e47a91f43ba5c3404c` |
| stockfish-19-lite-single.wasm | `ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de` |
| stockfish.js-19.0.2-source.zip | `6cbbbbf6ae2b82c40f5c9fb007a5c87f03de0a1452eb90657d0d0cb4f0f06bfb` |
| nn-61e7af4bb97d.nnue | `61e7af4bb97d51eeeb25d322916f86513b5cd3a827ce189c98c6e31946f99e5b` |

## Pairing graphics

The app generates pairing QR codes on the device using qrcode 1.5.4 and dijkstrajs. Licence texts are included in the notices folder as qrcode-LICENSE.txt and dijkstrajs-LICENSE.txt.
