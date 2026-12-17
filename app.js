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
  visite:       { label: 'Séjour ensemble', icon: 'heart',   move: true,  group: 'travel', color: '#9364bc' },
  train:        { label: 'Train',           icon: 'train',   move: true,  group: 'travel', color: '#5776c9' },
  avion:        { label: 'Avion',           icon: 'plane',   move: true,  group: 'travel', color: '#5776c9' },
  voiture:      { label: 'Voiture',         icon: 'car',     move: true,  group: 'travel', color: '#5776c9' },
  tt:           { label: 'Télétravail',     icon: 'monitor', move: false, group: 'work', color: '#16877d' },
  reunion:      { label: 'Réunion importante', icon: 'alert', move: false, group: 'work', color: '#d18741' },
  bureau:       { label: 'Présentiel',      icon: 'briefcase', move: false, group: 'work', color: '#5d7189' },
  conge:        { label: 'Congés',          icon: 'sun',     move: false, group: 'leave', color: '#2a9c77' },
  rtt:          { label: 'RTT',             icon: 'coffee',  move: false, group: 'leave', color: '#2a9c77' },
  repos:        { label: 'Repos / récupération', icon: 'moon', move: false, group: 'leave', color: '#2a9c77' },
  anniversaire: { label: 'Anniversaire',    icon: 'cake',    move: false, group: 'personal', color: '#c76a9e' },
  rendezvous:   { label: 'Rendez-vous important', icon: 'clock', move: false, group: 'personal', color: '#d18741' },
  soiree:       { label: 'Sortie / moment à deux', icon: 'heart', move: false, group: 'personal', color: '#9364bc' },
  famille:      { label: 'Famille / amis',   icon: 'users', move: false, group: 'personal', color: '#c76a9e' },
  echeance:     { label: 'Échéance / démarche', icon: 'check', move: false, group: 'personal', color: '#d18741' },
  autre:        { label: 'Autre',            icon: 'pin',     move: false, group: 'personal', color: '#788699' },
};
const GROUPS = { all: 'Toutes les catégories', travel: 'Trajets', work: 'Travail', leave: 'Congés et repos', personal: 'Vie personnelle' };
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
  cake: '<path d="M4 13h16v8H4zM4 17c2 0 2-2 4-2s2 2 4 2 2-2 4-2 2 2 4 2M8 13V9m4 4V9m4 4V9M8 6V4m4 2V3m4 3V4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
  coffee: '<path d="M4 9h13v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM17 10h2a3 3 0 0 1 0 6h-2M3 22h17M8 2v3m5-3v3"/>',
  briefcase: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 13h18m-11 0v3h4v-3"/>',
  users: '<circle cx="9" cy="7" r="3"/><path d="M2 21v-3a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v3M16 4a3 3 0 0 1 0 6m2 3a5 5 0 0 1 4 5v3"/>',
  check: '<path d="m5 12 4 4L19 6"/><rect x="3" y="3" width="18" height="18" rx="4"/>',
  list: '<path d="M9 5h12M9 12h12M9 19h12M3 5h.01M3 12h.01M3 19h.01"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  repeat: '<path d="M17 2l4 4-4 4M3 11V8a2 2 0 0 1 2-2h16M7 22l-4-4 4-4M21 13v3a2 2 0 0 1-2 2H3"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m10 3-.6 2.4-2 .9L5 5l-2 3 1.8 2v3L3 15l2 3 2.4-1.3 2 .9L10 20h4l.6-2.4 2-.9L19 18l2-3-1.8-2v-3L21 8l-2-3-2.4 1.3-2-.9L14 3z"/>',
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
const demo = /[?&]demo=1(?:&|$)/.test(window.location?.search || '');
const configured = Boolean(cfg.SUPABASE_URL) && !String(cfg.SUPABASE_URL).includes('VOTRE');
const ready = Boolean(configured && typeof supabase !== 'undefined');
const sb = ready && !demo ? supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;

let user = null, EV = [], online = false, channel = null, loadSeq = 0;
let tab = 'home', cursor = new Date(), filter = 'all', category = 'all', selDay = todayKey();
let calMode = window.innerWidth && window.innerWidth < 680 ? 'week' : 'month';
let search = '', horizon = 90, formBusy = false, loaded = false;
let schemaReady = false;
const isMove = e => Boolean(TYPES[e.type]?.move);
const participants = e => [...new Set([e.who, e.comes].filter(p => PEOPLE[p]))];
const applies = e => (filter === 'all' || participants(e).includes(filter)) &&
  (category === 'all' || TYPES[e.type]?.group === category);
const colorOf = who => PEOPLE[who]?.c || 'var(--faint)';
const typeOf = e => TYPES[e.type] || TYPES.autre;
const repeatOf = e => !isMove(e) && ['weekly','yearly'].includes(e.recurrence) ? e.recurrence : 'none';
const lastDay = e => e.end_date || e.start_date;
const onDay = (e, key) => e.start_date <= key && key <= lastDay(e);
const fmtLong = d => cap(fmtDate(d, { weekday:'long', day:'numeric', month:'long' }));
const eventOrder = (a,b) => a.start_date.localeCompare(b.start_date) ||
  (hm(a.start_time || a.out_dep) || '00:00').localeCompare(hm(b.start_time || b.out_dep) || '00:00') ||
  String(a.title).localeCompare(String(b.title),'fr');

/* Développe seulement les occurrences qui recouvrent la fenêtre demandée.
   Un anniversaire du 29 février est affiché le 29 février des années bissextiles. */
function occurrences(rows, from, to) {
  const result = [];
  for (const e of rows) {
    if (!e.start_date) continue;
    const repeat = repeatOf(e);
    const duration = Math.max(0, dayDiff(e.start_date, lastDay(e)));
    const add = date => {
      if (date < e.start_date || (repeat !== 'none' && e.repeat_until && date > e.repeat_until)) return;
      const end = shiftDay(date, duration);
      if (date > to || end < from) return;
      result.push({ ...e, start_date: date, end_date:e.end_date ? end : null, series_start:e.start_date });
    };
    if (repeat === 'weekly') {
      const firstOffset = Math.max(0, Math.ceil(dayDiff(e.start_date, shiftDay(from,-duration))/7));
      for (let d=shiftDay(e.start_date,firstOffset*7); d<=to; d=shiftDay(d,7)) {
        if (e.repeat_until && d > e.repeat_until) break;
        add(d);
      }
    } else if (repeat === 'yearly') {
      for (let y=+shiftDay(from,-duration).slice(0,4); y<=+to.slice(0,4); y++) {
        const d = String(y).padStart(4,'0') + e.start_date.slice(4);
        const dt = new Date(d+'T12:00');
        if (Number.isFinite(dt.getTime()) && iso(dt) === d) add(d);
      }
    } else {
      if (isMove(e)) {
        const {out,ret} = legs(e), actualEnd = (ret?.arr || out.arr).slice(0,10);
        if (e.start_date <= to && (actualEnd > lastDay(e) ? actualEnd : lastDay(e)) >= from)
          result.push({...e, display_end: actualEnd > lastDay(e) ? actualEnd : lastDay(e), series_start:e.start_date});
      } else add(e.start_date);
    }
  }
  return result.sort(eventOrder);
}
const covers = (e,key) => e.start_date <= key && key <= (e.display_end || lastDay(e));
const dayEvents = (key, rows=EV) => occurrences(rows,key,key).filter(e=>covers(e,key));
const isWeekday = k => {const d=new Date(k+'T12:00').getDay(); return d>0&&d<6;};
function monthStats(person, from, to) {
  const sets={tt:new Set(),conge:new Set(),rtt:new Set(),repos:new Set()};
  for (const e of occurrences(EV,from,to)) {
    if (!sets[e.type] || !participants(e).includes(person)) continue;
    for(let d=e.start_date<from?from:e.start_date;d<=lastDay(e)&&d<=to;d=shiftDay(d,1))
      if (isWeekday(d)) sets[e.type].add(d);
  }
  return Object.fromEntries(Object.entries(sets).map(([k,v])=>[k,v.size]));
}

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

