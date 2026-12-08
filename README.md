# Bare-Bones Media Player

A tiny web video player that plays almost any video file, including **HEVC (H.265), MKV, AVI, FLV, MOV and TS**, right in the browser. Files never leave your device.

## How it plays files

Every file goes through up to three steps and stops at the first one that works:

1. **Native playback.** The browser plays the file directly, which is instant. This covers MP4 and WebM everywhere, and HEVC on Safari, on Chrome and Edge with hardware support, and on recent Firefox on Windows.
2. **Repackage (remux).** If the codec is fine but the container isn't (MKV, AVI, FLV, TS), ffmpeg.wasm copies the streams into an MP4 without re-encoding. This takes only seconds.
3. **Convert (transcode).** If the browser can't decode the codec at all, for example HEVC in a browser without HEVC support, ffmpeg.wasm re-encodes it to H.264. This is slow, so a long HEVC movie can take many minutes.

The converter (about 30 MB) only downloads the first time a file needs it.

## Project files

```
index.html            The player page
src/player.js         The <media-player> component
src/converter.js      ffmpeg.wasm fallback
vendor/ffmpeg/        ffmpeg.wasm wrapper (MIT), self-hosted so its worker loads
vendor/util/          ffmpeg.wasm helpers (MIT)
```

---

## Tutorial

### 1. Run it on your computer

The page uses JavaScript modules, which browsers block when you double-click an HTML file. Start a small local server instead.

With Python installed:
```
cd bare-bones-media-player
python -m http.server 8080
```
Or with Node.js:
```
npx serve .
```
Then open **http://localhost:8080** in your browser.

### 2. Play videos

- Click **Open files** and pick one or more videos, or drag them onto the player.
- The list under the player shows every file. Click a name to jump to it.
- When a video ends, the next one starts.
- The status line tells you what's happening: "Playing", "Repackaging… 40%" or "Converting… 12%".
- A crossed-out name means the file couldn't be played even after conversion.

### 3. Put it online

**GitHub Pages**
1. Create a new repository and upload all the files, keeping the folders.
2. Go to **Settings → Pages**, choose the `main` branch and the root folder, then save.
3. Your player will be live at `https://<username>.github.io/<repo>/`.

**InfinityFree (or any static host)**
1. Open the file manager and go into `htdocs`.
2. Upload `index.html`, `src/` and `vendor/` with the same structure.
3. Keep file and folder names exactly as they are, because the server is case-sensitive (`src/player.js` is not `Src/Player.js`).
4. Make sure the site uses **HTTPS**, since browsers need it for the converter.

### 4. Add the player to your own page or app

Copy `src/` and `vendor/` into your project, then:
```html
<script type="module" src="src/player.js"></script>
<media-player></media-player>
```
You can also pass files from your own code:
```js
const player = document.querySelector('media-player');
player.add([file1, file2]);   // File objects, e.g. from an <input type="file">
player.play(0);               // play by index
```
For mobile apps, load the page in a WebView (Capacitor, Cordova, Android WebView or iOS WKWebView) and enable JavaScript and inline media playback.

### 5. Change the look

All styles live in the `CSS` string at the top of `src/player.js`. Edit the colors there; for example, `#e9a23b` is the highlight color.

---

## Limits to know

- **Big files:** ffmpeg.wasm works in browser memory. Files above roughly 1–2 GB may fail to convert, though native playback has no such limit.
- **Speed:** transcoding runs on one CPU thread and is much slower than real-time for HD HEVC. Repackaging is fast.
- **Internet:** the converter downloads from jsDelivr the first time it's needed. Native playback works offline.
- **Subtitles inside MKV files** are not shown yet.

## Troubleshooting

| Problem | Fix |
|---|---|
| Blank page or "module" errors in the console | You opened the file directly. Use a local server (step 1). |
| Sound plays but the picture is black | The player detects this and converts automatically. Wait for the status line. |
| "Loading converter" never finishes | Check your internet connection, or whether a firewall blocks `cdn.jsdelivr.net`. |
| Works locally but not online | Check that folder names match exactly and that the site is on HTTPS. |

## License

MIT. The ffmpeg.wasm wrapper in `vendor/` is MIT-licensed. The ffmpeg core it downloads is LGPL/GPL, so if you redistribute the core files yourself, follow FFmpeg's license terms.
