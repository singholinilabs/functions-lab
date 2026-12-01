/* Saved copy for fast repeat visits and offline use (sw.js). It starts after the page has loaded, so the first visit is not slowed.
   When a newer version has been fetched: if the page has not been touched yet it reloads by itself, otherwise a small bar offers the update. */
(function(){ if(!('serviceWorker' in navigator)||!/^https?:$/.test(location.protocol)||/[?&]nosw=1/.test(location.search)) return;
 /* had: this page was opened from the studio's own saved copy. (The first app's saved copy at the site root also covers
    this address, and must not count, or the first visit after an upgrade reloads for no reason.) */
 var ctl=navigator.serviceWorker.controller, mine=new URL('./sw.js',location.href).href, touched=false, had=!!(ctl&&ctl.scriptURL===mine), reloading=false;
 ['pointerdown','keydown'].forEach(function(t){ addEventListener(t,function(){ touched=true; },{once:true,capture:true}); });
 navigator.serviceWorker.addEventListener('controllerchange',function(){ if(had&&!reloading){ reloading=true; location.reload(); } });
 function offer(w: ServiceWorker | null){ if(!had||!w) return; if(!touched){ w.postMessage('skipWaiting'); return; }
  if(document.getElementById('updateBar')) return; var bar=document.createElement('div'); bar.id='updateBar'; bar.setAttribute('role','status');
  bar.style.cssText='position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:9500;display:flex;gap:10px;align-items:center;background:#0b1220;color:#fff;border:1px solid #d4af37;border-radius:12px;padding:8px 12px;font:600 14px system-ui,Arial,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.4);max-width:calc(100vw - 20px)';
  bar.innerHTML='<span>A newer version is ready.</span><button type="button" style="font:inherit;border:0;border-radius:8px;padding:8px 12px;min-height:40px;background:#d4af37;color:#111;cursor:pointer">Update now</button>';
  bar.querySelector('button')!.addEventListener('click',function(){ w.postMessage('skipWaiting'); }); document.body.appendChild(bar); }
 function start(){ navigator.serviceWorker.register('./sw.js',{scope:'./'}).then(function(reg){ window.FMOffline={reg:reg};
   if(reg.waiting) offer(reg.waiting);
   reg.addEventListener('updatefound',function(){ var w=reg.installing; if(w) w.addEventListener('statechange',function(){ if(w!.state==='installed') offer(w); }); });
   reg.update().catch(function(){}); }).catch(function(){}); }
 if(document.readyState==='complete') setTimeout(start,2500); else addEventListener('load',function(){ setTimeout(start,2500); }); })();
