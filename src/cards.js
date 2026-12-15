import { AUTHOR } from './credits.js';
import { COURT, positions } from './lab.js';

// Cards compartilháveis em 9:16 (PNG 1080x1920: status do WhatsApp, stories e reels),
// desenhados no navegador com a identidade da logo. O conteúdo fica longe das bordas
// superior e inferior, que os aplicativos cobrem com a interface.
const W = 1080, H = 1920;
const C = { teal: '#0e7050', leaf: '#2fa84a', forest: '#2a6832', deep: '#14301c', muted: '#4c6b55', tint: '#d9f0de', soft: '#f1f7f2' };
const DISPLAY = '"Bowlby One", "Arial Black", sans-serif';
const BODY = 'Nunito, system-ui, sans-serif';
const day = (d, opts) => new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', opts);
const loadImg = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Texto que reduz a fonte para caber em maxW e, no limite, corta com reticências.
function txt(ctx, str, x, y, { size = 30, family = BODY, weight = '', color = '#000', align = 'center', maxW = 880, base = 'alphabetic' } = {}) {
  let s = size, text = String(str);
  const set = () => { ctx.font = `${weight} ${s}px ${family}`.trim(); };
  set();
  while (ctx.measureText(text).width > maxW && s > 22) { s -= 2; set(); }
  if (ctx.measureText(text).width > maxW) {
    while (text.length > 1 && ctx.measureText(`${text}…`).width > maxW) text = text.slice(0, -1);
    text += '…';
  }
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = base;
  ctx.fillText(text, x, y);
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

async function base(subtitle, { compact = false } = {}) {
  await Promise.all([
    document.fonts.load(`64px ${DISPLAY}`), document.fonts.load(`800 30px ${BODY}`), document.fonts.load(`400 30px ${BODY}`),
  ]).catch(() => {});
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, C.teal); g.addColorStop(1, C.deep);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 0.07; ctx.fillStyle = '#fff'; // círculos suaves, lembrando as pétalas da flor
  [[960, 240, 240], [70, 1560, 280], [1010, 1250, 150]].forEach(([x, y, r]) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); });
  ctx.globalAlpha = 1;

  const logo = await loadImg('/logo.png');
  if (compact) { // card com foto recortada: só a logo no canto; a pessoa ocupa o topo e passa sobre a borda da folha
    ctx.fillStyle = '#fff'; rr(ctx, 60, 100, 150, 175, 30); ctx.fill();
    if (logo) { const h = 155, w = (h * logo.width) / logo.height; ctx.drawImage(logo, 60 + (150 - w) / 2, 110, w, h); }
    ctx.fillStyle = '#fff'; rr(ctx, 60, 560, 960, 1100, 48); ctx.fill();
    return { canvas, ctx };
  }
  ctx.fillStyle = '#fff'; rr(ctx, 60, 170, 180, 210, 34); ctx.fill();
  if (logo) { const h = 186, w = (h * logo.width) / logo.height; ctx.drawImage(logo, 60 + (180 - w) / 2, 182, w, h); }
  txt(ctx, 'Vôlei Alamedas', 270, 250, { size: 50, family: DISPLAY, color: '#fff', align: 'left', maxW: 750 });
  txt(ctx, 'Jardins · desde 2025', 270, 302, { size: 34, weight: '800', color: C.tint, align: 'left', maxW: 750 });
  txt(ctx, subtitle, 270, 354, { size: 30, weight: '800', color: '#fff', align: 'left', maxW: 750 });

  ctx.fillStyle = '#fff'; rr(ctx, 60, 420, 960, 1280, 48); ctx.fill();
  return { canvas, ctx };
}

async function avatar(ctx, p, cx, cy, r, ring = 12, color = C.leaf) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
  const im = p.photo_url ? await loadImg(p.photo_url) : null;
  if (im) {
    const s = Math.min(im.width, im.height);
    ctx.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, cx - r, cy - r, 2 * r, 2 * r);
  } else {
    ctx.fillStyle = C.teal; ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    txt(ctx, p.name[0], cx, cy, { size: r, family: DISPLAY, color: '#fff', base: 'middle', maxW: r * 2 });
  }
  ctx.restore();
  ctx.lineWidth = ring; ctx.strokeStyle = color;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
}

