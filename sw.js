const CACHE = 'a-deux-v4';
const SHELL = ['./','./index.html','./styles.css','./app.js','./config.js','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => (k.startsWith('trajets-')||k.startsWith('a-deux-'))&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // Cache only the static shell and the Supabase public SDK, never auth/API data.
  const sdk = url.href === 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
  if(e.request.method!=='GET'||(!sdk&&url.origin!==location.origin))return;
  if(url.pathname.endsWith('/sw.js'))return;
  e.respondWith(fetch(e.request).then(res=>{
    if(res.ok||res.type==='opaque')caches.open(CACHE).then(c=>c.put(e.request,res.clone())).catch(()=>{});
    return res;
  }).catch(async()=>{
    const hit=await caches.match(e.request);
    if(hit)return hit;
    if(e.request.mode==='navigate')return await caches.match('./index.html')||Response.error();
    return Response.error();
  }));
});
