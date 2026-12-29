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

vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'ics.js'), 'utf8'), sandbox);
const src = fs.readFileSync(APP, 'utf8') + `
globalThis.__A = { occurrences, dayEvents, covers, monthStats, togetherMinutes, dayPlan, togetherSpans, togetherRanges, nightTogether, holiday, holidayIn, bridges, weekends, alerts, whoseTurn, tripText, fold, icsContent,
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
eq('Export hebdomadaire et date de fin',ics.includes('RRULE:FREQ=WEEKLY;UNTIL=20270119T225959Z'),true);
eq('Export évite les séparateurs non échappés',ics.includes('DESCRIPTION:A\\; B\\, C\\nD'),true);

/* ---------- séries : jours, rythme, exceptions ---------- */
const serie=e('tt','2027-01-05',{recurrence:'weekly',week_days:'15',skip_dates:'2027-01-15'}); // mardi 5 : premier jour réel vendredi 8
eq('Plusieurs jours par semaine, sans le jour retiré',dates(T.occurrences([serie],'2027-01-01','2027-01-23')),['2027-01-08','2027-01-11','2027-01-18','2027-01-22']);
eq('Une semaine sur deux',dates(T.occurrences([e('tt','2027-01-05',{recurrence:'weekly',week_step:'2'})],'2027-01-10','2027-02-05')),['2027-01-19','2027-02-02']);
const ics2=T.icsContent([serie]);
eq('Export : premier jour réel, jours et exception',['DTSTART;VALUE=DATE:20270108','BYDAY=MO,FR','EXDATE;VALUE=DATE:20270115'].every(x=>ics2.includes(x)),true);
eq('Export : heure de Paris et lignes courtes',(()=>{const x=T.icsContent([e('soiree','2027-01-05',{start_time:'19:00',end_time:'20:00',notes:'é'.repeat(200)})]);return x.includes('DTSTART;TZID=Europe/Paris:20270105T190000')&&x.split('\r\n').every(l=>Buffer.byteLength(l)<=75);})(),true);
/* ---------- jours fériés ---------- */
eq('Fériés 2027',['2027-03-29','2027-05-06','2027-05-17'].map(T.holiday),['Lundi de Pâques','Ascension','Lundi de Pentecôte']);
eq('Genève : Vendredi saint et Jeûne genevois',[T.holidayIn('2027-03-26','ge'),T.holidayIn('2027-09-09','ge'),T.holidayIn('2027-03-26','fr')],['Vendredi saint','Jeûne genevois','']);
const pont=T.bridges('2027-01-02',200).find(b=>b.name==='Ascension');
eq('Pont de l’Ascension',[pont.a,pont.b,pont.leave.join()],['2027-05-06','2027-05-09','2027-05-07']);
/* ---------- lieux et temps ensemble ---------- */
const f=(id,a,b,to,more={})=>({id,title:id,who:'florian',type:'visite',start_date:a,end_date:b,from_place:'Genève',to_place:to,status:'reserve',...more});
T.setEV([f('a','2027-03-12','2027-03-14','soissons ',{out_arr:'21:00',ret_dep:'16:00'})]);
eq('Une seule période sur trois jours',T.togetherSpans('2027-03-10',10),[{start:'2027-03-12T21:00',end:'2027-03-14T16:00',place:'soissons'}]);
eq('Nuits ensemble',['2027-03-12','2027-03-13','2027-03-14'].map(T.nightTogether),[true,true,false]);
T.setEV([{...f('b','2027-03-12','2027-03-14',''),who:'kaoutar',from_place:'Soissons',to_place:'Geneve'}]);
eq('Sans accent, c’est la même ville',T.togetherRanges('2027-03-13').length,1);
T.setEV([f('c','2027-07-01','2027-07-08','Lisbonne',{comes:'kaoutar'})]);
eq('Voyage à deux : ensemble sur place, chacun rentre chez soi',[T.togetherRanges('2027-07-04')[0].place,T.dayPlan('kaoutar','2027-07-09')[0].place,T.dayPlan('florian','2027-07-09')[0].place],['Lisbonne','Soissons','Genève']);
T.setEV([f('d','2027-03-12','2027-03-14','Soissons'),f('d2','2027-03-14','2027-03-16','Lisbonne',{from_place:'Soissons'})]);
eq('Départ le jour du retour : reste à Lisbonne',T.dayPlan('florian','2027-03-15').map(s=>s.place),['Lisbonne']);
T.setEV([f('g','2027-03-01','2027-03-30','Soissons'),f('g2','2027-03-10','2027-03-12','Paris',{from_place:'Soissons'})]);
eq('Aller-retour pendant un long séjour',['2027-03-11','2027-03-20','2027-03-31'].map(d=>T.dayPlan('florian',d)[0].place),['Paris','Soissons','Genève']);
/* ---------- alertes et idées ---------- */
T.setEV([f('h','2027-03-12','2027-03-14','Soissons'),{...f('i','2027-03-12','2027-03-14','Genève'),who:'kaoutar',from_place:'Soissons'}]);
eq('Alerte quand les deux se croisent',T.alerts('2027-03-08').filter(a=>a.id.startsWith('croise')).length,1);
T.setEV([f('j','2027-03-12','2027-03-16','Soissons',{status:'decide'}),e('reunion','2027-03-15',{who:'florian',start_time:'10:00'})]);
eq('Alertes : réservation, jours ouvrés, réunion',['reserver','absence','lieu'].map(x=>T.alerts('2027-03-08').some(a=>a.id.startsWith(x))),[true,true,true]);
eq('Week-ends : ensemble puis libre',T.weekends('2027-03-08',2).map(w=>w.state),['ensemble','libre']);
eq('À qui le tour',T.whoseTurn('2027-03-08'),'kaoutar');
eq('Message à envoyer',T.tripText(f('k','2027-03-12','2027-03-14','Soissons',{out_dep:'17:30',out_arr:'21:00',ret_dep:'16:00'})),'Florian arrive à Soissons vendredi 12 mars à 21 h (départ 17 h 30). Retour dimanche 14 mars à 16 h.');
T.setEV([]);
eq('Accueil et année sans aucun événement',(()=>{T.setFilter('all','all');T.setCursor('2027-06-01','year');return T.viewCal().includes('year-grid')&&T.viewHome().includes('À planifier');})(),true);
console.log('Tests agenda passés');
