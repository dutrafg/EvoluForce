/* Cache exclusivo da nova geração. A ativação exige recarregar conscientemente. */
'use strict';
const CACHE='evoluforce-2-c8c183a7c6cc578c';
const ARQUIVOS=['./','./index.html','./app.css','./app.js','./manifest.webmanifest','./icone.svg','./icone-192.png','./icone-512.png'];
self.addEventListener('install',evento=>evento.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ARQUIVOS))));
self.addEventListener('activate',evento=>evento.waitUntil(caches.keys().then(chaves=>Promise.all(chaves.filter(c=>c.startsWith('evoluforce-2-')&&c!==CACHE).map(c=>caches.delete(c))))));
self.addEventListener('message',evento=>{if(evento.data==='ATIVAR')self.skipWaiting();});
self.addEventListener('fetch',evento=>{
  const url=new URL(evento.request.url);
  if(evento.request.method!=='GET'||url.origin!==self.location.origin)return;
  evento.respondWith(caches.open(CACHE).then(cache=>cache.match(evento.request).then(res=>res||fetch(evento.request).catch(()=>evento.request.mode==='navigate'?cache.match('./index.html'):Promise.reject(new Error('Offline'))))));
});
