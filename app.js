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

/* Jours fériés de France et de Genève, calculés pour n'importe quelle année. */
const HOL_FR = { '01-01':"Jour de l'An", '05-01':'Fête du travail', '05-08':'Victoire 1945', '07-14':'Fête nationale', '08-15':'Assomption', '11-01':'Toussaint', '11-11':'Armistice', '12-25':'Noël' };
const HOL_GE = { '01-01':"Jour de l'An", '08-01':'Fête nationale suisse', '12-25':'Noël', '12-31':'Restauration de la République' };
function easter(y) {
  const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),n=h+l-7*m+114;
  return `${y}-${pad(Math.floor(n/31))}-${pad(n%31+1)}`;
}
const holCache = {};
function mobileHolidays(y) {
  if (holCache[y]) return holCache[y];
  const p=easter(+y), both={[shiftDay(p,1)]:'Lundi de Pâques',[shiftDay(p,39)]:'Ascension',[shiftDay(p,50)]:'Lundi de Pentecôte'};
  let jeune=`${y}-09-01`; while(new Date(jeune+'T12:00').getDay()) jeune=shiftDay(jeune,1); // premier dimanche de septembre
  return holCache[y]={fr:both, ge:{...both,[shiftDay(p,-2)]:'Vendredi saint',[shiftDay(jeune,4)]:'Jeûne genevois'}};
}
const holidayIn = (key, pays) => mobileHolidays(key.slice(0,4))[pays][key] || (pays==='fr'?HOL_FR:HOL_GE)[key.slice(5)] || '';
function holiday(key) {
  const fr=holidayIn(key,'fr'), ge=holidayIn(key,'ge');
  return fr&&ge ? fr : fr ? fr+' (France)' : ge ? ge+' (Genève)' : '';
}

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
  copy: '<rect x="8.5" y="8.5" width="12.5" height="12.5" rx="2.5"/><path d="M4.5 15.5A1.5 1.5 0 0 1 3 14V5a2 2 0 0 1 2-2h9a1.5 1.5 0 0 1 1.5 1.5"/>',
  share: '<path d="M4 12.5V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6.5"/><polyline points="16 6.5 12 2.5 8 6.5"/><path d="M12 2.5V15"/>',
  swap: '<path d="M7 4v16M3.5 7.5 7 4l3.5 3.5M17 20V4M13.5 16.5 17 20l3.5-3.5"/>',
  spark: '<path d="M12 3l1.9 5.6L19.5 10.500l-5.6 1.9L12 18l-1.900-5.600L4.500 10.500l5.600-1.900z"/><path d="M19 16v5M16.500 18.500h5"/>',
  wallet: '<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5"/><path d="M16.500 14h.010"/>',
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

/* Comparaison sans accents ni majuscules : « Geneve » et « Genève » sont le même endroit. */
const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const ALIAS = { geneva:'geneve', gva:'geneve', 'geneve aeroport':'geneve', 'geneve cornavin':'geneve', 'gare de geneve':'geneve', 'geneve, suisse':'geneve', 'gare de soissons':'soissons', 'soissons, france':'soissons' };
const norm = s => { const f = fold(s); return ALIAS[f] || f; };
const samePlace = (a, b) => a != null && b != null && norm(a) !== '' && norm(a) === norm(b);
const otherKey = p => Object.keys(PEOPLE).find(k => k !== p);

/* ===================== État ===================== */

const memo = { // petits réglages gardés sur cet appareil
  get(k) { try { return localStorage.getItem('a-deux-' + k) || ''; } catch { return ''; } },
  set(k, v) { try { v ? localStorage.setItem('a-deux-' + k, v) : localStorage.removeItem('a-deux-' + k); } catch {} },
};
const demo = /[?&]demo=1(?:&|$)/.test(window.location?.search || '');
const srv = !demo && window.Serveur || null;

