// À deux : serveur du planning (Cloudflare Workers + base D1, offre gratuite).
// Le mot de passe ne quitte jamais l'appareil : le navigateur en tire une clé (PBKDF2), le serveur n'en garde qu'une empreinte salée.
import '../ics.js';
const JOUR = 86400000, DUREE = 180 * JOUR;
// Ancienne base : sert une seule fois, pour reprendre les comptes et les événements. Valeurs publiques.
const ANCIEN = 'https://apvhvaudpfjanshwjwml.supabase.co', ANCIENNE_CLE = 'sb_publishable_9y5EBSzDDCZvZHSMuFI4Tg_Ug8K0g8X';
const LIMITE = Date.parse('2026-12-29T00:00:00Z'); // seuls les comptes qui existaient déjà sont repris

const TYPES = ['visite','train','avion','voiture','tt','reunion','autre','bureau','conge','rtt','repos','anniversaire','rendezvous','soiree','famille','echeance'];
const parmi = l => v => l.includes(v) ? v : null;
const texte = n => v => v == null ? '' : String(v).slice(0, n);
const date = v => { if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(v)) return null; const d = new Date(v + 'T00:00:00Z'); return !isNaN(d) && d.toISOString().slice(0, 10) === v ? v : null; };
const heure = v => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(v) ? (v.length === 5 ? v + ':00' : v) : null;
const COLS = {
  title: texte(120), who: parmi(['florian','kaoutar']), type: parmi(TYPES), start_date: date, end_date: date,
  from_place: texte(120), to_place: texte(120), status: v => parmi(['idee','decide','reserve'])(v) ?? texte(20)(v || 'idee'),
  comes: v => parmi(['florian','kaoutar','none'])(v) ?? 'none', notes: texte(4000),
  out_dep: heure, out_arr: heure, ret_dep: heure, ret_arr: heure, start_time: heure, end_time: heure,
  location: texte(200), recurrence: v => parmi(['none','weekly','yearly'])(v) ?? 'none', repeat_until: date,
  price: v => { const n = v == null || v === '' ? NaN : Math.round(Number(String(v).replace(',', '.')) * 100) / 100; return n >= 0 && n < 100000 ? String(n) : null; },
  booking: texte(300),
  skip_dates: v => [...new Set(String(v || '').split(',').filter(date))].sort().slice(-400).join(','),
  week_days: v => [...new Set(String(v || '').replace(/[^1-7]/g, ''))].sort().join(''),
  week_step: v => parmi(['1','2','3','4'])(String(v)) ?? '1',
};
// Colonnes ajoutées après coup : une ancienne version du site encore ouverte ne doit pas les vider.
const AJOUTS = ['price', 'booking', 'skip_dates', 'week_days', 'week_step'];
const NOMS = Object.keys(COLS);
const TABLES = [
  `create table if not exists comptes (id text primary key, email text not null unique, sel text not null, empreinte text not null, cree integer not null)`,
  `create table if not exists sessions (jeton text primary key, compte text not null, fin integer not null)`,
  `create table if not exists invitations (code text primary key, par text not null, fin integer not null)`,
  `create table if not exists essais (cle text primary key, n integer not null, fin integer not null)`,
  `create table if not exists etat (k text primary key, v text not null)`,
  `create table if not exists flux (code text primary key, compte text not null unique, cree integer not null)`,
  `create table if not exists evenements (id text primary key, ${NOMS.map(n => n + ' text').join(', ')}, created_by text, updated_at text not null, updated_by text)`,
];

const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const alea = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async t => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const pareil = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const rep = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...h } });
class Refus extends Error { constructor(m, s = 400) { super(m); this.s = s; } }
const temoin = (j, s) => `ad_session=${j}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${s}`;
const mail = v => { const e = String(v || '').trim().toLowerCase(); if (!/^[^\s@]{1,64}@[^\s@]+\.[^\s@]+$/.test(e) || e.length > 200) throw new Refus('Adresse e-mail invalide.'); return e; };
const cleOk = v => { if (!/^[0-9a-f]{64}$/.test(String(v))) throw new Refus('Demande invalide.'); return v; };