/* ===================== Authentification et stockage ===================== */

const demoKey = 'a-deux-demo-v1';
const accountKey = () => 'a-deux-events-' + user.id;
function setEvents(rows) {
  EV = Array.isArray(rows) ? rows : [];
  cacheVersion++;
  boundaryCache.clear();
}
function readLocal(key) { try { const data=JSON.parse(localStorage.getItem(key)); return Array.isArray(data)?data:null; } catch {return null;} }
function writeLocal(key, value) { try {localStorage.setItem(key,JSON.stringify(value));} catch {} }
function demoEvents() {
  const d=todayKey(), shift=n=>shiftDay(d,n);
  const rows = [
    {title:'Week-end ensemble',who:'florian',type:'visite',start_date:shift(2),end_date:shift(4),from_place:'Genève',to_place:'Soissons',out_dep:'17:30',out_arr:'21:00',ret_dep:'16:00',ret_arr:'19:30',status:'reserve'},
    {title:'Télétravail Kaoutar',who:'kaoutar',type:'tt',start_date:d,recurrence:'weekly',status:'decide'},
    {title:'Télétravail Florian',who:'florian',type:'tt',start_date:shift(1),recurrence:'weekly',status:'decide'},
    {title:'Dîner à deux',who:'kaoutar',comes:'florian',type:'soiree',start_date:shift(3),start_time:'19:30',end_time:'21:30',status:'decide',location:'Soissons'},
    {title:'Rendez-vous administratif',who:'kaoutar',type:'rendezvous',start_date:shift(6),start_time:'10:00',end_time:'11:00',status:'decide'},
    {title:'Anniversaire',who:'florian',comes:'kaoutar',type:'anniversaire',start_date:shift(9),recurrence:'yearly',status:'decide'},
    {title:'Congés de fin d’année',who:'kaoutar',type:'conge',start_date:shift(12),end_date:shift(16),status:'decide'},
    {title:'RTT',who:'florian',type:'rtt',start_date:shift(15),status:'idee'},
    {title:'Week-end à prévoir',who:'kaoutar',type:'visite',start_date:shift(23),end_date:shift(25),to_place:'Genève',status:'idee'},
  ];
  return rows.map((r,i)=>({id:'demo-'+i,comes:'none',notes:'',recurrence:'none',...r}));
}
async function load() {
  if (demo) { render(); return; }
  if (!sb || !user) return;
  const seq=++loadSeq, uid=user.id;
  try {
    let data=[], error=null;
    for(let offset=0;;offset+=500) {
      const page=await sb.from('events').select('*').order('start_date').order('id').range(offset,offset+499);
      if(seq!==loadSeq || user?.id!==uid) return;
      if(page.error){error=page.error;break;}
      data.push(...(page.data||[]));
      if(!page.data || page.data.length<500)break;
    }
    if(seq!==loadSeq || user?.id!==uid) return;
    online=!error;
    loaded=true;
    if(!error) {
      setEvents(data);
      writeLocal(accountKey(),EV);
      if (data.length) schemaReady=Object.hasOwn(data[0],'recurrence');
      else {
        const probe=await sb.from('events').select('recurrence').limit(1);
        if(seq!==loadSeq || user?.id!==uid) return;
        schemaReady=!probe.error;
      }
    }
  } catch { if(seq===loadSeq) {online=false; loaded=true;} }
  if(seq===loadSeq) render();
}
function listen() {
  if (channel || !sb || !user) return;
  channel=sb.channel('ev').on('postgres_changes',{event:'*',schema:'public',table:'events'},()=>load()).subscribe();
}
function useSession(next) {
  if (next?.id===user?.id) return;
  loadSeq++;
  if(channel) {sb.removeChannel(channel);channel=null;}
  user=next||null; online=false; loaded=false; schemaReady=false;
  setEvents(user?readLocal(accountKey())||[]:[]);
  if ($('dlg')?.open) $('dlg').close();
  render();
  if (user) {load(); listen();}
}
async function init() {
  if(demo) {
    user={id:'demo',email:'Mode démonstration'};
    setEvents(readLocal(demoKey)||demoEvents());
    schemaReady=true; online=true; loaded=true; render(); return;
  }
  render();
  if(!sb) return;
  try {
    const {data}=await sb.auth.getSession();
    useSession(data.session?.user||null);
    sb.auth.onAuthStateChange((_,session)=>setTimeout(()=>useSession(session?.user||null),0));
  } catch { toast('Connexion au service indisponible.'); }
}

/* ===================== Composants communs ===================== */

const NAV = [['home','Accueil','home'],['cal','Calendrier','cal'],['agenda','Événements','list'],['prix','Trajets & prix','train'],['me','Réglages','settings']];
const brand = () => '<span class="brand-icon">'+icon('heart',23)+'</span><span class="brand-label">À deux<small>Notre planning partagé</small></span>';
const nav = () => NAV.map(([k,label,ic])=>`<button class="nav-link ${tab===k?'active':''}" data-act="tab" data-arg="${k}" ${tab===k?'aria-current="page"':''}>${icon(ic,21)}<span>${label}</span></button>`).join('');
const syncBadge=()=>`<span class="sync-badge"><span class="sync-dot ${online?'':'off'}"></span>${demo?'Démonstration':!loaded?'Chargement…':online?'Synchronisé':'Hors ligne'}</span>`;
const pageHead=(title,desc,action='')=>`<header class="page-head"><div><h1>${title}</h1><p class="sub">${desc}</p></div>${action}</header>`;
const addBtn=(date='',label='Nouvel événement')=>`<button class="btn primary" data-act="new" data-arg="${esc(date)}">${icon('plus',18)}<span>${label}</span></button>`;
const avatar=(p,size='')=>`<span class="avatar ${size}" style="--p:${colorOf(p)}">${PEOPLE[p]?.n[0]||'?'}</span>`;
const peopleText=e=>participants(e).map(p=>PEOPLE[p].n).join(' & ');
const empty=(title,desc='',button='')=>`<div class="empty"><span class="empty-icon">${icon('cal',26)}</span><strong>${title}</strong>${desc?'<p>'+desc+'</p>':''}${button}</div>`;
const typeBadge=e=>`<span class="type-badge" style="--type:${typeOf(e).color}">${icon(typeOf(e).icon,14)}${esc(typeOf(e).label)}</span>`;