function finish(canvas, ctx) {
  txt(ctx, 'Vôlei Alamedas Jardins', 540, 1790, { size: 30, weight: '800', color: C.tint });
  txt(ctx, `Desenvolvido por ${AUTHOR}`, 540, 1832, { size: 24, color: 'rgba(217, 240, 218, .75)' });
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('Falha ao gerar a imagem.'))), 'image/png'));
}

// Card do jogador. cut = resultado de cutoutPhoto (foto recortada em destaque); sem ele, avatar circular.
export async function profileCard({ player: p, stats: s, trophies }, cut = null) {
  const { canvas, ctx } = await base('Card do jogador', { compact: !!cut });
  let ty = 1010, trY = 1585, emY = 1655, emptyY = 1610;
  if (cut) {
    const { canvas: src, bbox: bb } = cut;
    let sc = Math.min(590 / (bb.h * 0.8), 900 / bb.w, 4.5);
    sc = Math.max(sc, 590 / bb.h);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, 700); ctx.clip();
    ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 540 - (bb.x + bb.w / 2) * sc, 110 - bb.y * sc, src.width * sc, src.height * sc);
    ctx.restore();
    ctx.fillStyle = C.deep; rr(ctx, 110, 650, 860, 140, 40); ctx.fill();
    txt(ctx, p.name, 540, 720, { size: 66, family: DISPLAY, color: '#fff', base: 'middle', maxW: 780 });
    ty = 840; trY = 1450; emY = 1525; emptyY = 1490;
  } else {
    await avatar(ctx, p, 540, 650, 180);
    txt(ctx, p.name, 540, 940, { size: 70, family: DISPLAY, color: C.deep });
  }
  const tiles = [
    ['Partidas', s.matches], ['Vitórias', s.wins], ['Derrotas', s.losses],
    ['Aproveitamento', s.pct == null ? '—' : `${s.pct}%`], ['Maior sequência', s.best_streak], ['Eventos', s.events],
  ];
  tiles.forEach(([label, v], i) => {
    const x = 100 + (i % 2) * 450, y = ty + Math.floor(i / 2) * 175;
    ctx.fillStyle = C.soft; rr(ctx, x, y, 430, 150, 30); ctx.fill();
    txt(ctx, v, x + 215, y + 84, { size: 62, family: DISPLAY, color: C.teal, maxW: 390 });
    txt(ctx, label, x + 215, y + 126, { size: 26, weight: '800', color: C.muted, maxW: 390 });
  });
  if (trophies.length) {
    txt(ctx, 'Troféus', 540, trY, { size: 28, weight: '800', color: C.muted });
    txt(ctx, trophies.slice(0, 5).map((t) => `${t.emoji || '🏆'} ${t.n}`).join('    '), 540, emY, { size: 54, weight: '800', color: C.deep });
  } else txt(ctx, 'Ainda sem troféus.', 540, emptyY, { size: 32, weight: '800', color: C.muted });
  return finish(canvas, ctx);
}

