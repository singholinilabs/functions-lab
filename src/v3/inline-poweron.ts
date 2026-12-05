/* 4.27 Power-on start ("everything is a circuit"): with the first paint, a dark breadboard; a switch flips, current runs
   along a copper track and three LEDs light, then Home appears. About 2.5 s the first time, 1.3 s on later visits (4.38), once per
   browser session, never with reduced motion or when Home is skipped. Any tap or key skips it. Decorative only.
   Driven by CSS animations, not timers, so it ends on time even while the big scripts are still loading. */
(function(){
 var h=document.getElementById('homeScreen'); if(!h||!h.classList.contains('on')) return;
 try{ if(sessionStorage.getItem('fm-poweron')) return; sessionStorage.setItem('fm-poweron','1'); }catch(e){ return; }
 if(matchMedia('(prefers-reduced-motion: reduce)').matches) return;
 var seen=false; try{ seen=localStorage.getItem('fm-poweron-seen')==='1'; localStorage.setItem('fm-poweron-seen','1'); }catch(e){}
 /* 4.38 (his 19:43 ask): about 2.5 s the first time so the start feels calm and finished (the Studio needs that long
    to start on a phone anyway), about 1.3 s on later visits so it never feels slow. */
 var k=seen?0.9:1.8, ms=function(n:number){ return Math.round(n*k)+'ms'; };
 var st=document.createElement('style');
 st.textContent='#powerOn{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:#0e141b;background-image:radial-gradient(circle,#1b2530 1.6px,transparent 2px);background-size:22px 22px;animation:poOut '+ms(300)+' ease-out '+ms(1100)+' forwards}'
  +'#powerOn.off{animation:poOut 150ms ease-out forwards}#powerOn svg{width:min(520px,86vw);height:auto}'
  +'@keyframes poOut{to{opacity:0;visibility:hidden;pointer-events:none}}'
  +'#powerOn .knob{animation:poKnob '+ms(220)+' cubic-bezier(.3,1.4,.6,1) forwards}@keyframes poKnob{to{transform:translateX(26px)}}'
  +'#powerOn .trace{stroke-dasharray:520;stroke-dashoffset:520;animation:poTrace '+ms(600)+' ease-in-out '+ms(200)+' forwards}@keyframes poTrace{to{stroke-dashoffset:0}}'
  +'#powerOn .led{fill:#26313d;animation:poLed '+ms(140)+' ease-out forwards}#powerOn .l1{--c:#ff5a6e;animation-delay:'+ms(560)+'}#powerOn .l2{--c:#f2c14e;animation-delay:'+ms(700)+'}#powerOn .l3{--c:#3fb950;animation-delay:'+ms(840)+'}'
  +'@keyframes poLed{to{fill:var(--c);filter:drop-shadow(0 0 6px var(--c))}}';
 document.head.appendChild(st);
 var o=document.createElement('div'); o.id='powerOn'; o.setAttribute('aria-hidden','true');
 o.innerHTML='<svg viewBox="0 0 320 120"><rect x="14" y="44" width="52" height="28" rx="14" fill="#1b2530" stroke="#3a4654" stroke-width="2"/><circle class="knob" cx="28" cy="58" r="10" fill="#e8edf2"/>'
  +'<path class="trace" d="M66 58 H120 V30 H200 V58 H300" fill="none" stroke="#d98c3a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'
  +'<circle class="led l1" cx="150" cy="30" r="9"/><circle class="led l2" cx="200" cy="58" r="9"/><circle class="led l3" cx="250" cy="58" r="9"/></svg>';
 document.body.appendChild(o); var t0=performance.now(); (window as Window & { FMPower?: { start: number; end?: number; k: number } }).FMPower={ start: t0, k: k };
 var tidy=function(){ o.remove(); st.remove(); removeEventListener('pointerdown',skip,true); removeEventListener('keydown',skip,true); };
 var skip=function(){ o.classList.add('off'); };
 o.addEventListener('animationend',function(e){ if((e as AnimationEvent).animationName==='poOut'){ const w=(window as Window & { FMPower?: { start: number; end?: number; k: number } }).FMPower; if(w) w.end=performance.now(); tidy(); } });
 addEventListener('pointerdown',skip,true); addEventListener('keydown',skip,true);
})();
