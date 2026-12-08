// Fallback for files the browser can't play: converts them with ffmpeg.wasm.
// The ~30 MB core loads from jsDelivr only the first time it's needed.
import { FFmpeg } from '../vendor/ffmpeg/index.js';
import { fetchFile, toBlobURL } from '../vendor/util/index.js';

const CORE = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm';
let ff, loading;

async function getFFmpeg(onStatus) {
  if (ff) return ff;
  loading ??= (async () => {
    onStatus('Loading converter (about 30 MB, first time only)…');
    const f = new FFmpeg();
    await f.load({
      coreURL: await toBlobURL(`${CORE}/ffmpeg-core.js`, 'text/javascript'),
      wasmURL: await toBlobURL(`${CORE}/ffmpeg-core.wasm`, 'application/wasm')
    });
    return (ff = f);
  })();
  return loading;
}

// mode "remux": change container only (fast). mode "transcode": re-encode to H.264/AAC (slow).
export async function convert(file, mode, onStatus) {
  const f = await getFFmpeg(onStatus);
  const input = 'in' + (file.name.match(/\.[^.]+$/)?.[0] || '');
  const onProg = ({ progress }) => onStatus(`${mode === 'remux' ? 'Repackaging' : 'Converting'}… ${Math.max(0, Math.round(progress * 100))}%`);
  f.on('progress', onProg);
  try {
    await f.writeFile(input, await fetchFile(file));
    const args = mode === 'remux'
      ? ['-i', input, '-map', '0:v:0?', '-map', '0:a:0?', '-c', 'copy', '-tag:v', 'hvc1', '-movflags', '+faststart', 'out.mp4']
      : ['-i', input, '-map', '0:v:0?', '-map', '0:a:0?', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', 'out.mp4'];
    // -tag:v hvc1 only matters for HEVC (Safari needs it); retry without it for other codecs
    let code = await f.exec(args);
    if (code !== 0 && mode === 'remux') code = await f.exec(args.filter((a, i) => a !== 'hvc1' && args[i + 1] !== 'hvc1'));
    if (code !== 0) throw new Error('ffmpeg failed');
    const data = await f.readFile('out.mp4');
    return URL.createObjectURL(new Blob([data.buffer], { type: 'video/mp4' }));
  } finally {
    f.off('progress', onProg);
    for (const n of [input, 'out.mp4']) await f.deleteFile(n).catch(() => {});
  }
}
