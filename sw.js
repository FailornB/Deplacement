const CACHE = 'a-deux-v6';
const SHELL = ['./','./index.html','./styles.css','./app.js','./serveur.js','./ics.js','./theme.js','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => (k.startsWith('trajets-')||k.startsWith('a-deux-'))&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // Seuls les fichiers du site sont gardés, jamais les réponses du serveur.
  if(e.request.method!=='GET'||url.origin!==location.origin||url.pathname.startsWith('/api/'))return;
  if(url.pathname.endsWith('/sw.js'))return;
  e.respondWith(fetch(e.request).then(res=>{
    // La copie se fait tout de suite : plus tard, la réponse est déjà lue et rien n'est gardé hors ligne.
    if(res.ok&&!url.search){const copie=res.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(e.request,copie)).catch(()=>{}));}
    return res;
  }).catch(async()=>{
    const hit=await caches.match(e.request,{ignoreSearch:true});
    if(hit)return hit;
    if(e.request.mode==='navigate')return await caches.match('./index.html')||Response.error();
    return Response.error();
  }));
});
