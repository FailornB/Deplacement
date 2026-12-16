/* ==========================================================================
   Trajets — planning partagé
   --------------------------------------------------------------------------
   Modèle : un événement de déplacement est un intervalle dans le temps, pas un
   paquet de journées entières. On en déduit, pour chaque instant, où se trouve
   chaque personne — donc une journée peut être coupée en plusieurs morceaux
   (ex. « Soissons jusqu'à 16 h, en route, Genève dès 19 h 30 »).
   ========================================================================== */

/* ===================== Constantes ===================== */

/* `c` pointe vers une variable CSS : la teinte s'adapte au thème clair/sombre
   tout en restant lisible comme texte (voir --p-* dans styles.css). */
const PEOPLE = {
  florian: { n: 'Florian', city: 'Genève',   c: 'var(--p-florian)' },
  kaoutar: { n: 'Kaoutar', city: 'Soissons', c: 'var(--p-kaoutar)' },
};

const TYPES = {
  visite:  { label: 'Séjour ensemble',     icon: 'heart',   move: true  },
  train:   { label: 'Train',               icon: 'train',   move: true  },
  avion:   { label: 'Avion',               icon: 'plane',   move: true  },
  voiture: { label: 'Voiture',             icon: 'car',     move: true  },
  tt:      { label: 'Télétravail',         icon: 'monitor', move: false },
  reunion: { label: 'Réunion importante',  icon: 'alert',   move: false },
  autre:   { label: 'Autre',               icon: 'pin',     move: false },
};

const STATUS = { idee: 'Idée', decide: 'Décidé', reserve: 'Réservé' };

/* Jours fériés — fixes, puis mobiles (Pâques & co). */
const HOL_FIXED = {
  '01-01': "Jour de l'An", '05-01': 'Fête du travail', '05-08': 'Victoire 1945',
  '07-14': 'Fête nationale', '08-15': 'Assomption', '11-01': 'Toussaint',
  '11-11': 'Armistice', '12-25': 'Noël',
};
const HOL_MOBILE = {
  '2026-04-06': 'Lundi de Pâques', '2026-05-14': 'Ascension', '2026-05-25': 'Lundi de Pentecôte',
  '2027-03-29': 'Lundi de Pâques', '2027-05-06': 'Ascension', '2027-05-17': 'Lundi de Pentecôte',
  '2028-04-17': 'Lundi de Pâques', '2028-05-25': 'Ascension', '2028-06-05': 'Lundi de Pentecôte',
};
const holiday = key => HOL_MOBILE[key] || HOL_FIXED[key.slice(5)] || '';

/* Icônes (Feather / Lucide, tracé 24×24). */
const ICON = {
  home: '<path d="M3 9.5 12 2l9 7.5V20a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 13 15 13 15 22"/>',
  cal: '<rect x="3" y="4.5" width="18" height="17" rx="2.5"/><path d="M16 2.5v4M8 2.5v4M3 10h18"/>',
  tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L2.5 12.5V2.5h10l8.1 8.1a2 2 0 0 1 0 2.8z"/><path d="M7 7h.01"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l8.9 8.9 8.8-8.9a5.5 5.5 0 0 0 0-7.8z"/>',
  train: '<rect x="4.5" y="2.5" width="15" height="13.5" rx="3.5"/><path d="M4.5 10h15M8.5 19.5 6 22M15.5 19.5 18 22M8.5 12.8h.01M15.5 12.8h.01"/>',
  plane: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
  car: '<path d="M5 17.5H3.5v-5l2-5.5h13l2 5.5v5H19"/><path d="M3.5 12.5h17"/><circle cx="7.5" cy="17.5" r="2"/><circle cx="16.5" cy="17.5" r="2"/>',
  monitor: '<rect x="2.5" y="3.5" width="19" height="13" rx="2"/><path d="M8.5 21h7M12 16.5V21"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4.5M12 17.2h.01"/>',
  pin: '<path d="M19 21.5 12 16.5 5 21.5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
  mapPin: '<path d="M20.5 10.5c0 6.5-8.5 11.5-8.5 11.5S3.5 17 3.5 10.5a8.5 8.5 0 0 1 17 0z"/><circle cx="12" cy="10.5" r="2.8"/>',
  clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12.5 15.5 14.5"/>',
  moon: '<path d="M20.5 15.5A9 9 0 0 1 8.5 3.5a9 9 0 1 0 12 12z"/>',
  left: '<polyline points="14.5 18.5 8 12 14.5 5.5"/>',
  right: '<polyline points="9.5 5.5 16 12 9.5 18.5"/>',
  plus: '<path d="M12 5.5v13M5.5 12h13"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  arrow: '<path d="M4.5 12h15"/><polyline points="13.5 6 19.5 12 13.5 18"/>',
  down: '<path d="M21 15.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3.5"/><polyline points="7.5 10.5 12 15 16.5 10.5"/><path d="M12 15V3"/>',
  refresh: '<polyline points="20.5 4 20.5 9.5 15 9.5"/><path d="M19.9 14.5a8.5 8.5 0 1 1-1.7-8.6l2.3 3.6"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 16.5 20.5 12 16 7.5"/><path d="M20.5 12H9"/>',
  ext: '<path d="M18 13.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5.5"/><polyline points="15 3 21 3 21 9"/><path d="M10 14 21 3"/>',
  phone: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
};
const icon = (name, size = 18, cls = '') =>
  `<svg class="i ${cls}" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${ICON[name] || ICON.pin}</svg>`;

