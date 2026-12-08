/*! Bare-bones media player | MIT
 * Playback order for every file:
 *   1. native browser decoding (MP4, WebM, MOV, and HEVC/MKV where the browser supports them)
 *   2. remux into MP4 with ffmpeg.wasm (fast, fixes unsupported containers like MKV/AVI/FLV/TS)
 *   3. transcode to H.264 with ffmpeg.wasm (slow, for codecs the browser can't decode, e.g. HEVC on some browsers)
 */
import { convert } from './converter.js';

const CSS = `:host{display:block;font:14px/1.4 system-ui,sans-serif;color:#e8e8e8;background:#111;border-radius:10px;overflow:hidden}
video{display:block;width:100%;max-height:75vh;background:#000}
.bar{display:flex;gap:8px;align-items:center;padding:8px 10px;flex-wrap:wrap}
button{font:inherit;background:#2a2a2a;color:inherit;border:0;border-radius:6px;padding:6px 12px;cursor:pointer}
button:focus-visible{outline:2px solid #e9a23b}
.status{flex:1;min-width:150px;color:#aaa}
ol{margin:0;padding:0 10px 10px 32px;max-height:30vh;overflow:auto}
li{padding:3px 0;cursor:pointer;color:#bbb}li.cur{color:#e9a23b;font-weight:600}li.bad{color:#777;text-decoration:line-through}`;

const wait = (v, ms = 8000) => new Promise(res => {
  const done = ok => { clearTimeout(t); v.removeEventListener('loadeddata', y); v.removeEventListener('error', n); res(ok); };
  // audio playing with a black picture means the video codec isn't supported
  const y = () => done(v.videoWidth > 0 || isAudio(v.dataset.name));
  const n = () => done(false);
  const t = setTimeout(() => done(v.readyState >= 2 && (v.videoWidth > 0 || isAudio(v.dataset.name))), ms);
  v.addEventListener('loadeddata', y); v.addEventListener('error', n);
});
const isAudio = n => /\.(mp3|m4a|aac|flac|wav|ogg|opus)$/i.test(n || '');

export class MediaPlayer extends HTMLElement {
  items = []; index = -1; #url; #busy = 0;

  constructor() {
    super();
    const r = this.attachShadow({ mode: 'open' });
    r.innerHTML = `<style>${CSS}</style><video controls playsinline></video>
      <div class="bar"><button data-a="open">Open files</button><button data-a="prev">Previous</button><button data-a="next">Next</button>
      <span class="status" role="status">Open or drop video files</span></div><ol></ol>
      <input type="file" multiple hidden>`;
    this.video = r.querySelector('video'); this.list = r.querySelector('ol');
    this.statusEl = r.querySelector('.status'); const file = r.querySelector('input');
    r.addEventListener('click', e => {
      const a = e.target.dataset.a, li = e.target.closest('li');
      if (a === 'open') file.click(); else if (a === 'next') this.play(this.index + 1); else if (a === 'prev') this.play(this.index - 1);
      else if (li) this.play(+li.dataset.i);
    });
    file.onchange = () => { this.add([...file.files]); file.value = ''; };
    this.ondragover = e => e.preventDefault();
    this.ondrop = e => { e.preventDefault(); this.add([...e.dataTransfer.files]); };
    this.video.onended = () => this.index + 1 < this.items.length && this.play(this.index + 1);
  }

  add(files) {
    const start = this.items.length;
    this.items.push(...files.map(f => ({ file: f, name: f.name })));
    this.#render();
    if (this.index < 0 && this.items.length) this.play(start);
  }

  async play(i) {
    const it = this.items[i]; if (!it) return;
    const job = ++this.#busy; this.index = i; this.#render();
    const v = this.video; v.dataset.name = it.name;
    const stale = () => job !== this.#busy; // user picked another file meanwhile
    const tryUrl = async url => { this.#setUrl(url); v.src = url; return wait(v); };
    try {
      if (it.converted ? await tryUrl(it.converted) : await tryUrl(URL.createObjectURL(it.file))) return this.#ok(it, 'Playing');
      if (stale()) return;
      for (const mode of ['remux', 'transcode']) {
        if (mode === 'transcode') this.#status('This codec needs full conversion. Large files can take a while…');
        try {
          const url = await convert(it.file, mode, s => !stale() && this.#status(s));
          if (stale()) return URL.revokeObjectURL(url);
          if (await tryUrl(url)) { it.converted = url; return this.#ok(it, mode === 'remux' ? 'Playing (repackaged)' : 'Playing (converted)'); }
        } catch (e) { console.warn(mode, e); }
        if (stale()) return;
      }
      throw new Error('unplayable');
    } catch {
      if (stale()) return;
      it.bad = true; this.#render(); this.#status(`Can't play "${it.name}". The file may be damaged or too large to convert.`);
    }
  }

  #ok(it, msg) { this.#status(`${msg}: ${it.name}`); this.video.play().catch(() => {}); }
  #setUrl(u) { if (this.#url && !this.items.some(x => x.converted === this.#url)) URL.revokeObjectURL(this.#url); this.#url = u; }
  #status(t) { this.statusEl.textContent = t; }
  #render() {
    this.list.replaceChildren(...this.items.map((it, i) => {
      const li = document.createElement('li'); li.textContent = it.name; li.dataset.i = i;
      li.className = (i === this.index ? 'cur ' : '') + (it.bad ? 'bad' : ''); return li;
    }));
  }
}
if (!customElements.get('media-player')) customElements.define('media-player', MediaPlayer);