let user = null, EV = [], online = false, veille = null, version = -1, loadSeq = 0;
let tab = 'home', cursor = new Date(), filter = 'all', category = 'all', selDay = todayKey();
let calMode = window.innerWidth && window.innerWidth < 680 ? 'week' : 'month';
let search = '', horizon = 90, formBusy = false, loaded = false, formDirty = false, groupSeries = true;
let me = PEOPLE[memo.get('moi')] ? memo.get('moi') : '', shownDay = todayKey(), allAlerts = false, fluxCode, comptes, inviteRole = '', meteo = null;
let price = { from:'GVA', to:'CDG', out:'', back:'', show:false };
let invite = '', inviteCode = window.location?.hash?.match(/^#invitation=([0-9a-f]{48})$/)?.[1] || '';
const isMove = e => Boolean(TYPES[e.type]?.move);
/* Droits : un compte « lecture » voit tout et ne modifie rien. Le serveur le vérifie aussi. */
const canEdit = () => user?.role !== 'lecture';
const participants = e => [...new Set([e.who, e.comes].filter(p => PEOPLE[p]))];
const applies = e => (filter === 'all' || participants(e).includes(filter)) &&
  (category === 'all' || TYPES[e.type]?.group === category);
const colorOf = who => PEOPLE[who]?.c || 'var(--faint)';
const typeOf = e => TYPES[e.type] || TYPES.autre;
const repeatOf = e => !isMove(e) && ['weekly','yearly'].includes(e.recurrence) ? e.recurrence : 'none';
const isoDow = key => (new Date(`${key}T12:00`).getDay() + 6) % 7 + 1; // lundi = 1
const weekDays = e => [...new Set(String(e.week_days || '').replace(/[^1-7]/g, ''))].map(Number).sort();
const skipped = e => String(e.skip_dates || '').split(',').filter(Boolean);
const nowHM = () => pad(new Date().getHours()) + ':' + pad(new Date().getMinutes());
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
    const skip = new Set(skipped(e));
    const add = date => {
      if (repeat !== 'none' && skip.has(date)) return;
      if (date < e.start_date || (repeat !== 'none' && e.repeat_until && date > e.repeat_until)) return;
      const end = shiftDay(date, duration);
      if (date > to || end < from) return;
      result.push({ ...e, start_date: date, end_date:e.end_date ? end : null, series_start:e.start_date });
    };
    if (repeat === 'weekly') {
      const days = weekDays(e), step = 7 * Math.max(1, Number(e.week_step) || 1), monday = weekStart(e.start_date);
      const list = days.length ? days : [isoDow(e.start_date)];
      const first = Math.max(0, Math.floor(dayDiff(monday, shiftDay(from,-duration)) / step));
      for (let w=shiftDay(monday,first*step); w<=to; w=shiftDay(w,step)) {
        if (e.repeat_until && w > e.repeat_until) break;
        for (const d of list) add(shiftDay(w,d-1));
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

function toast(msg, action, run) {
  document.querySelector?.('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status');
  t.textContent = msg;
  if (action) {
    const b = document.createElement('button');
    b.textContent = action; b.onclick = () => { t.remove(); run(); };
    t.appendChild(b);
  }
  document.body.appendChild(t);
  setTimeout(() => t.remove(), action ? 8000 : 3200);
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
  const list = [], trips = [];

  for (const e of EV) {
    if (!isMove(e) || !e.start_date || !participants(e).includes(person)) continue;
    const dest = (e.to_place || '').trim() || PEOPLE[otherKey(e.who)].city;
    // Participant d'un trajet : il part aussi, sauf si la destination est déjà chez lui.
    if (e.who !== person && samePlace(dest, home)) continue;
    const base = e.who === person ? (e.from_place || '').trim() || home : home;
    trips.push({ e, dest, base, ...legs(e) });
  }

  for (const t of trips) {
    const { out, ret, dest, base } = t;
    if (out.dep && out.dep < out.arr) list.push({ at: out.dep, place: TRANSIT });
    list.push({ at: out.arr, place: dest });

    // Un autre départ avant la fin de ce séjour remplace ce retour (ex. Soissons puis Lisbonne le même jour).
    const next = ret && trips.some(o => o !== t && o.out.arr > out.arr && (o.out.dep || o.out.arr) <= ret.arr &&
      (o.ret ? o.ret.arr > ret.arr : o.e.start_date >= t.e.end_date && !samePlace(o.dest, base)));
    if (ret && !next) {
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

/* Périodes passées ensemble, d'un seul tenant même sur plusieurs jours. */
function togetherSpans(from, days) {
  const out = [];
  for (let i = 0; i < days; i++) {
    const d = shiftDay(from, i);
    for (const r of togetherRanges(d)) {
      const prev = out[out.length - 1];
      if (prev && r.from === '00:00' && prev.end === stamp(shiftDay(d, -1), '24:00') && samePlace(prev.place, r.place)) prev.end = stamp(d, r.to);
      else out.push({ start: stamp(d, r.from), end: stamp(d, r.to), place: r.place });
    }
  }
  return out;
}
const nightTogether = day => togetherRanges(day).some(r => r.to === '24:00');
const away = (person, day) => dayPlan(person, day).find(s => s.place !== TRANSIT && !isHome(person, s.place))?.place || '';

/* Points à surveiller : ce que le planning laisse deviner et que personne n'a noté. */
function alerts(key = todayKey()) {
  const out = [], add = (id, level, ic, text, detail, act, arg, date = '') => out.push({ id, level, ic, text, detail, act, arg, date });
  const short = k => fmtDate(k), rows = occurrences(EV, key, shiftDay(key, 60));
  const [a, b] = Object.keys(PEOPLE);
  for (let i = 0, last = -2; i < 120; i++) {
    const d = shiftDay(key, i);
    const cross = dayPlan(a, d).some(x => samePlace(x.place, PEOPLE[b].city) && dayPlan(b, d).some(y => samePlace(y.place, PEOPLE[a].city) && x.from < y.to && y.from < x.to));
    if (cross && last !== i - 1) add('croise-' + d, 'high', 'swap', 'Vous vous croisez !', `${short(d)} : chacun est prévu chez l’autre.`, 'jump', d);
    if (cross) last = i;
  }
  for (const p of Object.keys(PEOPLE)) {
    const mine = EV.filter(e => isMove(e) && e.who === p && e.start_date && lastDay(e) >= key).map(e => ({ e, ...legs(e) })).sort((x, y) => x.out.arr < y.out.arr ? -1 : 1);
    mine.forEach((x, i) => { const y = mine[i + 1]; if (y && x.ret && (y.out.dep || y.out.arr) < x.ret.dep && y.e.start_date < x.e.end_date) add(`double-${x.e.id}-${y.e.id}`, 'high', 'alert', `Deux trajets de ${PEOPLE[p].n} se chevauchent`, `« ${x.e.title} » et « ${y.e.title} »`, 'open', y.e.id); });
    for (const e of mine.map(x => x.e)) {
      const n = dayDiff(key, e.start_date);
      if (n >= 0 && n <= 30 && e.status !== 'reserve' && e.type !== 'voiture') add('reserver-' + e.id + '-' + e.start_date, n <= 10 ? 'high' : 'mid', 'train', n === 0 ? 'Départ aujourd’hui, rien de réservé' : `Trajet à réserver, départ dans ${n} jour${n > 1 ? 's' : ''}`, `${e.title} · ${short(e.start_date)}`, 'open', e.id);
    }
    const off = d => holidayIn(d, 'fr') || holidayIn(d, 'ge') || rows.some(e => participants(e).includes(p) && covers(e, d) && ['tt', 'conge', 'rtt', 'repos'].includes(e.type));
    const list = [];
    for (let i = 0; i < 45; i++) { const d = shiftDay(key, i); if (isWeekday(d) && dayPlan(p, d).every(s => !isHome(p, s.place)) && away(p, d) && !off(d)) list.push(d); }
    if (list.length) add('absence-' + p + '-' + list[0] + '-' + list.length, 'mid', 'monitor', `${PEOPLE[p].n} absent${p === 'kaoutar' ? 'e' : ''} ${list.length > 1 ? list.length + ' jours ouvrés' : 'un jour ouvré'}, sans congé ni télétravail`, `${list.slice(0, 3).map(short).join(', ')}${list.length > 3 ? '…' : ''} · ${away(p, list[0])}`, 'prefill', JSON.stringify({ type: 'tt', who: p, start_date: list[0] }), list[0]);
  }
  for (const e of rows) {
    const p = participants(e), where = q => segAt(dayPlan(q, e.start_date), hm(e.start_time) || '10:00').place;
    if (e.start_date < key) continue;
    if (['bureau', 'reunion'].includes(e.type)) for (const q of p) if (!isHome(q, where(q)) && !samePlace(where(q), e.location))
      add(`lieu-${e.id}-${e.start_date}-${q}`, 'high', 'alert', `${typeOf(e).label} : ${PEOPLE[q].n} sera ${where(q) === TRANSIT ? 'en route' : 'à ' + where(q)}`, `${e.title} · ${short(e.start_date)}`, 'open', e.id, e.start_date);
    const n = dayDiff(key, e.start_date);
    if (e.type === 'anniversaire' && n <= 14) add(`fete-${e.id}-${e.start_date}`, 'low', 'cake', n ? `Anniversaire dans ${n} jour${n > 1 ? 's' : ''}` : 'Anniversaire aujourd’hui !', `${e.title} · ${short(e.start_date)}`, 'open', e.id, e.start_date);
    if (e.type === 'echeance' && n <= 7) add(`echeance-${e.id}-${e.start_date}`, 'mid', 'check', n ? `Échéance dans ${n} jour${n > 1 ? 's' : ''}` : 'Échéance aujourd’hui', `${e.title} · ${short(e.start_date)}`, 'open', e.id, e.start_date);
  }
  if (EV.length && !togetherSpans(key, 28).length) add('vide-' + weekStart(key), 'mid', 'heart', 'Rien de prévu ensemble dans les 4 semaines', 'Voir les prochains week-ends possibles', 'tab', 'prix');
  const seen = new Set(memo.get('masques').split('|')), rank = { high: 0, mid: 1, low: 2 };
  return out.filter(x => !seen.has(x.id)).sort((x, y) => rank[x.level] - rank[y.level]);
}

/* Prochains week-ends : déjà ensemble, occupés, ou libres pour se voir. */
function weekends(key = todayKey(), count = 10) {
  const out = [];
  for (let sat = shiftDay(weekStart(key), 5); out.length < count; sat = shiftDay(sat, 7)) {
    const sun = shiftDay(sat, 1), fri = shiftDay(sat, -1);
    if (sun < key) continue;
    const busy = occurrences(EV, sat, sun).filter(e => !isMove(e) && ['reunion', 'bureau', 'rendezvous', 'famille', 'echeance'].includes(e.type));
    const elsewhere = Object.keys(PEOPLE).filter(p => away(p, sat) || away(p, sun));
    const place = togetherRanges(sat)[0]?.place || togetherRanges(sun)[0]?.place || '';
    out.push({ sat, sun, fri, place, busy, elsewhere, state: place ? 'ensemble' : elsewhere.length ? 'ailleurs' : busy.length ? 'occupe' : 'libre' });
  }
  return out;
}
const tripsOf = (p, from, to) => EV.filter(e => isMove(e) && e.who === p && e.start_date >= from && e.start_date <= to);
/* À qui le tour : la personne qui a le moins voyagé vers l'autre sur 6 mois passés et 3 à venir. */
function whoseTurn(key = todayKey()) {
  const n = p => tripsOf(p, shiftDay(key, -182), shiftDay(key, 91)).filter(e => samePlace(e.to_place || PEOPLE[otherKey(p)].city, PEOPLE[otherKey(p)].city)).length;
  const [a, b] = Object.keys(PEOPLE);
  return n(a) === n(b) ? '' : n(a) < n(b) ? a : b;
}
/* Ponts : le moins de congés possible autour de chaque jour férié. */
function bridges(from = todayKey(), days = 365) {
  const found = new Map();
  for (const pays of ['fr', 'ge']) {
    const off = d => !isWeekday(d) || Boolean(holidayIn(d, pays));
    for (let i = 0; i < days; i++) {
      const h = shiftDay(from, i); if (!isWeekday(h) || !holidayIn(h, pays)) continue;
      let a = h, b = h; const leave = [];
      const grow = () => { while (off(shiftDay(a, -1))) a = shiftDay(a, -1); while (off(shiftDay(b, 1))) b = shiftDay(b, 1); };
      grow();
      if (dayDiff(a, b) < 2) {
        const gap = dir => { let n = 1, k = dir < 0 ? a : b; while (!off(shiftDay(k, dir * n))) n++; return n - 1; };
        const dir = gap(-1) < gap(1) ? -1 : 1, n = gap(dir);
        for (let j = 1; j <= n; j++) leave.push(shiftDay(dir < 0 ? a : b, dir * j));
        if (dir < 0) a = shiftDay(a, -n); else b = shiftDay(b, n);
        leave.sort(); grow();
      }
      const id = a + b, prev = found.get(id);
      if (prev) prev.pays.add(pays); else found.set(id, { name: holidayIn(h, pays), a, b, days: dayDiff(a, b) + 1, leave, pays: new Set([pays]) });
    }
  }
  return [...found.values()].sort((x, y) => x.a.localeCompare(y.a));
}
const money = n => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: n % 1 ? 2 : 0 });
const spend = rows => rows.reduce((n, e) => n + (Number(e.price) || 0), 0);

/* ===================== Authentification et stockage ===================== */

const demoKey = 'a-deux-demo-v2';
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
    {title:'Week-end ensemble',who:'florian',type:'visite',start_date:shift(2),end_date:shift(4),from_place:'Genève',to_place:'Soissons',out_dep:'17:30',out_arr:'21:00',ret_dep:'16:00',ret_arr:'19:30',status:'reserve',price:'118',booking:'TGV 9764 · voiture 7'},
    {title:'Télétravail Kaoutar',who:'kaoutar',type:'tt',start_date:d,recurrence:'weekly',status:'decide'},
    {title:'Télétravail Florian',who:'florian',type:'tt',start_date:shift(1),recurrence:'weekly',week_days:'15',status:'decide'},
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
  if (!srv || !user) return;
  const seq=++loadSeq, uid=user.id;
  try {
    const {v,rows}=await srv.lire();
    if(seq!==loadSeq || user?.id!==uid) return;
    const changed=loaded&&online&&version>=0&&v!==version&&rows.some(r=>r.updated_by&&r.updated_by!==uid&&EV.find(x=>x.id===r.id)?.updated_at!==r.updated_at);
    online=true; loaded=true; version=v;
    setEvents(rows);
    if(!memo.get('vu')) memo.set('vu',new Date().toISOString());
    if(changed) toast('Le planning vient d’être mis à jour.');
    writeLocal(accountKey(),EV);
  } catch(e) { if(seq===loadSeq) {if(e.code===401)return useSession(null);online=false; loaded=true;} }
  if(seq===loadSeq) render();
}
// Regarde toutes les 20 secondes, page visible, si l'autre a changé quelque chose.
async function regarder() {
  if (!srv || !user || document.hidden || formBusy) return;
  try { const {v,role}=await srv.version(); if(role&&role!==(user.role||'complet')) useSession({...user,role}); if (v!==version || !online) load(); }
  catch(e) { if(e.code===401) useSession(null); else if(online) {online=false; if(!$('dlg')?.open) render();} }
}
function listen() { if (!veille && srv && user) veille=setInterval(regarder,20000); }
/* Raccourci de l'icône : ouvre directement le formulaire. */
function shortcut() {
  const t=window.location?.search?.match(/[?&]nouveau=(\w+)/)?.[1]; if(!t||!user) return;
  window.history.replaceState(null,'',window.location.pathname+(demo?'?demo=1':''));
  openEvent(null,todayKey(),TYPES[t]?t:'visite');
}
function useSession(next) {
  if (next?.id===user?.id) {
    if(next&&next.role&&next.role!==user.role){user=next;srv?.garder?.(next);invite='';comptes=undefined;if($('dlg')?.open)$('dlg').close();render();}
    return;
  }
  loadSeq++;
  if(veille) {clearInterval(veille);veille=null;}
  version=-1; invite='';
  user=next||null; online=false; loaded=false; fluxCode=undefined; comptes=undefined;
  setEvents(user?readLocal(accountKey())||[]:[]);
  if ($('dlg')?.open) $('dlg').close();
  render();
  if (user) {load(); listen();}
}
/* Le temps passe : l'accueil se met à jour chaque minute, tout le reste au changement de jour. */
function tick() {
  if(!user||document.hidden) return;
  const key=todayKey();
  if(key!==shownDay) { if(selDay===shownDay){selDay=key;cursor=new Date();} shownDay=key; if(!$('dlg')?.open) return render(); }
  if(tab==='home'&&$('live')) keepFocus(()=>{$('live').innerHTML=liveHome();});
}
/* Météo des deux villes et du prochain séjour (Open-Meteo, sans compte). Aucune donnée du planning n'est envoyée. */
const SKY=c=>c===0?['☀️','soleil']:c<=2?['🌤️','éclaircies']:c===3?['☁️','couvert']:c<=48?['🌫️','brouillard']:c<=57?['🌦️','bruine']:c<=67?['🌧️','pluie']:c<=77?['🌨️','neige']:c<=82?['🌧️','averses']:c<=86?['🌨️','averses de neige']:['⛈️','orage'];
function weather(place,key) {
  const i=meteo&&Object.values(PEOPLE).findIndex(p=>samePlace(p.city,place)), d=i>=0&&meteo?.[i]?.daily, n=d?d.time.indexOf(key):-1;
  if(!d||n<0||d.weather_code[n]==null) return '';
  const [ic,label]=SKY(d.weather_code[n]);
  return `<span class="weather" title="${label}">${ic} ${Math.round(d.temperature_2m_min[n])}° / ${Math.round(d.temperature_2m_max[n])}°<span class="sr-only">, ${label}</span></span>`;
}
async function loadWeather() {
  if(demo||typeof fetch!=='function') return;
  try { const old=JSON.parse(memo.get('meteo')||'null'); if(old&&Date.now()-old.t<108e5){meteo=old.d;return;} } catch {}
  try {
    const r=await fetch('https://api.open-meteo.com/v1/forecast?latitude=46.20,49.38&longitude=6.14,3.32&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Europe%2FParis&forecast_days=16');
    const d=await r.json(); if(!r.ok||!Array.isArray(d)) return;
    meteo=d; memo.set('meteo',JSON.stringify({t:Date.now(),d})); tick();
  } catch {}
}
const THEMES={auto:'Automatique',light:'Clair',dark:'Sombre'};
const HASH=()=>window.location?.hash?.slice(1)||'';
async function init() {
  if(NAV.some(n=>n[0]===HASH())) tab=HASH();
  window.addEventListener?.('popstate',()=>{const k=NAV.some(n=>n[0]===HASH())?HASH():'home';if(k!==tab){tab=k;render();}});
  window.addEventListener?.('online',()=>regarder());
  if(typeof setInterval==='function') setInterval(tick,30000);
  if(demo) {
    user={id:'demo',email:'Mode démonstration',role:/[?&]lecture=1/.test(window.location.search)?'lecture':'complet'};
    setEvents(readLocal(demoKey)||demoEvents());
    online=true; loaded=true; render(); shortcut(); return;
  }
  render();
  if(!srv) return;
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();loadWeather();regarder();}});
  loadWeather();
  const connu=srv.connu(); // hors ligne : on montre le planning gardé sur l'appareil
  if(connu&&!inviteCode){useSession(connu);shortcut();}
  try { const u=await srv.moi(); if(!inviteCode||u)useSession(u); }
  catch { if(!user)toast('Connexion au service indisponible.'); }
}

/* ===================== Composants communs ===================== */

const NAV = [['home','Accueil','home'],['cal','Calendrier','cal'],['agenda','Événements','list'],['prix','Trajets','train'],['me','Réglages','settings']];
const brand = () => '<span class="brand-icon">'+icon('heart',23)+'</span><span class="brand-label">À deux<small>Notre planning partagé</small></span>';
const nav = () => NAV.map(([k,label,ic])=>`<button class="nav-link ${tab===k?'active':''}" data-act="tab" data-arg="${k}" ${tab===k?'aria-current="page"':''}>${icon(ic,21)}<span>${label}</span></button>`).join('');
const syncBadge=()=>`<span class="sync-badge"><span class="sync-dot ${online?'':'off'}"></span>${demo?'Démonstration':!loaded?'Chargement…':online?'Synchronisé':'Hors ligne'}</span>`;
const pageHead=(title,desc,action='')=>`<header class="page-head"><div><h1>${title}</h1><p class="sub">${desc}</p></div>${action}</header>`;
const addBtn=(date='',label='Nouvel événement')=>!canEdit()?'':`<button class="btn primary" data-act="new" data-arg="${esc(date)}">${icon('plus',18)}<span>${label}</span></button>`;
const avatar=(p,size='')=>`<span class="avatar ${size}" style="--p:${colorOf(p)}">${PEOPLE[p]?.n[0]||'?'}</span>`;
const peopleText=e=>participants(e).map(p=>PEOPLE[p].n).join(' & ');
const empty=(title,desc='',button='')=>`<div class="empty"><span class="empty-icon">${icon('cal',26)}</span><strong>${title}</strong>${desc?'<p>'+desc+'</p>':''}${button}</div>`;
const typeBadge=e=>`<span class="type-badge" style="--type:${typeOf(e).color}">${icon(typeOf(e).icon,14)}${esc(typeOf(e).label)}</span>`;