const MOVE = Object.keys(TYPES).filter(k => TYPES[k].move);
const TRANSIT = null; // « en route » : absence de lieu

/* ===================== Utilitaires ===================== */

const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2, '0');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

/* Dates : clé « YYYY-MM-DD », comparable comme une chaîne. */
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayKey = () => iso(new Date());
const shiftDay = (key, n) => { const d = new Date(`${key}T12:00`); d.setDate(d.getDate() + n); return iso(d); };
const dayDiff = (a, b) => Math.round((new Date(`${b}T12:00`) - new Date(`${a}T12:00`)) / 864e5);
const fmtDate = (key, o = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  new Date(`${key}T12:00`).toLocaleDateString('fr-FR', o);

/* Heures : « HH:MM », comparables comme des chaînes ('24:00' > '23:59'). */
const hm = t => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(t ?? '').trim());
  return m ? `${pad(+m[1])}:${m[2]}` : '';
};
const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const stamp = (date, time) => `${date}T${time}`;
const stampMs = s => { const [d, t] = s.split('T'); return new Date(`${d}T00:00`).getTime() + mins(t) * 6e4; };

const fmtTime = t => {
  if (!t) return '';
  if (t === '24:00' || t === '00:00') return 'minuit';
  const [h, m] = t.split(':');
  return m === '00' ? `${+h} h` : `${+h} h ${m}`;
};
const fmtDur = total => {
  const h = Math.floor(total / 60), m = total % 60;
  if (h < 1) return `${m} min`;
  if (h < 24) return m ? `${h} h ${pad(m)}` : `${h} h`;
  const d = Math.floor(h / 24), r = h % 24;
  return r ? `${d} j ${r} h` : `${d} j`;
};

const norm = s => String(s ?? '').trim().toLowerCase();
const samePlace = (a, b) => a != null && b != null && norm(a) !== '' && norm(a) === norm(b);
const otherKey = p => Object.keys(PEOPLE).find(k => k !== p);

/* ===================== État ===================== */

const cfg = window.CFG || {};
const ready = Boolean(cfg.SUPABASE_URL) && !String(cfg.SUPABASE_URL).includes('VOTRE');
const sb = ready ? supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;

let user = null;
let EV = [];
let online = true;
let subscribed = false;
let tab = 'home';
let cursor = new Date();
let filter = 'all';
let selDay = null;

try { EV = JSON.parse(localStorage.getItem('ev_cache')) || []; } catch { EV = []; }

const visible = () => EV.filter(e => filter === 'all' || e.who === filter || e.comes === filter);
const onDay = (e, key) => e.start_date <= key && key <= (e.end_date || e.start_date);
const colorOf = who => PEOPLE[who]?.c || 'var(--faint)';

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3200);
}

/* ===================== Modèle temporel ===================== */

/* Instants d'arrivée / départ d'un événement, en tenant compte des trajets de
   nuit (heure d'arrivée < heure de départ ⇒ on arrive le lendemain). */
function legs(e) {
  const outDep = hm(e.out_dep), outArr = hm(e.out_arr);
  const retDep = hm(e.ret_dep), retArr = hm(e.ret_arr);

  const out = {
    dep: outDep ? stamp(e.start_date, outDep) : null,
    arr: stamp(
      outDep && outArr && outArr < outDep ? shiftDay(e.start_date, 1) : e.start_date,
      outArr || outDep || '00:00',
    ),
  };
  if (!e.end_date) return { out, ret: null };

  const ret = {
    dep: stamp(e.end_date, retDep || retArr || '24:00'),
    arr: stamp(
      retDep && retArr && retArr < retDep ? shiftDay(e.end_date, 1) : e.end_date,
      retArr || retDep || '24:00',
    ),
  };
  return { out, ret };
}

/* Liste triée des changements de lieu d'une personne.
   Mis en cache : recalculé seulement quand EV change. */
let cacheVersion = 0;
const boundaryCache = new Map();

