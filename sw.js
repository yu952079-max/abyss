/* 深渊回廊 Service Worker（28p）
   策略：index/version.json 网络优先+ETag重验证（新版立刻拿到、没变只回304不下全文），
   离线用缓存；图标/manifest/音乐缓存优先后台刷新。只管同源 GET，排行榜接口不拦截。 */
const V='abyss-v4-29j';
const PRE=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./version.json'];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(V)
    .then(c=>Promise.all(PRE.map(u=>fetch(u,{cache:'reload'}).then(r=>{if(r.ok)return c.put(u,r)}).catch(()=>{}))))
    .then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys()
    .then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x))))
    .then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET')return;
  let url;try{url=new URL(req.url)}catch(_){return}
  if(url.origin!==self.location.origin)return; /* 排行榜等跨源请求直通 */
  const isDoc=req.mode==='navigate'||url.pathname.endsWith('/')||url.pathname.endsWith('/index.html')||url.pathname.endsWith('/version.json');
  if(isDoc){
    /* 网络优先 + no-cache 重验证：绕过 GitHub Pages max-age=600 的 HTTP 缓存卡旧版 */
    e.respondWith(fetch(req,{cache:'no-cache'}).then(r=>{
      if(r.ok){const c=r.clone();caches.open(V).then(x=>x.put(req,c)).catch(()=>{})}
      return r;
    }).catch(()=>caches.match(req,{ignoreSearch:true})
      .then(m=>m||caches.match('./index.html'))
      .then(m=>m||Response.error())));
    return;
  }
  /* 静态资源/音乐：缓存优先，后台刷新（音乐 2MB 级，离线也能播） */
  e.respondWith(caches.match(req,{ignoreSearch:true}).then(m=>{
    const net=fetch(req).then(r=>{
      if(r.ok&&r.status===200){const c=r.clone();caches.open(V).then(x=>x.put(req,c)).catch(()=>{})}
      return r;
    }).catch(()=>m);
    return m||net;
  }));
});
