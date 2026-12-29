/* Serveur Cloudflare vérifié contre une vraie base SQLite, y compris la mise à niveau d'une base existante. */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { repondre } from '../cloudflare/serveur.js';

export function fausseD1(sql = new DatabaseSync(':memory:')) {
  const pr = (q, a = []) => ({
    bind: (...x) => pr(q, x),
    all: async () => ({ results: sql.prepare(q).all(...a) }),
    first: async () => sql.prepare(q).get(...a) ?? null,
    run: async () => ({ meta: { changes: Number(sql.prepare(q).run(...a).changes) } }),
    now() { const s = sql.prepare(q); return /^\s*(select|pragma)/i.test(q) ? { results: s.all(...a) } : { meta: { changes: Number(s.run(...a).changes) } }; },
  });
  return { sql, prepare: q => pr(q), batch: async l => { sql.exec('begin'); try { const r = l.map(x => x.now()); sql.exec('commit'); return r; } catch (e) { sql.exec('rollback'); throw e; } } };
}

if (process.argv[1].endsWith('serveur.test.js')) {
  // Base telle qu'elle était avant : sans les nouvelles colonnes, avec un compte et un événement.
  const DB = fausseD1(), anciennes = 'title,who,type,start_date,end_date,from_place,to_place,status,comes,notes,out_dep,out_arr,ret_dep,ret_arr,start_time,end_time,location,recurrence,repeat_until'.split(',');
  DB.sql.exec(`create table evenements (id text primary key, ${anciennes.map(n => n + ' text').join(', ')}, created_by text, updated_at text not null);
    create table invitations (code text primary key, par text not null, fin integer not null);
    insert into evenements (id,title,who,type,start_date,status,comes,updated_at) values ('v1','Ancien','florian','visite','2027-01-09','decide','none','2026-12-29T10:00:00.000Z')`);
  const hex = b => Buffer.from(b).toString('hex'), sha = async t => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
  const inviter = async c => DB.sql.prepare('insert into invitations values (?,?,?)').run(await sha(c), 'x', Date.now() + 1e6);
  const appel = async (m, chemin, corps, cookie) => { const r = await repondre(new Request('https://x.test/api/' + chemin, { method: m, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, ...(m === 'GET' ? {} : { body: JSON.stringify(corps || {}) }) }), { DB }); const t = await r.text(); return { s: r.status, t, d: t[0] === '{' ? JSON.parse(t) : null, cookie: r.headers.get('set-cookie')?.split(';')[0] }; };
  const ok = (l, a, b) => { assert.deepEqual(a, b, l); console.log('ok ' + l); };

  await inviter('un'); const a = (await appel('POST', 'rejoindre', { code: 'un', email: 'a@x.fr', cle: 'a'.repeat(64) })).cookie;
  await inviter('deux'); const b = (await appel('POST', 'rejoindre', { code: 'deux', email: 'b@x.fr', cle: 'b'.repeat(64) })).cookie;
  let l = (await appel('GET', 'evenements', null, a)).d;
  ok('Base existante mise à niveau, événement conservé', [l.rows.length, l.rows[0].title, 'price' in l.rows[0]], [1, 'Ancien', true]);
  const ev = { title: 'TT', who: 'kaoutar', type: 'tt', start_date: '2027-01-04', recurrence: 'weekly', week_days: '51x1', week_step: '2', skip_dates: '2027-01-15,n,2027-02-31', price: '89,5', booking: 'ABC' };
  const id = (await appel('POST', 'evenements', ev, a)).d.id;
  const lire = async () => (await appel('GET', 'evenements', null, b)).d.rows.find(x => x.id === id); let x = await lire();
  ok('Nouveaux champs nettoyés', [x.week_days, x.week_step, x.skip_dates, x.price, x.booking], ['15', '2', '2027-01-15', '89.5', 'ABC']);
  ok('Date impossible refusée', (await appel('POST', 'evenements', { ...ev, start_date: '2027-02-31' }, a)).s, 400);
  const { price, booking, week_days, week_step, skip_dates, ...vieux } = ev;
  ok('Une ancienne version du site ne vide pas les nouveaux champs', [(await appel('PUT', 'evenements/' + id, { ...vieux, title: 'TT2' }, b)).s, (await lire()).price, (await lire()).title], [200, '89.5', 'TT2']);
  ok('Modification simultanée signalée', (await appel('PUT', 'evenements/' + id, { ...ev, base: x.updated_at }, a)).s, 409);
  x = await lire(); ok('Version à jour acceptée', (await appel('PUT', 'evenements/' + id, { ...ev, base: x.updated_at }, a)).s, 200);
  ok('Événement supprimé entre-temps', (await appel('PUT', 'evenements/zzz', { ...ev, base: 'x' }, a)).s, 404);
  ok('Abonnement : rien sans connexion', (await appel('POST', 'flux')).s, 401);
  const code = (await appel('POST', 'flux', {}, a)).d.code; ok('Abonnement : lien stable', (await appel('POST', 'flux', {}, a)).d.code, code);
  const cal = await appel('GET', 'calendrier/' + code + '.ics'); ok('Abonnement : agenda lisible', [cal.s, cal.t.startsWith('BEGIN:VCALENDAR'), cal.t.includes('INTERVAL=2;WKST=MO;BYDAY=MO,FR')], [200, true, true]);
  await appel('DELETE', 'flux', {}, a); ok('Abonnement coupé', (await appel('GET', 'calendrier/' + code + '.ics')).s, 404);
  await inviter('trois'); await appel('POST', 'rejoindre', { code: 'trois', email: 'a@x.fr', cle: 'c'.repeat(64) });
  ok('Nouveau mot de passe : ancien appareil déconnecté', (await appel('GET', 'evenements', null, a)).s, 401);
  console.log('Tests serveur passés');
}