function boundaries(person) {
  const key = `${person}#${cacheVersion}`;
  if (boundaryCache.has(key)) return boundaryCache.get(key);

  const home = PEOPLE[person].city;
  const list = [];

  for (const e of EV) {
    if (e.who !== person || !TYPES[e.type]?.move) continue;
    const dest = (e.to_place || '').trim() || PEOPLE[otherKey(person)].city;
    const base = (e.from_place || '').trim() || home;
    const { out, ret } = legs(e);

    if (out.dep && out.dep < out.arr) list.push({ at: out.dep, place: TRANSIT });
    list.push({ at: out.arr, place: dest });

    if (ret) {
      if (ret.dep < ret.arr) list.push({ at: ret.dep, place: TRANSIT });
      list.push({ at: ret.arr, place: base });
    }
  }

  list.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  boundaryCache.set(key, list);
  return list;
}

/* Découpe d'une journée en segments { from, to, place }. place === TRANSIT = en route. */
function dayPlan(person, day) {
  const bs = boundaries(person);
  const dawn = stamp(day, '00:00'), dusk = stamp(day, '24:00');

  let opening = PEOPLE[person].city;
  for (const b of bs) { if (b.at <= dawn) opening = b.place; else break; }

  const segs = [{ from: '00:00', place: opening }];
  for (const b of bs) {
    if (b.at <= dawn) continue;
    if (b.at >= dusk) break;
    const t = b.at.slice(11);
    const last = segs[segs.length - 1];
    if (last.place === b.place || samePlace(last.place, b.place)) continue;
    if (last.from === t) last.place = b.place;
    else segs.push({ from: t, place: b.place });
  }
  segs.forEach((s, i) => { s.to = segs[i + 1] ? segs[i + 1].from : '24:00'; });
  return segs.filter(s => s.from !== s.to);
}

const segAt = (plan, t) => plan.find(s => s.from <= t && t < s.to) || plan[plan.length - 1];
const isHome = (person, place) => samePlace(place, PEOPLE[person].city);
const awayAll = (person, day) => dayPlan(person, day).some(s => !isHome(person, s.place));

/* Phrase « où est la personne » pour une journée. */
function planLabel(person, day) {
  const plan = dayPlan(person, day);
  if (plan.length === 1) return plan[0].place === TRANSIT ? 'En route' : plan[0].place;
  return cap(plan.map((s, i) => {
    const name = s.place === TRANSIT ? 'en route' : s.place;
    if (i === 0) return `${name} jusqu'à ${fmtTime(s.to)}`;
    if (i === plan.length - 1) return `${name} dès ${fmtTime(s.from)}`;
    return `${name} de ${fmtTime(s.from)} à ${fmtTime(s.to)}`;
  }).join(', '));
}

/* Plages de la journée où tout le monde est au même endroit. */
function togetherRanges(day) {
  const keys = Object.keys(PEOPLE);
  if (keys.length < 2) return [];
  const plans = keys.map(p => dayPlan(p, day));
  const cuts = [...new Set(plans.flat().map(s => s.from))].sort((a, b) => mins(a) - mins(b));
  cuts.push('24:00');

  const out = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const from = cuts[i], to = cuts[i + 1];
    if (from === to) continue;
    const places = plans.map(pl => segAt(pl, from).place);
    if (!places.every(p => samePlace(p, places[0]))) continue;
    const prev = out[out.length - 1];
    if (prev && prev.to === from && samePlace(prev.place, places[0])) prev.to = to;
    else out.push({ from, to, place: places[0] });
  }
  return out;
}
const togetherMinutes = day =>
  togetherRanges(day).reduce((n, r) => n + (mins(r.to) - mins(r.from)), 0);

/* ===================== Données ===================== */

async function load() {
  const { data, error } = await sb.from('events').select('*').order('start_date');
  online = !error;
  if (!error) {
    EV = data;
    cacheVersion++;
    boundaryCache.clear();
    localStorage.setItem('ev_cache', JSON.stringify(EV));
  }
  render();
}

function listen() {
  if (subscribed) return;
  subscribed = true;
  sb.channel('ev')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, load)
    .subscribe();
}

async function init() {
  if (!ready) return render();
  const { data } = await sb.auth.getSession();
  user = data.session?.user || null;
  sb.auth.onAuthStateChange((_, session) => {
    const u = session?.user || null;
    if ((u?.id || '') === (user?.id || '')) return;
    user = u;
    if (u) { load(); listen(); }
    render();
  });
  if (user) { load(); listen(); }
  render();
}

/* ===================== Vues ===================== */

