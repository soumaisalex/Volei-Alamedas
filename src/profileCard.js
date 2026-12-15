import { AUTHOR } from './credits.js';

// Card de perfil (9:16, 1080x1920) no layout "estatísticas + troféus".
// Modos: 'cut' (foto recortada, sem fundo), 'full' (foto inteira em moldura) e 'logo' (sem foto: logo no centro).
const W = 1080, H = 1920;
const BODY = 'Nunito, system-ui, sans-serif';
const DISPLAY = '"Bowlby One", "Arial Black", sans-serif';
const LIME = '#9cf03c', LIME2 = '#5cd02a', DEEP = '#05361a';

const loadImg = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrap(ctx, text, maxW) {
  const lines = [];
  let line = '';
  for (const w of String(text).split(/\s+/)) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

const rng = (seed) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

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

// ───────── Desenho ─────────
function brush(ctx, [x1, y1], [x2, y2], th, [c1, c2], rand) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len, n = Math.ceil(len / 12);
  const up = [], dn = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, taper = Math.max(0.12, Math.min(1, t * 6, (1 - t) * 3.5));
    const w = (th / 2) * taper, cx = x1 + dx * t, cy = y1 + dy * t;
    const a = w * (0.72 + 0.55 * rand()), b = w * (0.72 + 0.55 * rand());
    up.push([cx + nx * a, cy + ny * a]); dn.push([cx - nx * b, cy - ny * b]);
  }
  const g = ctx.createLinearGradient(x1, y1, x2, y2);
  g.addColorStop(0, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; ctx.beginPath();
  up.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  dn.reverse().forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath(); ctx.fill();
  ctx.save(); ctx.lineCap = 'round';
  for (let k = 0; k < 16; k++) { // cerdas do pincel
    const o = (rand() - 0.5) * th * 0.85, s = 0.1 + rand() * 0.5, e = s + 0.2 + rand() * 0.45;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(255,255,255,.16)' : 'rgba(0,40,10,.16)'; ctx.lineWidth = 2 + rand() * 5;
    ctx.beginPath(); ctx.moveTo(x1 + dx * s + nx * o, y1 + dy * s + ny * o); ctx.lineTo(x1 + dx * Math.min(e, 1) + nx * o, y1 + dy * Math.min(e, 1) + ny * o); ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = c2;
  for (let k = 0; k < 38; k++) { // respingos
    const t = rand(), side = rand() > 0.5 ? 1 : -1, off = (th / 2) * (0.7 + rand() * 1.2);
    ctx.globalAlpha = 0.45 + rand() * 0.5; ctx.beginPath();
    ctx.arc(x1 + dx * t + nx * off * side, y1 + dy * t + ny * off * side, 2 + rand() * rand() * 12, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function background(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#f6f6f3'); g.addColorStop(1, '#e9ebe6');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const r = rng(7);
  const dark = ['#08481b', '#127a2c'], mid = ['#1c9a38', '#5fcb35'], light = ['#58c82e', '#b4f04a'];
  brush(ctx, [-90, 300], [470, -50], 300, dark, r);
  brush(ctx, [-60, 390], [380, 90], 150, light, r);
  brush(ctx, [-100, 900], [560, 330], 330, mid, r);
  brush(ctx, [-60, 1010], [420, 560], 120, dark, r);
  brush(ctx, [1180, 560], [720, 900], 230, mid, r);
  brush(ctx, [1160, 700], [830, 480], 110, light, r);
  brush(ctx, [-120, 1930], [470, 1750], 230, dark, r);
  brush(ctx, [1200, 1800], [650, 1940], 250, mid, r);
  brush(ctx, [1160, 1500], [900, 1700], 120, light, r);
}

function logoSticker(ctx, logo, x, y, w) {
  const h = (w * logo.height) / logo.width;
  const sil = document.createElement('canvas'); sil.width = Math.ceil(w); sil.height = Math.ceil(h);
  const s = sil.getContext('2d');
  s.drawImage(logo, 0, 0, w, h); s.globalCompositeOperation = 'source-in'; s.fillStyle = '#fff'; s.fillRect(0, 0, w, h);
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 8;
  for (let a = 0; a < 24; a++) ctx.drawImage(sil, x + Math.cos((a / 24) * Math.PI * 2) * 12, y + Math.sin((a / 24) * Math.PI * 2) * 12);
  ctx.restore();
  ctx.drawImage(logo, x, y, w, h);
  return h;
}

function text(ctx, str, x, y, o = {}) {
  const { size = 40, weight = 800, italic = true, color = '#fff', align = 'center', maxW = 900, family = BODY, shadow = true, outline = 0 } = o;
  let s = size; const label = String(str);
  const set = () => { ctx.font = `${italic ? 'italic ' : ''}${weight} ${s}px ${family}`; };
  set();
  while (ctx.measureText(label).width > maxW && s > 18) { s -= 2; set(); }
  ctx.save(); ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  if (outline) { ctx.lineWidth = outline; ctx.strokeStyle = '#fff'; ctx.strokeText(label, x, y); }
  if (shadow) { ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4; }
  ctx.fillStyle = color; ctx.fillText(label, x, y);
  ctx.restore();
}

function panel(ctx, x, y, w, h, r = 56) {
  ctx.save();
  ctx.shadowColor = 'rgba(90,230,50,.45)'; ctx.shadowBlur = 30;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#12702a'); g.addColorStop(1, '#073d17');
  rr(ctx, x, y, w, h, r); ctx.fillStyle = g; ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.lineWidth = 6; ctx.strokeStyle = LIME2; rr(ctx, x, y, w, h, r); ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.16)'; rr(ctx, x + 9, y + 9, w - 18, h - 18, r - 9); ctx.stroke();
  ctx.restore();
}

function box(ctx, x, y, w, h, r = 46) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#1a7f33'); g.addColorStop(1, '#0a4a1b');
  rr(ctx, x, y, w, h, r); ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(156,240,60,.85)'; ctx.stroke();
}

function limeBadge(ctx, x, y, w, h, r = 28) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#c9f95c'); g.addColorStop(1, '#5fd02b');
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 5;
  rr(ctx, x, y, w, h, r); ctx.fillStyle = g; ctx.fill(); ctx.restore();
}

// Ícones simples em verde-limão
function iCalendar(ctx, cx, cy, sz, color = LIME) {
  const w = sz, h = sz * 0.95, x = cx - w / 2, y = cy - h / 2;
  ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = sz * 0.09; ctx.lineCap = 'round';
  rr(ctx, x, y + h * 0.1, w, h * 0.9, sz * 0.14); ctx.stroke();
  ctx.fillRect(x, y + h * 0.1, w, h * 0.26);
  [0.3, 0.7].forEach((k) => { ctx.beginPath(); ctx.moveTo(x + w * k, y); ctx.lineTo(x + w * k, y + h * 0.2); ctx.stroke(); });
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) ctx.fillRect(x + w * (0.12 + c * 0.2), y + h * (0.46 + r * 0.17), w * 0.13, h * 0.1);
  ctx.restore();
}
function iBall(ctx, cx, cy, sz, color = LIME) {
  const r = sz / 2;
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = sz * 0.08; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); ctx.clip();
  for (let k = 0; k < 3; k++) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate((k * 2 * Math.PI) / 3);
    ctx.beginPath(); ctx.arc(r * 1.1, 0, r * 0.85, Math.PI * 0.6, Math.PI * 1.4); ctx.stroke(); ctx.restore();
  }
  ctx.restore();
}
function iTrophy(ctx, cx, cy, sz, color = LIME) {
  ctx.save(); ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = sz * 0.08; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - sz * 0.28, cy - sz * 0.4); ctx.lineTo(cx + sz * 0.28, cy - sz * 0.4);
  ctx.lineTo(cx + sz * 0.2, cy + sz * 0.05); ctx.quadraticCurveTo(cx, cy + sz * 0.22, cx - sz * 0.2, cy + sz * 0.05); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(cx - sz * 0.3, cy - sz * 0.2, sz * 0.14, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx + sz * 0.3, cy - sz * 0.2, sz * 0.14, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
  ctx.fillRect(cx - sz * 0.05, cy + sz * 0.12, sz * 0.1, sz * 0.2);
  rr(ctx, cx - sz * 0.22, cy + sz * 0.32, sz * 0.44, sz * 0.09, sz * 0.03); ctx.fill();
  ctx.restore();
}
function iX(ctx, cx, cy, sz, color = LIME) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = sz * 0.2; ctx.lineCap = 'round';
  const d = sz * 0.32;
  ctx.beginPath(); ctx.moveTo(cx - d, cy - d); ctx.lineTo(cx + d, cy + d); ctx.moveTo(cx + d, cy - d); ctx.lineTo(cx - d, cy + d); ctx.stroke();
  ctx.restore();
}
function iBars(ctx, cx, cy, sz) {
  ctx.save(); ctx.fillStyle = '#fff';
  [[-0.32, 0.3], [-0.05, 0.6], [0.22, 0.95]].forEach(([dx, hh]) => ctx.fillRect(cx + dx * sz, cy + sz * 0.45 - hh * sz * 0.8, sz * 0.2, hh * sz * 0.8));
  ctx.fillRect(cx - sz * 0.45, cy + sz * 0.5, sz * 0.9, sz * 0.06);
  ctx.restore();
}
function laurel(ctx, cx, cy, h, dir) {
  ctx.save(); ctx.fillStyle = LIME2;
  for (let i = 0; i < 7; i++) {
    const t = i / 6, px = cx + dir * Math.sin(t * 2.4) * h * 0.12 - dir * h * 0.04, py = cy + h * 0.45 - t * h * 0.9;
    for (const side of [-1, 1]) {
      ctx.save(); ctx.translate(px + side * h * 0.04, py); ctx.rotate(side * 0.55 - dir * 0.3 * (1 - t));
      ctx.beginPath(); ctx.ellipse(0, -h * 0.05, h * 0.045, h * 0.1, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  }
  ctx.restore();
}

function pill(ctx, cx, cy, w, h, label, icon) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
  const g = ctx.createLinearGradient(0, cy - h / 2, 0, cy + h / 2);
  g.addColorStop(0, '#136e2a'); g.addColorStop(1, '#06381a');
  rr(ctx, cx - w / 2, cy - h / 2, w, h, h / 2); ctx.fillStyle = g; ctx.fill();
  ctx.restore();
  ctx.save(); ctx.lineWidth = 5; ctx.strokeStyle = LIME2; rr(ctx, cx - w / 2, cy - h / 2, w, h, h / 2); ctx.stroke(); ctx.restore();
  let s = 62; const iw = h * 0.55, gap = 18;
  ctx.font = `italic 800 ${s}px ${BODY}`;
  while (iw + gap + ctx.measureText(label).width > w - 80 && s > 30) { s -= 2; ctx.font = `italic 800 ${s}px ${BODY}`; }
  const tw = ctx.measureText(label).width, x0 = cx - (iw + gap + tw) / 2;
  icon(ctx, x0 + iw / 2, cy, iw);
  text(ctx, label, x0 + iw + gap, cy + 2, { size: s, align: 'left', maxW: tw + 4 });
}

function stat(ctx, cx, num, label, ny, ly) {
  text(ctx, num, cx, ny, { size: 98, maxW: 230 });
  text(ctx, label, cx, ly, { size: 34, maxW: 230 });
}

function drawStats(ctx, s) {
  panel(ctx, 46, 700, 988, 689);
  // linha 1: eventos | partidas
  iCalendar(ctx, 232, 818, 86); stat(ctx, 380, s.events, 'EVENTOS', 803, 862);
  ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(538, 770, 3, 110);
  iBall(ctx, 688, 818, 92); stat(ctx, 850, s.matches, 'PARTIDAS', 803, 862);
  // linha 2: vitórias vs derrotas
  box(ctx, 74, 901, 436, 172); box(ctx, 570, 901, 436, 172);
  iTrophy(ctx, 186, 975, 100); stat(ctx, 360, s.wins, 'VITÓRIAS', 962, 1032);
  iX(ctx, 698, 975, 100); stat(ctx, 850, s.losses, 'DERROTAS', 962, 1032);
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
  rr(ctx, 478, 947, 124, 80, 28); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
  text(ctx, 'VS', 540, 989, { size: 52, color: '#0a3d17', shadow: false });
  // linha 3: aproveitamento
  const cx = 373, cy = 1168, R = 78, pct = s.pct == null ? 0 : s.pct;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.lineWidth = 22; ctx.strokeStyle = '#f2f7ef'; ctx.stroke();
  if (pct > 0) { ctx.lineCap = 'round'; ctx.strokeStyle = LIME2; ctx.beginPath(); ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * Math.min(pct, 100)) / 100); ctx.stroke(); ctx.lineCap = 'butt'; }
  ctx.beginPath(); ctx.arc(cx, cy, R - 11, 0, Math.PI * 2); ctx.fillStyle = '#0c5420'; ctx.fill();
  text(ctx, s.pct == null ? '—' : `${s.pct}%`, cx, cy + 2, { size: 56, maxW: 110 });
  laurel(ctx, 222, 1168, 150, -1); laurel(ctx, 922, 1168, 150, 1);
  text(ctx, 'DE', 505, 1136, { size: 34, align: 'left', maxW: 120 });
  text(ctx, 'APROVEITAMENTO', 505, 1176, { size: 40, align: 'left', maxW: 360 });
  // linha 4: maior sequência
  box(ctx, 74, 1259, 932, 95, 47);
  text(ctx, '🔥', 126, 1308, { size: 52, italic: false, maxW: 60, shadow: false });
  text(ctx, 'MAIOR SEQUÊNCIA DE VITÓRIAS', 176, 1308, { size: 40, align: 'left', maxW: 640 });
  limeBadge(ctx, 836, 1259, 170, 95, 30);
  text(ctx, s.best_streak, 921, 1309, { size: 76, color: '#0a3d17', shadow: false, maxW: 130 });
  pill(ctx, 540, 686, 608, 103, 'ESTATÍSTICAS', iBars);
}

