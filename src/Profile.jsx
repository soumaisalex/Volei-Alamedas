import { useCallback, useEffect, useState } from 'react';
import Admin from './Admin.jsx';
import ContentAdmin from './ContentAdmin.jsx';
import PasswordModal from './PasswordModal.jsx';
import QrAdmin from './QrAdmin.jsx';
import StatsAdmin from './StatsAdmin.jsx';
import DonationAdmin from './DonationAdmin.jsx';
import ShareCard from './ShareCard.jsx';
import Notificacoes from './Notificacoes.jsx';
import Avaliacao from './Avaliacao.jsx';
import MelhoresDoMes from './MelhoresDoMes.jsx';
import PushAdmin from './PushAdmin.jsx';
import { trophyCard } from './cards.js';
import { cutoutPhoto, profileCard } from './profileCard.js';
import { toJpeg } from './photo.js';

export default function Profile({ api, user, playerId, onBack, onSaved }) {
  const id = playerId || user?.id;
  const mine = !!user && id === user.id;
  const canEdit = mine || user?.role === 'admin';
  const [d, setD] = useState(null);
  const [name, setName] = useState('');
  const [editing, setEditing] = useState(false);
  const [pwdOpen, setPwdOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [card, setCard] = useState(null);
  const [prompt, setPrompt] = useState(null); // 'nophoto' | 'nocut'
  const [prep, setPrep] = useState(false);

  const load = useCallback(
    () => api(`/profile/${id}/stats`).then((r) => { setD(r); setName(r.player.name); }).catch((e) => setErr(e.message)),
    [api, id],
  );
  useEffect(() => { setD(null); load(); }, [load]);

  const saveName = async () => {
    setErr('');
    try { await api(`/profile/${id}/edit`, { body: { name } }); setEditing(false); await load(); onSaved?.(); }
    catch (e) { setErr(e.message); }
  };
  const pickPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true); setErr('');
    try {
      const res = await fetch(`/api/profile/${id}/photo`, { method: 'PUT', headers: { 'content-type': 'image/jpeg' }, body: await toJpeg(file) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Não foi possível enviar a foto.');
      await load(); onSaved?.();
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };

  if (!d) return <main className="screen">{err ? <p className="err" role="alert">{err}</p> : <p className="muted">Carregando…</p>}</main>;
  const { player: p, stats: s, trophies } = d;
  const openCard = (mode, cut) => { setPrompt(null); setCard({ name: p.name, make: () => profileCard(d, mode, cut) }); };
  const shareProfile = async () => {
    if (!p.photo_url) { setPrompt('nophoto'); return; }
    setPrep(true);
    const cut = await cutoutPhoto(p.photo_url);
    setPrep(false);
    if (cut) openCard('cut', cut); else setPrompt('nocut');
  };
  const pickFromPrompt = async (e) => { await pickPhoto(e); setPrompt(null); };
  const tiles = [
    ['Eventos', s.events], ['Partidas', s.matches], ['Vitórias', s.wins], ['Derrotas', s.losses],
    ['Aproveitamento', s.pct == null ? '—' : `${s.pct}%`], ['Maior sequência', s.best_streak],
  ];

  return (
    <main className="screen">
      {!mine && <button className="btn ghost small" onClick={onBack}>Voltar</button>}
      {err && <p className="err" role="alert">{err}</p>}
      <section className="card profile-head">
        {p.photo_url ? <img className="avatar xl" src={p.photo_url} alt="" /> : <span className="avatar xl">{p.name[0]}</span>}
        <h2>{p.name}</h2>
        {p.role !== 'player' && <span className="pill">{p.role === 'admin' ? 'Admin' : 'Operador'}</span>}
        <button className="btn primary" disabled={prep} onClick={shareProfile}>{prep ? 'Preparando o card…' : 'Compartilhar card'}</button>
        {canEdit && (
          <div className="stack fill">
            <label className="btn">
              {busy ? 'Enviando…' : 'Trocar foto'}
              <input className="sr" type="file" accept="image/*" onChange={pickPhoto} disabled={busy} />
            </label>
            {mine && <button className="btn ghost" onClick={() => setPwdOpen(true)}>Alterar minha senha</button>}
            {editing ? (
              <>
                <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Nome" />
                <button className="btn primary" disabled={name.trim().length < 2} onClick={saveName}>Salvar nome</button>
              </>
            ) : <button className="btn ghost" onClick={() => setEditing(true)}>Editar nome</button>}
          </div>
        )}
      </section>

      <section>
        <h3>Estatísticas</h3>
        <div className="tiles">
          {tiles.map(([label, v]) => <div key={label} className="card tile"><strong>{v}</strong><span className="muted">{label}</span></div>)}
        </div>
      </section>

      <section>
        <h3>Troféus</h3>
        {trophies.length ? (
          <div className="stack">
            {trophies.map((t) => (
              <div key={t.id} className="card row"><span className="emoji">{t.emoji}</span><span className="grow">{t.name}</span><button className="chip" onClick={() => setCard({ name: t.name, make: () => trophyCard(p, t) })}>Compartilhar</button><strong>x{t.n}</strong></div>
            ))}
          </div>
        ) : <p className="muted">Os troféus das enquetes aparecem aqui.</p>}
      </section>

      {mine && <Notificacoes api={api} user={user} />}
      {mine && user.role !== 'player' && <QrAdmin />}
      {mine && user.role !== 'player' && <Avaliacao api={api} user={user} />}
      {mine && user.role !== 'player' && <MelhoresDoMes api={api} />}
      {mine && user.role === 'admin' && <><Admin api={api} /><PushAdmin api={api} /><ContentAdmin api={api} /><DonationAdmin api={api} /><StatsAdmin api={api} /></>}
      {pwdOpen && <PasswordModal api={api} hasPassword={!!user?.has_password} onClose={() => setPwdOpen(false)} onDone={() => { setPwdOpen(false); onSaved?.(); }} />}
      {prompt && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label="Foto do card">
          <div className="sheet">
            <h3>{prompt === 'nophoto' ? 'Este perfil ainda não tem foto' : 'Não consegui recortar esta foto'}</h3>
            <p className="muted">
              {prompt === 'nophoto'
                ? `O card fica melhor com a foto recortada.${mine ? ' Adicione uma foto ou continue sem ela' : ' Você pode continuar sem foto'}: a logo do vôlei ocupa o centro.`
                : `O fundo está difícil de separar.${mine ? ' Troque por uma foto com a pessoa de frente e fundo mais liso, use' : ' Você pode usar'} a foto inteira ou continuar sem foto.`}
            </p>
            {mine && (
              <label className="btn primary">
                {busy ? 'Enviando…' : prompt === 'nophoto' ? 'Adicionar foto' : 'Trocar foto'}
                <input className="sr" type="file" accept="image/*" onChange={pickFromPrompt} disabled={busy} />
              </label>
            )}
            {prompt === 'nocut' && <button className="btn" onClick={() => openCard('full')}>Usar a foto inteira</button>}
            <button className="btn ghost" onClick={() => openCard('logo')}>Continuar sem foto</button>
            <button className="btn ghost" onClick={() => setPrompt(null)}>Cancelar</button>
          </div>
        </div>
      )}
      {card && <ShareCard card={card} onClose={() => setCard(null)} />}
    </main>
  );
}
