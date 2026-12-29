/* À deux : liaison avec le serveur du planning (Cloudflare). Le mot de passe reste sur l'appareil : seule une clé qui en est tirée est envoyée. */
(() => {
  // Ancienne base, utilisée une seule fois par compte pour reprendre l'accès avec le même mot de passe. Valeurs publiques.
  const ANCIEN = 'https://apvhvaudpfjanshwjwml.supabase.co', ANCIENNE_CLE = 'sb_publishable_9y5EBSzDDCZvZHSMuFI4Tg_Ug8K0g8X';
  const garde = u => { try { u ? localStorage.setItem('a-deux-compte', JSON.stringify(u)) : localStorage.removeItem('a-deux-compte'); } catch {} return u; };
  async function appel(methode, chemin, corps) {
    const r = await fetch('/api/' + chemin, { method: methode, credentials: 'same-origin', cache: 'no-store', ...(methode === 'GET' ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps || {}) }) });
    let d = null; try { d = await r.json(); } catch {}
    if (!r.ok || !d) { const e = new Error(d?.error || 'Service momentanément indisponible.'); e.code = r.ok ? 502 : r.status; throw e; }
    return d;
  }
  async function cle(email, passe) {
    const t = new TextEncoder(), k = await crypto.subtle.importKey('raw', t.encode(passe), 'PBKDF2', false, ['deriveBits']);
    const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 310000, salt: t.encode('a-deux:' + email.trim().toLowerCase()) }, k, 256);
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  async function ancienJeton(email, password) {
    try {
      const r = await fetch(ANCIEN + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: ANCIENNE_CLE, 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
      return r.ok ? (await r.json()).access_token : null;
    } catch { return null; }
  }
  window.Serveur = {
    connu: () => { try { const u = JSON.parse(localStorage.getItem('a-deux-compte')); return u?.id && u.email ? u : null; } catch { return null; } },
    moi: async () => garde((await appel('GET', 'moi')).user),
    entrer: async (email, passe) => {
      const k = await cle(email, passe);
      try { return garde((await appel('POST', 'entrer', { email, cle: k })).user); }
      catch (e) {
        if (e.code !== 401) throw e;
        const jeton = await ancienJeton(email, passe); if (!jeton) throw e;
        return garde((await appel('POST', 'reprise', { jeton, cle: k })).user);
      }
    },
    rejoindre: async (code, email, passe) => garde((await appel('POST', 'rejoindre', { code, email, cle: await cle(email, passe) })).user),
    inviter: async role => {
      const r = await appel('POST', 'invitation', { role });
      if ((r.role || 'complet') !== role) throw Object.assign(new Error('Le serveur se met à jour. Réessayez dans une minute.'), { code: 503 });
      return r.code;
    },
    comptes: async () => (await appel('GET', 'comptes')).comptes,
    droits: (id, role) => appel(role ? 'PUT' : 'DELETE', 'comptes/' + encodeURIComponent(id), role ? { role } : {}),
    garder: garde,
    sortir: async () => { await appel('POST', 'sortir'); garde(null); },
    version: () => appel('GET', 'version'),
    lire: () => appel('GET', 'evenements'),
    ecrire: (id, o) => appel(id ? 'PUT' : 'POST', 'evenements' + (id ? '/' + encodeURIComponent(id) : ''), o),
    flux: async methode => (await appel(methode, 'flux')).code,
    effacer: id => appel('DELETE', 'evenements/' + encodeURIComponent(id)),
  };
})();