export function propre(o) {
  const r = {}; for (const n of NOMS) r[n] = COLS[n](o?.[n]);
  if (!r.title.trim()) throw new Refus('Indiquez un titre.');
  if (!r.who || !r.type || !r.start_date) throw new Refus('Événement incomplet.');
  if (r.end_date && r.end_date < r.start_date) throw new Refus('La date de fin est avant la date de début.');
  return r;
}
const ajout = (db, id, r, par, quand) => db.prepare(`insert or ignore into evenements (id, ${NOMS.join(', ')}, created_by, updated_at, updated_by) values (${Array(NOMS.length + 4).fill('?').join(', ')})`).bind(id, ...NOMS.map(n => r[n]), par, quand, par);
const monter = db => db.prepare(`insert into etat (k, v) values ('version', '1') on conflict(k) do update set v = cast(v as integer) + 1`);

let pret;
async function installer(db) {
  await db.batch(TABLES.map(t => db.prepare(t)));
  const la = new Set((await db.prepare('pragma table_info(evenements)').all()).results.map(c => c.name));
  const manque = [...AJOUTS, 'updated_by'].filter(n => !la.has(n)).map(n => ['evenements', n]);
  // Droits : vide ou « complet » = tout modifier, « lecture » = regarder seulement.
  for (const t of ['comptes', 'invitations']) if (!(await db.prepare(`pragma table_info(${t})`).all()).results.some(c => c.name === 'role')) manque.push([t, 'role']);
  for (const [t, n] of manque) {
    try { await db.prepare(`alter table ${t} add column ${n} text`).run(); }
    catch (e) { if (!/duplicate column/i.test(e.message)) throw e; } // deux démarrages en même temps
  }
}
const roleDe = r => r === 'lecture' ? 'lecture' : 'complet';
const preparer = db => pret ||= installer(db).catch(e => { pret = null; throw e; });

async function ouvrir(db, compte) {
  const j = alea(); await db.batch([
    db.prepare('delete from sessions where fin < ?').bind(Date.now()),
    db.prepare('insert into sessions values (?, ?, ?)').bind(await sha(j), compte.id, Date.now() + DUREE)]);
  return rep({ user: { id: compte.id, email: compte.email, role: roleDe(compte.role) } }, 200, { 'set-cookie': temoin(j, DUREE / 1000) });
}
const jetonDe = q => (q.headers.get('cookie') || '').match(/(?:^|;\s*)ad_session=([0-9a-f]{64})/)?.[1];
async function qui(db, q) {
  const j = jetonDe(q); if (!j) return null;
  const c = await db.prepare('select c.id, c.email, c.role from sessions s join comptes c on c.id = s.compte where s.jeton = ? and s.fin > ?').bind(await sha(j), Date.now()).first();
  return c && { ...c, role: roleDe(c.role) };
}
// Essais limités par quart d’heure : 8 par adresse e-mail, 30 par adresse internet.
async function essai(db, cle, max = 8) {
  const t = Date.now(), e = await db.prepare('select n, fin from essais where cle = ?').bind(cle).first();
  if (e && e.fin > t && e.n >= max) throw new Refus('Trop d’essais. Réessayez dans un quart d’heure.', 429);
  await db.prepare('insert into essais values (?1, 1, ?2) on conflict(cle) do update set n = case when fin > ?3 then n + 1 else 1 end, fin = case when fin > ?3 then fin else ?2 end').bind(cle, t + 900000, t).run();
}
const poser = async (db, id, email, cle, role) => { const sel = alea(16); await db.prepare('insert into comptes (id, email, sel, empreinte, cree, role) values (?, ?, ?, ?, ?, ?) on conflict(email) do update set sel = excluded.sel, empreinte = excluded.empreinte, role = excluded.role').bind(id, email, sel, await sha(sel + cle), Date.now(), roleDe(role)).run(); return db.prepare('select id, email, role from comptes where email = ?').bind(email).first(); };