function render() {
  const app = $('app');

  if (!ready) {
    app.innerHTML = `<div class="card login"><h1>Configuration manquante</h1>
      <p class="sub">Ouvre <b>config.js</b> et colle l'URL et la clé anon de ton projet Supabase.</p></div>`;
    return;
  }
  if (!user) {
    app.innerHTML = `<form class="card login" id="login">
      <h1>Trajets</h1><p class="sub">Connecte-toi pour voir le planning.</p>
      <div class="field"><label for="l-mail">Email</label>
        <input id="l-mail" name="email" type="email" required autocomplete="email"></div>
      <div class="field"><label for="l-pass">Mot de passe</label>
        <input id="l-pass" name="password" type="password" required autocomplete="current-password"></div>
      <div class="field"><button class="btn primary w">Se connecter</button></div></form>`;
    $('login').onsubmit = async ev => {
      ev.preventDefault();
      const f = ev.target;
      const { error } = await sb.auth.signInWithPassword({
        email: f.email.value.trim(), password: f.password.value,
      });
      if (error) toast('Connexion refusée : ' + error.message);
    };
    return;
  }

  const views = { home: viewHome, cal: viewCal, prix: viewPrix, me: viewMe };
  const tabs = [['home', 'Accueil', 'home'], ['cal', 'Calendrier', 'cal'],
                ['prix', 'Prix', 'tag'], ['me', 'Réglages', 'user']];

  app.innerHTML = views[tab]()
    + `<button class="fab" data-act="new" aria-label="Ajouter un événement">${icon('plus', 22)}</button>`
    + `<nav class="tabs">${tabs.map(([k, label, ic]) =>
        `<button class="${tab === k ? 'on' : ''}" data-act="tab" data-arg="${k}"
          ${tab === k ? 'aria-current="page"' : ''}>${icon(ic, 20)}${label}</button>`).join('')}</nav>`;
}

/* ---------- Ligne d'événement ---------- */

function evWhen(e) {
  const outDep = hm(e.out_dep), outArr = hm(e.out_arr);
  const start = fmtDate(e.start_date) + (outDep ? ` ${fmtTime(outDep)}` : '');
  const sameDay = !e.end_date || e.end_date === e.start_date;
  if (sameDay) return outArr && outArr !== outDep ? `${start} → ${fmtTime(outArr)}` : start;
  const retDep = hm(e.ret_dep);
  return `${start} → ${fmtDate(e.end_date)}${retDep ? ` ${fmtTime(retDep)}` : ''}`;
}

function evRow(e) {
  const type = TYPES[e.type] || TYPES.autre;
  const warn = e.type === 'reunion' && (!e.comes || e.comes === 'none');
  const bits = [PEOPLE[e.who]?.n];
  if (e.from_place || e.to_place) bits.push(`${e.from_place || '—'} → ${e.to_place || '—'}`);
  if (e.comes && e.comes !== 'none') bits.push(`${PEOPLE[e.comes]?.n} vient`);

  return `<button class="ev ${warn ? 'warn' : ''}" style="--c:${colorOf(e.who)}"
      data-act="open" data-arg="${esc(e.id)}">
    <span class="ic">${icon(type.icon, 17)}</span>
    <span class="body">
      <span class="t">${esc(e.title)}</span>
      <span class="mu" style="display:block">${esc(evWhen(e))}</span>
      <span class="mu" style="display:block">${esc(bits.filter(Boolean).join(' · '))}</span>
    </span>
    <span class="badge">${warn ? 'À organiser' : STATUS[e.status] || ''}</span>
  </button>`;
}

/* ---------- Accueil ---------- */

function viewHome() {
  const key = todayKey();
  const sorted = EV.slice().sort((a, b) => a.start_date.localeCompare(b.start_date));
  const upcoming = sorted.filter(e => (e.end_date || e.start_date) >= key);
  const next = upcoming.find(e => e.type === 'visite')
            || upcoming.find(e => ['train', 'avion', 'voiture'].includes(e.type));
  const todo = upcoming.filter(e => e.type === 'reunion' && (!e.comes || e.comes === 'none'));
  const hour = new Date().getHours();

  const cards = Object.entries(PEOPLE).map(([k, p]) => {
    const todays = EV.filter(e => e.who === k && onDay(e, key));
    return `<div class="card who" style="--c:${p.c}">
      <span class="av">${p.n[0]}</span>
      <span class="nm">${p.n}</span>
      <span class="at">${icon('mapPin', 14)}${esc(planLabel(k, key))}</span>
      ${todays.map(e => `<span class="tag">${icon((TYPES[e.type] || TYPES.autre).icon, 14)}${esc(e.title)}</span>`).join('')}
    </div>`;
  }).join('');

  return `<h1>${hour < 18 ? 'Bonjour' : 'Bonsoir'}</h1>
    <p class="sub">${cap(fmtDate(key, { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
    <div class="grid2" style="margin-top:18px">${cards}</div>
    <div style="margin-top:10px">${nextCard(next, key)}</div>
    ${todo.length ? `<h2>Réunions sans « qui vient »</h2>${todo.map(evRow).join('')}` : ''}
    <h2>Prochainement</h2>
    ${upcoming.slice(0, 6).map(evRow).join('') || '<div class="card empty">Aucun événement à venir.</div>'}`;
}

