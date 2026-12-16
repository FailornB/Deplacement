/* Harnais : charge app.js avec un DOM bouchonné et vérifie le modèle temporel. */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const APP = path.join(__dirname, '..', 'app.js');

const stubEl = () => new Proxy({}, {
  get: (t, k) => (k in t ? t[k] : (k === 'addEventListener' || k === 'showModal' || k === 'close'
    ? () => {} : k === 'dataset' ? {} : '')),
  set: (t, k, v) => { t[k] = v; return true; },
});

const sandbox = {
  console,
  Date, Math, JSON, Intl, Number, String, Object, Array, Set, Map, RegExp, Blob: class {}, URL,
  setTimeout, encodeURIComponent, parseInt, isNaN,
  window: {},                                   // pas de CFG -> ready = false
  localStorage: { getItem: () => null, setItem: () => {} },
  navigator: {},
  scrollTo: () => {},
  confirm: () => false,
  document: {
    getElementById: () => stubEl(),
    createElement: () => stubEl(),
    addEventListener: () => {},
    body: { appendChild: () => {} },
  },
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

const src = fs.readFileSync(APP, 'utf8') + `
globalThis.__T = {
  legs, boundaries, dayPlan, togetherRanges, togetherMinutes, planLabel, awayAll,
  fmtTime, fmtDur, hm, mins, isHome, dayDiff,
  setEV(rows) { EV = rows; cacheVersion++; boundaryCache.clear(); },
};`;
vm.runInContext(src, sandbox, { filename: 'app.js' });
const T = sandbox.__T;

/* ---------- mini framework ---------- */
let pass = 0, fail = 0;
const eq = (label, got, want) => {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log(`  ok   ${label}`); }
  else { fail++; console.log(`  FAIL ${label}\n       attendu ${w}\n       obtenu  ${g}`); }
};
const section = s => console.log(`\n${s}`);
const plan = (p, d) => T.dayPlan(p, d).map(s => `${s.from}-${s.to}:${s.place ?? 'EN_ROUTE'}`);

/* ==========================================================
   Scénario principal : le cas décrit par l'utilisateur.
   Florian (Genève) part à Soissons le vendredi, rentre dimanche 16 h.
   ========================================================== */
section('Week-end : vendredi 18h02 -> dimanche 16h00, retour 19h30');
T.setEV([{
  id: '1', who: 'florian', type: 'visite', title: 'Week-end',
  start_date: '2027-03-12', end_date: '2027-03-14',
  from_place: 'Genève', to_place: 'Soissons',
  out_dep: '18:02:00', out_arr: '22:40:00',
  ret_dep: '16:00:00', ret_arr: '19:30:00',
}]);

eq('jeudi : chez lui toute la journée', plan('florian', '2027-03-11'), ['00:00-24:00:Genève']);
eq('vendredi : Genève, en route, Soissons',
   plan('florian', '2027-03-12'),
   ['00:00-18:02:Genève', '18:02-22:40:EN_ROUTE', '22:40-24:00:Soissons']);
eq('samedi : Soissons toute la journée', plan('florian', '2027-03-13'), ['00:00-24:00:Soissons']);
eq('DIMANCHE : Soissons jusqu\'à 16h, puis route, puis Genève',
   plan('florian', '2027-03-14'),
   ['00:00-16:00:Soissons', '16:00-19:30:EN_ROUTE', '19:30-24:00:Genève']);
eq('lundi : de retour chez lui', plan('florian', '2027-03-15'), ['00:00-24:00:Genève']);

eq('phrase du dimanche', T.planLabel('florian', '2027-03-14'),
   "Soissons jusqu'à 16 h, en route de 16 h à 19 h 30, Genève dès 19 h 30");
eq('le dimanche n\'est pas « parti » toute la journée (barre partielle)',
   T.awayAll('florian', '2027-03-14'), true);
eq('le lundi n\'est plus marqué comme absent', T.awayAll('florian', '2027-03-15'), false);

section('Temps ensemble (Kaoutar est chez elle à Soissons)');
eq('vendredi : ensemble à partir de 22h40', T.togetherRanges('2027-03-12'),
   [{ from: '22:40', to: '24:00', place: 'Soissons' }]);
eq('samedi : toute la journée', T.togetherMinutes('2027-03-13'), 1440);
eq('dimanche : jusqu\'à 16h seulement', T.togetherMinutes('2027-03-14'), 960);
eq('dimanche : 16 h et non 24 h', T.fmtDur(T.togetherMinutes('2027-03-14')), '16 h');
eq('lundi : plus ensemble', T.togetherRanges('2027-03-15'), []);

/* ==========================================================
   Rétro-compatibilité : lignes existantes, sans horaires.
   ========================================================== */
section('Sans horaires : comportement d\'avant (journées entières)');
T.setEV([{
  id: '2', who: 'florian', type: 'visite', title: 'Ancien',
  start_date: '2027-03-12', end_date: '2027-03-14',
  from_place: 'Genève', to_place: 'Soissons',
  out_dep: null, out_arr: null, ret_dep: null, ret_arr: null,
}]);
eq('vendredi entier à Soissons', plan('florian', '2027-03-12'), ['00:00-24:00:Soissons']);
eq('dimanche entier à Soissons', plan('florian', '2027-03-14'), ['00:00-24:00:Soissons']);
eq('lundi de retour', plan('florian', '2027-03-15'), ['00:00-24:00:Genève']);
eq('ensemble tout le dimanche', T.togetherMinutes('2027-03-14'), 1440);

