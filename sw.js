// Service worker: cho phép cài app, mở nhanh, và nhận ảnh/chữ được "Chia sẻ" vào Sổ chi
const C='so-chi-v2',SHELL=['/','/lib/parse.js','/manifest.webmanifest','/icons/icon-192.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C&&k!=='so-chi-share').map(k=>caches.delete(k)))));self.clients.claim()});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method==='POST'&&u.origin===location.origin&&u.pathname==='/share-target'){
    e.respondWith((async()=>{
      const fd=await e.request.formData();const c=await caches.open('so-chi-share');
      const text=[fd.get('title'),fd.get('text'),fd.get('url')].filter(Boolean).join('\n');
      if(text)await c.put('/shared/text',new Response(text));
      let i=0;for(const f of fd.getAll('image')){if(f&&f.size)await c.put('/shared/img'+(i++),new Response(f,{headers:{'Content-Type':f.type||'image/jpeg'}}))}
      return Response.redirect('/?share=1',303);
    })());return;
  }
  if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/'))return;
  e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match('/'))));
});
