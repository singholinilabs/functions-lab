/* The welcome screen shows with the first paint, before the big scripts have run. A card pressed early is remembered. */
(function(){ var h=document.getElementById('homeScreen'); if(!h) return; try{ if(localStorage.getItem('fms-skip-home')==='1') return; }catch(e){}
 h.classList.add('on'); h.addEventListener('click',function(e){ if(window.FMReady) return; var b=(e.target as Element).closest&&(e.target as Element).closest<HTMLElement>('[data-home]'); if(b){ window.__homeWant=b; b.setAttribute('aria-busy','true'); } },true); })();
