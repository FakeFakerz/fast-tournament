# Kapışma

🇬🇧 **English** · 🇹🇷 [Türkçe](README.tr.md)

**An open-source tournament bracket voting system for live events.** Pit movies, games, songs, dishes, projects…
anything you like against each other in head-to-head matches: a big match screen on the projector, an operator
control panel, a phone remote and optional online audience voting.

*"Kapışma" is Turkish for "showdown".*

- **Any number of entries** (2–256). If the count is not a power of two, the missing slots become **byes** automatically.
- **Built-in editor:** add and reorder entries, **upload images / videos / logos**, drag & drop, media library.
- Match screen, winner animation, bracket view, champion screen (with confetti).
- Operator control panel and phone remote, all synced in real time.
- Scoring with audience % + jury votes; export results as JSON / CSV.
- **English and Turkish interface** — switch with the **TR / EN** buttons (or the **L** key); the stage follows the
  control panel. Adding another language is a matter of translating one file (see [Languages](#languages)).
- No build step and no dependencies: HTML, CSS, plain JavaScript and Node.js. Works offline.

## Quick start

All you need is [Node.js](https://nodejs.org) (version 18 or newer).

```bash
git clone https://github.com/Quill006/fast-tournament.git
cd fast-tournament
node server.js
```

On Windows you can double-click `baslat.bat`; on macOS / Linux run `./baslat.sh`. The server starts and the editor
opens in your browser.

| Page | Address | Purpose |
| --- | --- | --- |
| Editor | <http://localhost:3000/duzenle.html> | Entries, images, videos, pairings |
| Stage | <http://localhost:3000/> | The screen shown on the projector |
| Control panel | <http://localhost:3000/control.html> | Operator screen (press **C** on the stage) |
| Phone remote | address printed by the server, e.g. `http://192.168.1.20:3000/kumanda.html` | Remote control over the same Wi-Fi |

On first launch the bundled **example tournament** ("En iyi meyve" – *best fruit*, 6 entries) is loaded. When you add
your own entries in the editor and press **Save**, your tournament is saved as `data/tournament.json`.
The example file is never modified and your own tournament is never committed to git.

## Setting up a tournament (editor)

1. Enter the **event name**.
2. Add entries with **+ Add entry**, or **drag & drop** images / videos onto the page: every file becomes
   a new entry named after the file. An image and a video with the same name (`apple.jpg` + `apple.mp4`) are merged
   into one entry.
3. On each entry card:
   - **Image** — a wide image that fills half of the stage (landscape, at least 1920 px wide, no text works best).
     For portrait images tick **Show image uncropped**. **Focus** picks which part of the image is visible.
   - **Video** — plays muted and looped on top of the image (mp4/H.264 or webm, 20–40 s recommended).
   - **Logo** — transparent PNG; shown instead of the name on stage. **White logo outline** helps dark logos.
   - Each slot has **Upload** (from your computer), **Library** (a previously uploaded file),
     **URL** (`https://...` or `media/...`) and **✕** (remove). You can also drop a file directly onto a card.
4. Reorder cards by **dragging** them or with ↑ ↓. **Shuffle** randomises the order.
   Pairings follow the order: entry 1 plays entry 2, entry 3 plays entry 4, and so on. The **Pairings**
   box shows the first round, the byes and the number of matches; you can give each match an optional subtitle.
5. Under **Stage appearance** you can set an event logo, a VS image, the voting QR code, custom round names and the
   event language.
6. Press **Save**. Open stage, panel and remote pages reload automatically.
   If a tournament is in progress and the entries changed, you are asked whether to reset the results.

Uploaded files are stored in the `media/` folder. The server only accepts uploads and saves from the computer it runs on
(or from devices that know the remote PIN).

### Byes

If the number of entries is not a power of two (e.g. 6, 10, 20), the bracket is padded to the next power of two and
some entries get a **bye** in the first round: they have no opponent and advance straight to round two. Byes are spread
evenly across the bracket, are not shown on stage and are skipped when navigating. Match numbers only count matches
that are actually played; N entries always finish in N−1 matches.

| Entries | Matches | Byes | Rounds |
| --- | --- | --- | --- |
| 6 | 5 | 2 | 3 |
| 12 | 11 | 4 | 4 |
| 20 | 19 | 12 | 5 |
| 64 | 63 | 0 | 6 |
| 100 | 99 | 28 | 7 |

## On the day of the event

1. Connect the computer to the projector and use **extended** display mode.
2. Start the server with `baslat.bat` (or `node server.js`). Move the stage window to the projector and press **F** for full screen.
3. Press **C** to open the control panel and keep it on the laptop screen. Its header shows "Stage connected",
   the phone address and the PIN.
4. Open that address on your phone and enter the PIN. A green dot means you are connected.
5. Export results from the control panel from time to time as a backup.

If the server restarts, the tournament continues where it left off (`data/.canli-durum.json`). The PIN changes on every
start; for a fixed PIN use `PIN=1234 node server.js` (Windows: `set PIN=1234` then `node server.js`). Use `PORT=8080`
to change the port.

**Phone can't connect?** Allow Node.js on **private networks** when the Windows Firewall asks, and set your Wi-Fi to
"Private". Guest Wi-Fi networks often block devices from seeing each other; in that case turn on your phone's hotspot
and connect the laptop to it.

### Keyboard (stage or control panel window focused)

| Key | Action |
| --- | --- |
| ← / → | Mark A / B as the winner |
| Space / Enter | Next match (returns to the match from the bracket view) |
| Backspace | Previous match |
| U | Undo the last result |
| B | Bracket view |
| Q | Audience voting QR screen |
| V | Enter vote results (Enter save, Ctrl+Enter save and confirm winner, L fetch live votes) |
| M | Video sound on/off |
| F | Full screen |
| C | Open the control panel |
| L | Switch language (Türkçe / English) |
| H | Shortcut help |

### Flow

Match screen → voting → the operator marks the winner → winner moment (the loser fades, the winner fills the screen,
"Advances") → **Space** for the next match. When a round ends the bracket opens automatically; when the
final is decided the champion screen appears. If you change the result of a match whose winner has already played
in later rounds, the affected matches are listed and you are asked to confirm (**U** undoes it).

### Scoring

Score = (audience % + jury %) / 2, where jury % = votes for that side / total jury votes.
On a tie the jury majority wins; on a complete tie the operator decides. If only audience or only jury votes are entered,
that alone decides. Entering votes is optional: you can simply mark the winner with the arrow keys.

### Image framing

Each entry card in the control panel has **Horizontal / Vertical / Zoom** sliders; changes
show on stage instantly. **Save image settings** writes them permanently to the tournament
file (`focus`, `focusY`, `zoom`).

## Online audience voting (optional)

Audience members scan the QR code on stage and vote from their phones. When a new match opens on stage its poll opens
automatically and closes when the winner is marked; **Fetch live votes** in the panel or on the phone
fills the vote fields with the live result. It uses a free [Supabase](https://supabase.com) project.

1. **Database:** create a Supabase project → SQL Editor → replace `GİZLİ_ANAHTAR` (*secret key*) and `JÜRİ_KODU`
   (*jury code*) at the bottom of [`supabase/schema.sql`](supabase/schema.sql) with your own random values, then run the whole file.
2. **Audience page:** put your Supabase URL and **publishable** key (Project Settings → API) into
   [`oylama-sayfasi/config.js`](oylama-sayfasi/config.example.js). This key is public by design; never put the secret key there.
3. **Publish it:** push the repository to GitHub, choose **Settings → Pages → Source: GitHub Actions**, then run
   **Actions → Oylama sayfası (GitHub Pages) → Run workflow** (run it again whenever you change `config.js`). The
   `oylama-sayfasi/` folder is published at `https://<user>.github.io/fast-tournament/`. Any other static hosting works too: upload the folder as is.
4. **Stage computer:** copy [`data/oylama.example.json`](data/oylama.example.json) to `data/.oylama.json` and fill it in
   (`url`, publishable `key`, `secret`, `juryCode`, page address `page`). This file is secret: it is git-ignored and the
   server never serves it.
5. **QR code:** generate a QR image for the audience page address (any QR generator) and upload it in the editor under
   **Stage appearance → Voting QR code**. Put the address in the "Audience voting page address" field there as well.
6. **Jury:** jury members open the page once via `…/?juri=<JURY_CODE>`; that device then votes as jury.
   The server window prints the jury link.

Each device gets one vote per match and can change it while the poll is open. If the internet drops the stage keeps
working; enter the result by hand. **Reset tournament** also deletes the online votes. Entry images
appear on the audience page only if they are given as full URLs (`https://…`); local files can't be reached from there.

## Tournament file

The editor writes this for you; if you prefer editing by hand, the format is:

```json
{
  "title": "Best fruit",
  "items": [
    { "id": "apple", "name": "Apple", "image": "media/apple.jpg", "video": "media/apple.mp4", "logo": "media/apple-logo.png", "focus": 40 },
    { "id": "banana", "name": "Banana", "image": "https://example.com/banana.jpg", "fit": "contain" }
  ],
  "themes": { "1": "Subtitle of the first match" },
  "roundNames": ["Groups", "Semi-final", "Final"],
  "ui": { "logo": "media/logo.png", "vs": "media/vs.png", "qr": "media/qr.png", "votingUrl": "https://..." }
}
```

| Field | Description |
| --- | --- |
| `items[].id` | Unique id (results are tied to it; don't change it mid-event) |
| `items[].image` / `video` / `logo` | Relative path or full URL |
| `items[].fit` | `"contain"`: show the image uncropped over a blurred background |
| `items[].focus` / `focusY` / `zoom` | Framing: 0–100 horizontal/vertical focus, 100+ zoom |
| `items[].logoOutline` | White outline for dark logos |
| `matches` | Optional manual first round: `[{ "a": "apple", "b": "banana" }, { "a": "cherry", "b": null }]` (count must be a power of two, `b: null` = bye) |
| `themes` | Subtitle per match number (bracket order, byes included) |
| `roundNames` | Custom round names from the first round to the final |
| `lang` | Event language (`"tr"` / `"en"`): default for screens where nobody picked a language, and the language of audience poll titles |

If the file changes while a tournament is saved, results that no longer apply are dropped automatically.

## Without the server

The site also works on any static host (`npx serve`, VS Code Live Server, GitHub Pages…). Stage and control panel then
stay in sync on the same computer, but the phone remote, uploads and direct saving are unavailable. Use **Download JSON**
in the editor and save the file as `data/tournament.json`.

## Languages

Every page has **TR / EN** buttons (on the stage press **L**). The choice is stored in the browser, so the stage and
control panel on the same computer switch together; the phone remote and the audience page have their own setting
(the audience page follows the phone's language, or `lang` in `oylama-sayfasi/config.js`). Without a choice, pages
use the tournament's **Event language**, then the browser language.

To add a language, add a block to `DICT` in [`js/i18n.js`](js/i18n.js) and to `TEXT` in [`js/bracket.js`](js/bracket.js)
(round names, warnings, CSV headers), plus `TEXT` in `oylama-sayfasi/index.html`. Missing keys fall back to Turkish.

### Turkish file names

Some file and folder names are Turkish:

| Name | Meaning |
| --- | --- |
| `duzenle.html` | editor ("edit") |
| `kumanda.html` | phone remote |
| `control.html` / `index.html` | control panel / stage |
| `baslat.bat`, `baslat.sh` | start scripts |
| `oylama-sayfasi/` | audience voting page |
| `data/ornek-turnuva.json`, `media/ornek/` | example tournament and images |
| `data/.oylama.json` | online voting secrets |
| `data/.canli-durum.json` | live tournament state |

## Project layout

```
index.html, control.html, kumanda.html, duzenle.html   stage, control panel, phone remote, editor
server.js              local server: static files, sync (SSE), uploads, online voting bridge
js/bracket.js          tournament logic (UI-independent, tested): pairing, byes, winners, undo, scoring
js/store.js            state: localStorage + BroadcastChannel + server sync
js/actions.js          shared actions for stage / panel / remote
js/media.js            image, video and logo loading and caching
js/bracket-view.js     bracket drawing (scales with the number of entries)
js/stage.js            stage screen and keyboard
js/control.js          control panel
js/remote.js           phone remote
js/editor.js           editor page
js/i18n.js             interface language (Turkish / English dictionary)
data/ornek-turnuva.json example tournament (your own: data/tournament.json)
media/                 uploaded files (git-ignored except media/ornek/)
oylama-sayfasi/        audience voting page (static, GitHub Pages)
supabase/schema.sql    online voting database
tests/                 node --test
```

## Development

```bash
npm test
```

The tests cover the tournament logic: every entry count from 2 to 130 finishing in N−1 matches, byes, navigation,
undo, changing results, scoring and export.

Contributions are welcome: feel free to open issues and pull requests. Translating the UI into another language is a
great first contribution (see [Languages](#languages)).

## License

[MIT](LICENSE). The example images (`media/ornek/`) were made for this project and may be used under the same license.
You are responsible for having the rights to the images and videos you use in your own event.
