-- 016_cura_trofeus.sql — concede os troféus de enquetes que fecharam com votos, mas sem troféu (fechamento interrompido)
with por_opcao as (
  select p.id as poll_id, p.category_id, p.event_id, o.player_id, o.team_id, count(v.id)::int as n
  from polls p
  join poll_options o on o.poll_id = p.id
  left join votes v on v.option_id = o.id
  where p.status = 'closed' and p.category_id is not null and not exists (select 1 from awards a where a.poll_id = p.id)
  group by p.id, o.id
), topo as (
  select poll_id, max(n) as m from por_opcao group by poll_id
)
insert into awards (poll_id, category_id, event_id, player_id, votes_count)
select distinct b.poll_id, b.category_id, b.event_id, coalesce(b.player_id, mp.player_id), b.n
from por_opcao b
join topo t on t.poll_id = b.poll_id and b.n = t.m and t.m > 0
left join match_players mp on b.team_id is not null and mp.team_id = b.team_id
where coalesce(b.player_id, mp.player_id) is not null
on conflict do nothing;