function nextCard(e, key) {
  if (!e) {
    return `<div class="card"><p class="lbl mu">Rien de prévu</p>
      <p class="sub" style="margin-top:6px">Touche + pour planifier le prochain séjour.</p></div>`;
  }
  const days = Math.max(0, dayDiff(key, e.start_date));
  const { out, ret } = legs(e);
  const timed = hm(e.out_dep) || hm(e.out_arr) || hm(e.ret_dep) || hm(e.ret_arr);
  const meta = [];

  /* L'heure n'est affichée que si elle a vraiment été saisie. */
  const when = (at, shown) => esc(fmtDate(at.slice(0, 10)) + (shown ? ` ${fmtTime(at.slice(11))}` : ''));
  meta.push(`<span>${icon('clock', 14)}${when(out.arr, !!hm(e.out_arr) || !!hm(e.out_dep))}`
    + `${e.end_date ? ` → ${when(ret.dep, !!hm(e.ret_dep) || !!hm(e.ret_arr))}` : ''}</span>`);

  if (ret) {
    const nights = dayDiff(out.arr.slice(0, 10), ret.dep.slice(0, 10));
    const span = fmtDur(Math.round((stampMs(ret.dep) - stampMs(out.arr)) / 6e4));
    meta.push(`<span>${icon('moon', 14)}${nights} nuit${nights > 1 ? 's' : ''}`
      + `${timed ? ` · ${span} sur place` : ''}</span>`);
  }
  if (e.to_place) meta.push(`<span>${icon('mapPin', 14)}${esc(e.to_place)}</span>`);

  return `<div class="card next">
    <p class="lbl">Prochain déplacement</p>
    <p class="big num">${days === 0 ? "Aujourd'hui" : 'J-' + days}</p>
    <p class="ttl">${esc(e.title)}</p>
    <p class="meta">${meta.join('')}</p>
  </div>`;
}

/* ---------- Calendrier ---------- */

function viewCal() {
  const year = cursor.getFullYear(), month = cursor.getMonth();
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const events = visible();
  const key0 = todayKey();

  let grid = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(d => `<div class="dh">${d}</div>`).join('');

  for (let i = 0; i < 42; i++) {
    const d = new Date(year, month, 1 - offset + i);
    const key = iso(d);
    const duo = togetherRanges(key);
    const fullDuo = duo.length === 1 && duo[0].from === '00:00' && duo[0].to === '24:00';
    const marks = events.filter(e => onDay(e, key));

    const tracks = Object.keys(PEOPLE).filter(p => awayAll(p, key)).map(p => {
      const spans = dayPlan(p, key)
        .filter(s => !isHome(p, s.place))
        .map(s => {
          const pct = n => (n / 14.4).toFixed(2); // 1440 min = 100 %
          return `<span class="${s.place === TRANSIT ? 'go' : ''}"
            style="left:${pct(mins(s.from))}%;width:${pct(mins(s.to) - mins(s.from))}%"></span>`;
        }).join('');
      return `<span class="trk" style="--c:${PEOPLE[p].c}" title="${esc(PEOPLE[p].n)} — ${esc(planLabel(p, key))}">${spans}</span>`;
    }).join('');

    const cls = ['day',
      d.getMonth() !== month && 'out',
      [0, 6].includes(d.getDay()) && 'we',
      duo.length && 'duo',
      holiday(key) && 'hol',
      key === key0 && 'today',
      key === selDay && 'sel'].filter(Boolean).join(' ');

    grid += `<button class="${cls}" data-act="day" data-arg="${key}"
        aria-label="${esc(fmtDate(key, { weekday: 'long', day: 'numeric', month: 'long' }))}">
      <span class="n num">${d.getDate()}</span>
      ${duo.length ? `<span class="duo-i">${icon('heart', 11, fullDuo ? 'solid' : '')}</span>` : ''}
      <span class="marks">${marks.slice(0, 3).map(e =>
        `<i class="${e.status === 'idee' ? 'idea' : ''}" style="--c:${colorOf(e.who)}">${esc(e.title)}</i>`).join('')}
        ${marks.length > 3 ? `<i style="--c:var(--faint)">+${marks.length - 3}</i>` : ''}</span>
      <span class="tracks">${tracks}</span>
    </button>`;
  }

  const pills = `<div class="pills">
    <button class="pill" data-act="today">Aujourd'hui</button>
    <button class="pill ${filter === 'all' ? 'on' : ''}" data-act="filter" data-arg="all">Tous</button>
    ${Object.entries(PEOPLE).map(([k, p]) =>
      `<button class="pill ${filter === k ? 'on' : ''}" style="--c:${p.c}"
        data-act="filter" data-arg="${k}"><span class="dot"></span>${p.n}</button>`).join('')}
  </div>`;

  return `<h1>Calendrier</h1><p class="sub">Qui est où, heure par heure</p>
    <div style="margin-top:16px">${pills}</div>
    <div class="nav">
      <button class="icon-btn" data-act="month" data-arg="-1" aria-label="Mois précédent">${icon('left', 18)}</button>
      <b>${first.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</b>
      <button class="icon-btn" data-act="month" data-arg="1" aria-label="Mois suivant">${icon('right', 18)}</button>
    </div>
    <div class="cal">${grid}</div>
    ${dayDetail(events)}
    <p class="hint" style="text-align:center;margin-top:14px">
      Les barres montrent la part de la journée passée hors de chez soi — hachurée pendant le trajet.
    </p>`;
}

