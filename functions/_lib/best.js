// "Melhores do mês/ano": ranking, campeões das enquetes e estatísticas de um período, no horário de Aracaju (UTC-3).

// Período pedido (?period=mes|ano, ?month=YYYY-MM, ?year=YYYY). Sem valor válido: o mês (ou ano) atual.
export function span(params, nowMs = Date.now()) {
  const now = new Date(nowMs - 3 * 3600e3);
  const at = (y, m) => new Date(Date.UTC(y, m, 1, 3)).toISOString(); // início do mês/ano em Aracaju, em UTC
  const date = (y, m) => new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  if (params.get('period') === 'ano') {
    const y = /^\d{4}$/.test(params.get('year') || '') ? Number(params.get('year')) : now.getUTCFullYear();
    return { kind: 'ano', key: String(y), from: at(y, 0), to: at(y + 1, 0), d1: date(y, 0), d2: date(y + 1, 0) };
  }
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(params.get('month') || '');
  const y = m ? Number(m[1]) : now.getUTCFullYear(), mo = m ? Number(m[2]) - 1 : now.getUTCMonth();
  return { kind: 'mes', key: `${y}-${String(mo + 1).padStart(2, '0')}`, from: at(y, mo), to: at(y, mo + 1), d1: date(y, mo), d2: date(y, mo + 1) };
}

export async function bestData(sql, s) {
  const [ranking, att, duration, categories, awards, months] = await Promise.all([
    sql`
      select * from (
        select p.id, p.name, p.photo_url, count(*)::int as matches,
               (count(*) filter (where m.winner_team_id = mp.team_id))::int as wins
        from match_players mp
        join matches m on m.id = mp.match_id and m.status = 'finished' and m.finished_at >= ${s.from}::timestamptz and m.finished_at < ${s.to}::timestamptz
        join players p on p.id = mp.player_id
        group by p.id
      ) r order by wins desc, wins::float / matches desc, matches desc, name limit 10`,
    sql`
      select count(*)::int as events, coalesce(avg(x.attendance), 0)::float8 as att,
             coalesce(sum(x.matches), 0)::int as matches, coalesce(sum(x.points), 0)::int as points
      from (
        select (select count(*)::int from checkins c where c.event_id = e.id) as attendance,
               (select count(*)::int from matches m where m.event_id = e.id and m.status = 'finished') as matches,
               (select coalesce(sum(m.score_a + m.score_b), 0)::int from matches m where m.event_id = e.id and m.status = 'finished') as points
        from events e where e.status = 'finished' and e.event_date >= ${s.d1}::date and e.event_date < ${s.d2}::date
      ) x`,
    sql`
      select avg(extract(epoch from (m.finished_at - m.started_at)) / 60)::float8 as minutes
      from matches m join events e on e.id = m.event_id
      where m.status = 'finished' and m.finished_at is not null and e.event_date >= ${s.d1}::date and e.event_date < ${s.d2}::date
        and m.finished_at - m.started_at between interval '1 minute' and interval '2 hours'`,
    sql`select id, name, emoji from poll_categories where hall_visible order by sort_order, name`,
    sql`
      select a.category_id, to_char(e.event_date, 'YYYY-MM-DD') as date, p.id, p.name, p.photo_url, a.votes_count as votes
      from awards a join events e on e.id = a.event_id join players p on p.id = a.player_id
      where e.event_date >= ${s.d1}::date and e.event_date < ${s.d2}::date
      order by e.event_date, p.name`,
    sql`select distinct to_char(finished_at at time zone 'America/Maceio', 'YYYY-MM') as ym
        from matches where status = 'finished' and finished_at is not null order by ym desc`,
  ]);
  return {
    kind: s.kind, key: s.key,
    months: months.map((r) => r.ym),
    ranking,
    categories: categories.map((c) => ({ ...c, entries: awards.filter((a) => a.category_id === c.id).map(({ category_id, ...a }) => a) })),
    stats: {
      events: att[0].events,
      avgAttendance: att[0].events ? Math.round(att[0].att * 10) / 10 : 0,
      matches: att[0].matches,
      points: att[0].points,
      avgMinutes: duration[0].minutes == null ? null : Math.round(duration[0].minutes),
    },
  };
}
