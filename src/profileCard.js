// Recorte da pessoa (sem fundo) para o card do jogador.
const loadImg = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });




// ───────── Recorte do fundo (MediaPipe, carregado só quando preciso) ─────────
const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';
let segP = null;
function segmenter() {
  segP ||= (async () => {
    const { FilesetResolver, ImageSegmenter } = await import(/* @vite-ignore */ `${MP}/vision_bundle.mjs`);
    const fileset = await FilesetResolver.forVisionTasks(`${MP}/wasm`);
    const make = (delegate) => ImageSegmenter.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false,
    });
    try { return await make('GPU'); } catch { return make('CPU'); }
  })().catch((e) => { segP = null; throw e; });
  return segP;
}

// Pessoa no centro e fundo nas bordas (a borda de baixo é ignorada: o corpo encosta nela).
function contrast(d, w, h) {
  const x0 = w * 0.3, x1 = w * 0.7, y0 = h * 0.25, y1 = h * 0.75, bw = Math.max(2, Math.round(Math.min(w, h) * 0.1));
  let c = 0, cn = 0, b = 0, bn = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = d[y * w + x];
    if (x >= x0 && x < x1 && y >= y0 && y < y1) { c += v; cn++; } else if (x < bw || x >= w - bw || y < bw) { b += v; bn++; }
  }
  return c / cn - b / bn;
}

// Devolve { canvas, bbox } com a pessoa recortada (fundo transparente) ou null se não der para recortar.
export async function cutoutPhoto(url) {
  try {
    const img = await loadImg(url);
    if (!img) return null;
    const seg = await segmenter();
    const res = seg.segment(img);
    const masks = res.confidenceMasks || [];
    let best = null;
    for (const m of masks) {
      const d = m.getAsFloat32Array(), sc = contrast(d, m.width, m.height);
      if (!best || Math.abs(sc) > Math.abs(best.sc)) best = { d: Float32Array.from(d), w: m.width, h: m.height, sc };
    }
    res.close?.();
    if (!best || Math.abs(best.sc) < 0.45) return null;
    const { d, w, h } = best;
    if (best.sc < 0) for (let i = 0; i < d.length; i++) d[i] = 1 - d[i];

    let on = 0; const rows = new Uint32Array(h), cols = new Uint32Array(w);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[y * w + x] > 0.5) { on++; rows[y]++; cols[x]++; }
    const cover = on / (w * h);
    if (cover < 0.15 || cover > 0.85) return null;
    const first = (a, min) => a.findIndex((n) => n >= min);
    const last = (a, min) => a.length - 1 - [...a].reverse().findIndex((n) => n >= min);
    const top = first(rows, w * 0.04), bottom = last(rows, w * 0.04), left = first(cols, h * 0.04), right = last(cols, h * 0.04);
    if (top < 0 || left < 0 || right - left < w * 0.1) return null;

    const mc = document.createElement('canvas'); mc.width = w; mc.height = h;
    const mctx = mc.getContext('2d'), id = mctx.createImageData(w, h);
    for (let i = 0; i < d.length; i++) id.data[i * 4 + 3] = Math.max(0, Math.min(1, (d[i] - 0.45) / 0.2)) * 255;
    mctx.putImageData(id, 0, 0);

    const canvas = document.createElement('canvas'); canvas.width = img.width; canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(mc, 0, 0, canvas.width, canvas.height);
    const k = canvas.width / w;
    return { canvas, bbox: { x: left * k, y: top * k, w: (right - left + 1) * k, h: (bottom - top + 1) * k } };
  } catch { return null; }
}