function drawTrophies(ctx, trophies) {
  const items = trophies.length > 8 ? [...trophies.slice(0, 7), { more: trophies.length - 7 }] : trophies;
  const two = items.length > 4, rows = Math.max(1, two ? Math.ceil(items.length / 2) : items.length);
  const rh = Math.min(103, 302 / rows), top = 1452, first = 1504, bottom = first + rows * rh + 24;
  panel(ctx, 46, top, 988, bottom - top);
  if (!items.length) text(ctx, 'Ainda sem troféus', 540, first + rh / 2, { size: 46, maxW: 800 });
  items.forEach((t, i) => {
    const col = two ? i % 2 : 0, row = two ? Math.floor(i / 2) : i, cy = first + row * rh + rh / 2;
    const x0 = two ? 78 + col * 480 : 78, cw = two ? 456 : 930, bh = Math.min(75, rh * 0.74);
    if (t.more) { text(ctx, `+${t.more} troféus`, x0 + cw / 2, cy, { size: Math.min(40, rh * 0.45), maxW: cw - 40 }); return; }
    const es = Math.min(80, rh * 0.78), bw = two ? 100 : 155, bx = x0 + cw - bw - (two ? 6 : 0);
    text(ctx, t.emoji || '🏆', x0 + es * 0.6, cy + 2, { size: es, italic: false, maxW: es * 1.2, shadow: false });
    const nx = x0 + es * 1.3;
    text(ctx, two ? t.name : `${t.name}:`, nx, cy, { size: Math.min(46, rh * 0.46), align: 'left', maxW: bx - nx - 14 });
    limeBadge(ctx, bx, cy - bh / 2, bw, bh, 24);
    text(ctx, `x${t.n}`, bx + bw / 2, cy + 2, { size: Math.min(52, bh * 0.72), color: '#0a3d17', shadow: false, maxW: bw - 16 });
    if (!two && row < rows - 1) { ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(120, cy + rh / 2 - 1, 840, 2); }
  });
  pill(ctx, 540, 1453, 440, 100, 'TROFÉUS', (c, x, y, sz) => iTrophy(c, x, y, sz * 1.15, '#fff'));
  return bottom;
}