async function reprise(db, jeton, cle, aller) {
  const h = { apikey: ANCIENNE_CLE, authorization: 'Bearer ' + jeton };
  const r = await aller(ANCIEN + '/auth/v1/user', { headers: h }); if (!r.ok) throw new Refus('Connexion refusée.', 401);
  const u = await r.json(); if (!u?.id || !u.email || !(Date.parse(u.created_at) < LIMITE)) throw new Refus('Connexion refusée.', 401);
  // Les événements d'abord : si la copie échoue, rien n'est marqué comme repris.
  if (!await db.prepare(`select 1 from etat where k = 'reprise'`).first()) {
    const e = await aller(ANCIEN + '/rest/v1/events?select=*&limit=1000', { headers: h }); if (!e.ok) throw new Refus('La reprise des événements a échoué. Réessayez.', 502);
    const l = await e.json(); if (!Array.isArray(l)) throw new Refus('La reprise des événements a échoué. Réessayez.', 502);
    await db.batch([...l.map(x => ajout(db, String(x.id), propre(x), x.created_by, x.updated_at || new Date().toISOString())), monter(db),
      db.prepare(`insert or ignore into etat values ('reprise', ?)`).bind(JSON.stringify({ le: new Date().toISOString(), n: l.length }))]);
  }
  const deja = await db.prepare('select id from comptes where email = ?').bind(mail(u.email)).first();
  if (deja) throw new Refus('Connexion refusée.', 401); // compte déjà repris : l'ancien mot de passe ne l'ouvre plus
  return ouvrir(db, await poser(db, u.id, mail(u.email), cle));
}