function render() {
  const root=$('app');
  if(!user) {
    const canLogin=!!sb;
    root.innerHTML=`<section class="login-layout"><div class="login-visual"><div class="brand">${brand()}</div>
      <div class="login-content"><span class="login-heart">${icon('heart',48)}</span><h1>Les kilomètres<br>n’empêchent pas<br>d’être ensemble.</h1><p>Vos trajets, vos jours de télétravail, vos rendez-vous et les moments importants — au même endroit.</p><div class="login-cities">${avatar('florian')} Genève <span>↔</span> Soissons ${avatar('kaoutar')}</div></div></div>
      <div class="login-panel"><div class="brand login-mobile-brand">${brand()}</div><form id="login" class="login-form"><h2>Bon retour !</h2><p class="sub">${canLogin?'Connectez-vous à votre espace partagé.':configured?'Le service de connexion est momentanément indisponible.':'Configurez Supabase dans config.js pour activer la synchronisation.'}</p>
      ${canLogin?`<label class="field">Adresse e-mail<input name="email" type="email" required autocomplete="email" placeholder="Votre adresse e-mail"></label>
      <label class="field">Mot de passe<input name="password" type="password" required autocomplete="current-password"></label>
      <button class="btn primary full" type="submit">Se connecter</button>`:''}
      <a class="btn full" href="?demo=1">Découvrir avec des données fictives</a></form></div></section>`;
    if(canLogin) $('login').onsubmit=async ev=>{
      ev.preventDefault(); const f=ev.target, button=f.querySelector('button');
      button.disabled=true; button.textContent='Connexion…';
      try {
        const {error}=await sb.auth.signInWithPassword({email:f.email.value.trim(),password:f.password.value});
        if(error) toast('Connexion refusée : '+error.message);
      } catch {toast('Connexion indisponible. Réessayez.');}
      finally {button.disabled=false; button.textContent='Se connecter';}
    };
    return;
  }
  const views={home:viewHome,cal:viewCal,agenda:viewAgenda,prix:viewPrix,me:viewMe};
  root.innerHTML=`<div class="app-shell">
    <aside class="sidebar"><button class="brand" data-act="tab" data-arg="home">${brand()}</button>
      <button class="btn primary sidebar-add" data-act="new">${icon('plus',19)} Nouvel événement</button>
      <nav class="side-nav" aria-label="Navigation principale">${nav()}</nav>
      <div class="sidebar-bottom"><div class="side-people">${avatar('florian')}${avatar('kaoutar')}<span>Florian & Kaoutar<small>Planning commun</small></span></div>${syncBadge()}</div>
    </aside>
    <div class="main-shell"><header class="topbar"><button class="brand mobile-brand" data-act="tab" data-arg="home">${brand()}</button><div class="desktop-date">${icon('cal',17)} ${fmtLong(todayKey())}</div><div class="topbar-right">${syncBadge()}<button class="icon-btn" data-act="tab" data-arg="me" aria-label="Réglages">${icon('settings',20)}</button></div></header>
    <main class="content" id="content">${demo?'<div class="notice demo-notice"><span>Mode démo · les données sont fictives et restent dans ce navigateur.</span><a href="./index.html">Quitter</a></div>':''}
    ${!demo&&loaded&&online&&!schemaReady?'<div class="notice"><span>La migration Supabase est nécessaire pour les nouveaux types et les récurrences.</span><button class="text-btn" data-act="tab" data-arg="me">Détails</button></div>':''}
    ${views[tab]()}</main>
    </div><button class="mobile-fab" data-act="new" aria-label="Nouvel événement">${icon('plus',27)}</button>
    <nav class="bottom-nav" aria-label="Navigation mobile">${nav()}</nav>
    </div>`;
}
function evWhen(e) {
  const start=fmtDate(e.start_date), same=!e.end_date||e.end_date===e.start_date;
  if(isMove(e)) {
    const a=hm(e.out_dep),b=hm(e.out_arr),r=hm(e.ret_dep);
    return start+(a?' · '+fmtTime(a):'')+(same?(b&&b!==a?' → '+fmtTime(b)+(a&&b<a?' (+1 j)':''):''):' → '+fmtDate(e.end_date)+(r?' · '+fmtTime(r):''));
  }
  const a=hm(e.start_time),b=hm(e.end_time);
  return start+(same?'':' → '+fmtDate(e.end_date))+(a?' · '+fmtTime(a):'')+(b?' – '+fmtTime(b):'');
}
function evRow(e,day='') {
  const type=typeOf(e);
  const place=isMove(e)?[e.from_place,e.to_place].filter(Boolean).join(' → '):e.location;
  const time=day&&!isMove(e)?(hm(e.start_time)?fmtTime(hm(e.start_time))+(hm(e.end_time)?' – '+fmtTime(hm(e.end_time)):''):'Journée entière'):evWhen(e);
  return `<button class="event-row" data-act="open" data-arg="${esc(e.id)}" style="--type:${type.color};--p:${colorOf(e.who)}">
    <span class="event-icon">${icon(type.icon,19)}</span><span class="event-main"><strong>${esc(e.title)}</strong><small>${esc(time)}${place?' · '+esc(place):''}</small><span class="event-type">${esc(type.label)}${repeatOf(e)!=='none'?' · '+(repeatOf(e)==='weekly'?'Chaque semaine':'Chaque année'):''}</span></span>
    <span class="event-end"><span class="event-people">${participants(e).map(p=>avatar(p,'tiny')).join('')}<span>${esc(peopleText(e))}</span></span><span class="status status-${esc(e.status||'decide')}">${STATUS[e.status]||'Planifié'}</span></span></button>`;
}
const rowsHtml=(rows,day='')=>rows.map(e=>evRow(e,day)).join('');
function nextMeeting(from=todayKey(), now=pad(new Date().getHours())+':'+pad(new Date().getMinutes())) {
  for(let i=0;i<91;i++){
    const date=shiftDay(from,i), ranges=togetherRanges(date);
    const r=ranges.find(x=>i>0||x.to>now);
    if(r) return {date,...r,days:i};
  }
  return null;
}
function personCard(p,key) {
  const me=PEOPLE[p], schedule=dayEvents(key).filter(e=>participants(e).includes(p)), here=segAt(dayPlan(p,key),pad(new Date().getHours())+':'+pad(new Date().getMinutes())).place;
  return `<article class="card person-card" style="--p:${me.c}"><div class="person-top">${avatar(p)}<div><h3>${me.n}</h3><span class="muted small">${me.city}</span></div><span class="person-location">${icon('mapPin',15)}${esc(here??'En route')}</span></div>
    <p class="person-plan">${esc(planLabel(p,key))}</p><div class="person-tags">${schedule.length?schedule.slice(0,4).map(typeBadge).join(''):'<span class="muted small">Aucun événement aujourd’hui</span>'}</div></article>`;
}
function viewHome() {
  const key=todayKey(), now=new Date(), meet=nextMeeting(key), upcoming=occurrences(EV,key,shiftDay(key,90));
  const next=upcoming.find(isMove), pending=upcoming.filter(e=>e.status==='idee').slice(0,4), from=iso(new Date(now.getFullYear(),now.getMonth(),1)), end=iso(new Date(now.getFullYear(),now.getMonth()+1,0));
  let together=0; for(let i=0;i<30;i++) together+=togetherMinutes(shiftDay(key,i));
  const title=now.getHours()<18?'Bonjour à vous deux !':'Bonsoir à vous deux !';
  const actions=[['tt','Télétravail'],['conge','Congé'],['rtt','RTT'],['anniversaire','Anniversaire'],['rendezvous','Rendez-vous'],['visite','Séjour']].map(([k,l])=>`<button class="quick-action" data-act="quick" data-arg="${k}" style="--type:${TYPES[k].color}"><span>${icon(TYPES[k].icon,21)}</span>${l}</button>`).join('');
  return pageHead(title,'Voici votre organisation pour les jours à venir.',addBtn())+
  `<div class="dashboard-top"><article class="meeting-card"><div class="meeting-top"><span>${icon('heart',18)} Prochain moment ensemble</span><div class="overlap-avatars">${avatar('florian')}${avatar('kaoutar')}</div></div>
    <div class="meeting-body"><div class="countdown">${meet?(meet.days===0?'Aujourd’hui':'J−'+meet.days):'À planifier'}</div><h2>${meet?esc(cap(fmtDate(meet.date,{weekday:'long',day:'numeric',month:'long'}))):'Prévoir un prochain séjour'}</h2><p>${meet?icon('mapPin',16)+esc(meet.place)+' · '+(meet.from==='00:00'&&meet.to==='24:00'?'Toute la journée':fmtTime(meet.from)+' – '+fmtTime(meet.to)):'Ajoutez un déplacement pour estimer vos retrouvailles.'}</p></div>
    <button class="meeting-link" data-act="${meet?'jump':'quick'}" data-arg="${meet?meet.date:'visite'}">${meet?'Voir le calendrier':'Planifier un séjour'} ${icon('arrow',17)}</button></article>
    <div class="mini-stats"><article class="card metric"><span class="metric-icon purple">${icon('heart',20)}</span><div><span>Ensemble · 30 jours</span><strong>${fmtDur(together)}</strong><small>Selon les trajets planifiés</small></div></article><article class="card metric"><span class="metric-icon teal">${icon('cal',20)}</span><div><span>Événements · 14 jours</span><strong>${occurrences(EV,key,shiftDay(key,13)).length}</strong><small>Toutes catégories</small></div></article></div></div>
    <section class="section"><div class="section-title"><h2>Aujourd’hui</h2><button class="text-btn" data-act="jump" data-arg="${key}">Voir la journée ${icon('arrow',16)}</button></div><div class="people-grid">${Object.keys(PEOPLE).map(p=>personCard(p,key)).join('')}</div></section>
    <section class="section"><div class="section-title"><h2>Ajouter rapidement</h2></div><div class="quick-grid">${actions}</div></section>
    <div class="dashboard-bottom section"><section><div class="section-title"><h2>À venir</h2><button class="text-btn" data-act="tab" data-arg="agenda">Tout voir ${icon('arrow',16)}</button></div><div class="card event-list">${upcoming.length?rowsHtml(upcoming.slice(0,7)):empty('Rien de prévu','Ajoutez votre premier événement.')}</div></section>
    <section><div class="section-title"><h2>Organisation du mois</h2></div><div class="card month-stats"><p class="muted small">Jours planifiés (du lundi au vendredi)</p>${Object.keys(PEOPLE).map(p=>{const s=monthStats(p,from,end);return `<div class="stat-person"><div class="stat-name">${avatar(p,'tiny')}<strong>${PEOPLE[p].n}</strong></div><div class="stat-numbers"><div><b>${s.tt}</b><small>TT</small></div><div><b>${s.conge}</b><small>Congés</small></div><div><b>${s.rtt}</b><small>RTT</small></div><div><b>${s.repos}</b><small>Repos</small></div></div></div>`;}).join('')}</div>
    ${next?`<div class="section-title spaced"><h2>Prochain trajet</h2></div><div class="card event-list">${evRow(next)}</div>`:''}
    ${pending.length?`<div class="section-title spaced"><h2>À confirmer</h2><span class="status status-idee">${pending.length} à organiser</span></div><div class="card event-list">${rowsHtml(pending)}</div>`:''}</section></div>`;
}