function dayDetail(events) {
  if (!selDay) return '<p class="hint" style="text-align:center;margin-top:16px">Touche un jour pour voir le détail.</p>';

  const hol = holiday(selDay);
  const duo = togetherRanges(selDay);
  const total = togetherMinutes(selDay);
  const lines = Object.entries(PEOPLE).map(([k, p]) =>
    `<span class="line"><span class="nm" style="color:${p.c}">${p.n}</span>
      <span class="pl">${esc(planLabel(k, selDay))}</span></span>`).join('');

  const duoText = total >= 1440
    ? 'Ensemble toute la journée'
    : `Ensemble ${duo.map(r => `de ${fmtTime(r.from)} à ${fmtTime(r.to)}`).join(' et ')} · ${fmtDur(total)}`;

  const list = events.filter(e => onDay(e, selDay));

  return `<h2>${cap(fmtDate(selDay, { weekday: 'long', day: 'numeric', month: 'long' }))}${hol ? ` · ${hol}` : ''}</h2>
    <div class="card detail">${lines}
      ${duo.length ? `<span class="duo">${icon('heart', 15, 'solid')}${esc(duoText)}</span>` : ''}
    </div>
    <div style="margin-top:8px">${list.map(evRow).join('')}</div>
    <button class="btn w" style="margin-top:8px" data-act="new" data-arg="${selDay}">
      ${icon('plus', 17)}Ajouter ce jour-là</button>`;
}

/* ---------- Prix ---------- */

function viewPrix() {
  const soon = iso(new Date(Date.now() + 14 * 864e5));
  return `<h1>Prix</h1><p class="sub">Ouvre les comparateurs avec ta recherche déjà remplie.</p>
    <div class="card" style="margin-top:16px">
      <div class="grid2">
        <div class="field" style="margin-top:0"><label for="pf">Départ</label><input id="pf" value="GVA"></div>
        <div class="field" style="margin-top:0"><label for="pt">Arrivée</label><input id="pt" value="CDG"></div>
      </div>
      <div class="grid2">
        <div class="field"><label for="pd">Aller</label><input id="pd" type="date" value="${soon}"></div>
        <div class="field"><label for="pr">Retour</label><input id="pr" type="date"></div>
      </div>
      <div class="field"><div class="pills">
        <button class="pill" data-act="route" data-arg="GVA>CDG">GVA → CDG</button>
        <button class="pill" data-act="route" data-arg="CDG>GVA">CDG → GVA</button>
      </div></div>
      <div class="field"><button class="btn primary w" data-act="links">Voir les prix</button></div>
    </div>
    <div id="lk"></div>
    <p class="hint" style="margin-top:14px">
      La SNCF et les compagnies aériennes n'ont pas d'API publique gratuite : les prix
      et les horaires exacts s'affichent sur leurs sites.</p>`;
}

function buildLinks() {
  const from = $('pf').value.trim().toUpperCase();
  const to = $('pt').value.trim().toUpperCase();
  const out = $('pd').value, back = $('pr').value;
  if (!out) return toast('Choisis une date de départ.');
  const short = s => s.slice(2).replace(/-/g, '');

  const list = [
    ['plane', 'Google Flights', `https://www.google.com/travel/flights?q=${encodeURIComponent(
      `Flights from ${from} to ${to} on ${out}${back ? ` returning ${back}` : ''}`)}`],
    ['plane', 'Skyscanner', `https://www.skyscanner.fr/transport/vols/${from.toLowerCase()}/${to.toLowerCase()}/${short(out)}/${back ? short(back) + '/' : ''}`],
    ['train', 'SNCF Connect', 'https://www.sncf-connect.com/'],
    ['train', 'Trainline', 'https://www.thetrainline.com/fr'],
    ['train', 'Omio', 'https://www.omio.fr/'],
  ];
  $('lk').innerHTML = list.map(([ic, name, url]) =>
    `<a class="lk" target="_blank" rel="noopener noreferrer" href="${esc(url)}">
      <span>${icon(ic, 17)}${name}</span>${icon('ext', 16)}</a>`).join('');
}

/* ---------- Réglages ---------- */

function viewMe() {
  return `<h1>Réglages</h1><p class="sub">${esc(user.email)}</p>
    <div class="card" style="margin-top:16px"><div class="between">
      <div><h3>Synchronisation</h3>
        <p class="mu"><span class="sync ${online ? '' : 'off'}"></span>${
          online ? 'Connecté · temps réel' : 'Hors ligne · dernière copie locale'}</p></div>
      <button class="btn" data-act="reload">${icon('refresh', 17)}Actualiser</button>
    </div></div>
    <div class="card" style="margin-top:10px">
      <h3>${icon('phone', 17)} Installer l'application</h3>
      <p class="mu" style="margin-top:6px">iPhone : Partager → « Sur l'écran d'accueil ».
        Android : menu ⋮ → « Installer l'application ».</p>
    </div>
    <div class="grid2" style="margin-top:10px">
      <button class="btn" data-act="export">${icon('down', 17)}Exporter</button>
      <button class="btn danger" data-act="logout">${icon('out', 17)}Se déconnecter</button>
    </div>`;
}