export async function repondre(q, env, aller = fetch) {
  const db = env.DB, u = new URL(q.url), p = u.pathname.replace(/\/+$/, ''), m = q.method;
  if (p === '' || p === '/') return Response.redirect('https://transport-dun-ten.vercel.app/', 302);
  try {
    await preparer(db);
    let c = {};
    if (m !== 'GET') {
      if (!(q.headers.get('content-type') || '').startsWith('application/json')) throw new Refus('Demande invalide.', 415);
      const t = await q.text(); if (t.length > 20000) throw new Refus('Trop long.', 413);
      try { c = JSON.parse(t || '{}') || {}; } catch { throw new Refus('Demande invalide.'); }
    }
    const route = m + ' ' + p;
    if (route === 'GET /api/etat') return rep({ ok: true });
    if (route === 'POST /api/entrer') {
      const e = mail(c.email); await essai(db, 'e:' + e);
      const k = await db.prepare('select * from comptes where email = ?').bind(e).first();
      if (!k || !pareil(k.empreinte, await sha(k.sel + cleOk(c.cle)))) throw new Refus('Adresse ou mot de passe incorrect.', 401);
      await db.prepare('delete from essais where cle = ?').bind('e:' + e).run(); return ouvrir(db, k);
    }
    if (route === 'POST /api/reprise') { await essai(db, 'r:' + (q.headers.get('cf-connecting-ip') || ''), 30); return await reprise(db, String(c.jeton || ''), cleOk(c.cle), aller); }
    if (route === 'POST /api/rejoindre') {
      await essai(db, 'i:' + (q.headers.get('cf-connecting-ip') || ''), 30);
      const e = mail(c.email), cle = cleOk(c.cle), code = await sha(String(c.code || ''));
      const lien = await db.prepare('select role from invitations where code = ? and fin > ?').bind(code, Date.now()).first();
      // Un lien de lecture ne doit jamais servir à prendre le compte de quelqu'un qui a tous les droits.
      if (lien?.role === 'lecture') { const la = await db.prepare('select role from comptes where email = ?').bind(e).first(); if (la && roleDe(la.role) !== 'lecture') throw new Refus('Cette adresse a déjà un compte. Utilisez une autre adresse.', 403); }
      const i = await db.prepare('delete from invitations where code = ? and fin > ? returning code').bind(code, Date.now()).first();
      if (!i) throw new Refus('Ce lien a déjà servi ou n’est plus valable.', 403);
      const k = await poser(db, crypto.randomUUID(), e, cle, lien.role);
      await db.prepare('delete from sessions where compte = ?').bind(k.id).run(); // nouveau mot de passe : les anciens appareils sont déconnectés
      return ouvrir(db, k);
    }
    const abo = p.match(/^\/api\/calendrier\/([0-9a-f]{48})\.ics$/)?.[1];
    if (abo && m === 'GET') {
      if (!await db.prepare('select 1 from flux where code = ?').bind(abo).first()) throw new Refus('Ce lien n’est plus valable.', 404);
      const l = (await db.prepare('select * from evenements order by start_date, id').all()).results;
      return new Response(globalThis.Ics.texte(l), { headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'no-store', 'content-disposition': 'inline; filename="a-deux.ics"', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex' } });
    }
    const moi = await qui(db, q); if (route === 'GET /api/moi') return rep({ user: moi });
    if (route === 'POST /api/sortir') { const j = jetonDe(q); if (j) await db.prepare('delete from sessions where jeton = ?').bind(await sha(j)).run(); return rep({ ok: true }, 200, { 'set-cookie': temoin('', 0) }); }
    if (!moi) throw new Refus('Reconnectez-vous.', 401);
    if (moi.role === 'lecture' && p !== '/api/flux' && (m !== 'GET' || p.startsWith('/api/comptes'))) throw new Refus('Votre accès permet de regarder le planning, pas de le modifier.', 403);
    if (route === 'GET /api/comptes') return rep({ comptes: (await db.prepare('select id, email, role from comptes order by cree').all()).results.map(c => ({ ...c, role: roleDe(c.role) })) });
    const autre = p.match(/^\/api\/comptes\/([\w-]{1,64})$/)?.[1];
    if (autre && (m === 'PUT' || m === 'DELETE')) {
      if (autre === moi.id) throw new Refus('Vous ne pouvez pas changer votre propre accès.', 403); // il reste toujours quelqu'un avec tous les droits
      const role = parmi(['lecture', 'complet'])(c.role); if (m === 'PUT' && !role) throw new Refus('Demande invalide.');
      const l = [db.prepare('delete from invitations where par = ?').bind(autre)];
      if (m === 'PUT') l.push(db.prepare('update comptes set role = ? where id = ?').bind(role, autre));
      else l.push(...['delete from sessions where compte = ?', 'delete from flux where compte = ?', 'delete from comptes where id = ?'].map(x => db.prepare(x).bind(autre)));
      await db.batch(l); return rep({ ok: true });
    }
    if (route === 'POST /api/invitation') { const code = alea(24), role = roleDe(c.role); await db.batch([db.prepare('delete from invitations where fin < ?').bind(Date.now()), db.prepare('insert into invitations (code, par, fin, role) values (?, ?, ?, ?)').bind(await sha(code), moi.id, Date.now() + 7 * JOUR, role)]); return rep({ code, role }); }
    if (p === '/api/flux') {
      if (m === 'POST') await db.prepare('insert or ignore into flux values (?, ?, ?)').bind(alea(24), moi.id, Date.now()).run();
      if (m === 'DELETE') await db.prepare('delete from flux where compte = ?').bind(moi.id).run();
      return rep({ code: (await db.prepare('select code from flux where compte = ?').bind(moi.id).first())?.code || null });
    }
    if (route === 'GET /api/version') return rep({ v: +((await db.prepare(`select v from etat where k = 'version'`).first())?.v || 0), role: moi.role });
    if (route === 'GET /api/evenements') { const [v, l] = await db.batch([db.prepare(`select v from etat where k = 'version'`), db.prepare('select * from evenements order by start_date, id')]); return rep({ v: +(v.results[0]?.v || 0), rows: l.results }); }
    if (route === 'POST /api/evenements') { const id = crypto.randomUUID(); await db.batch([ajout(db, id, propre(c), moi.id, new Date().toISOString()), monter(db)]); return rep({ id }); }
    const id = p.match(/^\/api\/evenements\/([\w-]{1,64})$/)?.[1];
    if (id && m === 'PUT') {
      const r = propre(c), noms = NOMS.filter(n => !AJOUTS.includes(n) || n in c), base = typeof c.base === 'string' ? c.base : null;
      // « base » : version que la personne avait sous les yeux. Si l'autre a enregistré entre-temps, on n'écrase rien en silence.
      const x = await db.prepare(`update evenements set ${noms.map(n => n + ' = ?').join(', ')}, updated_at = ?, updated_by = ? where id = ?` + (base ? ' and updated_at = ?' : '')).bind(...noms.map(n => r[n]), new Date().toISOString(), moi.id, id, ...(base ? [base] : [])).run();
      if (!x.meta.changes) {
        if (base && await db.prepare('select 1 from evenements where id = ?').bind(id).first()) throw new Refus('Cet événement vient d’être modifié sur un autre appareil.', 409);
        throw new Refus('Cet événement a été supprimé.', 404);
      }
      await monter(db).run(); return rep({ id });
    }
    if (id && m === 'DELETE') { await db.batch([db.prepare('delete from evenements where id = ?').bind(id), monter(db)]); return rep({ ok: true }); }
    throw new Refus('Introuvable', 404);
  } catch (e) { if (e instanceof Refus) return rep({ error: e.message }, e.s); console.error(e.message); return rep({ error: 'Service momentanément indisponible.' }, 500); }
}
export default { fetch: (q, env) => repondre(q, env) };