/* ===================== Calendrier et agenda ===================== */
function filterBar() {
  return `<div class="filter-bar"><div class="pills" aria-label="Filtrer par personne">${[['all','Tous'],...Object.entries(PEOPLE).map(([k,p])=>[k,p.n])].map(([k,n])=>`<button class="pill ${filter===k?'selected':''}" data-act="filter" data-arg="${k}" aria-pressed="${filter===k}">${k!=='all'?avatar(k,'micro'):''}${n}</button>`).join('')}</div><label class="select-filter"><span class="sr-only">Catégorie</span><select id="category" aria-label="Catégorie">${Object.entries(GROUPS).map(([k,v])=>`<option value="${k}" ${k===category?'selected':''}>${v}</option>`).join('')}</select></label></div>`;
}
const weekStart=k=>shiftDay(k,-((new Date(k+'T12:00').getDay()+6)%7));
function displayPeriod() {
  if(calMode==='week'){const from=weekStart(iso(cursor)), to=shiftDay(from,6);return {from,to,label:fmtDate(from,{day:'numeric',month:'short'})+' – '+fmtDate(to,{day:'numeric',month:'short',year:'numeric'})};}
  const y=cursor.getFullYear(),m=cursor.getMonth(),first=iso(new Date(y,m,1)),last=iso(new Date(y,m+1,0));
  return {from:weekStart(first),to:shiftDay(weekStart(last),6),label:cap(cursor.toLocaleDateString('fr-FR',{month:'long',year:'numeric'}))};
}
function dayTracks(key) {
  return Object.keys(PEOPLE).filter(p=>(filter==='all'||filter===p)&&awayAll(p,key)).map(p=>`<span class="track" style="--p:${colorOf(p)}" title="${esc(PEOPLE[p].n+' : '+planLabel(p,key))}">${dayPlan(p,key).filter(s=>!isHome(p,s.place)).map(s=>`<i class="${s.place===TRANSIT?'transit':''}" style="left:${mins(s.from)/14.4}%;width:${(mins(s.to)-mins(s.from))/14.4}%"></i>`).join('')}</span>`).join('');
}
function monthGrid(period,events) {
  const weekdays=['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'];
  let html=weekdays.map(d=>`<div class="weekday">${d}</div>`).join('');
  for(let key=period.from;key<=period.to;key=shiftDay(key,1)){
    const d=new Date(key+'T12:00'), marks=events.filter(e=>covers(e,key)), duo=togetherMinutes(key);
    const cls=['day-cell',d.getMonth()!==cursor.getMonth()?'outside':'',!isWeekday(key)?'weekend':'',key===todayKey()?'today':'',key===selDay?'chosen':''].filter(Boolean).join(' ');
    html+=`<button class="${cls}" data-act="day" data-arg="${key}" aria-label="${esc(fmtLong(key)+', '+marks.length+' événement(s)'+(duo?', ensemble':''))}" aria-pressed="${key===selDay}"><span class="day-top"><span class="day-number">${d.getDate()}</span>${duo?'<span class="heart-mark">'+icon('heart',13,duo===1440?'solid':'')+'</span>':''}</span>${holiday(key)?'<span class="holiday-label" title="'+esc(holiday(key))+'">'+esc(holiday(key))+'</span>':''}
    <span class="day-marks">${marks.slice(0,3).map(e=>`<span class="cal-mark" style="--type:${typeOf(e).color};--p:${colorOf(e.who)}">${icon(typeOf(e).icon,12)}<b>${esc(e.title)}</b></span>`).join('')}${marks.length>3?'<span class="more">+'+(marks.length-3)+'</span>':''}</span><span class="day-tracks">${dayTracks(key)}</span></button>`;
  }
  return '<div class="month-grid">'+html+'</div>';
}
function weekGrid(period,events) {
  let html='';
  for(let key=period.from;key<=period.to;key=shiftDay(key,1)){
    const marks=events.filter(e=>covers(e,key)), duo=togetherMinutes(key);
    html+=`<article class="week-day ${key===selDay?'chosen':''} ${key===todayKey()?'current':''}"><button class="week-date" data-act="day" data-arg="${key}" aria-label="${fmtLong(key)}"><span>${cap(fmtDate(key,{weekday:'short'}))}</span><b>${+key.slice(8)}</b>${duo?icon('heart',15,'solid'):''}</button><div class="week-body">${holiday(key)?'<p class="holiday-text">'+esc(holiday(key))+'</p>':''}
    ${marks.length?rowsHtml(marks,key):'<p class="muted small">Aucun événement</p>'}<div class="week-tracks">${dayTracks(key)}</div></div><button class="icon-btn week-add" data-act="new" data-arg="${key}" aria-label="Ajouter le ${fmtLong(key)}">${icon('plus',18)}</button></article>`;
  }
  return '<div class="week-grid">'+html+'</div>';
}
function dayDetail() {
  const key=selDay, list=dayEvents(key).filter(applies), duo=togetherRanges(key);
  return `<aside class="card day-detail"><div class="detail-heading"><div><span class="eyebrow">Journée sélectionnée</span><h2>${fmtLong(key)}</h2></div><button class="icon-btn" data-act="new" data-arg="${key}" aria-label="Ajouter ce jour">${icon('plus',19)}</button></div>
    ${holiday(key)?'<p class="holiday-text">'+esc(holiday(key))+' · Jour férié France</p>':''}
    <div class="detail-locations">${Object.keys(PEOPLE).map(p=>`<div class="detail-person">${avatar(p,'tiny')}<div><strong>${PEOPLE[p].n}</strong><p>${esc(planLabel(p,key))}</p></div></div>`).join('')}</div>
    ${duo.length?`<div class="together-detail">${icon('heart',17,'solid')}<div><strong>Ensemble · ${fmtDur(togetherMinutes(key))}</strong><small>${duo.map(r=>esc(r.place)+' · '+fmtTime(r.from)+' – '+fmtTime(r.to)).join(' / ')}</small></div></div>`:''}
    <div class="detail-events"><h3>Événements (${list.length})</h3>${list.length?rowsHtml(list,key):'<p class="muted small">Aucun événement ce jour-là.</p>'}</div>
    ${addBtn(key,'Ajouter ce jour')}`+'</aside>';
}
function viewCal(){
  const period=displayPeriod(), events=occurrences(EV,period.from,period.to).filter(applies);
  return pageHead('Calendrier','Retrouvez les trajets et le planning de chacun.',addBtn())+
    `<div class="calendar-controls">${filterBar()}<div class="seg-view"><button data-act="calmode" data-arg="month" class="${calMode==='month'?'selected':''}" aria-pressed="${calMode==='month'}">Mois</button><button data-act="calmode" data-arg="week" class="${calMode==='week'?'selected':''}" aria-pressed="${calMode==='week'}">Semaine</button></div></div>
    <div class="calendar-layout"><section class="card calendar-card"><div class="calendar-nav"><div class="month-title"><h2>${period.label}</h2><span class="muted small">${events.length} événement(s)</span></div><div class="calendar-buttons"><button class="btn today-button" data-act="today">Aujourd’hui</button><button class="icon-btn" data-act="period" data-arg="-1" aria-label="Période précédente">${icon('left',19)}</button><button class="icon-btn" data-act="period" data-arg="1" aria-label="Période suivante">${icon('right',19)}</button></div></div>
    ${calMode==='month'?monthGrid(period,events):weekGrid(period,events)}
    <div class="calendar-legend"><span>${avatar('florian','micro')} Florian</span><span>${avatar('kaoutar','micro')} Kaoutar</span><span>${icon('heart',15)} Ensemble</span><span><i class="legend-line"></i> Trajets : temps hors domicile</span></div></section>${dayDetail()}</div>`;
}
function agendaRows() {
  const from=horizon===-1?shiftDay(todayKey(),-90):todayKey(), to=horizon===-1?todayKey():shiftDay(todayKey(),horizon-1);
  const q=search.trim().toLocaleLowerCase('fr');
  const list=occurrences(EV,from,to).filter(applies).filter(e=>!q||[e.title,e.notes,e.location,typeOf(e).label,peopleText(e),e.from_place,e.to_place].some(x=>String(x||'').toLocaleLowerCase('fr').includes(q)));
  const groups=new Map();
  for(const e of list){const key=e.start_date<from?from:e.start_date;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(e);}
  return `<p class="result-count">${list.length} événement(s)</p>${list.length?[...groups].map(([k,rows])=>`<section class="agenda-group"><h2>${fmtLong(k)}${k===todayKey()?' · Aujourd’hui':''}</h2><div class="card event-list">${rowsHtml(rows)}</div></section>`).join(''):empty('Aucun événement trouvé','Modifiez les filtres ou ajoutez un événement.',addBtn())}`;
}
function viewAgenda(){
  return pageHead('Événements','Tout votre planning, en une seule liste.',addBtn())+
    `<div class="card agenda-filters"><label class="search-field">${icon('search',21)}<input id="search" type="search" placeholder="Rechercher un événement, un lieu…" value="${esc(search)}" aria-label="Rechercher un événement"></label><label class="select-filter"><span class="sr-only">Période</span><select id="horizon" aria-label="Période">${[[30,'30 prochains jours'],[90,'90 prochains jours'],[365,'12 prochains mois'],[-1,'90 derniers jours']].map(([k,v])=>`<option value="${k}" ${horizon===k?'selected':''}>${v}</option>`).join('')}</select></label>${filterBar()}</div><div id="agenda-results">${agendaRows()}</div>`;
}
/* ===================== Trajets, comparateurs et réglages ===================== */
function viewPrix() {
  const trips=occurrences(EV,todayKey(),shiftDay(todayKey(),365)).filter(isMove);
  return pageHead('Trajets & prix','Planifiez vos déplacements et comparez les offres.',addBtn())+
    `<div class="price-layout"><section class="card price-card"><h2>Comparer les prix</h2><p class="muted small">Préparez votre recherche de billets.</p><div class="field-grid">
    <label class="field">Départ<input id="pf" value="GVA"></label><label class="field">Arrivée<input id="pt" value="CDG"></label><label class="field">Aller<input id="pd" type="date" value="${shiftDay(todayKey(),14)}"></label><label class="field">Retour (facultatif)<input id="pr" type="date"></label></div>
    <div class="pills"><button class="pill" data-act="route" data-arg="GVA>CDG">Genève → Paris</button><button class="pill" data-act="route" data-arg="CDG>GVA">Paris → Genève</button></div><button class="btn primary full" data-act="links">${icon('search',18)} Comparer</button><div id="lk"></div><p class="small muted">Les tarifs et horaires sont disponibles directement sur les comparateurs.</p></section>
    <section><div class="section-title"><h2>Déplacements à venir</h2></div><div class="card event-list">${trips.length?rowsHtml(trips.slice(0,12)):empty('Aucun trajet planifié','',addBtn())}</div></section></div>`;
}
function buildLinks() {
  const from=$('pf').value.trim().toUpperCase(),to=$('pt').value.trim().toUpperCase(),out=$('pd').value,back=$('pr').value;
  if(!from||!to||!out) return toast('Indique le départ, l’arrivée et la date.');
  if(back&&back<out)return toast('Le retour doit être après l’aller.');
  const short=s=>s.slice(2).replace(/-/g,'');
  const links=[
    ['plane','Google Flights','https://www.google.com/travel/flights?q='+encodeURIComponent(`Flights from ${from} to ${to} on ${out}${back?' returning '+back:''}`)],
    ['plane','Skyscanner',`https://www.skyscanner.fr/transport/vols/${encodeURIComponent(from.toLowerCase())}/${encodeURIComponent(to.toLowerCase())}/${short(out)}/${back?short(back)+'/':''}`],
    ['train','SNCF Connect','https://www.sncf-connect.com/'],['train','Trainline','https://www.thetrainline.com/fr'],['train','Omio','https://www.omio.fr/']];
  $('lk').innerHTML=links.map(([ic,n,url])=>`<a class="comparison-link" target="_blank" rel="noopener noreferrer" href="${esc(url)}">${icon(ic,19)}<strong>${n}</strong>${icon('ext',16)}</a>`).join('');
}
function viewMe() {
  return pageHead('Réglages','Votre espace et les options du planning.')+
    `<div class="settings-grid"><section class="card settings-card"><h2>Compte</h2><div class="setting-line">${avatar('florian')}${avatar('kaoutar')}<div><strong>Florian & Kaoutar</strong><p class="muted small">${esc(user.email)}</p></div></div><button class="btn danger" data-act="logout">${icon('out',18)} ${demo?'Quitter la démo':'Se déconnecter'}</button></section>
    <section class="card settings-card"><h2>Synchronisation</h2>${syncBadge()}<p class="muted">${demo?'Les modifications de la démonstration sont enregistrées localement.':online?'Les événements sont partagés via Supabase.':'Les données mises en cache sont visibles hors ligne ; les modifications exigent une connexion.'}</p><button class="btn" data-act="reload">${icon('refresh',18)} Actualiser</button>${!demo&&!schemaReady?'<p class="notice">Migration requise : exécutez supabase.sql dans le SQL Editor de votre projet Supabase, puis actualisez.</p>':''}</section>
    <section class="card settings-card"><h2>Vos données</h2><p class="muted">Exportez le planning pour le sauvegarder ou l’importer dans un autre calendrier.</p><div class="setting-actions"><button class="btn" data-act="export">${icon('down',18)} JSON</button><button class="btn" data-act="ics">${icon('cal',18)} Calendrier .ics</button></div></section>
    <section class="card settings-card"><h2>Installer « À deux »</h2><p class="muted">iPhone : bouton Partager, puis « Sur l’écran d’accueil ». Android : menu du navigateur, puis « Installer l’application ».</p>${demo?'<button class="btn" data-act="reset-demo">Réinitialiser la démo</button>':''}</section></div>`;
}
function downloadFile(content,name,mime){
  const a=document.createElement('a'), url=URL.createObjectURL(new Blob([content],{type:mime}));
  a.href=url; a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function exportJson(){downloadFile(JSON.stringify(EV,null,2),'a-deux-'+todayKey()+'.json','application/json');}
const icsEscape=s=>String(s||'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
function icsContent(rows){
  const date=d=>d.replace(/-/g,'');
  const time=t=>hm(t).replace(':','')+'00';
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//A deux//Planning FR//FR','CALSCALE:GREGORIAN'];
  for(const e of rows){
    if(!e.start_date)continue;
    const a=hm(isMove(e)?e.out_dep:e.start_time),b=hm(isMove(e)?(e.end_date?e.ret_arr||e.ret_dep:e.out_arr):e.end_time);
    let end=lastDay(e);
    if(isMove(e)&&b)end=(legs(e).ret?.arr||legs(e).out.arr).slice(0,10);
    const startDate=date(e.start_date);
    lines.push('BEGIN:VEVENT','UID:'+icsEscape(e.id)+'@a-deux','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z'),'SUMMARY:'+icsEscape(e.title+' — '+peopleText(e)));
    if(a){
      lines.push('DTSTART:'+startDate+'T'+time(a));
      if(b)lines.push('DTEND:'+date(end)+'T'+time(b));
      else if(end!==e.start_date)lines.push('DTEND:'+date(shiftDay(end,1))+'T000000');
    }else{
      lines.push('DTSTART;VALUE=DATE:'+startDate,'DTEND;VALUE=DATE:'+date(shiftDay(end,1)));
    }
    const repeat=repeatOf(e);
    if(repeat!=='none'){
      const until=e.repeat_until?(a?date(e.repeat_until)+'T235959':date(e.repeat_until)):'';
      lines.push('RRULE:FREQ='+repeat.toUpperCase()+(until?';UNTIL='+until:''));
    }
    if(e.location||e.to_place)lines.push('LOCATION:'+icsEscape(e.location||e.to_place));
    if(e.notes)lines.push('DESCRIPTION:'+icsEscape(e.notes));
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');return lines.join('\r\n')+'\r\n';
}
function exportIcs(){downloadFile(icsContent(EV),'a-deux-'+todayKey()+'.ics','text/calendar;charset=utf-8');}

/* ===================== Formulaire événement ===================== */
function openEvent(id,date,initialType) {
  const stored=id?EV.find(x=>String(x.id)===String(id)):null;
  if(id&&!stored)return toast('Événement introuvable.');
  const e=stored||{title:'',who:filter==='all'?'florian':filter,type:initialType||'visite',start_date:date||todayKey(),end_date:'',from_place:'',to_place:'',status:'decide',comes:'none',notes:'',recurrence:initialType==='anniversaire'?'yearly':'none'};
  const names=Object.fromEntries(Object.entries(PEOPLE).map(([k,p])=>[k,p.n]));
  const seg=(name,options,current)=>`<div class="choice-group">${Object.entries(options).map(([k,label])=>`<label class="choice"><input type="radio" name="${name}" value="${k}" ${k===current?'checked':''}><span>${PEOPLE[k]?avatar(k,'micro'):''}${esc(label)}</span></label>`).join('')}</div>`;
  const input=(name,label,value,kind='text',extra='')=>`<label class="field" for="f-${name}">${label}<input id="f-${name}" name="${name}" type="${kind}" value="${esc(value||'')}" ${extra}></label>`;
  const time=(name,label,value)=>input(name,label,hm(value),'time');
  const categoryOptions=Object.entries(GROUPS).filter(([k])=>k!=='all').map(([g,label])=>`<optgroup label="${label}">${Object.entries(TYPES).filter(([,t])=>t.group===g).map(([k,t])=>`<option value="${k}" ${k===e.type?'selected':''}>${t.label}</option>`).join('')}</optgroup>`).join('');
  $('dlg').innerHTML=`<form id="f" class="event-form"><header class="dialog-header"><div><h2>${id?'Modifier l’événement':'Nouvel événement'}</h2><p>${stored&&repeatOf(e)!=='none'?'Les modifications concernent toute la série.':'Ajoutez un moment à votre planning partagé.'}</p></div><button type="button" class="icon-btn" data-act="close" aria-label="Fermer">${icon('close',22)}</button></header>
   <div class="dialog-body"><label class="field">Catégorie<select name="type" id="f-type">${categoryOptions}</select></label>
   ${input('title','Titre',e.title,'text','required maxlength="120" placeholder="Ex. Week-end, télétravail, rendez-vous"')}
   <fieldset><legend>Personne concernée</legend>${seg('who',names,e.who)}</fieldset>
   <fieldset><legend id="comes-label">Participant supplémentaire</legend>${seg('comes',{none:'Aucun',...names},e.comes||'none')}</fieldset>
   <div class="field-grid">${input('start_date','Date de début',e.start_date,'date','required')}${input('end_date','Date de fin (facultative)',e.end_date,'date')}</div>
   <section id="travel" class="form-section"><h3>${icon('train',18)} Déplacement</h3><div class="field-grid">${input('from_place','Départ',e.from_place)}${input('to_place','Destination',e.to_place)}</div><h4>Aller</h4><div class="field-grid">${time('out_dep','Départ',e.out_dep)}${time('out_arr','Arrivée',e.out_arr)}</div><p class="hint" id="dur-out"></p><div id="return-section"><h4>Retour</h4><div class="field-grid">${time('ret_dep','Départ',e.ret_dep)}${time('ret_arr','Arrivée',e.ret_arr)}</div><p class="hint" id="dur-ret"></p></div><p class="hint" id="recap"></p></section>
   <section id="personal" class="form-section"><h3>${icon('clock',18)} Horaires et récurrence</h3><div class="field-grid">${time('start_time','Heure de début',e.start_time)}${time('end_time','Heure de fin',e.end_time)}</div>${input('location','Lieu (facultatif)',e.location)}
   <label class="field">Répéter<select name="recurrence" id="f-recurrence"><option value="none" ${repeatOf(e)==='none'?'selected':''}>Ne pas répéter</option><option value="weekly" ${repeatOf(e)==='weekly'?'selected':''}>Chaque semaine</option><option value="yearly" ${repeatOf(e)==='yearly'?'selected':''}>Chaque année</option></select></label><div id="repeat-until">${input('repeat_until','Répéter jusqu’au (facultatif)',e.repeat_until,'date')}</div><p class="hint" id="repeat-hint"></p></section>
   <fieldset><legend>Statut</legend>${seg('status',STATUS,STATUS[e.status]?e.status:'decide')}</fieldset>
   <label class="field">Notes<textarea name="notes" rows="3" placeholder="Informations utiles, réservation, organisation…">${esc(e.notes)}</textarea></label>
   <p class="form-error" id="form-error" role="alert" hidden></p></div>
   <footer class="dialog-footer">${id?'<button type="button" class="btn danger" id="del">Supprimer</button>':'<button type="button" class="btn" data-act="close">Annuler</button>'}<button type="submit" class="btn primary" id="save">${icon('check',18)} Enregistrer</button></footer></form>`;
  const form=$('f');formBusy=false;
  form.addEventListener('input',syncForm);form.addEventListener('change',ev=>{
    if(ev.target.name==='type'&&ev.target.value==='anniversaire')form.recurrence.value='yearly';
    syncForm();
  });
  syncForm();
  form.onsubmit=async ev=>{
    ev.preventDefault(); if(formBusy)return;
    const data=Object.fromEntries(new FormData(form)),moves=Boolean(TYPES[data.type]?.move);
    const errorEl=$('form-error');
    const fail=msg=>{errorEl.textContent=msg;errorEl.hidden=false;};
    errorEl.hidden=true;
    if(!data.title.trim())return fail('Indiquez un titre.');
    if(data.end_date&&data.end_date<data.start_date)return fail('La date de fin doit être postérieure ou égale à la date de début.');
    if(!moves&&data.start_time&&data.end_time&&(!data.end_date||data.end_date===data.start_date)&&data.end_time<=data.start_time)return fail('L’heure de fin doit être après l’heure de début.');
    if(!moves&&data.end_time&&!data.start_time)return fail('Indiquez aussi une heure de début.');
    if(!moves&&data.recurrence!=='none'&&data.repeat_until&&data.repeat_until<data.start_date)return fail('La fin de répétition doit être après le début.');
    if(!moves&&data.recurrence==='weekly'&&data.end_date&&dayDiff(data.start_date,data.end_date)>=7)return fail('Une répétition hebdomadaire doit durer moins de 7 jours.');
    const row={title:data.title.trim(),who:data.who,type:data.type,start_date:data.start_date,end_date:data.end_date||null,status:data.status,comes:data.comes===data.who?'none':data.comes||'none',notes:data.notes,from_place:moves?(data.from_place.trim()||PEOPLE[data.who].city):'',to_place:moves?(data.to_place.trim()||PEOPLE[otherKey(data.who)].city):'',out_dep:moves?data.out_dep||null:null,out_arr:moves?data.out_arr||null:null,ret_dep:moves&&data.end_date?data.ret_dep||null:null,ret_arr:moves&&data.end_date?data.ret_arr||null:null,updated_at:new Date().toISOString()};
    if(moves&&row.end_date){const {out,ret}=legs(row);if(ret.dep<out.arr)return fail('Le retour doit être après l’arrivée de l’aller.');}
    const extended={start_time:moves?null:data.start_time||null,end_time:moves?null:data.end_time||null,location:moves?'':data.location.trim(),recurrence:moves?'none':data.recurrence,repeat_until:!moves&&data.recurrence!=='none'?data.repeat_until||null:null};
    const newer=!['visite','train','avion','voiture','tt','reunion','autre'].includes(data.type)||extended.start_time||extended.end_time||extended.location||extended.recurrence!=='none';
    if(newer&&!schemaReady&&!demo)return fail('Exécutez la migration supabase.sql pour activer cette fonctionnalité.');
    if(schemaReady||demo)Object.assign(row,extended);
    // Détecter un chevauchement de rendez-vous horaires sans bloquer les cas légitimes.
    if(!moves&&row.start_time&&row.end_time&&(!row.end_date||row.end_date===row.start_date)){
      const overlaps=dayEvents(row.start_date).filter(x=>String(x.id)!==String(id)&&!isMove(x)&&participants(x).some(p=>participants(row).includes(p))&&hm(x.start_time)&&hm(x.end_time)&&hm(x.start_time)<row.end_time&&row.start_time<hm(x.end_time));
      if(overlaps.length&&!confirm('Attention : chevauchement avec « '+overlaps[0].title+' ». Enregistrer quand même ?'))return;
    }
    formBusy=true;$('save').disabled=true;
    try{
      if(demo){
        const newRow={...row,id:id||'demo-'+Date.now()};
        setEvents(id?EV.map(x=>String(x.id)===String(id)?{...x,...newRow}:x):[...EV,newRow]);writeLocal(demoKey,EV);
      }else{
        const {error}=id?await sb.from('events').update(row).eq('id',id):await sb.from('events').insert(row);
        if(error)return fail('Enregistrement impossible : '+error.message);
      }
      $('dlg').close();toast('Événement enregistré.');load();
    }catch{fail('Connexion indisponible. Réessayez.');}
    finally{formBusy=false;if($('save'))$('save').disabled=false;}
  };
  if(id)$('del').onclick=async()=>{
    if(formBusy||!confirm(repeatOf(e)!=='none'?'Supprimer toute la série récurrente ?':'Supprimer cet événement ?'))return;
    formBusy=true;
    try{
      if(demo){setEvents(EV.filter(x=>String(x.id)!==String(id)));writeLocal(demoKey,EV);}
      else{const{error}=await sb.from('events').delete().eq('id',id);if(error)return toast(error.message);}
      $('dlg').close();toast('Événement supprimé.');load();
    }catch{toast('Suppression impossible.');}
    finally{formBusy=false;}
  };
  $('dlg').showModal();$('f-type').focus();
}
function syncForm(){
  const f=$('f');if(!f)return;
  const moves=Boolean(TYPES[f.type.value]?.move),start=f.start_date.value,end=f.end_date.value;
  $('travel').hidden=!moves;$('personal').hidden=moves;
  $('return-section').hidden=!end;$('repeat-until').hidden=f.recurrence.value==='none';
  $('comes-label').textContent=moves?'Autre participant (facultatif)':'Participant supplémentaire';
  // Ne pas sélectionner deux fois la même personne.
  for(const item of f.querySelectorAll('input[name="comes"]')){
    item.disabled=item.value===f.who.value;
    if(item.disabled&&item.checked)f.querySelector('input[name="comes"][value="none"]').checked=true;
  }
  f.end_date.min=start;f.repeat_until.min=start;
  $('f-from_place').placeholder=PEOPLE[f.who.value]?.city||'';
  $('f-to_place').placeholder=PEOPLE[otherKey(f.who.value)]?.city||'';
  $('repeat-hint').textContent=f.recurrence.value==='weekly'&&start?'Chaque '+fmtDate(start,{weekday:'long'})+'.':f.recurrence.value==='yearly'?'Même date chaque année.':'Sans horaires, l’événement compte comme journée entière.';
  if(!moves)return;
  for(const [a,b,box] of [['out_dep','out_arr','dur-out'],['ret_dep','ret_arr','dur-ret']]){
    const x=hm(f[a].value),y=hm(f[b].value);
    $(box).textContent=x&&y?'Durée : '+fmtDur((mins(y)-mins(x)+1440)%1440)+(y<x?' · arrivée le lendemain':''):'';
  }
  $('recap').textContent=end?'Les dates et horaires servent à calculer la présence et le temps ensemble.':'Sans retour, la personne reste à destination jusqu’au trajet suivant.';
}

/* ===================== Actions ===================== */
const ACTIONS={
  tab:k=>{tab=k;render();window.scrollTo?.(0,0);},
  filter:k=>{filter=k;render();},
  day:k=>{selDay=k;if(calMode==='month'&&(new Date(k+'T12:00').getMonth()!==cursor.getMonth()||new Date(k+'T12:00').getFullYear()!==cursor.getFullYear()))cursor=new Date(k+'T12:00');render();if(window.innerWidth<680)document.querySelector('.day-detail')?.scrollIntoView({block:'start',behavior:'smooth'});},
  jump:k=>{tab='cal';cursor=new Date(k+'T12:00');selDay=k;render();window.scrollTo?.(0,0);},
  calmode:k=>{calMode=k;cursor=new Date(selDay+'T12:00');render();},
  period:n=>{cursor=calMode==='week'?new Date(shiftDay(iso(cursor),Number(n)*7)+'T12:00'):new Date(cursor.getFullYear(),cursor.getMonth()+Number(n),1);selDay=iso(cursor);render();},
  today:()=>{cursor=new Date();selDay=todayKey();render();},
  new:d=>openEvent(null,d||((tab==='cal')?selDay:todayKey())),
  quick:t=>openEvent(null,todayKey(),t),
  open:id=>openEvent(id),close:()=>{if(!formBusy)$('dlg').close();},
  links:buildLinks,
  route:arg=>{const[a,b]=arg.split('>');$('pf').value=a;$('pt').value=b;buildLinks();},
  reload:()=>{load();toast(demo?'Démonstration actualisée.':'Actualisation du planning…');},
  export:exportJson,ics:exportIcs,
  logout:async()=>{if(demo){window.location.href='./index.html';}else{
    try{localStorage.removeItem(accountKey());localStorage.removeItem('ev_cache');}catch{}
    await sb?.auth.signOut();
  }},
  'reset-demo':()=>{if(confirm('Réinitialiser toutes les données fictives ?')){setEvents(demoEvents());writeLocal(demoKey,EV);render();}},
};
document.addEventListener('click',ev=>{
  const el=ev.target.closest('[data-act]');if(!el)return;
  const run=ACTIONS[el.dataset.act];if(run){ev.preventDefault();run(el.dataset.arg,el);}
});
document.addEventListener('change',ev=>{
  if(ev.target.id==='category'){category=ev.target.value;render();}
  if(ev.target.id==='horizon'){horizon=Number(ev.target.value);$('agenda-results').innerHTML=agendaRows();}
});
document.addEventListener('input',ev=>{if(ev.target.id==='search'){search=ev.target.value;$('agenda-results').innerHTML=agendaRows();}});
$('dlg').addEventListener('click',ev=>{if(ev.target===$('dlg')&&!formBusy)$('dlg').close();});
$('dlg').addEventListener('cancel',ev=>{if(formBusy)ev.preventDefault();});
init();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