export async function trophyCard(p, t) {
  const { canvas, ctx } = await base('Troféu');
  ctx.fillStyle = C.tint; ctx.beginPath(); ctx.arc(540, 700, 190, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 12; ctx.strokeStyle = C.leaf; ctx.stroke();
  txt(ctx, t.emoji || '🏆', 540, 700, { size: 190, base: 'middle', maxW: 320 });
  txt(ctx, 'TROFÉU', 540, 1010, { size: 32, weight: '800', color: C.forest });
  ctx.font = `72px ${DISPLAY}`;
  const lines = wrap(ctx, t.name, 860).slice(0, 2);
  lines.forEach((l, i) => txt(ctx, l, 540, 1110 + i * 84, { size: 72, family: DISPLAY, color: C.deep }));
  if (t.description) {
    ctx.font = `400 30px ${BODY}`;
    wrap(ctx, t.description, 820).slice(0, 3).forEach((l, i) => txt(ctx, l, 540, 1110 + (lines.length - 1) * 84 + 66 + i * 40, { size: 30, color: C.muted, maxW: 820 }));
  }
  await avatar(ctx, p, 540, 1470, 84);
  txt(ctx, p.name, 540, 1615, { size: 50, family: DISPLAY, color: C.teal });
  const meta = [t.last_date && day(t.last_date, { day: '2-digit', month: 'long', year: 'numeric' }), t.last_votes && `${t.last_votes} ${t.last_votes === 1 ? 'voto' : 'votos'}`, t.n > 1 && `${t.n} vezes`].filter(Boolean);
  if (meta.length) txt(ctx, meta.join(' · '), 540, 1668, { size: 28, weight: '800', color: C.muted });
  return finish(canvas, ctx);
}

export async function eventCard(s) {
  const { canvas, ctx } = await base('Resumo do evento');
  const title = day(s.event_date, { weekday: 'long', day: '2-digit', month: 'long' });
  txt(ctx, title.charAt(0).toUpperCase() + title.slice(1), 540, 520, { size: 58, family: DISPLAY, color: C.deep });
  txt(ctx, `${s.players} ${s.players === 1 ? 'jogador' : 'jogadores'} · ${s.matches.length} ${s.matches.length === 1 ? 'partida' : 'partidas'}`, 540, 572, { size: 30, weight: '800', color: C.muted });
  let y = 620;
  if (s.champion) {
    ctx.fillStyle = C.tint; rr(ctx, 100, y, 880, 230, 34); ctx.fill();
    txt(ctx, 'Time campeão', 540, y + 54, { size: 28, weight: '800', color: C.forest });
    txt(ctx, `${s.champion.name}: ${s.champion.wins} ${s.champion.wins === 1 ? 'vitória' : 'vitórias'}`, 540, y + 130, { size: 56, family: DISPLAY, color: C.deep, maxW: 820 });
    txt(ctx, s.champion.players.join(', '), 540, y + 192, { size: 28, color: C.muted, maxW: 820 });
    y += 280;
  }
  if (s.matches.length) {
    txt(ctx, 'Partidas', 540, y + 20, { size: 28, weight: '800', color: C.muted });
    y += 50;
    const win = { size: 32, weight: '800', color: C.forest, maxW: 330 };
    const lose = { size: 32, color: C.muted, maxW: 330 };
    const shown = s.matches.slice(0, 7);
    shown.forEach((m, i) => {
      const yy = y + i * 56 + 30;
      txt(ctx, m.a, 100, yy, { ...(m.a_won ? win : lose), align: 'left' });
      txt(ctx, `${m.score_a} x ${m.score_b}`, 540, yy, { size: 34, family: DISPLAY, color: C.deep, maxW: 160 });
      txt(ctx, m.b, 980, yy, { ...(m.a_won ? lose : win), align: 'right' });
    });
    y += shown.length * 56 + 30;
    if (s.matches.length > 7) { txt(ctx, `e mais ${s.matches.length - 7}`, 540, y, { size: 26, color: C.muted }); y += 30; }
  }
  const aw = s.awards.slice(0, 4);
  if (aw.length) {
    txt(ctx, 'Premiações', 540, y + 30, { size: 28, weight: '800', color: C.muted });
    aw.forEach((a, i) => txt(ctx, `${a.emoji || '🏆'} ${a.category}: ${a.winners.join(', ')}`, 540, y + 80 + i * 46, { size: 30, weight: '800', color: C.deep }));
  }
  return finish(canvas, ctx);
}

// Resultados das enquetes de um evento: foto, nome e troféu de cada categoria no mesmo card.
// items: [{ emoji, title, winners: [{ label, photo_url }] }]
export async function pollsCard({ date, items }) {
  const { canvas, ctx } = await base('Resultados das enquetes');
  const title = day(date, { weekday: 'long', day: '2-digit', month: 'long' });
  txt(ctx, title.charAt(0).toUpperCase() + title.slice(1), 540, 520, { size: 58, family: DISPLAY, color: C.deep });

  const shown = items.slice(0, 10);
  const top = 575, rh = Math.min(150, Math.floor((1690 - top) / Math.max(1, shown.length)));
  const r = Math.min(44, Math.floor((rh - 24) / 2));
  for (let i = 0; i < shown.length; i++) {
    const it = shown[i];
    const y = top + i * rh, cy = y + rh / 2;
    ctx.fillStyle = i % 2 ? '#fff' : C.soft; rr(ctx, 90, y + 4, 900, rh - 8, 24); ctx.fill();
    const ws = it.winners.slice(0, 2); // empate: mostra até 2 fotos
    for (let k = 0; k < ws.length; k++) {
      await avatar(ctx, { name: ws[k].label, photo_url: ws[k].photo_url }, 125 + r + k * (2 * r + 10), cy, r, 6);
    }
    const tx = 125 + ws.length * (2 * r + 10) + 14, maxW = 895 - tx;
    txt(ctx, `${it.emoji || '🏆'} ${it.title}`, tx, cy - 8, { size: 24, weight: '800', color: C.muted, align: 'left', maxW });
    txt(ctx, ws.map((w) => w.label).join(' e ') + (it.winners.length > 2 ? ' e mais' : ''), tx, cy + 32, { size: 38, family: DISPLAY, color: C.deep, align: 'left', maxW });
    txt(ctx, '🏆', 958, cy, { size: 44, align: 'right', base: 'middle', maxW: 60 });
  }
  return finish(canvas, ctx);
}

// Hall da fama de uma categoria: todos os jogadores que já ganharam a premiação.
// winners: [{ name, photo_url, n, last_date }] (do mais recente ao mais antigo)
export async function hallCard({ emoji, name, winners }) {
  const { canvas, ctx } = await base('Hall da fama');
  txt(ctx, emoji || '🏆', 540, 520, { size: 84, base: 'middle', maxW: 120 });
  txt(ctx, name, 540, 625, { size: 62, family: DISPLAY, color: C.deep, maxW: 860 });
  const total = winners.reduce((s, w) => s + w.n, 0);
  txt(ctx, `${winners.length} ${winners.length === 1 ? 'campeão' : 'campeões'} · ${total} ${total === 1 ? 'troféu' : 'troféus'}`, 540, 678, { size: 30, weight: '800', color: C.muted });

  const cols = winners.length <= 6 ? 1 : winners.length <= 14 ? 2 : 3;
  const shown = winners.slice(0, { 1: 6, 2: 14, 3: 27 }[cols]);
  const rows = Math.ceil(shown.length / cols);
  const top = 720, rh = Math.min(150, Math.floor(930 / rows)), cw = 900 / cols;
  const r = Math.min(44, Math.floor((rh - 24) / 2));
  const fs = [0, 38, 30, 26][cols];
  for (let i = 0; i < shown.length; i++) {
    const w = shown[i];
    const x = 90 + (i % cols) * cw, y = top + Math.floor(i / cols) * rh, cy = y + rh / 2;
    ctx.fillStyle = (Math.floor(i / cols) + (i % cols)) % 2 ? '#fff' : C.soft; rr(ctx, x + 4, y + 4, cw - 8, rh - 8, 24); ctx.fill();
    await avatar(ctx, w, x + 18 + r, cy, r, 6);
    const tx = x + 18 + 2 * r + 14, maxW = x + cw - 14 - tx - (cols === 1 ? 60 : 0);
    const date = w.last_date && day(w.last_date, { day: '2-digit', month: '2-digit', year: '2-digit' });
    txt(ctx, w.name, tx, cy - 6, { size: fs, family: DISPLAY, color: C.deep, align: 'left', maxW });
    txt(ctx, [w.n > 1 && `${w.n}x`, date].filter(Boolean).join(' · '), tx, cy + fs * 0.9, { size: Math.max(22, fs - 12), weight: '800', color: C.muted, align: 'left', maxW });
    if (cols === 1) txt(ctx, '🏆', x + cw - 22, cy, { size: 44, align: 'right', base: 'middle', maxW: 60 });
  }
  if (winners.length > shown.length) txt(ctx, `e mais ${winners.length - shown.length}`, 540, 1678, { size: 26, weight: '800', color: C.muted });
  return finish(canvas, ctx);
}

// ───────── Melhores do mês/ano ─────────
// Lista de pessoas (1, 2 ou 3 colunas conforme a quantidade). `numbered` = ranking: 1 coluna, posição e resultado à direita.
// items: [{ name, photo_url, sub?, parts?, right?, right2? }]. `parts` = pedaços da linha pequena (ex.: datas), cortados com "+N" se não couberem.
async function listCard({ top, emoji, title, subtitle, items, numbered = false }) {
  const { canvas, ctx } = await base(top);
  txt(ctx, emoji || '🏆', 540, 520, { size: 84, base: 'middle', maxW: 120 });
  txt(ctx, title, 540, 625, { size: 62, family: DISPLAY, color: C.deep, maxW: 860 });
  txt(ctx, subtitle, 540, 678, { size: 30, weight: '800', color: C.muted, maxW: 860 });
  if (!items.length) {
    txt(ctx, 'Sem registros neste período.', 540, 1000, { size: 38, weight: '800', color: C.muted });
    return finish(canvas, ctx);
  }
  const cols = 1;
  const shown = items.slice(0, 10);
  const rows = shown.length;
  const topY = 720, rh = Math.min(150, Math.floor(930 / rows)), cw = 900 / cols;
  const r = Math.min(44, Math.floor((rh - 24) / 2));
  const fs = 38;
  for (let i = 0; i < shown.length; i++) {
    let it = shown[i];
    const x = 90 + (i % cols) * cw, y = topY + Math.floor(i / cols) * rh, cy = y + rh / 2;
    ctx.fillStyle = (Math.floor(i / cols) + (i % cols)) % 2 ? '#fff' : C.soft; rr(ctx, x + 4, y + 4, cw - 8, rh - 8, 24); ctx.fill();
    let ax = x + 18 + r;
    if (numbered) { txt(ctx, String(i + 1), x + 52, cy, { size: 36, family: DISPLAY, color: C.leaf, base: 'middle', maxW: 70 }); ax = x + 110 + r; }
    await avatar(ctx, it, ax, cy, r, 6);
    const tx = ax + r + 16, rightW = it.right2 ? 240 : it.right ? 190 : 0, maxW = x + cw - 18 - tx - rightW;
    const subSize = Math.max(22, fs - 12);
    if (it.parts) {
      ctx.font = `800 ${subSize}px ${BODY}`;
      let k = it.parts.length, line = it.parts.join(', ');
      while (k > 1 && ctx.measureText(line).width > maxW) { k--; line = `${it.parts.slice(0, k).join(', ')} +${it.parts.length - k}`; }
      it = { ...it, sub: line };
    }
    if (it.sub) {
      txt(ctx, it.name, tx, cy - 6, { size: fs, family: DISPLAY, color: C.deep, align: 'left', maxW });
      txt(ctx, it.sub, tx, cy + fs * 0.9, { size: Math.max(22, fs - 12), weight: '800', color: C.muted, align: 'left', maxW });
    } else {
      txt(ctx, it.name, tx, cy, { size: fs, family: DISPLAY, color: C.deep, align: 'left', base: 'middle', maxW });
    }
    if (it.right2) {
      txt(ctx, it.right, x + cw - 24, cy - 6, { size: fs, family: DISPLAY, color: C.deep, align: 'right', maxW: 230 });
      txt(ctx, it.right2, x + cw - 24, cy + fs * 0.9, { size: subSize, weight: '800', color: C.muted, align: 'right', maxW: 230 });
    } else if (it.right) txt(ctx, it.right, x + cw - 24, cy, { size: 36, weight: '800', color: C.deep, align: 'right', base: 'middle', maxW: 180 });
  }
  if (items.length > shown.length) txt(ctx, `e mais ${items.length - shown.length}`, 540, 1678, { size: 26, weight: '800', color: C.muted });
  return finish(canvas, ctx);
}

// top: "Melhores do mês" ou "Melhores do ano". players: [{ name, photo_url, wins, matches }]
export const bestRankingCard = ({ top, subtitle, players }) => listCard({
  top, emoji: '🏆', title: 'Top 10 jogadores', subtitle, numbered: true,
  items: players.map((p) => ({ name: p.name, photo_url: p.photo_url, right: `${p.wins}V ${p.matches - p.wins}D` })),
});

// Eleitos de uma categoria: no mês, uma linha por pessoa (datas com votos, total de votos e de títulos); no ano, os campeões com quantidade de títulos. items já prontos.
export const bestElectedCard = ({ top, emoji, name, subtitle, items }) => listCard({ top, emoji, title: name, subtitle, items });

// Estatísticas do período em quatro quadros.
export async function bestStatsCard({ top, subtitle, stats }) {
  const { canvas, ctx } = await base(top);
  txt(ctx, '📊', 540, 520, { size: 84, base: 'middle', maxW: 120 });
  txt(ctx, 'Estatísticas', 540, 625, { size: 62, family: DISPLAY, color: C.deep, maxW: 860 });
  txt(ctx, subtitle, 540, 678, { size: 30, weight: '800', color: C.muted, maxW: 860 });
  const tiles = [
    ['👥', String(stats.avgAttendance).replace('.', ','), 'Presença média'],
    ['🏐', String(stats.matches), 'Partidas'],
    ['🎯', String(stats.points), 'Pontos totais'],
    ['⏱️', stats.avgMinutes == null ? '—' : `${stats.avgMinutes} min`, 'Duração média'],
  ];
  tiles.forEach(([icon, value, label], i) => {
    const x = 90 + (i % 2) * 460, y = 740 + Math.floor(i / 2) * 460, cx = x + 220;
    ctx.fillStyle = C.soft; rr(ctx, x, y, 440, 430, 40); ctx.fill();
    txt(ctx, icon, cx, y + 105, { size: 92, base: 'middle', maxW: 120 });
    txt(ctx, value, cx, y + 265, { size: 108, family: DISPLAY, color: C.deep, maxW: 390 });
    txt(ctx, label, cx, y + 350, { size: 36, weight: '800', color: C.muted, maxW: 390 });
  });
  return finish(canvas, ctx);
}

// Quadra livre: a quadra montada (as duas linhas) e um resumo da comparação.
// a e b: vagas (jogador ou null); rows: [{ label, a, b }]
export async function labCard({ size, a, b, rows }) {
  const { canvas, ctx } = await base('Quadra livre');
  txt(ctx, 'Linha A x Linha B', 540, 505, { size: 54, family: DISPLAY, color: C.deep });

  const X0 = 315, Y0 = 540, S = 1.25, W = COURT.w * S, H = COURT.h * S;
  ctx.fillStyle = C.tint; ctx.fillRect(X0, Y0, W, H);
  ctx.fillStyle = 'rgba(47, 168, 74, .16)'; ctx.fillRect(X0, Y0, W, H / 2);
  ctx.fillStyle = 'rgba(224, 159, 0, .18)'; ctx.fillRect(X0, Y0 + H / 2, W, H / 2);
  ctx.strokeStyle = C.forest; ctx.lineWidth = 5; ctx.strokeRect(X0, Y0, W, H);
  for (const d of [-120, 120]) { ctx.beginPath(); ctx.moveTo(X0, Y0 + (COURT.h / 2 + d) * S); ctx.lineTo(X0 + W, Y0 + (COURT.h / 2 + d) * S); ctx.stroke(); }
  ctx.strokeStyle = C.deep; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(X0 - 22, Y0 + H / 2); ctx.lineTo(X0 + W + 22, Y0 + H / 2); ctx.stroke();
  txt(ctx, 'LINHA A', 540, Y0 + 36, { size: 24, weight: '800', color: C.forest });
  txt(ctx, 'LINHA B', 540, Y0 + H - 18, { size: 24, weight: '800', color: C.forest });

  const colors = { a: C.leaf, b: '#e09f00' };
  for (const [side, list] of [['a', a], ['b', b]]) {
    const pos = positions(size, side);
    for (let i = 0; i < pos.length; i++) {
      const cx = X0 + pos[i][0] * S, cy = Y0 + pos[i][1] * S, p = list[i];
      if (p) {
        await avatar(ctx, p, cx, cy, 46, 7, colors[side]);
        txt(ctx, p.name.split(' ')[0], cx, cy + 46 + 26, { size: 22, weight: '800', color: C.deep, maxW: 120 });
      } else {
        ctx.setLineDash([8, 7]); ctx.lineWidth = 4; ctx.strokeStyle = colors[side];
        ctx.beginPath(); ctx.arc(cx, cy, 42, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      }
    }
  }
  rows.slice(0, 3).forEach((r, i) => {
    const y = 1505 + i * 58;
    txt(ctx, r.a, 120, y, { size: 36, family: DISPLAY, color: C.leaf, align: 'left', maxW: 190 });
    txt(ctx, r.label, 540, y - 4, { size: 26, weight: '800', color: C.muted, maxW: 520 });
    txt(ctx, r.b, 960, y, { size: 36, family: DISPLAY, color: '#e09f00', align: 'right', maxW: 190 });
  });
  return finish(canvas, ctx);
}

// Abre o compartilhamento do celular (WhatsApp, Instagram...) ou baixa a imagem.
export async function shareBlob(blob, name) {
  const slug = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-').toLowerCase();
  const file = new File([blob], `volei-${slug}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], text: 'Vôlei Alamedas Jardins' }); return 'shared'; }
    catch (e) { if (e.name === 'AbortError') return 'cancelled'; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'downloaded';
}
