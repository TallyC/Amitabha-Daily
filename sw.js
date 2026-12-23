// 阿彌陀經定課：離線快取。改了任何檔案就把 VER 的數字加一，手機下次連網時會換新。
const PRE='amitabha-daily-';
const VER=PRE+'11';
const FONTS=PRE+'fonts'; // 字型另外存，換版本時不清
const CORE=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./apple-touch-icon.png','./icon-maskable-512.png'];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(VER).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()));
});
// 只清自己的舊版快取，不碰同網域其他工具的
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith(PRE)&&k!==VER&&k!==FONTS).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
const fromCache=()=>caches.match('./index.html',{ignoreSearch:true}).then(r=>r||caches.match('./',{ignoreSearch:true}));
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);
  // 頁面：有網路就拿新的（3 秒內），拿到正常的才存；沒網路、太慢或出錯就用存著的
  if(r.mode==='navigate'){
    const net=fetch(r).then(res=>{
      if(res.ok&&!res.redirected){if(!/(\/|index\.html)$/.test(u.pathname))return res;const c=res.clone();return caches.open(VER).then(x=>x.put('./index.html',c)).catch(()=>{}).then(()=>res)}
      return fromCache().then(h=>h||res);
    });
    e.waitUntil(net.catch(()=>{}));
    const home=/(\/|index\.html)$/.test(u.pathname);
    const slow=new Promise(ok=>{if(home)setTimeout(()=>fromCache().then(h=>{if(h)ok(h)}),3000)});
    e.respondWith(Promise.race([net.catch(()=>fromCache()),slow]).then(x=>x||net));
    return;
  }
  // 同站檔案與 Google 字型：先用存著的，沒有再上網拿，拿到正常的才存（字型存在不會被清的 FONTS）
  const font=u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com';
  if(u.origin===location.origin||font){
    e.respondWith(caches.match(r).then(hit=>hit||fetch(r).then(res=>{if(res.ok){const c=res.clone();e.waitUntil(caches.open(font?FONTS:VER).then(x=>x.put(r,c)))}return res})));
  }
});
