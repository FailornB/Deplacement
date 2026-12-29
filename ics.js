/* Export iCalendar, partagé par le site (bouton .ics) et par le serveur (abonnement du téléphone). */
(() => {
  const NOMS = { florian: 'Florian', kaoutar: 'Kaoutar' };
  const TRAJETS = ['visite', 'train', 'avion', 'voiture'];
  const JOURS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const plus = (k, n) => { const d = new Date(k + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
  const rang = k => (new Date(k + 'T12:00:00Z').getUTCDay() + 6) % 7 + 1; // lundi = 1
  const hm = t => { const m = /^(\d{1,2}):(\d{2})/.exec(String(t ?? '').trim()); return m ? pad(+m[1]) + ':' + m[2] : ''; };
  const plat = k => k.replace(/-/g, '');
  const esc = s => String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  // Une ligne ne doit pas dépasser 75 octets : la suite commence par une espace.
  function plier(l) {
    const out = []; let s = '', n = 0;
    for (const c of l) {
      const p = c.codePointAt(0), o = p < 128 ? 1 : p < 2048 ? 2 : p < 65536 ? 3 : 4;
      if (n + o > 74) { out.push(s); s = ' '; n = 1; }
      s += c; n += o;
    }
    return [...out, s].join('\r\n');
  }
  const ZONE = ['BEGIN:VTIMEZONE', 'TZID:Europe/Paris', 'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT', 'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD', 'END:VTIMEZONE'];

  function texte(rows, maintenant = new Date()) {
    const quand = maintenant.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//A deux//Planning FR//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:À deux', 'X-WR-TIMEZONE:Europe/Paris', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H', ...ZONE];
    for (const e of rows) {
      if (!e.start_date) continue;
      const trajet = TRAJETS.includes(e.type), serie = !trajet && ['weekly', 'yearly'].includes(e.recurrence) ? e.recurrence : 'none';
      const jours = serie === 'weekly' ? [...new Set(String(e.week_days || '').replace(/[^1-7]/g, ''))].map(Number).sort() : [];
      let debut = e.start_date;
      if (jours.length) while (!jours.includes(rang(debut))) debut = plus(debut, 1); // la série commence à son premier vrai jour
      const duree = Math.max(0, Math.round((Date.parse(e.end_date || e.start_date) - Date.parse(e.start_date)) / 864e5));
      let fin = plus(debut, duree);
      const a = hm(trajet ? e.out_dep : e.start_time);
      const b = hm(trajet ? (e.end_date ? e.ret_arr || e.ret_dep : e.out_arr) : e.end_time);
      if (trajet && a && b) {
        const [d, r] = e.end_date ? [hm(e.ret_dep), hm(e.ret_arr)] : [hm(e.out_dep), hm(e.out_arr)];
        if (d && r && r < d) fin = plus(fin, 1);
      }
      const qui = [...new Set([e.who, e.comes])].map(p => NOMS[p]).filter(Boolean).join(' & ');
      const heure = (k, t) => `;TZID=Europe/Paris:${plat(k)}T${t.replace(':', '')}00`;
      L.push('BEGIN:VEVENT', 'UID:' + esc(e.id) + '@a-deux', 'DTSTAMP:' + quand, 'SUMMARY:' + esc(e.title + (qui ? ' — ' + qui : '')));
      if (a) {
        L.push('DTSTART' + heure(debut, a));
        if (b) L.push('DTEND' + heure(fin, b)); else if (fin !== debut) L.push('DTEND' + heure(plus(fin, 1), '00:00'));
      } else L.push('DTSTART;VALUE=DATE:' + plat(debut), 'DTEND;VALUE=DATE:' + plat(plus(fin, 1)), 'TRANSP:TRANSPARENT');
      if (serie !== 'none') {
        const pas = +e.week_step > 1 && serie === 'weekly' ? ';INTERVAL=' + +e.week_step : '';
        L.push('RRULE:FREQ=' + serie.toUpperCase() + pas + (jours.length ? ';WKST=MO;BYDAY=' + jours.map(j => JOURS[j - 1]).join(',') : '')
          + (e.repeat_until ? ';UNTIL=' + plat(e.repeat_until) + (a ? 'T225959Z' : '') : ''));
        for (const k of String(e.skip_dates || '').split(',').filter(Boolean)) L.push('EXDATE' + (a ? heure(k, a) : ';VALUE=DATE:' + plat(k)));
      }
      const lieu = e.location || (trajet ? e.to_place : '');
      if (lieu) L.push('LOCATION:' + esc(lieu));
      const notes = [trajet && [e.from_place, e.to_place].filter(Boolean).join(' → '), e.booking && 'Réservation : ' + e.booking, e.notes].filter(Boolean).join('\n');
      if (notes) L.push('DESCRIPTION:' + esc(notes));
      L.push('STATUS:' + (e.status === 'idee' ? 'TENTATIVE' : 'CONFIRMED'), 'END:VEVENT');
    }
    return [...L, 'END:VCALENDAR'].map(plier).join('\r\n') + '\r\n';
  }
  globalThis.Ics = { texte };
})();