function exportJson() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(EV, null, 2)], { type: 'application/json' }));
  a.download = `trajets-${todayKey()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ===================== Formulaire ===================== */

function openEvent(id, date) {
  const e = EV.find(x => x.id === id) || {
    title: '', who: filter !== 'all' ? filter : 'florian', type: 'visite',
    start_date: date || selDay || todayKey(), end_date: '',
    from_place: '', to_place: '', status: 'idee', comes: 'none', notes: '',
    out_dep: '', out_arr: '', ret_dep: '', ret_arr: '',
  };

  const seg = (name, options, current, colored) => `<div class="seg">${
    Object.entries(options).map(([k, label]) =>
      `<label ${colored ? `style="--c:${colorOf(k)}"` : ''}>
        <input type="radio" name="${name}" value="${k}" ${k === current ? 'checked' : ''}>
        <span>${esc(label)}</span></label>`).join('')}</div>`;
  const names = Object.fromEntries(Object.entries(PEOPLE).map(([k, p]) => [k, p.n]));
  const time = (name, label, value) =>
    `<div class="field"><label for="f-${name}">${label}</label>
      <input id="f-${name}" name="${name}" type="time" value="${hm(value)}"></div>`;

  $('dlg').innerHTML = `<form class="sheet" id="f">
    <header class="sheet-head">
      <h2>${id ? 'Modifier' : 'Nouvel événement'}</h2>
      <button type="button" class="icon-btn" data-act="close" aria-label="Fermer">${icon('close', 18)}</button>
    </header>

    <div class="field"><label for="f-title">Titre</label>
      <input id="f-title" name="title" required value="${esc(e.title)}" placeholder="Week-end à Soissons"></div>
    <div class="field"><label>Qui</label>${seg('who', names, e.who, true)}</div>
    <div class="field"><label for="f-type">Type</label>
      <select id="f-type" name="type">${Object.entries(TYPES).map(([k, t]) =>
        `<option value="${k}" ${k === e.type ? 'selected' : ''}>${t.label}</option>`).join('')}</select></div>

    <div class="grid2">
      <div class="field"><label for="f-start">Début</label>
        <input id="f-start" name="start_date" type="date" required value="${e.start_date}"></div>
      <div class="field"><label for="f-end">Fin</label>
        <input id="f-end" name="end_date" type="date" value="${e.end_date || ''}"></div>
    </div>

    <section class="block" id="travel">
      <div class="grid2">
        <div class="field"><label for="f-from">De</label>
          <input id="f-from" name="from_place" value="${esc(e.from_place)}" placeholder="${esc(PEOPLE[e.who]?.city || '')}"></div>
        <div class="field"><label for="f-to">Vers</label>
          <input id="f-to" name="to_place" value="${esc(e.to_place)}" placeholder="${esc(PEOPLE[otherKey(e.who)]?.city || '')}"></div>
      </div>

      <h3 class="block-title">Aller <em id="lbl-out"></em></h3>
      <div class="grid2">${time('out_dep', 'Départ', e.out_dep)}${time('out_arr', 'Arrivée', e.out_arr)}</div>
      <p class="hint" id="dur-out"></p>

      <div id="retour">
        <h3 class="block-title">Retour <em id="lbl-ret"></em></h3>
        <div class="grid2">${time('ret_dep', 'Départ', e.ret_dep)}${time('ret_arr', 'Arrivée', e.ret_arr)}</div>
        <p class="hint" id="dur-ret"></p>
      </div>
      <p class="hint" id="recap"></p>
    </section>

    <div class="field"><label>Statut</label>${seg('status', STATUS, e.status)}</div>
    <div class="field"><label>Qui vient ?</label>${seg('comes', { none: 'À définir', ...names }, e.comes || 'none')}</div>
    <div class="field"><label for="f-notes">Notes</label>
      <textarea id="f-notes" name="notes" rows="2">${esc(e.notes)}</textarea></div>

    <footer class="sheet-foot">
      <button class="btn primary">Enregistrer</button>
      ${id ? '<button type="button" class="btn danger" id="del">Supprimer</button>' : ''}
    </footer>
  </form>`;

  const form = $('f');
  form.addEventListener('input', syncForm);
  form.addEventListener('change', syncForm);
  syncForm();

  form.onsubmit = async ev => {
    ev.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    const moves = TYPES[d.type]?.move;
    const row = {
      title: d.title.trim(),
      who: d.who,
      type: d.type,
      start_date: d.start_date,
      end_date: d.end_date && d.end_date >= d.start_date ? d.end_date : null,
      from_place: moves ? d.from_place.trim() : '',
      to_place: moves ? d.to_place.trim() : '',
      status: d.status,
      comes: d.comes,
      notes: d.notes,
      out_dep: moves ? d.out_dep || null : null,
      out_arr: moves ? d.out_arr || null : null,
      ret_dep: null,
      ret_arr: null,
      updated_at: new Date().toISOString(),
    };
    if (moves && row.end_date) {
      row.ret_dep = d.ret_dep || null;
      row.ret_arr = d.ret_arr || null;
    }
    if (moves && !row.to_place) {
      row.to_place = PEOPLE[otherKey(row.who)].city;
      if (!row.from_place) row.from_place = PEOPLE[row.who].city;
    }

    const { error } = id
      ? await sb.from('events').update(row).eq('id', id)
      : await sb.from('events').insert(row);
    if (error) {
      return toast(/out_dep|out_arr|ret_dep|ret_arr/.test(error.message)
        ? 'Colonnes d’horaires absentes : lance supabase.sql dans Supabase.'
        : 'Erreur : ' + error.message);
    }
    $('dlg').close();
    load();
  };

  if (id) {
    $('del').onclick = async () => {
      if (!confirm('Supprimer cet événement ?')) return;
      const { error } = await sb.from('events').delete().eq('id', id);
      if (error) return toast(error.message);
      $('dlg').close();
      load();
    };
  }

  $('dlg').showModal();
  $('f-title').focus();
}

/* Adapte le formulaire : bloc trajet selon le type, retour selon la date de fin,
   et affiche les durées calculées à partir des horaires saisis. */
function syncForm() {
  const f = $('f');
  if (!f) return;
  const moves = TYPES[f.type.value]?.move;
  $('travel').hidden = !moves;
  if (!moves) return;

  const start = f.start_date.value;
  const end = f.end_date.value && f.end_date.value >= start ? f.end_date.value : '';
  $('retour').hidden = !end;
  $('lbl-out').textContent = start ? fmtDate(start, { weekday: 'long', day: 'numeric', month: 'long' }) : '';
  $('lbl-ret').textContent = end ? fmtDate(end, { weekday: 'long', day: 'numeric', month: 'long' }) : '';

  const leg = (dep, arr, box) => {
    const a = hm(dep), b = hm(arr);
    if (!a || !b) { $(box).textContent = ''; return; }
    const over = b < a;
    const span = (mins(b) - mins(a) + (over ? 1440 : 0));
    $(box).textContent = `Trajet de ${fmtDur(span)}${over ? ", arrivée le lendemain" : ''}.`;
  };
  leg(f.out_dep.value, f.out_arr.value, 'dur-out');
  if (end) leg(f.ret_dep.value, f.ret_arr.value, 'dur-ret');

  const recap = $('recap');
  recap.textContent = '';
  if (!end) {
    recap.textContent = 'Sans date de fin, la personne reste sur place jusqu’au déplacement suivant.';
    return;
  }
  const arrive = hm(f.out_arr.value) || hm(f.out_dep.value);
  const leave = hm(f.ret_dep.value) || hm(f.ret_arr.value);
  if (!arrive && !leave) {
    recap.textContent = 'Sans horaires, les journées de début et de fin comptent en entier.';
    return;
  }
  const from = stamp(start, arrive || '00:00');
  const to = stamp(end, leave || '24:00');
  recap.textContent = `Sur place du ${fmtDate(start)} ${fmtTime(arrive || '00:00')} `
    + `au ${fmtDate(end)} ${fmtTime(leave || '24:00')} — ${fmtDur(Math.round((stampMs(to) - stampMs(from)) / 6e4))}.`;
}

/* ===================== Actions ===================== */

const ACTIONS = {
  tab: k => { tab = k; render(); scrollTo(0, 0); },
  filter: k => { filter = k; render(); },
  day: k => { selDay = selDay === k ? null : k; render(); },
  month: n => { cursor = new Date(cursor.getFullYear(), cursor.getMonth() + Number(n), 1); render(); },
  today: () => { cursor = new Date(); selDay = todayKey(); render(); },
  new: date => openEvent(null, date),
  open: id => openEvent(id),
  close: () => $('dlg').close(),
  links: buildLinks,
  route: arg => { const [a, b] = arg.split('>'); $('pf').value = a; $('pt').value = b; buildLinks(); },
  reload: load,
  export: exportJson,
  logout: () => sb.auth.signOut(),
};

document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const run = ACTIONS[el.dataset.act];
  if (run) { ev.preventDefault(); run(el.dataset.arg, el); }
});

$('dlg').addEventListener('click', ev => { if (ev.target === $('dlg')) $('dlg').close(); });

document.addEventListener('keydown', ev => {
  if (tab !== 'cal' || $('dlg').open) return;
  if (ev.key === 'ArrowLeft') ACTIONS.month(-1);
  if (ev.key === 'ArrowRight') ACTIONS.month(1);
});

init();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
