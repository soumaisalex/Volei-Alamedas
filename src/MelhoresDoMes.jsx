import { useCallback, useEffect, useState } from 'react';
import ShareCard from './ShareCard.jsx';
import { bestRankingCard, bestElectedCard, bestStatsCard } from './cards.js';

const nowAju = () => new Date(Date.now() - 3 * 3600e3);
const cap = (t) => t[0].toUpperCase() + t.slice(1);
const monthLabel = (ym) => cap(new Date(Number(ym.slice(0, 4)), Number(ym.slice(5)) - 1, 15).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }));
const dm = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const Face = ({ p }) => (p.photo_url ? <img className="avatar" src={p.photo_url} alt="" /> : <span className="avatar">{p.name[0]}</span>);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Operador/admin: melhores do mês ou do ano. Cada seção tem a lista em texto e o botão que gera o card 9:16 para compartilhar.
export default function MelhoresDoMes({ api }) {
  const hoje = nowAju();
  const curYear = String(hoje.getUTCFullYear());
  const curMonth = `${curYear}-${String(hoje.getUTCMonth() + 1).padStart(2, '0')}`;
  const [opened, setOpened] = useState(false);
  const [kind, setKind] = useState('mes');
  const [month, setMonth] = useState(curMonth);
  const [year, setYear] = useState(curYear);
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [card, setCard] = useState(null);

  const load = useCallback(() => {
    setErr('');
    const q = kind === 'ano' ? `period=ano&year=${year}` : `period=mes&month=${month}`;
    api(`/best?${q}`).then(setD).catch((e) => setErr(e.message));
  }, [api, kind, month, year]);
  useEffect(() => { if (opened) load(); }, [opened, load]);

  const months = [...new Set([curMonth, ...(d?.months || [])])].sort().reverse();
  const years = [...new Set([curYear, ...months.map((m) => m.slice(0, 4))])].sort().reverse();
  const isYear = kind === 'ano';
  const top = isYear ? 'Melhores do ano' : 'Melhores do mês';
  const label = isYear ? year : monthLabel(month);

  // Eleitos: no mês, uma linha por pessoa (datas com votos, do mais recente ao mais antigo), ordenadas por títulos; no ano, campeões com a quantidade de títulos.
  const elected = (c) => {
    const by = new Map();
    for (const e of c.entries) {
      const x = by.get(e.id) ?? { id: e.id, name: e.name, photo_url: e.photo_url, n: 0, votes: 0, dates: [] };
      x.n += 1; x.votes += e.votes; x.dates.push({ date: e.date, votes: e.votes }); by.set(e.id, x);
    }
    if (isYear) return [...by.values()].sort((a, b) => b.n - a.n || b.votes - a.votes || a.name.localeCompare(b.name))
      .map((x) => ({ ...x, right: `${x.n}x` }));
    return [...by.values()].map((x) => ({ ...x, dates: x.dates.sort((a, b) => b.date.localeCompare(a.date)) }))
      .sort((a, b) => b.n - a.n || b.votes - a.votes || b.dates[0].date.localeCompare(a.dates[0].date) || a.name.localeCompare(b.name))
      .map((x) => ({
        ...x, parts: x.dates.map((t) => `${dm(t.date)} (${plural(t.votes, 'voto', 'votos')})`),
        right: plural(x.n, 'título', 'títulos'), right2: plural(x.votes, 'voto', 'votos'),
      }));
  };

  const sections = d ? [
    {
      key: 'rank', icon: '🏆', title: 'Top 10 jogadores', count: plural(d.ranking.length, 'jogador', 'jogadores'), empty: !d.ranking.length,
      rows: d.ranking.map((p, i) => ({ key: p.id, lead: <span className="rank">{i + 1}</span>, p, text: p.name, strong: `${p.wins}V`, muted: `${p.matches - p.wins}D` })),
      make: () => bestRankingCard({ top, subtitle: label, players: d.ranking }),
    },
    ...d.categories.map((c) => {
      const items = elected(c);
      return {
        key: c.id, icon: c.emoji || '🏅', title: c.name, count: plural(items.length, isYear ? 'campeão' : 'eleito', isYear ? 'campeões' : 'eleitos'), empty: !items.length,
        rows: items.map((e, i) => ({ key: `${e.id}${i}`, p: e, text: isYear ? e.name : <>{e.name}<br /><small className="muted">{e.parts.join(', ')}</small></>, strong: isYear ? `${e.n}x` : e.right, muted: isYear ? null : e.right2 })),
        make: () => bestElectedCard({ top, emoji: c.emoji, name: c.name, subtitle: isYear ? `Campeões de ${year}` : `Eleitos de ${label}`, items }),
      };
    }),
    {
      key: 'stats', icon: '📊', title: 'Estatísticas', count: plural(d.stats.matches, 'partida', 'partidas'), empty: !d.stats.events,
      lines: [
        ['Presença média', String(d.stats.avgAttendance).replace('.', ',')], ['Partidas', d.stats.matches],
        ['Pontos totais', d.stats.points], ['Duração média', d.stats.avgMinutes == null ? '—' : `${d.stats.avgMinutes} min`],
      ],
      make: () => bestStatsCard({ top, subtitle: label, stats: d.stats }),
    },
  ] : [];

  return (
    <details className="card" onToggle={(e) => e.currentTarget.open && setOpened(true)}>
      <summary><span className="grow">Melhores do mês e do ano</span></summary>
      <div className="chips">
        <button className={`chip${!isYear ? ' on' : ''}`} aria-pressed={!isYear} onClick={() => setKind('mes')}>Mês</button>
        <button className={`chip${isYear ? ' on' : ''}`} aria-pressed={isYear} onClick={() => setKind('ano')}>Ano</button>
      </div>
      <span className="selwrap">
        {isYear
          ? <select value={year} onChange={(e) => setYear(e.target.value)} aria-label="Ano">{years.map((y) => <option key={y} value={y}>{y}</option>)}</select>
          : <select value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Mês">{months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}</select>}
      </span>
      {err && <p className="err" role="alert">{err}</p>}
      {!d && !err && opened && <p className="muted">Carregando…</p>}
      <div className="stack">
        {sections.map((s) => (
          <details key={s.key} className="card">
            <summary><span className="emoji">{s.icon}</span><span className="grow">{s.title}</span><small className="muted">{s.empty ? 'sem dados' : s.count}</small></summary>
            {s.empty && <p className="muted">Sem registros neste período.</p>}
            {s.rows && <div className="stack">{s.rows.map((r) => (
              <div key={r.key} className="row res">{r.lead}<Face p={r.p} /><span className="grow">{r.text}</span><strong>{r.strong}</strong>{r.muted && <span className="muted">{r.muted}</span>}</div>
            ))}</div>}
            {s.lines && !s.empty && <div className="stack">{s.lines.map(([k, v]) => <div key={k} className="row res"><span className="grow">{k}</span><strong>{v}</strong></div>)}</div>}
            {!s.empty && <button className="btn primary" onClick={() => setCard({ name: `${top} ${label} ${s.title}`, make: s.make })}>Compartilhar card</button>}
          </details>
        ))}
      </div>
      {card && <ShareCard card={card} onClose={() => setCard(null)} />}
    </details>
  );
}
