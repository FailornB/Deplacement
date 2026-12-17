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
globalThis.__A = { occurrences, dayEvents, covers, monthStats, togetherMinutes, dayPlan, nextMeeting, icsContent,
  setEV: setEvents, setFilter(p, c) {filter=p;category=c;}, applies, displayPeriod, viewHome, viewCal, viewAgenda,
  setCursor(d,mode){cursor=new Date(d+'T12:00');selDay=d;calMode=mode;},
};`;
vm.runInContext(src, sandbox, { filename:'app.js' });
const T = sandbox.__A;
const assert = require('node:assert/strict');
const eq=(label,got,want)=>{assert.equal(JSON.stringify(got),JSON.stringify(want),label); console.log('ok '+label);};
const e=(type,start_date,more={})=>({id:type,title:type,who:'kaoutar',type,start_date,status:'decide',...more});
const dates=rows=>rows.map(r=>r.start_date);
eq('Télétravail : toutes les semaines',dates(T.occurrences([e('tt','2026-12-01',{recurrence:'weekly'})],'2026-12-10','2026-12-31')),['2026-12-15','2026-12-22','2026-12-29']);
eq('Fin de série incluse',dates(T.occurrences([e('tt','2026-12-01',{recurrence:'weekly',repeat_until:'2026-12-15'})],'2026-12-01','2026-12-31')),['2026-12-01','2026-12-08','2026-12-15']);
eq('Anniversaire tous les ans',dates(T.occurrences([e('anniversaire','2026-12-19',{recurrence:'yearly'})],'2027-01-01','2027-12-31')),['2027-12-19']);
eq('Date bissextile : année non bissextile ignorée',dates(T.occurrences([e('anniversaire','2024-02-29',{recurrence:'yearly'})],'2025-01-01','2027-12-31')),[]);
eq('Date bissextile : 2028',dates(T.occurrences([e('anniversaire','2024-02-29',{recurrence:'yearly'})],'2028-01-01','2028-12-31')),['2028-02-29']);
eq('Événement avant la fenêtre, toujours en cours',dates(T.occurrences([e('conge','2026-12-01',{end_date:'2026-12-15'})],'2026-12-10','2026-12-20')),['2026-12-01']);
eq('Série sur plusieurs jours : intersection',T.occurrences([e('tt','2026-12-01',{end_date:'2026-12-03',recurrence:'weekly'})],'2026-12-10','2026-12-10').map(o=>[o.start_date,o.end_date]),[['2026-12-08','2026-12-10']]);
eq('Train de nuit dans le planning du lendemain',T.occurrences([e('train','2026-12-10',{out_dep:'23:00',out_arr:'06:00'})],'2026-12-11','2026-12-11').map(o=>o.display_end),['2026-12-11']);
eq('Pas de récurrence pour un trajet',dates(T.occurrences([e('train','2026-12-01',{recurrence:'weekly'})],'2026-12-15','2026-12-30')),[]);
T.setEV([e('conge','2026-12-04',{end_date:'2026-12-07'}),e('conge','2026-12-07'),e('tt','2026-12-01',{recurrence:'weekly'}),e('rtt','2026-12-15',{who:'florian',comes:'kaoutar'})]);
eq('Compteurs lun-ven, jours uniques, participants',T.monthStats('kaoutar','2026-12-01','2026-12-31'),{tt:5,conge:2,rtt:1,repos:0});
eq('Événement personnel ne change pas le lieu',T.dayPlan('kaoutar','2026-12-04').map(s=>s.place),['Soissons']);
eq('Participant commun dans le filtre',(()=>{T.setFilter('florian','leave');return T.applies(e('rtt','2026-12-15',{comes:'florian'}));})(),true);
eq('Autre catégorie exclue',T.applies(e('tt','2026-12-15',{comes:'florian'})),false);
T.setFilter('all','all');
T.setCursor('2026-12-17','week');
eq('Semaine commence lundi',T.displayPeriod().from,'2026-12-14');
eq('Semaine se termine dimanche',T.displayPeriod().to,'2026-12-20');
eq('Vue semaine rend les événements',T.viewCal().includes('week-grid'),true);
T.setCursor('2026-12-17','month');
eq('Vue mois rend la grille',T.viewCal().includes('month-grid'),true);
eq('Accueil rend les compteurs',T.viewHome().includes('Organisation du mois'),true);
eq('Agenda rend la recherche',T.viewAgenda().includes('Rechercher un événement'),true);
const ics=T.icsContent([e('anniversaire','2026-12-19',{recurrence:'yearly',notes:'A; B, C\nD'}),e('tt','2026-12-19',{recurrence:'weekly',repeat_until:'2027-01-19',start_time:'09:00',end_time:'10:00'})]);
eq('Export annuel et fin exclusive du jour',ics.includes('RRULE:FREQ=YEARLY')&&ics.includes('DTEND;VALUE=DATE:20261220'),true);
eq('Export hebdomadaire et date de fin',ics.includes('RRULE:FREQ=WEEKLY;UNTIL=20270119T235959'),true);
eq('Export évite les séparateurs non échappés',ics.includes('DESCRIPTION:A\\; B\\, C\\nD'),true);
console.log('22 tests agenda passés');
