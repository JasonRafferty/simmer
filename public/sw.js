// Keeps a copy of the app, your saved recipes and plan, and recently seen photos so Simmer opens without a connection.
// App files and your recipes are fetched fresh when online, so updates show up straight away.
// The server fills in the version, so each release gets its own set of files and old ones are removed.
const VERSION='dev',CACHE='simmer-'+VERSION,PHOTOS='simmer-photos-v1',MAX_PHOTOS=400;
const SHELL=['/','/index.html','/styles.css','/discovery.css','/polish.css','/app.js','/filter-picker.js','/cook-mode.js','/ingredients.js','/steps.js','/shopping.js','/manifest.webmanifest','/icon.svg','/assets/icon-192.png','/assets/favicon-32.png'].map(path=>/\.(?:css|js)$/.test(path)?path+'?v='+VERSION:path);

self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE&&key!==PHOTOS).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));});

async function trimPhotos(cache){const keys=await cache.keys();for(const key of keys.slice(0,Math.max(0,keys.length-MAX_PHOTOS)))await cache.delete(key);}
self.addEventListener('fetch',event=>{
 const {request}=event,url=new URL(request.url);
 if(request.method!=='GET')return;
 const isFont=url.hostname==='fonts.googleapis.com'||url.hostname==='fonts.gstatic.com';
 if(url.origin!==self.location.origin&&!isFont)return;
 // Only the shared state (saved recipes and meal plan) is kept for offline use; searches always go to the server.
 if(url.pathname.startsWith('/api/')&&url.pathname!=='/api/state')return;
 event.respondWith((async()=>{
  // Catalogue photos never change: use the saved copy first.
  if(/^\/catalogue-(?:images|thumbs)\//.test(url.pathname)){
   const cache=await caches.open(PHOTOS),saved=await cache.match(request);if(saved)return saved;
   try{const fresh=await fetch(request);if(fresh.ok){await cache.put(request,fresh.clone());trimPhotos(cache);}return fresh;}
   catch(error){const small=await cache.match(url.pathname.replace('/catalogue-images/','/catalogue-thumbs/'));if(small)return small;throw error;}
  }
  const cache=await caches.open(CACHE);
  // A code or style address changes whenever the file does, so a saved copy is always the right one.
  if(isFont||/\.(?:css|js)$/.test(url.pathname)&&url.searchParams.has('v')){const saved=await cache.match(request);if(saved)return saved;}
  try{const fresh=await fetch(request);if(fresh.ok||fresh.type==='opaque')cache.put(request,fresh.clone());return fresh;}
  catch(error){
   const saved=await cache.match(request,{ignoreSearch:request.mode==='navigate'});if(saved)return saved;
   if(request.mode==='navigate')return (await cache.match('/index.html'))??Response.error();
   throw error;
  }
 })());
});