/* Redessiner ne doit pas faire perdre le champ ou le bouton en cours d'utilisation. */
function keepFocus(draw) {
  const el=document.activeElement, id=el?.id, act=el?.dataset?.act, arg=el?.dataset?.arg;
  const text=el?.tagName==='INPUT'&&/^(text|search)$/.test(el.type)?[el.selectionStart,el.selectionEnd]:null;
  draw();
  if(!el||el===document.body||document.activeElement===el||!(id||act)||$('dlg')?.open) return;
  const next=id?$(id):[...document.querySelectorAll('[data-act="'+act+'"]')].find(x=>x.dataset.arg===arg);
  next?.focus?.({preventScroll:true}); if(text&&next?.setSelectionRange) next.setSelectionRange(...text);
}
const render=()=>keepFocus(draw);
function draw() {
  const root=$('app');
  if(!user) {
    const canLogin=!!srv, nouveau=!!inviteCode;
    root.innerHTML=`<section class="login-layout"><div class="login-visual"><div class="brand">${brand()}</div>
      <div class="login-content"><span class="login-heart">${icon('heart',48)}</span><h1>Les kilomètres<br>n’empêchent pas<br>d’être ensemble.</h1><p>Vos trajets, vos jours de télétravail, vos rendez-vous et les moments importants, au même endroit.</p><div class="login-cities">${avatar('florian')} Genève <span>↔</span> Soissons ${avatar('kaoutar')}</div></div></div>
      <div class="login-panel"><div class="brand login-mobile-brand">${brand()}</div><form id="login" class="login-form"><h2>${nouveau?'Bienvenue !':'Bon retour !'}</h2><p class="sub">${!canLogin?'Le service de connexion est momentanément indisponible.':nouveau?'Choisissez votre adresse et votre mot de passe pour rejoindre le planning.':'Connectez-vous à votre espace partagé.'}</p>
      ${canLogin?`<label class="field">Adresse e-mail<input name="email" type="email" required autocomplete="email" placeholder="Votre adresse e-mail"></label>
      <label class="field">Mot de passe<input name="password" type="password" required ${nouveau?'minlength="8" autocomplete="new-password"':'autocomplete="current-password"'}></label>
      <button class="btn primary full" type="submit">${nouveau?'Rejoindre le planning':'Se connecter'}</button>`:''}
      <a class="btn full" href="?demo=1">Découvrir avec des données fictives</a></form></div></section>`;
    if(canLogin) $('login').onsubmit=async ev=>{
      ev.preventDefault(); const f=ev.target, button=f.querySelector('button');
      button.disabled=true; button.textContent='Connexion…';
      const email=f.email.value.trim(), passe=f.password.value;
      try {
        const u=nouveau?await srv.rejoindre(inviteCode,email,passe):await srv.entrer(email,passe);
        if(nouveau){inviteCode='';window.history.replaceState(null,'',window.location.pathname);}
        useSession(u);
      } catch(e) {toast(e.code?e.message:'Connexion indisponible. Réessayez.');}
      finally {button.disabled=false; button.textContent=nouveau?'Rejoindre le planning':'Se connecter';}
    };
    return;
  }
  const views={home:viewHome,cal:viewCal,agenda:viewAgenda,prix:viewPrix,me:viewMe};
  root.innerHTML=`<div class="app-shell">
    <aside class="sidebar"><button class="brand" data-act="tab" data-arg="home">${brand()}</button>
      ${canEdit()?`<button class="btn primary sidebar-add" data-act="new">${icon('plus',19)} Nouvel événement</button>`:''}
      <nav class="side-nav" aria-label="Navigation principale">${nav()}</nav>
      <div class="sidebar-bottom"><div class="side-people">${avatar('florian')}${avatar('kaoutar')}<span>Florian & Kaoutar<small>Planning commun</small></span></div>${syncBadge()}</div>
    </aside>
    <div class="main-shell"><header class="topbar"><button class="brand mobile-brand" data-act="tab" data-arg="home">${brand()}</button><div class="desktop-date">${icon('cal',17)} ${fmtLong(todayKey())}</div><div class="topbar-right">${syncBadge()}<button class="icon-btn" data-act="tab" data-arg="me" aria-label="Réglages">${icon('settings',20)}</button></div></header>
    <main class="content" id="content">${demo?'<div class="notice demo-notice"><span>Mode démo · les données sont fictives et restent dans ce navigateur.</span><a href="./index.html">Quitter</a></div>':''}
    ${views[tab]()}</main>
    </div>${canEdit()?`<button class="mobile-fab" data-act="new" aria-label="Nouvel événement">${icon('plus',27)}</button>`:''}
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
const DOW=['lundi','mardi','mercredi','jeudi','vendredi','samedi','dimanche'];
function seriesText(e) {
  if(repeatOf(e)==='yearly') return 'Chaque année';
  const days=weekDays(e), n=Number(e.week_step)||1;
  return (n===1?'Chaque semaine':n===2?'Une semaine sur deux':`Toutes les ${n} semaines`)+(days.length?' : '+days.map(d=>DOW[d-1]).join(', '):'');
}
/* Une série n'apparaît qu'une fois, à sa prochaine date. */
const oncePerSeries=rows=>{const seen=new Set();return rows.filter(e=>repeatOf(e)==='none'||!seen.has(e.id)&&seen.add(e.id));};
function evRow(e,day='') {
  const type=typeOf(e);
  const place=isMove(e)?[e.from_place,e.to_place].filter(Boolean).join(' → '):e.location;
  const time=day&&!isMove(e)?(hm(e.start_time)?fmtTime(hm(e.start_time))+(hm(e.end_time)?' – '+fmtTime(hm(e.end_time)):''):'Journée entière'):evWhen(e);
  return `<button class="event-row" data-act="open" data-arg="${esc(e.id)}" data-date="${e.start_date}" style="--type:${type.color};--p:${colorOf(e.who)}">
    <span class="event-icon">${icon(type.icon,19)}</span><span class="event-main"><strong>${esc(e.title)}</strong><small>${esc(time)}${place?' · '+esc(place):''}</small><span class="event-type">${esc(type.label)}${repeatOf(e)!=='none'?' · '+seriesText(e):''}</span></span>
    <span class="event-end"><span class="event-people">${participants(e).map(p=>avatar(p,'tiny')).join('')}<span>${esc(peopleText(e))}</span></span>${isMove(e)||e.status==='idee'?`<span class="status status-${esc(e.status||'decide')}">${STATUS[e.status]||'Planifié'}</span>`:''}</span></button>`;
}
const rowsHtml=(rows,day='')=>rows.map(e=>evRow(e,day)).join('');
const wait=min=>{const d=Math.floor(min/1440),h=Math.floor(min%1440/60);return d?`${d} jour${d>1?'s':''}${d<7&&h?` et ${h} h`:''}`:h?`${h} h ${pad(min%60)}`:`${min} min`;};
const whenText=s=>{const [d,t]=s.split('T'),end=t==='24:00';return cap(fmtDate(d,{weekday:'long',day:'numeric',month:'long'}))+(end||t==='00:00'?'':', '+fmtTime(t));};
function hero() {
  const key=todayKey(), now=stamp(key,nowHM()), spans=togetherSpans(key,120).filter(s=>s.end>now), cur=spans[0]&&spans[0].start<=now?spans[0]:null, next=cur?spans[1]:spans[0];
  const card=(tag,big,title,text,act,arg,label)=>`<article class="meeting-card ${cur?'now':''}"><div class="meeting-top"><span>${icon('heart',18,cur?'solid':'')} ${tag}</span><div class="overlap-avatars">${avatar('florian')}${avatar('kaoutar')}</div></div>
    <div class="meeting-body"><div class="countdown">${big}</div><h2>${title}</h2><p>${text}</p></div><button class="meeting-link" data-act="${act}" data-arg="${esc(arg)}">${label} ${icon('arrow',17)}</button></article>`;
  if(cur) {
    const open=cur.end>=stamp(shiftDay(key,119),'24:00');
    return card('En ce moment','Ensemble',open?'Sans date de séparation prévue':'Jusqu’au '+esc(whenText(cur.end).toLowerCase()),icon('mapPin',16)+esc(cur.place)+(next?' · prochaine fois : '+esc(fmtDate(next.start.slice(0,10))):open?'':' · rien de prévu ensuite'),open||next?'jump':'tab',open?key:next?next.start.slice(0,10):'prix',open||next?'Voir le calendrier':'Prévoir la suite');
  }
  if(!next) return card('Prochain moment ensemble','À planifier','Prévoir un prochain séjour','Les prochains week-ends libres vous attendent.','tab','prix','Voir les week-ends possibles');
  const day=next.start.slice(0,10), min=Math.round((stampMs(next.start)-stampMs(now))/6e4);
  return card('Prochain moment ensemble',(min>=1440?'':'Dans ')+wait(min),esc(whenText(next.start)),icon('mapPin',16)+esc(next.place)+' · '+fmtDur(Math.round((stampMs(next.end)-stampMs(next.start))/6e4))+' ensemble '+weather(next.place,day),'jump',day,'Voir le calendrier');
}
/* Ruban : où est chacun pendant deux semaines. La couleur est celle de la ville. */
const placeColor=pl=>{const p=Object.keys(PEOPLE).find(k=>isHome(k,pl));return p?colorOf(p):'var(--else)';};
function ribbon(from=todayKey(),days=14) {
  const total=days*1440, list=[...Array(days)].map((_,i)=>shiftDay(from,i)), pos=(s,e)=>`left:${s/total*100}%;width:${(e-s)/total*100}%`;
  const row=p=>{
    const segs=[];
    list.forEach((d,i)=>dayPlan(p,d).forEach(s=>{const a=i*1440+mins(s.from),b=i*1440+mins(s.to),l=segs[segs.length-1];if(l&&l.b===a&&(l.place===s.place||samePlace(l.place,s.place)))l.b=b;else segs.push({a,b,place:s.place});}));
    return `<div class="rib-row">${avatar(p,'tiny')}<div class="rib-track">${segs.map(s=>s.place===TRANSIT?`<i class="transit" style="${pos(s.a,s.b)}" title="En route"></i>`:`<i style="--p:${placeColor(s.place)};${pos(s.a,s.b)}" title="${esc(PEOPLE[p].n+' : '+s.place)}">${(s.b-s.a)/total>.1?`<span class="${(s.b-s.a)/total<.25?'court':''}">${esc(s.place)}</span>`:''}</i>`).join('')}</div></div>`;
  };
  const duo=togetherSpans(from,days).map(s=>{const a=dayDiff(from,s.start.slice(0,10))*1440+mins(s.start.slice(11)),b=dayDiff(from,s.end.slice(0,10))*1440+mins(s.end.slice(11));return `<i style="${pos(a,b)}" title="Ensemble"></i>`;}).join('');
  return `<div class="card ribbon"><div class="rib-row rib-days"><span></span><div>${list.map((d,i)=>`<button data-act="jump" data-arg="${d}" class="${isWeekday(d)?'':'we'} ${d===todayKey()?'today':''}" aria-label="${esc(fmtLong(d))}"><small>${fmtDate(d,{weekday:'narrow'})}</small>${+d.slice(8)}</button>`).join('')}</div></div>
    ${Object.keys(PEOPLE).map(row).join('')}<div class="rib-row rib-duo"><span>${icon('heart',15,'solid')}</span><div class="rib-track">${duo}</div></div></div>`;
}
function personCard(p,key) {
  const who=PEOPLE[p], schedule=dayEvents(key).filter(e=>participants(e).includes(p)&&!isMove(e)), plan=dayPlan(p,key), here=segAt(plan,nowHM()).place;
  return `<article class="card person-card" style="--p:${who.c}"><div class="person-top">${avatar(p)}<div><h3>${who.n}</h3><span class="muted small">${plan.length>1?esc(planLabel(p,key)):here===TRANSIT?'En route toute la journée':isHome(p,here)?'À la maison':'En déplacement'}</span></div><span class="person-location">${icon('mapPin',15)}${esc(here??'En route')}</span></div>
    <div class="person-tags">${weather(here,key)}${schedule.length?schedule.slice(0,4).map(typeBadge).join(''):'<span class="muted small">Rien de noté aujourd’hui</span>'}</div></article>`;
}
const liveHome=()=>{const key=todayKey();let together=0,nights=0;const y=key.slice(0,4);for(let i=0;i<30;i++)together+=togetherMinutes(shiftDay(key,i));for(let i=0;i<30;i++)nights+=nightTogether(shiftDay(key,i));
  const turn=whoseTurn(key);
  return `<div class="dashboard-top">${hero()}<div class="mini-stats"><article class="card metric"><span class="metric-icon purple">${icon('heart',20)}</span><div><span>Ensemble · 30 jours</span><strong>${fmtDur(together)}</strong><small>${nights} nuit${nights>1?'s':''}</small></div></article><article class="card metric"><span class="metric-icon teal">${icon('train',20)}</span><div><span>À qui le tour ?</span><strong>${turn?PEOPLE[turn].n:'Égalité'}</strong><small>${turn?'A fait le moins de trajets':'Autant de trajets chacun'}</small></div></article></div></div>
    <section class="section"><div class="section-title"><h2>Aujourd’hui</h2><button class="text-btn" data-act="jump" data-arg="${key}">Voir la journée ${icon('arrow',16)}</button></div><div class="people-grid">${Object.keys(PEOPLE).map(p=>personCard(p,key)).join('')}</div></section>
    <section class="section"><div class="section-title"><h2>Les deux prochaines semaines</h2></div>${ribbon()}</section>`;};
function alertBox() {
  const list=alerts(), shown=allAlerts?list:list.slice(0,3); if(!list.length) return '';
  return `<section class="section"><div class="section-title"><h2>À surveiller</h2>${list.length>3?`<button class="text-btn" data-act="alerts">${allAlerts?'Réduire':'Tout voir ('+list.length+')'}</button>`:''}</div><div class="card alert-list">${shown.map(a=>`<div class="alert-row ${a.level}"><span class="event-icon">${icon(a.ic,18)}</span><button class="alert-main" data-act="${a.act==='prefill'&&!canEdit()?'jump':a.act}" data-arg="${esc(a.act==='prefill'&&!canEdit()?a.date:a.arg)}" data-date="${a.date}"><strong>${esc(a.text)}</strong><small>${esc(a.detail)}</small></button><button class="icon-btn quiet" data-act="hide-alert" data-arg="${esc(a.id)}" aria-label="Ne plus signaler">${icon('close',17)}</button></div>`).join('')}</div></section>`;
}
function newsBox() {
  const seen=memo.get('vu'); if(demo||!seen) return '';
  const list=EV.filter(e=>e.updated_by&&e.updated_by!==user.id&&e.updated_at>seen).sort((a,b)=>a.updated_at<b.updated_at?1:-1); if(!list.length) return '';
  return `<section class="section"><div class="section-title"><h2>Nouveau depuis votre dernier passage</h2><button class="text-btn" data-act="seen">Tout est vu</button></div><div class="card event-list">${rowsHtml(list.slice(0,5))}</div></section>`;
}
function viewHome() {
  const key=todayKey(), now=new Date(), upcoming=oncePerSeries(occurrences(EV,key,shiftDay(key,90)));
  const pending=upcoming.filter(e=>e.status==='idee').slice(0,4), from=iso(new Date(now.getFullYear(),now.getMonth(),1)), end=iso(new Date(now.getFullYear(),now.getMonth()+1,0));
  const hello=now.getHours()<18?'Bonjour':'Bonsoir', title=!canEdit()?`${hello} !`:me?`${hello} ${PEOPLE[me].n} !`:`${hello} à vous deux !`;
  const actions=[['visite','Séjour'],['train','Train'],['tt','Télétravail'],['conge','Congé'],['rtt','RTT'],['rendezvous','Rendez-vous'],['soiree','Sortie'],['anniversaire','Anniversaire']].map(([k,l])=>`<button class="quick-action" data-act="quick" data-arg="${k}" style="--type:${TYPES[k].color}"><span>${icon(TYPES[k].icon,21)}</span>${l}</button>`).join('');
  return pageHead(title,canEdit()?'Voici votre organisation pour les jours à venir.':'Le planning de Florian et Kaoutar, mis à jour en direct.',addBtn())+
  (me||demo||!canEdit()?'':`<div class="notice ask-me"><span>Qui utilise cet appareil ?</span><span class="pills">${Object.keys(PEOPLE).map(p=>`<button class="pill" data-act="moi" data-arg="${p}">${avatar(p,'micro')}${PEOPLE[p].n}</button>`).join('')}</span></div>`)+
  `<div id="live">${liveHome()}</div>${newsBox()}${alertBox()}
    ${canEdit()?`<section class="section"><div class="section-title"><h2>Ajouter rapidement</h2></div><div class="quick-grid">${actions}</div></section>`:''}
    <div class="dashboard-bottom section"><section><div class="section-title"><h2>À venir</h2><button class="text-btn" data-act="tab" data-arg="agenda">Tout voir ${icon('arrow',16)}</button></div><div class="card event-list">${upcoming.length?rowsHtml(upcoming.slice(0,8)):empty('Rien de prévu','Ajoutez votre premier événement.')}</div></section>
    <section><div class="section-title"><h2>Organisation du mois</h2></div><div class="card month-stats"><p class="muted small">Jours planifiés (du lundi au vendredi)</p>${statRows(from,end)}</div>
    ${pending.length?`<div class="section-title spaced"><h2>À confirmer</h2><span class="status status-idee">${pending.length} à organiser</span></div><div class="card event-list">${rowsHtml(pending)}</div>`:''}</section></div>`;
}
const statRows=(from,end)=>Object.keys(PEOPLE).map(p=>{const s=monthStats(p,from,end);return `<div class="stat-person"><div class="stat-name">${avatar(p,'tiny')}<strong>${PEOPLE[p].n}</strong></div><div class="stat-numbers">${[['tt','TT'],['conge','Congés'],['rtt','RTT'],['repos','Repos']].map(([k,l])=>`<div><b>${s[k]}</b><small>${l}</small></div>`).join('')}</div></div>`;}).join('');

/* ===================== Calendrier et agenda ===================== */
function filterBar() {
  return `<div class="filter-bar"><div class="pills" aria-label="Filtrer par personne">${[['all','Tous'],...Object.entries(PEOPLE).map(([k,p])=>[k,p.n])].map(([k,n])=>`<button class="pill ${filter===k?'selected':''}" data-act="filter" data-arg="${k}" aria-pressed="${filter===k}">${k!=='all'?avatar(k,'micro'):''}${n}</button>`).join('')}</div><label class="select-filter"><span class="sr-only">Catégorie</span><select id="category" aria-label="Catégorie">${Object.entries(GROUPS).map(([k,v])=>`<option value="${k}" ${k===category?'selected':''}>${v}</option>`).join('')}</select></label></div>`;
}
const weekStart=k=>shiftDay(k,-((new Date(k+'T12:00').getDay()+6)%7));
function displayPeriod() {
  if(calMode==='year'){const y=cursor.getFullYear();return {from:`${y}-01-01`,to:`${y}-12-31`,label:String(y)};}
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
    ${marks.length?rowsHtml(marks,key):'<p class="muted small">Aucun événement</p>'}<div class="week-tracks">${dayTracks(key)}</div></div>${canEdit()?`<button class="icon-btn week-add" data-act="new" data-arg="${key}" aria-label="Ajouter le ${fmtLong(key)}">${icon('plus',18)}</button>`:''}</article>`;
  }
  return '<div class="week-grid">'+html+'</div>';
}
function dayDetail() {
  const key=selDay, list=dayEvents(key).filter(applies), duo=togetherRanges(key);
  return `<aside class="card day-detail"><div class="detail-heading"><div><span class="eyebrow">Journée sélectionnée</span><h2>${fmtLong(key)}</h2></div>${canEdit()?`<button class="icon-btn" data-act="new" data-arg="${key}" aria-label="Ajouter ce jour">${icon('plus',19)}</button>`:''}</div>
    ${holiday(key)?'<p class="holiday-text">'+esc(holiday(key))+' · jour férié</p>':''}
    <div class="detail-locations">${Object.keys(PEOPLE).map(p=>`<div class="detail-person">${avatar(p,'tiny')}<div><strong>${PEOPLE[p].n}</strong><p>${esc(planLabel(p,key))}</p></div></div>`).join('')}</div>
    ${duo.length?`<div class="together-detail">${icon('heart',17,'solid')}<div><strong>Ensemble · ${fmtDur(togetherMinutes(key))}</strong><small>${duo.map(r=>esc(r.place)+' · '+fmtTime(r.from)+' – '+fmtTime(r.to)).join(' / ')}</small></div></div>`:''}
    <div class="detail-events"><h3>Événements (${list.length})</h3>${list.length?rowsHtml(list,key):'<p class="muted small">Aucun événement ce jour-là.</p>'}</div>
    ${addBtn(key,'Ajouter ce jour')}`+'</aside>';
}
function yearGrid() {
  const y=cursor.getFullYear(), today=todayKey(); let html='';
  const leave=new Set(); for(const e of occurrences(EV,`${y}-01-01`,`${y}-12-31`)) if(typeOf(e).group==='leave'&&(filter==='all'||participants(e).includes(filter))) for(let d=e.start_date;d<=lastDay(e);d=shiftDay(d,1)) leave.add(d);
  for(let m=0;m<12;m++){
    const first=iso(new Date(y,m,1)), n=new Date(y,m+1,0).getDate(); let cells='<span></span>'.repeat(isoDow(first)-1), nights=0;
    for(let i=0;i<n;i++){
      const d=shiftDay(first,i), duo=togetherMinutes(d)>0, gone=Object.keys(PEOPLE).filter(p=>(filter==='all'||filter===p)&&awayAll(p,d)); nights+=nightTogether(d);
      cells+=`<i class="${[duo?'duo':gone.length?'gone':'',d===today?'today':'',leave.has(d)?'leave':'',holiday(d)?'hol':'',isWeekday(d)?'':'we'].filter(Boolean).join(' ')}" ${!duo&&gone.length?`style="--p:${colorOf(gone[0])}"`:''} title="${esc(fmtLong(d)+(duo?' · ensemble':'')+(holiday(d)?' · '+holiday(d):''))}">${i+1}</i>`;
    }
    html+=`<button class="mini-month" data-act="month" data-arg="${first}"><strong>${cap(fmtDate(first,{month:'long'}))}<small>${nights?nights+' nuit'+(nights>1?'s':''):''}</small></strong><span class="mini-days">${cells}</span></button>`;
  }
  return '<div class="year-grid">'+html+'</div>';
}
function yearSummary() {
  const y=String(cursor.getFullYear()), a=y+'-01-01', b=y+'-12-31', n=dayDiff(a,b)+1; let nights=0,wait=0,best=0;
  for(let i=0;i<n;i++) nights+=nightTogether(shiftDay(a,i));
  const spans=togetherSpans(a,n); for(let i=1;i<spans.length;i++){wait=Math.round((stampMs(spans[i].start)-stampMs(spans[i-1].end))/864e5);best=Math.max(best,wait);}
  const moves=EV.filter(e=>isMove(e)&&e.start_date>=a&&e.start_date<=b);
  return `<aside class="card day-detail"><div class="detail-heading"><div><span class="eyebrow">Votre année à deux</span><h2>${y}</h2></div></div>
    <div class="year-numbers"><div><b>${nights}</b><small>nuit${nights>1?'s':''} ensemble</small></div><div><b>${moves.length}</b><small>trajet${moves.length>1?'s':''}</small></div><div><b>${best}</b><small>jours, plus longue attente</small></div><div><b>${money(spend(moves))}</b><small>de billets notés</small></div></div>
    <div class="detail-locations">${Object.keys(PEOPLE).map(p=>{const t=moves.filter(e=>e.who===p);return `<div class="detail-person">${avatar(p,'tiny')}<div><strong>${PEOPLE[p].n}</strong><p>${t.length} trajet${t.length>1?'s':''} · ${money(spend(t))}</p></div></div>`;}).join('')}</div>
    <div class="detail-events"><h3>Jours planifiés</h3>${statRows(a,b)}</div></aside>`;
}
function viewCal(){
  const period=displayPeriod(), events=occurrences(EV,period.from,period.to).filter(applies);
  return pageHead('Calendrier','Retrouvez les trajets et le planning de chacun.',addBtn())+
    `<div class="calendar-controls">${filterBar()}<div class="seg-view"><button data-act="calmode" data-arg="month" class="${calMode==='month'?'selected':''}" aria-pressed="${calMode==='month'}">Mois</button><button data-act="calmode" data-arg="week" class="${calMode==='week'?'selected':''}" aria-pressed="${calMode==='week'}">Semaine</button><button data-act="calmode" data-arg="year" class="${calMode==='year'?'selected':''}" aria-pressed="${calMode==='year'}">Année</button></div></div>
    <div class="calendar-layout"><section class="card calendar-card"><div class="calendar-nav"><div class="month-title"><h2>${period.label}</h2><span class="muted small">${calMode==='year'?'Touchez un mois pour l’ouvrir':events.length+' événement'+(events.length>1?'s':'')}</span></div><div class="calendar-buttons"><button class="btn today-button" data-act="today">Aujourd’hui</button><button class="icon-btn" data-act="period" data-arg="-1" aria-label="Période précédente">${icon('left',19)}</button><button class="icon-btn" data-act="period" data-arg="1" aria-label="Période suivante">${icon('right',19)}</button></div></div>
    ${calMode==='year'?yearGrid():calMode==='month'?monthGrid(period,events):weekGrid(period,events)}
    ${calMode==='year'?`<div class="calendar-legend"><span><i class="legend-duo"></i> Ensemble</span><span><i class="legend-line"></i> Un seul en déplacement</span><span><i class="legend-leave"></i> Congé ou repos</span><span><i class="legend-hol"></i> Férié</span></div>`:`<div class="calendar-legend"><span>${avatar('florian','micro')} Florian</span><span>${avatar('kaoutar','micro')} Kaoutar</span><span>${icon('heart',15)} Ensemble</span><span><i class="legend-line"></i> Trajets : temps hors domicile</span></div>`}</section>${calMode==='year'?yearSummary():dayDetail()}</div>`;
}
function agendaRows() {
  const from=horizon===-1?shiftDay(todayKey(),-90):todayKey(), to=horizon===-1?todayKey():shiftDay(todayKey(),horizon-1);
  const q=fold(search);
  let list=occurrences(EV,from,to).filter(applies).filter(e=>!q||[e.title,e.notes,e.location,e.booking,typeOf(e).label,peopleText(e),e.from_place,e.to_place].some(x=>fold(x).includes(q)));
  if(groupSeries&&horizon!==-1)list=oncePerSeries(list);
  if(horizon===-1)list.reverse();
  const groups=new Map();
  for(const e of list){const key=e.start_date<from?from:e.start_date;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(e);}
  return `<p class="result-count">${list.length} événement${list.length>1?'s':''}</p>${list.length?[...groups].map(([k,rows])=>`<section class="agenda-group"><h2>${fmtLong(k)}${k===todayKey()?' · Aujourd’hui':''}</h2><div class="card event-list">${rowsHtml(rows)}</div></section>`).join(''):empty('Aucun événement trouvé','Modifiez les filtres ou ajoutez un événement.',addBtn())}`;
}
function viewAgenda(){
  return pageHead('Événements','Tout votre planning, en une seule liste.',addBtn())+
    `<div class="card agenda-filters"><label class="search-field">${icon('search',21)}<input id="search" type="search" placeholder="Rechercher un événement, un lieu…" value="${esc(search)}" aria-label="Rechercher un événement"></label><label class="select-filter"><span class="sr-only">Période</span><select id="horizon" aria-label="Période">${[[30,'30 prochains jours'],[90,'90 prochains jours'],[365,'12 prochains mois'],[-1,'90 derniers jours']].map(([k,v])=>`<option value="${k}" ${horizon===k?'selected':''}>${v}</option>`).join('')}</select></label>${filterBar()}<button class="pill ${groupSeries?'selected':''}" data-act="group" aria-pressed="${groupSeries}">${icon('repeat',15)} Une ligne par série</button></div><div id="agenda-results">${agendaRows()}</div>`;
}
/* ===================== Trajets, comparateurs et réglages ===================== */
const PLACES={GVA:'Genève',CDG:'Paris',ORY:'Paris',BVA:'Paris'};
const codeOf=pl=>samePlace(pl,'Genève')?'GVA':samePlace(pl,'Soissons')||/^paris/.test(fold(pl))?'CDG':String(pl||'').trim();
function weekendRow(w) {
  const label=fmtDate(w.sat,{day:'numeric',month:'short'})+' – '+fmtDate(w.sun,{day:'numeric',month:'short'}), turn=whoseTurn(), hol=[w.fri,shiftDay(w.sun,1)].map(holiday).find(Boolean);
  const why=w.state==='ensemble'?'Ensemble à '+w.place:w.state==='ailleurs'?w.elsewhere.map(p=>PEOPLE[p].n+' à '+(away(p,w.sat)||away(p,w.sun))).join(', '):w.state==='occupe'?w.busy.map(e=>e.title).join(', '):'Libre'+(hol?' · '+hol:'');
  const go=p=>`<button class="pill ${turn===p?'selected':''}" data-act="prefill" data-arg="${esc(JSON.stringify({type:'visite',who:p,start_date:w.fri,end_date:w.sun,from_place:PEOPLE[p].city,to_place:PEOPLE[otherKey(p)].city,status:'idee'}))}">${avatar(p,'micro')}${PEOPLE[p].n} vient</button>`;
  return `<div class="plan-row ${w.state}"><button class="plan-main" data-act="jump" data-arg="${w.sat}"><strong>${label}</strong><small>${w.state==='ensemble'?icon('heart',13,'solid')+' ':''}${esc(why)}</small></button>${canEdit()&&['libre','occupe'].includes(w.state)?`<div class="pills">${Object.keys(PEOPLE).map(p=>go(otherKey(p))).join('')}</div>`:''}</div>`;
}
function bridgeRow(b) {
  const pays=[...b.pays].map(p=>p==='fr'?'France':'Genève').join(' et '), duo=[...Array(b.days)].some((_,i)=>togetherMinutes(shiftDay(b.a,i))>0);
  return `<div class="plan-row"><button class="plan-main" data-act="jump" data-arg="${b.a}"><strong>${esc(b.name)}</strong><small>${fmtDate(b.a)} → ${fmtDate(b.b)} · férié ${b.pays.size>1?'en France et à Genève':b.pays.has('fr')?'en France':'à Genève'}${duo?' · déjà ensemble':''}</small></button><span class="bridge"><b>${b.days} jours</b><small>${b.leave.length?`pour ${b.leave.length} congé${b.leave.length>1?'s':''}`:'sans congé'}</small></span></div>`;
}
function viewPrix() {
  const key=todayKey(), trips=occurrences(EV,key,shiftDay(key,365)).filter(isMove), y=key.slice(5)>'12-24'?String(+key.slice(0,4)+1):key.slice(0,4), year=EV.filter(e=>isMove(e)&&e.start_date.startsWith(y)), paid=year.filter(e=>+e.price);
  return pageHead('Trajets','Vos déplacements, les bons moments pour vous voir et les prix.',addBtn())+
    `<div class="price-layout"><section><div class="section-title"><h2>Déplacements à venir</h2>${trips.length?`<span class="muted small">${trips.length} prévu${trips.length>1?'s':''}</span>`:''}</div><div class="card event-list">${trips.length?rowsHtml(trips.slice(0,12)):empty('Aucun trajet planifié','Choisissez un week-end libre pour commencer.')}</div>
      <div class="section-title spaced"><h2>Prochains week-ends</h2></div><div class="card plan-list">${weekends(key,8).map(weekendRow).join('')}</div></section>
    <section><div class="section-title"><h2>Budget ${y}</h2></div><div class="card budget"><strong>${money(spend(year))}</strong><p class="muted small">${paid.length?`${paid.length} trajet${paid.length>1?'s':''} avec un prix, soit ${money(Math.round(spend(paid)/paid.length))} en moyenne`:'Notez le prix de vos billets dans chaque trajet pour suivre le total.'}</p>${Object.keys(PEOPLE).map(p=>{const v=spend(year.filter(e=>e.who===p)),t=spend(year)||1;return `<div class="budget-row">${avatar(p,'tiny')}<span class="budget-bar"><i style="--p:${colorOf(p)};width:${v/t*100}%"></i></span><b>${money(v)}</b></div>`;}).join('')}</div>
    <div class="section-title spaced"><h2>Comparer les prix</h2></div><div class="card price-card" id="compare"><div class="field-grid">
    <label class="field">Départ<input id="pf" value="${esc(price.from)}" autocomplete="off"></label><label class="field">Arrivée<input id="pt" value="${esc(price.to)}" autocomplete="off"></label><label class="field">Aller<input id="pd" type="date" min="${key}" value="${price.out||shiftDay(key,14)}"></label><label class="field">Retour (facultatif)<input id="pr" type="date" value="${price.back}"></label></div>
    <div class="pills"><button class="pill" data-act="route" data-arg="GVA>CDG">Genève → Paris</button><button class="pill" data-act="route" data-arg="CDG>GVA">Paris → Genève</button></div><button class="btn primary full" data-act="links">${icon('search',18)} Comparer</button><div id="lk">${price.show?linkList():''}</div></div>
    <div class="section-title spaced"><h2>Ponts à saisir</h2></div><div class="card plan-list">${bridges(key).map(bridgeRow).join('')}</div></section></div>`;
}
function linkList() {
  const {from,to}=price, out=price.out||shiftDay(todayKey(),14), back=price.back, q=encodeURIComponent, short=s=>s.slice(2).replace(/-/g,'');
  const city=c=>PLACES[c]||c, a=city(from), b=city(to), door=c=>c==='CDG'?'Soissons':city(c), air=/^[A-Z]{3}$/.test(from)&&/^[A-Z]{3}$/.test(to);
  const groups=[
    ['Avion',air?[['plane','Google Flights','https://www.google.com/travel/flights?q='+q(`Flights from ${from} to ${to} on ${out}${back?' returning '+back:''}`)],
      ['plane','Kayak',`https://www.kayak.fr/flights/${from}-${to}/${out}${back?'/'+back:''}?sort=price_a`],
      ['plane','Skyscanner',`https://www.skyscanner.fr/transport/vols/${from.toLowerCase()}/${to.toLowerCase()}/${short(out)}/${back?short(back)+'/':''}`]]:[]],
    [`Train ${a} – ${b}`,[['train','SNCF Connect','https://www.sncf-connect.com/'],['train','Trainline','https://www.thetrainline.com/fr'],['train','TGV Lyria','https://www.tgv-lyria.com/fr']]],
    [`De porte à porte, ${door(from)} – ${door(to)}`,[['mapPin','Google Maps',`https://www.google.com/maps/dir/?api=1&origin=${q(door(from))}&destination=${q(door(to))}&travelmode=transit`],
      ['car','BlaBlaCar',`https://www.blablacar.fr/search?fn=${q(door(from))}&tn=${q(door(to))}&db=${out}`]]],
  ];
  return groups.filter(g=>g[1].length).map(([t,l])=>`<h3 class="link-title">${esc(t)}</h3>${l.map(([ic,n,url])=>`<a class="comparison-link" target="_blank" rel="noopener noreferrer" href="${esc(url)}">${icon(ic,19)}<strong>${n}</strong>${icon('ext',16)}</a>`).join('')}`).join('')+'<p class="small muted">Avion, Google Maps et BlaBlaCar s’ouvrent avec le trajet déjà rempli. Pour le train, refaites la recherche sur le site.</p>';
}
function readPrice() {
  if(!$('pf')) return;
  const v=id=>$(id).value.trim(), code=s=>/^[a-z]{3}$/i.test(s)?s.toUpperCase():codeOf(s);
  price={...price,from:code(v('pf')),to:code(v('pt')),out:v('pd'),back:v('pr')};
}
function buildLinks() {
  readPrice();
  if(!price.from||!price.to||!price.out) return toast('Indiquez le départ, l’arrivée et la date.');
  if(price.back&&price.back<price.out) return toast('Le retour doit être après l’aller.');
  price.show=true; render();
}
function viewMe() {
  const lien=fluxCode?location.origin+'/api/calendrier/'+fluxCode+'.ics':'', theme=memo.get('theme')||'auto';
  if(!demo&&srv&&fluxCode===undefined){fluxCode=null;srv.flux('GET').then(c=>{fluxCode=c||'';if(tab==='me')render();}).catch(()=>{});}
  if(!demo&&srv&&canEdit()&&comptes===undefined){comptes=null;srv.comptes().then(l=>{comptes=l;if(tab==='me')render();}).catch(()=>{});}
  const pills=(act,options,current)=>`<div class="pills">${Object.entries(options).map(([k,l])=>`<button class="pill ${k===current?'selected':''}" data-act="${act}" data-arg="${k}" aria-pressed="${k===current}">${PEOPLE[k]?avatar(k,'micro'):''}${l}</button>`).join('')}</div>`;
  return pageHead('Réglages','Votre espace et les options du planning.')+
    `<div class="settings-grid"><section class="card settings-card"><h2>Cet appareil</h2>${canEdit()?`<div><p class="muted small">Utilisé par</p>${pills('moi',{florian:'Florian',kaoutar:'Kaoutar'},me)}</div>`:''}<div><p class="muted small">Apparence</p>${pills('theme',THEMES,theme)}</div>${canEdit()?'<p class="muted small">Votre prénom est proposé d’office dans les nouveaux événements.</p>':''}</section>
    <section class="card settings-card"><h2>Dans l’agenda du téléphone</h2><p class="muted">Abonnez l’agenda de votre téléphone au planning : il se met à jour tout seul, et vous y réglez vos rappels.</p>${demo?'<p class="muted small">Disponible une fois connecté.</p>':fluxCode?`<label class="field">Lien d’abonnement<input readonly value="${esc(lien)}"></label><div class="setting-actions"><a class="btn primary" href="${esc(lien.replace(/^https?:/,'webcal:'))}">${icon('cal',18)} iPhone ou Mac</a><button class="btn" data-act="copy" data-arg="${esc(lien)}">${icon('copy',18)} Copier</button><button class="btn danger" data-act="flux-off">Couper</button></div><p class="muted small">Google Agenda, sur ordinateur : Autres agendas, +, À partir de l’URL, puis collez le lien. Ce lien donne accès au planning sans mot de passe, gardez-le pour vous.</p>`:`<button class="btn" data-act="flux-on">${icon('cal',18)} Créer mon lien</button>`}</section>
    <section class="card settings-card"><h2>Synchronisation</h2>${syncBadge()}<p class="muted">${demo?'Les modifications de la démonstration sont enregistrées localement.':online?'Les changements de l’un apparaissent chez l’autre en moins d’une minute.':'Le planning gardé sur l’appareil reste visible hors ligne ; pour le modifier, il faut une connexion.'}</p><button class="btn" data-act="reload">${icon('refresh',18)} Actualiser</button></section>
    ${demo||!canEdit()?'':`<section class="card settings-card"><h2>Qui a accès</h2><div class="access-list">${(comptes||[]).map(c=>`<div class="access-row"><strong>${esc(c.email)}</strong>${c.id===user.id?'<small class="muted">Vous · peut tout modifier</small>':`<div class="pills">${[['complet','Peut tout modifier'],['lecture','Lecture seule']].map(([r,l])=>`<button class="pill ${c.role===r?'selected':''}" data-act="droits" data-arg="${esc(c.id+'|'+r)}" aria-pressed="${c.role===r}">${l}</button>`).join('')}<button class="icon-btn quiet" data-act="retirer" data-arg="${esc(c.id)}" aria-label="Retirer l’accès de ${esc(c.email)}">${icon('close',17)}</button></div>`}</div>`).join('')||'<p class="muted small">Chargement…</p>'}</div>
      <h3>Inviter quelqu’un</h3>${invite?`<label class="field">${inviteRole==='lecture'?'Lien en lecture seule':'Lien avec tous les droits'}, à envoyer<input readonly value="${esc(invite)}"></label><div class="setting-actions"><button class="btn primary" data-act="partager">${icon('share',18)} Copier ou envoyer</button><button class="btn" data-act="autre-lien">Autre lien</button></div>`:`<div class="setting-actions"><button class="btn" data-act="inviter" data-arg="complet">Peut tout modifier</button><button class="btn" data-act="inviter" data-arg="lecture">Lecture seule</button></div>`}
      <p class="muted small">Le lien sert une seule fois, pendant 7 jours. La personne y choisit son adresse et son mot de passe. Mot de passe oublié ? Un nouveau lien, avec la même adresse et les mêmes droits, le remplace.</p></section>`}
    <section class="card settings-card"><h2>Vos données</h2><p class="muted">${canEdit()?'Gardez une copie du planning, ou remettez les événements manquants à partir d’une copie. Rien n’est effacé.':'Gardez une copie du planning.'}</p><div class="setting-actions"><button class="btn" data-act="export">${icon('down',18)} Sauvegarder</button>${canEdit()?`<label class="btn file-btn">${icon('refresh',18)} Restaurer<input type="file" id="restore" accept=".json,application/json"></label>`:''}<button class="btn" data-act="ics">${icon('cal',18)} Fichier .ics</button></div></section>
    <section class="card settings-card"><h2>Installer « À deux »</h2><p class="muted">iPhone : bouton Partager, puis « Sur l’écran d’accueil ». Android : menu du navigateur, puis « Installer l’application ».</p>${demo?'<button class="btn" data-act="reset-demo">Réinitialiser la démo</button>':''}</section>
    <section class="card settings-card"><h2>Compte</h2><div class="setting-line">${avatar('florian')}${avatar('kaoutar')}<div><strong>Florian & Kaoutar</strong><p class="muted small">${esc(user.email)}${canEdit()?'':' · lecture seule'}</p></div></div><button class="btn danger" data-act="logout">${icon('out',18)} ${demo?'Quitter la démo':'Se déconnecter'}</button></section></div>`;
}
function downloadFile(content,name,mime){
  const a=document.createElement('a'), url=URL.createObjectURL(new Blob([content],{type:mime}));
  a.href=url; a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function exportJson(){downloadFile(JSON.stringify(EV,null,2),'a-deux-'+todayKey()+'.json','application/json');}
const icsContent=rows=>globalThis.Ics.texte(rows);
function exportIcs(){downloadFile(icsContent(EV),'a-deux-'+todayKey()+'.ics','text/calendar;charset=utf-8');}

/* ===================== Écriture ===================== */
const FIELDS=['title','who','type','start_date','end_date','from_place','to_place','status','comes','notes','out_dep','out_arr','ret_dep','ret_arr','start_time','end_time','location','recurrence','repeat_until','price','booking','skip_dates','week_days','week_step'];
const payload=e=>Object.fromEntries(FIELDS.map(k=>[k,e[k]??null]));
async function persist(id,row,base) {
  if(!demo) return (await srv.ecrire(id,base?{...row,base}:row)).id;
  const key=id||'demo-'+Date.now()+'-'+Math.random().toString(36).slice(2,6), next={...row,id:key,updated_at:new Date().toISOString()};
  setEvents(id?EV.map(x=>String(x.id)===String(id)?{...x,...next}:x):[...EV,next]); writeLocal(demoKey,EV); return key;
}
async function erase(id) {
  if(!demo) return srv.effacer(id);
  setEvents(EV.filter(x=>String(x.id)!==String(id))); writeLocal(demoKey,EV);
}
const problem=e=>e.code?e.message:'Connexion indisponible. Réessayez.';
const undoable=(msg,undo)=>toast(msg,'Annuler',async()=>{try{await undo();toast('C’est rétabli.');load();}catch(e){toast(problem(e));}});
const without=(series,date)=>({...payload(series),skip_dates:[...new Set([...skipped(series),date])].sort().join(',')});
function tripText(e) {
  const who=participants(e).map(p=>PEOPLE[p].n).join(' et '), many=participants(e).length>1, {out,ret}=legs(e), at=s=>fmtDate(s.slice(0,10),{weekday:'long',day:'numeric',month:'long'});
  const to=e.to_place||PEOPLE[otherKey(e.who)].city, dep=hm(e.out_dep), arr=hm(e.out_arr);
  return `${who} ${many?'arrivent':'arrive'} à ${to} ${at(out.arr)}${arr?' à '+fmtTime(arr):''}${dep?` (départ ${fmtTime(dep)})`:''}.`+(ret?` Retour ${at(ret.dep)}${hm(e.ret_dep)?' à '+fmtTime(hm(e.ret_dep)):''}.`:'')+(e.booking?` Réservation : ${e.booking}.`:'');
}
async function sendText(text) {
  try { if(navigator.share) await navigator.share({text}); else {await navigator.clipboard.writeText(text);toast('Copié, il ne reste qu’à coller.');} }
  catch(e) { if(e?.name!=='AbortError') toast('Partage impossible sur cet appareil.'); }
}
async function restore(file) {
  let rows; try { rows=JSON.parse(await file.text()); } catch {}
  if(!Array.isArray(rows)) return toast('Ce fichier n’est pas une sauvegarde du planning.');
  const sig=e=>[fold(e.title),e.who,e.type,e.start_date,e.end_date||'',hm(e.start_time||e.out_dep)].join('|'), have=new Set(EV.map(sig));
  const missing=rows.filter(e=>e&&e.title&&PEOPLE[e.who]&&TYPES[e.type]&&/^\d{4}-\d\d-\d\d$/.test(e.start_date)&&!have.has(sig(e)));
  if(!missing.length) return toast('Rien à ajouter : tout est déjà dans le planning.');
  if(!confirm(`Ajouter ${missing.length} événement${missing.length>1?'s':''} absent${missing.length>1?'s':''} du planning ?`)) return;
  let n=0; try { for(const e of missing){await persist(null,payload(e));n++;} toast(`${n} événement${n>1?'s ajoutés':' ajouté'}.`); }
  catch(e) { toast(`${n} sur ${missing.length} ajoutés. ${problem(e)}`); }
  load();
}

/* ===================== Formulaire événement ===================== */
/* Fiche d'un événement pour un compte en lecture seule. */
function viewEvent(id,date) {
  const stored=EV.find(x=>String(x.id)===String(id)); if(!stored) return toast('Événement introuvable.');
  const span=Math.max(0,dayDiff(stored.start_date,lastDay(stored))), e=date&&repeatOf(stored)!=='none'?{...stored,start_date:date,end_date:stored.end_date?shiftDay(date,span):null}:stored, move=isMove(e);
  const hours=(a,b)=>[hm(a)&&'départ '+fmtTime(hm(a)),hm(b)&&'arrivée '+fmtTime(hm(b))].filter(Boolean).join(', ');
  const lines=[['Quand',evWhen(e)],['Qui',peopleText(e)],['Trajet',move?[e.from_place,e.to_place].filter(Boolean).join(' → '):''],['Aller',move?hours(e.out_dep,e.out_arr):''],['Retour',move&&e.end_date?hours(e.ret_dep,e.ret_arr):''],['Lieu',move?'':e.location],['Répétition',repeatOf(e)==='none'?'':seriesText(e)],['Statut',STATUS[e.status]||''],['Réservation',e.booking],['Prix',+e.price?money(+e.price):''],['Notes',e.notes]].filter(x=>x[1]);
  formBusy=false; formDirty=false;
  $('dlg').innerHTML=`<div class="event-form"><header class="dialog-header"><div>${typeBadge(e)}<h2 class="view-title">${esc(e.title)}</h2></div><button type="button" class="icon-btn" data-act="close" aria-label="Fermer">${icon('close',22)}</button></header><div class="dialog-body"><dl class="view-list">${lines.map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div></div>`;
  $('dlg').showModal();
}
function openEvent(id,date,initialType,preset={}) {
  if(!canEdit()) return id?viewEvent(id,date):undefined;
  const stored=id?EV.find(x=>String(x.id)===String(id)):null;
  if(id&&!stored)return toast('Événement introuvable.');
  const e=stored||{title:'',who:filter!=='all'?filter:me||'florian',type:initialType||'visite',start_date:date||todayKey(),end_date:'',from_place:'',to_place:'',status:'decide',comes:'none',notes:'',recurrence:initialType==='anniversaire'?'yearly':'none',...preset};
  const base=stored?.updated_at, series=Boolean(stored)&&repeatOf(stored)!=='none', occ=series&&date?date:'', span=series?Math.max(0,dayDiff(stored.start_date,lastDay(stored))):0;
  const places=[...new Map([...Object.values(PEOPLE).map(p=>p.city),'Paris',...EV.flatMap(x=>[x.from_place,x.to_place,x.location])].filter(Boolean).map(x=>[norm(x),x.trim()])).values()].slice(0,40);
  const names=Object.fromEntries(Object.entries(PEOPLE).map(([k,p])=>[k,p.n]));
  const seg=(name,options,current)=>`<div class="choice-group">${Object.entries(options).map(([k,label])=>`<label class="choice"><input type="radio" name="${name}" value="${k}" ${k===current?'checked':''}><span>${PEOPLE[k]?avatar(k,'micro'):''}${esc(label)}</span></label>`).join('')}</div>`;
  const input=(name,label,value,kind='text',extra='')=>`<label class="field" for="f-${name}">${label}<input id="f-${name}" name="${name}" type="${kind}" value="${esc(value||'')}" ${extra}></label>`;
  const time=(name,label,value)=>input(name,label,hm(value),'time');
  const categoryOptions=Object.entries(GROUPS).filter(([k])=>k!=='all').map(([g,label])=>`<optgroup label="${label}">${Object.entries(TYPES).filter(([,t])=>t.group===g).map(([k,t])=>`<option value="${k}" ${k===e.type?'selected':''}>${t.label}</option>`).join('')}</optgroup>`).join('');
  $('dlg').innerHTML=`<form id="f" class="event-form"><header class="dialog-header"><div><h2>${id?'Modifier l’événement':'Nouvel événement'}</h2><p>${series?esc(seriesText(stored)):stored?'Visible par vous deux.':'Ajoutez un moment à votre planning partagé.'}</p></div><button type="button" class="icon-btn" data-act="close" aria-label="Fermer">${icon('close',22)}</button></header>
   <div class="dialog-body">${id?`<div class="dialog-tools"><button type="button" class="pill" id="dup">${icon('copy',15)} Dupliquer</button>${isMove(e)?`<button type="button" class="pill" id="send">${icon('share',15)} Envoyer l’horaire</button><button type="button" class="pill" id="cmp">${icon('search',15)} Comparer les prix</button>`:''}</div>`:''}
   ${occ?`<fieldset class="scope"><legend>Appliquer à</legend>${seg('scope',{one:cap(fmtDate(occ,{weekday:'long',day:'numeric',month:'long'}))+' seulement',all:'Toute la série'},'one')}</fieldset>`:''}<label class="field">Catégorie<select name="type" id="f-type">${categoryOptions}</select></label>
   ${input('title','Titre',e.title,'text','maxlength="120" autocomplete="off"')}
   <fieldset><legend>Personne concernée</legend>${seg('who',names,e.who)}</fieldset>
   <fieldset><legend id="comes-label">Participant supplémentaire</legend>${seg('comes',{none:'Aucun',...names},e.comes||'none')}</fieldset>
   <div class="field-grid">${input('start_date','Date de début',e.start_date,'date','required')}${input('end_date','Date de fin (facultative)',e.end_date,'date')}</div>
   <datalist id="places">${places.map(x=>`<option value="${esc(x)}">`).join('')}</datalist>
   <section id="travel" class="form-section"><h3>${icon('train',18)} Déplacement</h3><div class="places">${input('from_place','Départ',e.from_place,'text','list="places" autocomplete="off" maxlength="120"')}<button type="button" class="icon-btn" id="swap" aria-label="Inverser départ et destination">${icon('swap',18)}</button>${input('to_place','Destination',e.to_place,'text','list="places" autocomplete="off" maxlength="120"')}</div><h4>Aller</h4><div class="field-grid">${time('out_dep','Départ',e.out_dep)}${time('out_arr','Arrivée',e.out_arr)}</div><p class="hint" id="dur-out"></p><div id="return-section"><h4>Retour</h4><div class="field-grid">${time('ret_dep','Départ',e.ret_dep)}${time('ret_arr','Arrivée',e.ret_arr)}</div><p class="hint" id="dur-ret"></p></div><div class="field-grid">${input('price','Prix total (€)',e.price,'text','inputmode="decimal" autocomplete="off"')}${input('booking','Réservation',e.booking,'text','maxlength="300" autocomplete="off" placeholder="Référence, train, place"')}</div><p class="hint" id="recap"></p></section>
   <section id="personal" class="form-section"><h3>${icon('clock',18)} Horaires et récurrence</h3><div class="field-grid">${time('start_time','Heure de début',e.start_time)}${time('end_time','Heure de fin',e.end_time)}</div>${input('location','Lieu (facultatif)',e.location,'text','list="places" autocomplete="off" maxlength="200"')}
   <div id="repeat-box"><label class="field">Répéter<select name="recurrence" id="f-recurrence"><option value="none" ${repeatOf(e)==='none'?'selected':''}>Ne pas répéter</option><option value="weekly" ${repeatOf(e)==='weekly'?'selected':''}>Chaque semaine</option><option value="yearly" ${repeatOf(e)==='yearly'?'selected':''}>Chaque année</option></select></label><div id="weekly"><fieldset><legend>Jours</legend><div class="choice-group days">${DOW.map((d,i)=>`<label class="choice"><input type="checkbox" name="wd" value="${i+1}" ${weekDays(e).includes(i+1)?'checked':''} aria-label="${cap(d)}"><span>${cap(d.slice(0,2))}</span></label>`).join('')}</div></fieldset><label class="field">Rythme<select name="week_step">${[['1','Toutes les semaines'],['2','Une semaine sur deux'],['3','Toutes les 3 semaines'],['4','Toutes les 4 semaines']].map(([k,l])=>`<option value="${k}" ${k===String(e.week_step||1)?'selected':''}>${l}</option>`).join('')}</select></label></div><div id="repeat-until">${input('repeat_until','Répéter jusqu’au (facultatif)',e.repeat_until,'date')}</div><p class="hint" id="repeat-hint"></p></div></section>
   <fieldset><legend>Statut</legend>${seg('status',STATUS,STATUS[e.status]?e.status:'decide')}</fieldset>
   <label class="field">Notes<textarea name="notes" rows="3" placeholder="Informations utiles, réservation, organisation…">${esc(e.notes)}</textarea></label>
   <p class="form-error" id="form-error" role="alert" hidden></p></div>
   <footer class="dialog-footer">${id?'<button type="button" class="btn danger" id="del">Supprimer</button>':'<button type="button" class="btn" data-act="close">Annuler</button>'}<button type="submit" class="btn primary" id="save">${icon('check',18)} Enregistrer</button></footer></form>`;
  const form=$('f');formBusy=false;formDirty=false;
  // « Ce jour seulement » : le formulaire montre la date choisie, sinon celle du début de la série.
  const setScope=()=>{const one=form.scope?.value==='one', d=one?occ:stored.start_date;form.start_date.value=d;form.end_date.value=stored.end_date?shiftDay(d,span):'';$('repeat-box').hidden=one;};
  if(occ) setScope();
  form.addEventListener('input',()=>{formDirty=true;syncForm();});form.addEventListener('change',ev=>{
    if(ev.target.name==='type'&&ev.target.value==='anniversaire'&&form.scope?.value!=='one')form.recurrence.value='yearly';
    if(ev.target.name==='scope')setScope();
    syncForm();
  });
  syncForm();
  $('swap').onclick=()=>{const a=form.from_place,b=form.to_place,x=a.value||a.placeholder;a.value=b.value||b.placeholder;b.value=x;formDirty=true;syncForm();};
  if(id){
    $('dup').onclick=()=>{const {title,who,type,status,...rest}=payload(e);formDirty=false;$('dlg').close();openEvent(null,occ||e.start_date,type,{...rest,title,who,start_date:occ||e.start_date,end_date:e.end_date?shiftDay(occ||e.start_date,Math.max(0,dayDiff(e.start_date,lastDay(e)))):'',status:'decide',booking:'',price:null,skip_dates:'',recurrence:'none',repeat_until:null});};
    if(isMove(e)){
      $('send').onclick=()=>sendText(tripText(e));
      $('cmp').onclick=()=>{price={from:codeOf(e.from_place||PEOPLE[e.who].city),to:codeOf(e.to_place||PEOPLE[otherKey(e.who)].city),out:e.start_date<todayKey()?'':e.start_date,back:e.end_date&&e.end_date>todayKey()?e.end_date:'',show:true};$('dlg').close();go('prix');$('compare')?.scrollIntoView({block:'start'});};
    }
  }
  form.onsubmit=async ev=>{
    ev.preventDefault(); if(formBusy)return;
    const data=Object.fromEntries(new FormData(form)),moves=Boolean(TYPES[data.type]?.move),one=data.scope==='one';
    const days=[...form.querySelectorAll('input[name="wd"]:checked')].map(x=>x.value);if(one)data.recurrence='none';
    const errorEl=$('form-error');
    const fail=msg=>{errorEl.textContent=msg;errorEl.hidden=false;errorEl.scrollIntoView?.({block:'nearest'});};
    errorEl.hidden=true;
    const title=data.title.trim()||$('f-title').placeholder;
    if(data.end_date&&data.end_date<data.start_date)return fail('La date de fin doit être postérieure ou égale à la date de début.');
    if(!moves&&data.start_time&&data.end_time&&(!data.end_date||data.end_date===data.start_date)){
      if(data.end_time===data.start_time)return fail('L’heure de fin doit être différente de l’heure de début.');
      if(data.end_time<data.start_time)data.end_date=shiftDay(data.start_date,1); // une soirée qui passe minuit
    }
    if(!moves&&data.end_time&&!data.start_time)return fail('Indiquez aussi une heure de début.');
    if(!moves&&data.recurrence!=='none'&&data.repeat_until&&data.repeat_until<data.start_date)return fail('La fin de répétition doit être après le début.');
    if(!moves&&data.recurrence==='weekly'&&data.end_date&&dayDiff(data.start_date,data.end_date)>=7)return fail('Une répétition hebdomadaire doit durer moins de 7 jours.');
    if(!moves&&data.recurrence==='weekly'&&days.length>1&&data.end_date&&dayDiff(data.start_date,data.end_date)>(data.end_time&&data.end_time<data.start_time?1:0))return fail('Avec plusieurs jours par semaine, laissez la date de fin vide.');
    const cost=moves&&data.price.trim()?Number(data.price.replace(/[\s€]/g,'').replace(',','.')):null;
    if(cost!==null&&!(cost>=0&&cost<100000))return fail('Le prix doit être un nombre, par exemple 89,50.');
    const row={title,who:data.who,type:data.type,start_date:data.start_date,end_date:data.end_date||null,status:data.status,comes:data.comes===data.who?'none':data.comes||'none',notes:data.notes,from_place:moves?(data.from_place.trim()||PEOPLE[data.who].city):'',to_place:moves?(data.to_place.trim()||PEOPLE[otherKey(data.who)].city):'',out_dep:moves?data.out_dep||null:null,out_arr:moves?data.out_arr||null:null,ret_dep:moves&&data.end_date?data.ret_dep||null:null,ret_arr:moves&&data.end_date?data.ret_arr||null:null,price:cost===null?null:String(cost),booking:moves?data.booking.trim():''};
    if(moves&&row.end_date){const {out,ret}=legs(row);if(ret.dep<out.arr)return fail('Le retour doit être après l’arrivée de l’aller.');}
    const extended={start_time:moves?null:data.start_time||null,end_time:moves?null:data.end_time||null,location:moves?'':data.location.trim(),recurrence:moves?'none':data.recurrence,repeat_until:!moves&&data.recurrence!=='none'?data.repeat_until||null:null,week_days:!moves&&data.recurrence==='weekly'?days.join(''):'',week_step:!moves&&data.recurrence==='weekly'?data.week_step:'1',skip_dates:series&&!one&&!moves&&data.recurrence!=='none'?stored.skip_dates||'':''};
    Object.assign(row,extended);
    // Détecter un chevauchement de rendez-vous horaires sans bloquer les cas légitimes.
    if(!moves&&row.start_time&&row.end_time&&(!row.end_date||row.end_date===row.start_date)){
      const overlaps=dayEvents(row.start_date).filter(x=>String(x.id)!==String(id)&&!isMove(x)&&participants(x).some(p=>participants(row).includes(p))&&hm(x.start_time)&&hm(x.end_time)&&hm(x.start_time)<row.end_time&&row.start_time<hm(x.end_time));
      if(overlaps.length&&!confirm('Attention : chevauchement avec « '+overlaps[0].title+' ». Enregistrer quand même ?'))return;
    }
    formBusy=true;$('save').disabled=true;
    try{
      if(one){
        // Un seul jour d'une série : il sort de la série et devient un événement à part.
        const created=await persist(null,row);
        try{await persist(id,without(stored,occ),base);}catch(e){await erase(created).catch(()=>{});throw e;}
      }else{
        try{await persist(id,row,base);}
        catch(e){if(e.code!==409)throw e;if(!confirm(e.message+' Remplacer par votre version ?'))return fail('Fermez puis rouvrez l’événement pour voir sa dernière version.');await persist(id,row);}
      }
      formDirty=false;$('dlg').close();toast('Événement enregistré.');load();
    }catch(e){fail(problem(e));}
    finally{formBusy=false;if($('save'))$('save').disabled=false;}
  };
  if(id)$('del').onclick=async()=>{
    if(formBusy)return;
    const one=form.scope?.value==='one';
    if(series&&!one&&!confirm('Supprimer toute la série, y compris les jours passés ?'))return;
    formBusy=true;
    try{
      if(one)await persist(id,without(stored,occ),base);else await erase(id);
      formDirty=false;$('dlg').close();load();
      if(one)undoable('Ce jour est retiré de la série.',()=>persist(id,payload(stored)));
      else undoable(series?'Série supprimée.':'Événement supprimé.',()=>persist(null,payload(stored)));
    }catch(e){toast(problem(e));}
    finally{formBusy=false;}
  };
  $('dlg').showModal();document.querySelector('.dialog-body').scrollTop=0;$('f-type').focus({preventScroll:true});
}
function syncForm(){
  const f=$('f');if(!f)return;
  const moves=Boolean(TYPES[f.type.value]?.move),start=f.start_date.value,end=f.end_date.value;
  $('travel').hidden=!moves;$('personal').hidden=moves;
  $('return-section').hidden=!end;$('repeat-until').hidden=f.recurrence.value==='none';$('weekly').hidden=f.recurrence.value!=='weekly';
  $('comes-label').textContent=moves?'Qui part aussi ?':'Avec';
  const dest=f.to_place.value.trim()||PEOPLE[otherKey(f.who.value)].city, trip=samePlace(dest,PEOPLE[f.who.value].city)?'Retour à '+dest:(f.type.value==='visite'?'Séjour à ':TYPES[f.type.value].label+' pour ')+dest;
  $('f-title').placeholder=moves?trip:TYPES[f.type.value].label;
  // Ne pas sélectionner deux fois la même personne.
  for(const item of f.querySelectorAll('input[name="comes"]')){
    item.disabled=item.value===f.who.value;
    if(item.disabled&&item.checked)f.querySelector('input[name="comes"][value="none"]').checked=true;
  }
  f.end_date.min=start;f.repeat_until.min=start;
  $('f-from_place').placeholder=PEOPLE[f.who.value]?.city||'';
  $('f-to_place').placeholder=PEOPLE[otherKey(f.who.value)]?.city||'';
  $('repeat-hint').textContent=f.recurrence.value==='weekly'&&start?(f.querySelector('input[name="wd"]:checked')?'':'Sans jour coché, l’événement revient chaque '+fmtDate(start,{weekday:'long'})+'.'):f.recurrence.value==='yearly'?'Même date chaque année.':'Sans horaires, l’événement compte comme journée entière.';
  if(!moves)return;
  for(const [a,b,box] of [['out_dep','out_arr','dur-out'],['ret_dep','ret_arr','dur-ret']]){
    const x=hm(f[a].value),y=hm(f[b].value);
    $(box).textContent=x&&y?'Durée : '+fmtDur((mins(y)-mins(x)+1440)%1440)+(y<x?' · arrivée le lendemain':''):'';
  }
  $('recap').textContent=end?'Les horaires servent à calculer votre temps ensemble.':'Sans retour, la personne reste à destination jusqu’au trajet suivant.';
}

/* ===================== Actions ===================== */
const ACTIONS={
  tab:k=>go(k),
  moi:k=>{me=k;memo.set('moi',k);render();},
  theme:k=>{memo.set('theme',k==='auto'?'':k);window.applyTheme?.();render();},
  alerts:()=>{allAlerts=!allAlerts;render();},
  'hide-alert':id=>{const old=memo.get('masques');memo.set('masques',(old+'|'+id).split('|').slice(-200).join('|'));render();toast('Ce point ne sera plus signalé.','Annuler',()=>{memo.set('masques',old);render();});},
  seen:()=>{memo.set('vu',new Date().toISOString());render();},
  group:()=>{groupSeries=!groupSeries;render();},
  month:k=>{calMode='month';cursor=new Date(k+'T12:00');selDay=k.slice(0,7)===todayKey().slice(0,7)?todayKey():k;render();window.scrollTo?.(0,0);},
  prefill:j=>{const p=JSON.parse(j);openEvent(null,p.start_date,p.type,p);},
  copy:async t=>{try{await navigator.clipboard.writeText(t);toast('Lien copié.');}catch{toast('Copie impossible : sélectionnez le lien à la main.');}},
  'flux-on':async()=>{try{fluxCode=await srv.flux('POST');render();}catch(e){toast(problem(e));}},
  'flux-off':async()=>{if(!confirm('Couper ce lien ? Les agendas abonnés ne se mettront plus à jour.'))return;try{await srv.flux('DELETE');fluxCode='';render();}catch(e){toast(problem(e));}},
  filter:k=>{filter=k;render();},
  day:k=>{selDay=k;if(calMode==='month'&&(new Date(k+'T12:00').getMonth()!==cursor.getMonth()||new Date(k+'T12:00').getFullYear()!==cursor.getFullYear()))cursor=new Date(k+'T12:00');render();if(window.innerWidth<680)document.querySelector('.day-detail')?.scrollIntoView({block:'start',behavior:'smooth'});},
  jump:k=>{cursor=new Date(k+'T12:00');selDay=k;if(calMode==='year')calMode='month';go('cal');},
  calmode:k=>{calMode=k;cursor=new Date(selDay+'T12:00');render();},
  period:n=>{cursor=calMode==='year'?new Date(cursor.getFullYear()+Number(n),0,1):calMode==='week'?new Date(shiftDay(iso(cursor),Number(n)*7)+'T12:00'):new Date(cursor.getFullYear(),cursor.getMonth()+Number(n),1);selDay=iso(cursor);render();},
  today:()=>{cursor=new Date();selDay=todayKey();render();},
  new:d=>openEvent(null,d||((tab==='cal')?selDay:todayKey())),
  quick:t=>openEvent(null,todayKey(),t),
  open:(id,el)=>openEvent(id,el.dataset.date),close:()=>closeForm(),
  links:buildLinks,
  route:arg=>{const[a,b]=arg.split('>');$('pf').value=a;$('pt').value=b;buildLinks();},
  reload:()=>{load();toast(demo?'Démonstration actualisée.':'Actualisation du planning…');},
  export:exportJson,ics:exportIcs,
  logout:async()=>{if(demo){window.location.href='./index.html';}else{
    try{await srv?.sortir();}catch{return toast('Connexion indisponible. Réessayez.');}
    try{localStorage.removeItem(accountKey());localStorage.removeItem('ev_cache');}catch{}
    useSession(null);
  }},
  droits:async a=>{const [id,role]=a.split('|'),c=comptes?.find(x=>x.id===id);if(!c||c.role===role)return;
    if(!confirm(role==='lecture'?c.email+' pourra seulement regarder le planning. Continuer ?':c.email+' pourra tout modifier, y compris les accès. Continuer ?'))return;
    try{await srv.droits(id,role);comptes=await srv.comptes();render();toast('Accès modifié.');}catch(e){toast(problem(e));}},
  retirer:async id=>{const c=comptes?.find(x=>x.id===id);if(!c||!confirm('Retirer l’accès de '+c.email+' ? Ses appareils seront déconnectés. Le planning ne change pas.'))return;
    try{await srv.droits(id);comptes=await srv.comptes();render();toast('Accès retiré.');}catch(e){toast(problem(e));}},
  'autre-lien':()=>{invite='';render();},
  inviter:async role=>{try{const code=await srv.inviter(role);inviteRole=role;invite=location.origin+location.pathname+'#invitation='+code;render();}catch(e){toast(e.code?e.message:'Connexion indisponible. Réessayez.');}},
  partager:async()=>{try{if(navigator.share)await navigator.share({title:'À deux',url:invite});else{await navigator.clipboard.writeText(invite);toast('Lien copié.');}}catch(e){if(e?.name!=='AbortError')toast('Copie impossible : sélectionnez le lien à la main.');}},
  'reset-demo':()=>{if(confirm('Réinitialiser toutes les données fictives ?')){setEvents(demoEvents());writeLocal(demoKey,EV);render();}},
};
function go(k) {
  const same=tab===k; tab=k; if(k==='me'&&!same)comptes=undefined;
  if(!same) window.history?.pushState?.(null,'',window.location.pathname+window.location.search+(k==='home'?'':'#'+k));
  render(); window.scrollTo?.(0,0);
}
/* Une saisie en cours ne se perd pas sur un clic à côté. */
function closeForm() {
  if(formBusy||(formDirty&&!confirm('Fermer sans enregistrer vos modifications ?'))) return;
  formDirty=false; $('dlg').close();
}
document.addEventListener('click',ev=>{
  const el=ev.target.closest('[data-act]');if(!el)return;
  const run=ACTIONS[el.dataset.act];if(run){ev.preventDefault();run(el.dataset.arg,el);}
});
document.addEventListener('change',ev=>{
  if(ev.target.id==='category'){category=ev.target.value;render();}
  if(ev.target.id==='restore'&&ev.target.files[0]){restore(ev.target.files[0]);ev.target.value='';}
  if(['pf','pt','pd','pr'].includes(ev.target.id))readPrice();
  if(ev.target.id==='horizon'){horizon=Number(ev.target.value);$('agenda-results').innerHTML=agendaRows();}
});
document.addEventListener('input',ev=>{if(ev.target.id==='search'){search=ev.target.value;$('agenda-results').innerHTML=agendaRows();}});
$('dlg').addEventListener('click',ev=>{if(ev.target===$('dlg'))closeForm();});
$('dlg').addEventListener('cancel',ev=>{if(formBusy||formDirty){ev.preventDefault();closeForm();}});
/* Clavier (N, T, flèches) et balayage du calendrier au doigt. */
document.addEventListener('keydown',ev=>{
  if(!user||ev.ctrlKey||ev.metaKey||ev.altKey||$('dlg').open||/^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName)) return;
  const k=ev.key.toLowerCase();
  if(k==='n'){ev.preventDefault();ACTIONS.new();}
  else if(tab==='cal'&&k==='t')ACTIONS.today();
  else if(tab==='cal'&&(k==='arrowleft'||k==='arrowright')){ev.preventDefault();ACTIONS.period(k==='arrowleft'?-1:1);}
});
let touch=null;
document.addEventListener('touchstart',ev=>{const t=ev.touches[0];touch=ev.touches.length===1&&ev.target.closest?.('.calendar-card')?[t.clientX,t.clientY]:null;},{passive:true});
document.addEventListener('touchend',ev=>{
  if(!touch)return; const t=ev.changedTouches[0],dx=t.clientX-touch[0],dy=t.clientY-touch[1];touch=null;
  if(Math.abs(dx)>70&&Math.abs(dy)<40)ACTIONS.period(dx>0?-1:1);
},{passive:true});
init();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
