/* The welcome screen shows with the first paint, before the big scripts have run. A card pressed early is remembered. */
(function(){ var h=document.getElementById('homeScreen'); if(!h) return; try{ if(localStorage.getItem('fms-skip-home')==='1') return; }catch(e){}
 h.classList.add('on'); h.addEventListener('click',function(e){ if(window.FMReady) return; var b=(e.target as Element).closest&&(e.target as Element).closest<HTMLElement>('[data-home]'); if(b){ window.__homeWant=b; b.setAttribute('aria-busy','true'); } },true); })();
/* 4.37 (his 17:07 ask): Home shows only the three sign-in doors. Everything still growing sits in the Workshop,
   opened with one button. The choice is remembered on this device. */
(function(){ var btn=document.getElementById('homeWorkBtn'), box=document.getElementById('homeWorkshop'); if(!btn||!box) return;
 function set(open:boolean){ box!.hidden=!open; btn!.setAttribute('aria-expanded',open?'true':'false'); try{ localStorage.setItem('fms-home-workshop',open?'1':'0'); }catch(e){} }
 var start=false; try{ start=localStorage.getItem('fms-home-workshop')==='1'; }catch(e){} set(start);
 btn.addEventListener('click',function(){ set(!!box!.hidden); if(!box!.hidden) box!.scrollIntoView({block:'start',behavior:'smooth'}); }); })();