/* ==========================================================
   Train de nuit : arrivée le lendemain.
   ========================================================== */
section('Train de nuit : départ 23h15, arrivée 06h40');
T.setEV([{
  id: '3', who: 'florian', type: 'train', title: 'Nuit',
  start_date: '2027-03-12', end_date: null,
  from_place: 'Genève', to_place: 'Soissons',
  out_dep: '23:15', out_arr: '06:40', ret_dep: null, ret_arr: null,
}]);
eq('nuit du départ', plan('florian', '2027-03-12'), ['00:00-23:15:Genève', '23:15-24:00:EN_ROUTE']);
eq('arrivée le lendemain matin', plan('florian', '2027-03-13'),
   ['00:00-06:40:EN_ROUTE', '06:40-24:00:Soissons']);
eq('sans date de fin, il reste sur place', plan('florian', '2027-04-01'), ['00:00-24:00:Soissons']);

/* ==========================================================
   Aller simple avec horaires partiels.
   ========================================================== */
section('Horaires partiels');
T.setEV([{
  id: '4', who: 'florian', type: 'train', title: 'Partiel',
  start_date: '2027-03-12', end_date: '2027-03-14',
  from_place: 'Genève', to_place: 'Soissons',
  out_dep: null, out_arr: '21:00', ret_dep: '09:30', ret_arr: null,
}]);
eq('arrivée seule : pas de segment « en route »', plan('florian', '2027-03-12'),
   ['00:00-21:00:Genève', '21:00-24:00:Soissons']);
eq('départ seul : retour immédiat à la maison', plan('florian', '2027-03-14'),
   ['00:00-09:30:Soissons', '09:30-24:00:Genève']);

/* ==========================================================
   Deux déplacements qui s'enchaînent.
   ========================================================== */
section('Deux déplacements consécutifs');
T.setEV([
  { id: '5', who: 'florian', type: 'visite', title: 'A', start_date: '2027-03-12',
    end_date: '2027-03-14', from_place: 'Genève', to_place: 'Soissons',
    out_dep: '18:00', out_arr: '22:00', ret_dep: '16:00', ret_arr: '20:00' },
  { id: '6', who: 'florian', type: 'avion', title: 'B', start_date: '2027-03-20',
    end_date: '2027-03-22', from_place: 'Genève', to_place: 'Lisbonne',
    out_dep: '07:00', out_arr: '09:30', ret_dep: '18:00', ret_arr: '20:30' },
]);
eq('entre les deux : chez lui', plan('florian', '2027-03-17'), ['00:00-24:00:Genève']);
eq('deuxième départ', plan('florian', '2027-03-20'),
   ['00:00-07:00:Genève', '07:00-09:30:EN_ROUTE', '09:30-24:00:Lisbonne']);
eq('pas « ensemble » à Lisbonne', T.togetherRanges('2027-03-21'), []);

/* ==========================================================
   Lieu vide : on retombe sur la ville de l'autre.
   ========================================================== */
section('to_place vide');
T.setEV([{
  id: '7', who: 'kaoutar', type: 'visite', title: 'Chez Florian',
  start_date: '2027-05-01', end_date: '2027-05-03',
  from_place: '', to_place: '', out_dep: '08:00', out_arr: '13:00',
  ret_dep: '17:00', ret_arr: '22:00',
}]);
eq('Kaoutar rejoint Genève', plan('kaoutar', '2027-05-02'), ['00:00-24:00:Genève']);
eq('ensemble à Genève le 2', T.togetherMinutes('2027-05-02'), 1440);
eq('le 3 : ensemble jusqu\'à 17h', T.togetherMinutes('2027-05-03'), 1020);
eq('le 1er : ensemble dès 13h', T.togetherRanges('2027-05-01'),
   [{ from: '13:00', to: '24:00', place: 'Genève' }]);

/* ==========================================================
   Formatage.
   ========================================================== */
section('Formatage');
eq('minuit', T.fmtTime('00:00'), 'minuit');
eq('fin de journée', T.fmtTime('24:00'), 'minuit');
eq('heure pile', T.fmtTime('16:00'), '16 h');
eq('heure et minutes', T.fmtTime('09:05'), '9 h 05');
eq('durée courte', T.fmtDur(45), '45 min');
eq('durée en heures', T.fmtDur(208), '3 h 28');
eq('durée en jours', T.fmtDur(2880), '2 j');
eq('durée mixte', T.fmtDur(2940), '2 j 1 h');
eq('heure Postgres', T.hm('16:00:00'), '16:00');
eq('heure vide', T.hm(null), '');
eq('heure non padée', T.hm('9:05'), '09:05');

/* ---------- résultat ---------- */
console.log(`\n${pass} ok, ${fail} échec(s)`);
process.exit(fail ? 1 : 0);
