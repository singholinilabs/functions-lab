/* Review 5 Dec (finding 5, WCAG 2.4.3): while a full-screen box is open, everything else on the page is inert, so Tab
   stays inside the box. FMModal keeps a stack (a box can open over another); the agreement screen has its own rule. */
(function(){ var stack: HTMLElement[]=[], mine=new Set<HTMLElement>();
 function apply(){ mine.forEach(function(c){ c.inert=false; }); mine.clear(); var top=stack[stack.length-1]; if(!top) return;
  for(var i=0;i<document.body.children.length;i++){ var c=document.body.children[i] as HTMLElement; if(c.contains(top)||c.tagName==='SCRIPT'||c.tagName==='STYLE'||c.id==='agreeGate'||c.id==='toast'||c.id==='dsiteTip'||c.inert) continue; c.inert=true; mine.add(c); } }
 if(window.MutationObserver) new MutationObserver(function(){ if(stack.length) apply(); }).observe(document.body,{childList:true});
 window.FMModal={ open:function(el: HTMLElement){ var i=stack.indexOf(el); if(i>=0) stack.splice(i,1); stack.push(el); apply(); },
  close:function(el: HTMLElement){ var i=stack.indexOf(el); if(i>=0) stack.splice(i,1); apply(); }, reapply:apply }; })();
/* The welcome screen shows with the first paint, before the big scripts have run. A card pressed early is remembered. */
(function(){ var h=document.getElementById('homeScreen'); if(!h) return; try{ if(localStorage.getItem('fms-skip-home')==='1') return; }catch(e){}
 h.classList.add('on'); window.FMModal!.open(h); var big=h.querySelector<HTMLElement>('.big'); if(big&&(!document.activeElement||document.activeElement===document.body)) try{ big.focus({preventScroll:true}); }catch(e){} h.addEventListener('click',function(e){ if(window.FMReady) return; var b=(e.target as Element).closest&&(e.target as Element).closest<HTMLElement>('[data-home]'); if(b){ window.__homeWant=b; b.setAttribute('aria-busy','true'); } },true); })();
/* 4.37 (his 17:07 ask): Home shows only the three sign-in doors. Everything still growing sits in the Workshop,
   opened with one button. The choice is remembered on this device. */
(function(){ var btn=document.getElementById('homeWorkBtn'), box=document.getElementById('homeWorkshop'); if(!btn||!box) return;
 function set(open:boolean){ box!.hidden=!open; btn!.setAttribute('aria-expanded',open?'true':'false'); try{ localStorage.setItem('fms-home-workshop',open?'1':'0'); }catch(e){} }
 var start=false; try{ start=localStorage.getItem('fms-home-workshop')==='1'; }catch(e){} set(start);
 btn.addEventListener('click',function(){ set(!!box!.hidden); if(!box!.hidden) box!.scrollIntoView({block:'start',behavior:'smooth'}); }); })();