// mode: 'cut' | 'full' | 'logo'; cut = resultado de cutoutPhoto (modo 'cut').
export async function profileCard({ player: p, stats: s, trophies }, mode = 'logo', cut = null) {
  await Promise.all([document.fonts.load(`italic 800 40px Nunito`), document.fonts.load(`40px "Bowlby One"`)]).catch(() => {});
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const logo = await loadImg('/logo.png');
  background(ctx);

  if (mode === 'cut' && cut) {
    const { canvas: src, bbox: bb } = cut;
    let sc = Math.min(610 / (bb.h * 0.8), 1040 / bb.w, 4.5);
    sc = Math.max(sc, 600 / bb.h);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, 720); ctx.clip();
    ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 34; ctx.shadowOffsetY = 10;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 540 - (bb.x + bb.w / 2) * sc, 95 - bb.y * sc, src.width * sc, src.height * sc);
    ctx.restore();
    if (logo) logoSticker(ctx, logo, 740, 60, 300);
    ctx.font = `42px ${DISPLAY}`;
    wrap(ctx, p.name, 320).slice(0, 3).forEach((l, i) => text(ctx, l, 56, 120 + i * 58, { size: 48, family: DISPLAY, italic: false, align: 'left', maxW: 330 }));
  } else if (mode === 'full') {
    const im = await loadImg(p.photo_url);
    if (im) {
      const S = 470, x = 305, y = 70, k = Math.min(im.width, im.height);
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12;
      rr(ctx, x - 14, y - 14, S + 28, S + 28, 50); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
      ctx.save(); rr(ctx, x, y, S, S, 38); ctx.clip();
      ctx.drawImage(im, (im.width - k) / 2, (im.height - k) / 2, k, k, x, y, S, S); ctx.restore();
    }
    if (logo) logoSticker(ctx, logo, 815, 70, 220);
    text(ctx, p.name, 540, 600, { size: 50, family: DISPLAY, italic: false, color: DEEP, shadow: false, outline: 12, maxW: 940 });
  } else {
    if (logo) logoSticker(ctx, logo, 330, 60, 420);
    text(ctx, p.name, 540, 600, { size: 50, family: DISPLAY, italic: false, color: DEEP, shadow: false, outline: 12, maxW: 940 });
  }

  drawStats(ctx, s);
  const bottom = drawTrophies(ctx, trophies);
  if (bottom < 1850) {
    ctx.fillStyle = 'rgba(255,255,255,.88)'; rr(ctx, 230, 1862, 620, 38, 19); ctx.fill();
    text(ctx, `Vôlei Alamedas Jardins · Desenvolvido por ${AUTHOR}`, 540, 1882, { size: 22, italic: false, color: '#0a4a1c', shadow: false, maxW: 590 });
  }
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('Falha ao gerar a imagem.'))), 'image/png'));
}
