/* Virtual inputs and hand gestures. They drive the studio's own light slider and lab button through the same events a mouse uses. */
const hold=document.getElementById('hold'), light=document.getElementById('light');
const vLight=document.getElementById('vLight'), vBtn=document.getElementById('vBtn');
const gestBtn=document.getElementById('gestBtn'), camWrap=document.getElementById('camWrap');
const gStatus=document.getElementById('gestStatus'), gNote=document.getElementById('gNote');
const handLight=document.getElementById('handLight'), handYaw=document.getElementById('handYaw');
let scope3d: Scope3D | null=null, bench: Bench | null=null, session: Session | null=null, busy=false;
/* Studio Doctor first, so it also sees problems while the rest loads. */
let doctor: Doctor | null=null; try{ const md=await import('./studio-doctor.js'); doctor=md.startDoctor({ getSession:()=>session, restartGestures:()=>restartGestures(), setDepth:(on)=>{ const c=document.getElementById('optDepth'); c.checked=on; c.dispatchEvent(new Event('change')); } }); }catch(e){ console.error(e); }
const appHands=document.getElementById('appHands'), swapHands=document.getElementById('swapHands');
const benchCanvas=document.getElementById('benchCanvas'), benchStatus=document.getElementById('benchStatus'), benchLive=document.getElementById('benchLive');
window.FMBenchSources=()=>benchSources(); let chipPins: Record<number, PinSnap> | null=null; /* set while "Run on a real chip" is going: the workbench then follows the real chip's pins */
function benchSources(){ const st=window.FMStudio&&window.FMStudio.state?window.FMStudio.state():null; const b=(st&&st.board)||{} as Partial<BoardState>, out=b.out||{} as Record<number, string | undefined>, du=b.duty||{} as Record<number, number | null | undefined>;
 const sources: Record<string, number>={'H:5V':5,'H:GND':0}, duty: Record<string, number>={}, pulse: Record<string, number>={};
 if(chipPins){ for(const pin of [3,6,8,9,10,11,13]){ const p=chipPins[pin]; if(!p) continue; const on=p.mode==='output'&&(p.pwm?p.duty>0.01:p.high); sources['H:D'+pin]=on?5:0; if(on&&p.pwm&&p.duty<0.99) duty['H:D'+pin]=p.duty; else if(p.mode==='output'&&!p.pwm&&p.duty>0.01&&p.duty<0.2) duty['H:D'+pin]=p.duty; /* 4.16: short pulses, as the Servo library makes */ if(p.pulseUs) pulse['H:D'+pin]=p.pulseUs; } return {sources,duty,pulse}; }
 for(const pin of [3,6,8,9,10,11,13]){ const d=du[pin]; const high=(d!=null)?d>0:out[pin]==='HIGH'; sources['H:D'+pin]=high?5:0; if(d!=null&&d>0&&d<255) duty['H:D'+pin]=d/255; }
 return {sources,duty}; }
/* The 3D workbench and its copy of three.js are big. They load in the background once the page is usable, or at once
   when the Workbench is opened, so the first screen does not wait for them. */
let benchLoading: Promise<Bench | null> | null=null;
const ensureBench=()=>benchLoading||(benchLoading=(async()=>{ try{ const mb=await import('./studio-bench.js');
 const benchStepsEl=document.getElementById('benchSteps'), benchProg=document.getElementById('benchProgress'), benchSel=document.getElementById('benchProject'), benchAuto=document.getElementById('benchAuto');
 const showGuide=(g: Guide)=>{ benchStepsEl.innerHTML=''; g.steps.forEach(s=>{ const li=document.createElement('li'); li.textContent=(s.done?'\u2713 ':'')+s.text; if(s.done) li.className='ok'; if(s.now){ li.style.fontWeight='700'; li.style.background='#e0f7fa'; li.style.borderRadius='8px'; li.style.padding='4px 6px'; } benchStepsEl.appendChild(li); });
  benchAuto.hidden=!g.total||g.done;
  benchProg.textContent=!g.total?'Free build: every part is in the tray. Pick a project for step by step help.':g.done?'Finished. Every part is in the right place.':'Step '+(g.step+1)+' of '+g.total+'. Follow the blue posts.';
  try{ window.FMActivity&&window.FMActivity.log&&window.FMActivity.log('bench',{project:g.id,step:g.step,total:g.total,done:g.done}); }catch(e){} };
 bench=mb.startBench(benchCanvas,{ getSources:benchSources, getLight:()=>{ const e=document.getElementById('light'); return e?+e.value:80; }, onGuide:showGuide, onStatus:(lines,res)=>{
  benchStatus.innerHTML='';
  (lines.length?lines:['Nothing is in the breadboard yet.']).forEach(t=>{ const li=document.createElement('li'); li.textContent=t; if(/^(Red|Green) LED: On/.test(t)) li.className='ok'; if(/Short|burn|backwards|too much/.test(t)) li.className='bad'; benchStatus.appendChild(li); });
  const lit=res&&Object.values(res.leds).some(l=>l.lit); benchLive.textContent=res&&res.short?'short circuit':lit?'LED on':'ready'; } });
 bench.projects().forEach(o=>{ const e=document.createElement('option'); e.value=o.id; e.textContent=o.name; benchSel.appendChild(e); });
 benchSel.addEventListener('change',()=>{ bench!.setProject(benchSel.value); try{localStorage.setItem('fms-bench-project',benchSel.value)}catch(e){} });
 benchAuto.addEventListener('click',()=>bench!.autoStep());
 { let pj='led5v'; try{ pj=localStorage.getItem('fms-bench-project')||'led5v'; }catch(e){} benchSel.value=pj; if(benchSel.value!==pj) benchSel.value='led5v'; bench.setProject(benchSel.value); }
 document.getElementById('benchReset').addEventListener('click',()=>bench!.reset());
 document.getElementById('benchView').addEventListener('click',()=>bench!.resetView());
 window.FMBench=bench;
}catch(e){ const n=document.createElement('p'); n.className='note'; n.textContent='The 3D workbench needs this page opened with start-studio.ps1.'; benchCanvas.replaceWith(n); console.error(e); } return bench; })());

/* Hand pointer for the whole app. The right hand moves a ring over the page; a pinch acts like a mouse press.
   Over the 3D workbench the hands go to the workbench instead. */
const dot=document.createElement('div'); dot.id='handDot'; dot.hidden=true; document.body.appendChild(dot);
/* The camera gives a new hand position only 10 to 30 times a second. The ring is drawn on every screen frame:
   it glides toward the newest position and leans a little ahead in the direction the hand is moving, so it
   feels quick even when the camera is slow. Clicks still use the true measured position. */
const HP={x:innerWidth/2,y:innerHeight/2,pinch:false,mode:null,el:null,hoverEl:null,scrollY:null} as HandPointer;
(function ringLoop(){ if(!dot.hidden&&HP.sx!=null){ const lead=Math.min(performance.now()-(HP.at||0),Math.max(60,Math.min(160,HP.iv||90))), tx=HP.x+(HP.vx||0)*lead*0.6, ty=HP.y+(HP.vy||0)*lead*0.6; HP.sx+=(tx-HP.sx)*0.35; HP.sy!+=(ty-HP.sy!)*0.35; if(HP.pinch){ HP.sx=HP.x; HP.sy=HP.y; } dot.style.transform=`translate(${HP.sx}px,${HP.sy}px)`; } requestAnimationFrame(ringLoop); })();
const dotL=document.createElement('div'); dotL.id='handDotL'; dotL.hidden=true; document.body.appendChild(dotL);
const gameOn=()=>document.body.classList.contains('fms-game');
const twoHandsGame=()=>gameOn()&&!(window.FMDance&&window.FMDance.isOpen());   /* 4.19: the dance party marks the page as a game too, but needs no second hand */
const projOn=()=>{ const c=document.getElementById('projMode') as HTMLInputElement|null; return !!(c&&c.checked); };   /* 6 Dec idea 5: projector mode */
const oneHandOn=()=>{ const c=document.getElementById('oneHand'); return (projOn()||!!(c&&c.checked))&&!twoHandsGame(); };   /* the gesture school always uses two hands */
const CLICKABLE='button,a,input,select,summary,label,[role=tab],[tabindex],.blk,.mlist button';
/* A hand pinch sends made-up pointer events. The studio's own drag code then asks the browser to "capture" that
   pointer, which the browser refuses for a made-up pointer and throws. Only that one refusal is ignored here. */
for(const name of ['setPointerCapture','releasePointerCapture'] as const){ const real=Element.prototype[name]; Element.prototype[name]=function(this: Element,id: number){ try{ return real.call(this,id); }catch(e){ if((e as Error).name!=='NotFoundError') throw e; } }; }
function fire(el: Element,type: string,x: number,y: number){ const C=type.startsWith('pointer')?PointerEvent:MouseEvent; el.dispatchEvent(new C(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,pointerId:9,pointerType:'touch',isPrimary:true,button:0,buttons:type.endsWith('up')?0:1})); }
function setRange(el: PageEl,x: number){ const r=el.getBoundingClientRect(), t=Math.min(1,Math.max(0,(x-r.left)/r.width)); const mn=+el.min||0, mx=+(el.max||100); el.value=String(Math.round(mn+t*(mx-mn))); el.dispatchEvent(new Event('input',{bubbles:true})); }
HP.handsAt=-1e9; HP.rTxt='not seen'; HP.lTxt='not seen'; HP.scope=null;
const scopeEl=document.getElementById('scope3d');
const GNAME: Record<'right' | 'left', (g: string) => string>={ right:g=>(({pinch:'🤏 pinch: click or grab',fist:'✊ fist: move it to scroll (one-hand mode)',point:'☝️ pointing: moves the ring',open:'🖐 open: moves the ring',victory:'✌️ two fingers',thumbsUp:'👍 thumb up',other:'moving the ring',none:'moves the ring'} as Record<string, string>)[g]||g),
 left:g=>(({pinch:'🤏 pinch',fist:'✊ fist: scroll / turn',point:'☝️ pointing',open:'🖐 open: resting',victory:'✌️ hold: workbench',thumbsUp:'👍 hold: reading mode',other:'resting',none:'resting'} as Record<string, string>)[g]||g) };
const MODE: { held: string | null }={ held:null };
function modeGestures(Lh: Hand | null | undefined){
 // Mode gestures act once, after being held for 1 second, so they never fire by accident.
 const g=Lh&&(Lh.gesture==='victory'||Lh.gesture==='thumbsUp')&&Lh.heldMs!>=1000?Lh.gesture:null;
 if(g&&MODE.held!==g){ MODE.held=g; if(g==='victory') bigBench(!benchPanel.classList.contains('big')); if(g==='thumbsUp') setReading(!optLook.checked); }
 if(!g&&!(Lh&&(Lh.gesture==='victory'||Lh.gesture==='thumbsUp'))) MODE.held=null;
}
function lightGuide(R: Hand | null | undefined,Lh: Hand | null | undefined){
 const on=new Set(); if(R){ on.add(R.gesture==='pinch'?'r-pinch':'r-move'); }
 if(Lh){ on.add(({fist:'l-fist',victory:'l-victory',thumbsUp:'l-thumb',pinch:R&&R.gesture==='pinch'?'both-pinch':'l-pinch'} as Record<string, string>)[Lh.gesture!]||'l-open'); }
 document.querySelectorAll('[data-g]').forEach(c=>c.classList.toggle('live',on.has(c.dataset.g)));
}
function feedHands(h: Hands){
 try{ window.dispatchEvent(new CustomEvent('fms-hands',{detail:h})); }catch(e){}   /* the gesture school listens */
 const R=h.right, Lh=h.left;
 if(h.source!=='body'){ if(R||Lh) HP.handsAt=performance.now(); HP.R=R; HP.L=Lh; HP.rTxt=R?GNAME.right(R.gesture||(R.pinched?'pinch':R.fist?'fist':'open')):'not seen'; HP.lTxt=Lh?GNAME.left(Lh.gesture||(Lh.pinched?'pinch':Lh.fist?'fist':'open')):'not seen'; modeGestures(Lh); lightGuide(R,Lh); }
 else { HP.rTxt='right arm pointing (hold still to click)'; HP.bodyAt=performance.now(); }
 if(h.source!=='body'&&!R&&!Lh&&performance.now()-(HP.bodyAt||-1e9)<2000) return; // the body is pointing: empty hand frames must not cancel it
 if(!appHands.checked||(!R&&!Lh)){ dot.hidden=dotL.hidden=true; if(HP.hoverEl){HP.hoverEl.classList.remove('handhover');HP.hoverEl=null;} if(bench) bench.hand({right:null,left:null}); if(HP.pinch&&HP.mode==='ui'&&HP.el){ fire(HP.el,'pointerup',HP.x,HP.y); fire(HP.el,'mouseup',HP.x,HP.y);} HP.pinch=false; HP.mode=null; return; }
 if(R){ const tx=R.pointer.x*innerWidth, ty=R.pointer.y*innerHeight, k=(h.source==='body'||R.filtered)?1:0.6; HP.x+=k*(tx-HP.x); HP.y+=k*(ty-HP.y);
  if(R.pinched&&!HP.pinch&&R.clickPointer){ HP.x=R.clickPointer.x*innerWidth; HP.y=R.clickPointer.y*innerHeight; } } // camera pointer is filtered upstream; body pointing is steadied by the hold-still click
 dot.hidden=!R; { const now=performance.now(), dt=now-(HP.at||now); if(R&&dt>0&&dt<400&&HP.px!=null){ HP.vx=(HP.x-HP.px)/dt; HP.vy=(HP.y-HP.py!)/dt; HP.iv=HP.iv?HP.iv+0.2*(dt-HP.iv):dt; } else { HP.vx=HP.vy=0; } HP.px=HP.x; HP.py=HP.y; HP.at=now; if(HP.sx==null||!R){ HP.sx=HP.x; HP.sy=HP.y; } }
 dotL.hidden=!Lh; if(Lh){ dotL.style.transform=`translate(${Lh.palm.x*innerWidth}px,${Lh.palm.y*innerHeight}px)`; dotL.classList.toggle('fist',!!Lh.fist); }
 const pinch=!!(R&&R.pinched);
 const rect=bench?benchCanvas.getBoundingClientRect():null;
 /* The ring only counts as "on the workbench" while the right hand is in view (or in the big workbench).
    Before, a ring left behind by a hand that had gone kept the left fist turning the bench instead of scrolling. */
 const ringLive=!!R||document.body.classList.contains('bigbench');
 const overBench=ringLive&&!!rect&&HP.x>=rect.left&&HP.x<=rect.right&&HP.y>=rect.top&&HP.y<=rect.bottom;
 if(pinch&&!HP.pinch) HP.mode=overBench?'bench':'ui';
 const benchMode=bench&&(HP.mode==='bench'||(!pinch&&overBench)||bench.holding());
 if(bench) bench.hand(benchMode?{ right:R?{x:(HP.x-rect!.left)/rect!.width,y:(HP.y-rect!.top)/rect!.height,palm:R.palm,pinched:R.pinched,fist:R.fist}:null, left:Lh?{palm:Lh.palm,pinched:Lh.pinched,fist:Lh.fist}:null }:{right:null,left:null});
 dot.classList.toggle('pinch',pinch); dot.classList.toggle('over',!!benchMode&&!pinch);
 // Page mode: hover outline, click, drag sliders, scroll with a left fist.
 const under=document.elementFromPoint(HP.x,HP.y), target=under&&under.closest(CLICKABLE);
 if(HP.hoverEl!==target){ if(HP.hoverEl) HP.hoverEl.classList.remove('handhover'); HP.hoverEl=(!benchMode&&target)?target:null; if(HP.hoverEl) HP.hoverEl.classList.add('handhover'); }
 if(!benchMode||HP.mode==='ui'){
  if(pinch&&!HP.pinch&&under){ if(window.FMActivity) window.FMActivity.actor('hand'); HP.el=target||under; fire(HP.el,'pointerdown',HP.x,HP.y); fire(HP.el,'mousedown',HP.x,HP.y); if(HP.el.matches('input[type=range]')) setRange(HP.el,HP.x); }
  else if(pinch&&HP.el){ fire(HP.el,'pointermove',HP.x,HP.y); if(HP.el.matches('input[type=range]')) setRange(HP.el,HP.x); }
  else if(!pinch&&HP.pinch&&HP.el){ const el=HP.el; HP.el=null; fire(el,'pointerup',HP.x,HP.y); fire(el,'mouseup',HP.x,HP.y);
   if(el.matches('select')){ el.selectedIndex=(el.selectedIndex+1)%el.options.length; el.dispatchEvent(new Event('change',{bubbles:true})); }
   else if(el.tagName==='IFRAME'){ try{ const r=el.getBoundingClientRect(), inner=el.contentDocument!.elementFromPoint(HP.x-r.left,HP.y-r.top) as HTMLElement | null, t=inner&&(inner.closest<HTMLElement>('button,a,input,select,summary,label,[role=button],[role=tab],[onclick]')||inner); if(t){ if(t.matches('input,textarea')) t.focus(); t.click(); } }catch(e){} }
   else if(!el.matches('input[type=range]')&&(!under||el===under||el.contains(under))){ if(el.matches('input,textarea')) el.focus(); el.click(); } }
  const sr=scopeEl&&scope3d?scopeEl.getBoundingClientRect():null, overScope=!!R&&!!sr&&HP.x>=sr.left&&HP.x<=sr.right&&HP.y>=sr.top&&HP.y<=sr.bottom;
  if(Lh&&Lh.fist&&overScope){ if(!HP.scope) HP.scope={x:Lh.palm.x,yaw:scope3d!.getYaw()}; scope3d!.setYaw(Math.max(-1.1,Math.min(1.1,HP.scope.yaw+(Lh.palm.x-HP.scope.x)*3))); HP.scrollY=null; }
  else if(oneHandOn()&&R&&R.fist&&!pinch){ HP.scope=null; // one-hand mode: a fist grabs the page; move it up or down to scroll
    if(HP.scrollY==null) HP.scrollY=R.palm.y; else { const d=R.palm.y-HP.scrollY; if(Math.abs(d)>0.004){ window.scrollBy({top:d*innerHeight*2.5,behavior:'instant'}); HP.scrollY=R.palm.y; } } }
  else { HP.scope=null; if(Lh&&Lh.fist){ // small shakes of the fist are ignored; a real move scrolls
    if(HP.scrollY==null) HP.scrollY=Lh.palm.y; else { const d=Lh.palm.y-HP.scrollY; if(Math.abs(d)>0.004){ window.scrollBy({top:d*innerHeight*2.5,behavior:'instant'}); HP.scrollY=Lh.palm.y; } } } else HP.scrollY=null; }
 }
 if(!pinch) HP.mode=null;
 HP.pinch=pinch;
}
const $id=(i: string)=>document.getElementById(i);
const guide=document.createElement('div'); guide.id='gestGuide'; guide.hidden=true; guide.setAttribute('role','dialog'); guide.setAttribute('aria-label','Gesture guide');
guide.innerHTML=`<div class="gg-head"><h3>✋ Gesture guide</h3><span class="note">The card you are doing right now lights up green.</span><button type="button" class="btn small" id="guideClose">Close</button></div>
<div class="gg-grid">
<div class="gg" data-g="r-move"><div class="gi">🖐 ☝️</div><b>Right hand open or pointing</b><span>Moves the green ring. The ring follows the top of your palm.</span></div>
<div class="gg" data-g="r-pinch"><div class="gi">🤏</div><b>Right hand pinch</b><span>Touch thumb and index, other fingers open (like OK). That is a click. Keep pinching and move to drag: sliders, parts, wires.</span></div>
<div class="gg" data-g="l-fist"><div class="gi">✊</div><b>Fist, move up or down</b><span>Scrolls the page. In one-hand mode: either hand. In two-hand mode: the left hand, and over the oscilloscope or workbench it turns it.</span></div>
<div class="gg" data-g="l-open"><div class="gi">🖐</div><b>Left hand open</b><span>Rest. Nothing happens.</span></div>
<div class="gg" data-g="l-victory"><div class="gi">✌️</div><b>Left two fingers, hold 1 s</b><span>Opens or closes the big AR workbench.</span></div>
<div class="gg" data-g="l-thumb"><div class="gi">👍</div><b>Left thumb up, hold 1 s</b><span>Reading mode on or off: then look down or up to scroll.</span></div>
<div class="gg" data-g="both-pinch"><div class="gi">🤏🤏</div><b>Both hands pinch</b><span>On the workbench: move apart to zoom in, together to zoom out.</span></div>
<div class="gg" data-g="l-pinch"><div class="gi">🤏</div><b>Left pinch while holding a part</b><span>Turns the part you are holding.</span></div>
<div class="gg" data-g="body"><div class="gi">🧍</div><b>Standing back</b><span>Right arm points. Hold still 1.3 s to click. Left hand above head: scroll up.</span></div>
<div class="gg" data-g="voice"><div class="gi">🎙</div><b>Say a command</b><span>"scroll down", "board specs", "run", "open workbench", "zoom in", "what can I say".</span></div>
</div>`;
document.body.appendChild(guide);
$id('guideBtn').addEventListener('click',()=>{ guide.hidden=!guide.hidden; });
document.addEventListener('click',(e)=>{ if(e.target&&e.target.id==='hudGuide') guide.hidden=!guide.hidden; });
guide.querySelector('#guideClose').addEventListener('click',()=>{ guide.hidden=true; });
// Per-hand calibration: thresholds fitted to this student's hand, saved in this browser.
let handProfile: Profile | null=null; try{ handProfile=JSON.parse(localStorage.getItem('fms-hand-profile')||'null'); }catch(e){}
if(handProfile&&handProfile.v!==3){ handProfile=null; setTimeout(()=>{ const n=document.getElementById('gNote'); if(n) n.textContent='Gesture tracking was improved. Press "Fit to my hand" once more.'; },0); } // old fits were measured in 2D
const calWiz=document.createElement('div'); calWiz.id='calWiz'; calWiz.hidden=true; calWiz.setAttribute('role','dialog');
calWiz.innerHTML='<h3>🎯 Fit gestures to your hand</h3><p id="calText"></p><div class="calbar"><i id="calBar"></i></div><button type="button" class="btn small" id="calCancel">Cancel</button>';
document.body.appendChild(calWiz);
const CAL_STEPS=[{k:'open',ms:2500,t:'Hold your RIGHT hand open, palm toward the camera, about 50 cm away.'},{k:'pinch',ms:2500,t:'Now touch your thumb and index finger together and hold. Keep your other three fingers open, like an OK sign.'},{k:'reach',ms:5000,t:'Open your hand and move it slowly to all four corners of where you want to reach.'}];
let calRun: { i: number; t0: number | null; data: { open: number[]; pinch: number[]; reach: Point[]; [k: string]: (number | Point)[] } } | null=null;
function calTick(){ if(!calRun) return; const st=CAL_STEPS[calRun.i], now=performance.now(), R=HP.R;
 $id('calText').textContent=(calRun.i+1)+' of '+CAL_STEPS.length+': '+st.t+(R?'':'  (Show your right hand.)');
 if(R&&R.ratio!=null){ if(!calRun.t0) calRun.t0=now; if(st.k==='reach') calRun.data.reach.push(R.anchor!); else calRun.data[st.k].push(R.ratio); }
 const p=calRun.t0?Math.min(1,(now-calRun.t0)/st.ms):0; $id('calBar').style.width=(p*100)+'%';
 if(p>=1){ calRun.i++; calRun.t0=null; if(calRun.i>=CAL_STEPS.length){ return calDone(); } }
 requestAnimationFrame(calTick); }
async function calDone(){ const ht=await import('./hand-tracking.js'); handProfile=ht.calibrate(calRun!.data); try{ localStorage.setItem('fms-hand-profile',JSON.stringify(handProfile)); }catch(e){}
 $id('calText').textContent='Done. Pinch now starts below '+handProfile.pinchOn.toFixed(2)+' and the ring covers the space you reached.'; $id('calBar').style.width='100%'; calRun=null; setTimeout(()=>{ calWiz.hidden=true; },2500); }
$id('calStart').addEventListener('click',()=>{ calWiz.hidden=false; calRun={i:0,t0:null,data:{open:[],pinch:[],reach:[]}}; calTick(); });
calWiz.querySelector('#calCancel').addEventListener('click',()=>{ calRun=null; calWiz.hidden=true; });
/* Hand feel: ring speed, steadiness and trackpad mode, saved on this device. The tracker reads this object on every camera frame. */
const handTune={speed:1,steady:50,clutch:false}; let tuneUI: TuneUI | null=null;
try{ const mt=await import('./studio-tune.js'); Object.assign(handTune,mt.loadTune()); tuneUI=mt.startTune({ tune:handTune, mounts:[document.getElementById('tuneCtl'),document.getElementById('tuneBench')], onFit:()=>{ document.querySelector('nav.tabs button[data-tab="controls"]').click(); document.getElementById('calStart').click(); } }); }catch(e){ console.error(e); }
window.FMHands={ tune:()=>({speed:handTune.speed,steady:handTune.steady,clutch:handTune.clutch}), setTune:(p)=>tuneUI&&tuneUI.set(p), feed:feedHands, profile:()=>handProfile, stats:()=>session&&session.stats?session.stats():null, seen:()=>!dot.hidden, state:()=>({x:Math.round(HP.x),y:Math.round(HP.y),pinch:HP.pinch,mode:HP.mode,el:HP.el?HP.el.tagName+(HP.el.dataset.tab?':'+HP.el.dataset.tab:''):null,hover:HP.hoverEl?HP.hoverEl.tagName:null,bodyAt:Math.round(HP.bodyAt||0)}) };
const hud=document.createElement('div'); hud.id='senseHud'; hud.hidden=true; hud.setAttribute('role','status');
hud.innerHTML='<div class="t" id="hudBar" title="Drag to move. Double-click to put it back.">⠿ <span class="hudT">What the camera understands</span><span class="hudI" aria-hidden="true">📷</span> <button type="button" class="hudq" id="hudGuide" aria-label="Gesture guide">?</button><button type="button" class="hudq hudmin" id="hudMin" aria-label="Make this box small" aria-expanded="true">–</button></div><div><b>Right</b> <span data-k="right"></span></div><div><b>Left</b> <span data-k="left"></span></div><div><b>Head</b> <span data-k="head"></span></div><div><b>Eyes</b> <span data-k="eyes"></span></div><div><b>Face</b> <span data-k="face"></span></div><div><b>Body</b> <span data-k="body"></span></div><div><b>Reading</b> <span data-k="reading"></span></div><div><b>Voice</b> <span data-k="voice"></span></div>';
document.body.appendChild(hud);
/* The box can be dragged anywhere by its title, made small with the minus button, and remembers where it was put. */
(function(){ const bar=hud.querySelector('#hudBar'), min=hud.querySelector('#hudMin'); let drag: { dx: number; dy: number } | null=null;
 const place=(x: number,y: number)=>{ const w=hud.offsetWidth||260, h=hud.offsetHeight||60; x=Math.max(4,Math.min(innerWidth-w-4,x)); y=Math.max(4,Math.min(innerHeight-h-4,y)); hud.style.left=x+'px'; hud.style.top=y+'px'; hud.style.bottom='auto'; hud.style.right='auto'; return {x,y}; };
 const save=(o: object)=>{ try{ localStorage.setItem('fms-hud',JSON.stringify(o)); }catch(e){} };
 let st: { small?: boolean; x?: number; y?: number }={}; try{ st=JSON.parse(localStorage.getItem('fms-hud')||'{}')||{}; }catch(e){}
 const setSmall=(on: boolean)=>{ hud.classList.toggle('small',on); min.textContent=on?'+':'–'; min.setAttribute('aria-expanded',String(!on)); min.setAttribute('aria-label',on?'Show the whole box':'Make this box small'); };
 setSmall(st.small===undefined?innerWidth<700:!!st.small); /* on a phone the box starts small so it does not cover the page */
 const restore=()=>{ if(Number.isFinite(st.x)&&Number.isFinite(st.y)) place(st.x!,st.y!); };
 new MutationObserver(()=>{ if(!hud.hidden) restore(); }).observe(hud,{attributes:true,attributeFilter:['hidden']});
 addEventListener('resize',()=>{ if(!hud.hidden) restore(); });
 bar.addEventListener('pointerdown',(e)=>{ if(e.target.closest('button')) return; const r=hud.getBoundingClientRect(); drag={dx:e.clientX-r.left,dy:e.clientY-r.top}; bar.setPointerCapture(e.pointerId); e.preventDefault(); });
 bar.addEventListener('pointermove',(e)=>{ if(!drag) return; const o=place(e.clientX-drag.dx,e.clientY-drag.dy); st.x=o.x; st.y=o.y; });
 const end=()=>{ if(drag){ drag=null; save(st); } }; bar.addEventListener('pointerup',end); bar.addEventListener('pointercancel',end);
 bar.addEventListener('dblclick',(e)=>{ if(e.target.closest('button')) return; delete st.x; delete st.y; hud.style.left=hud.style.top=hud.style.bottom=hud.style.right=''; save(st); });
 min.addEventListener('click',()=>{ st.small=!hud.classList.contains('small'); setSmall(st.small); save(st); });
})();
const helpBubble=document.createElement('div'); helpBubble.id='helpBubble'; helpBubble.hidden=true; helpBubble.setAttribute('role','status'); document.body.appendChild(helpBubble);
const benchPanel=$id('benchPanel'), arVideo=$id('arVideo'), arHands=$id('arHands'), benchBig=$id('benchBig');
let benchCameFrom: string | null=null;
function bigBench(on: boolean){ if(!bench){ if(on) ensureBench().then(b=>{ if(b) bigBench(true); }); return; } const tabBtn: (t: string) => PageEl=t=>document.querySelector('nav.tabs button[data-tab="'+t+'"]');
 if(on&&document.getElementById('benchTab').hidden){ const cur=document.querySelector('nav.tabs button[aria-selected="true"]'); benchCameFrom=cur?cur.dataset.tab!:null; const tb=tabBtn('bench'); if(tb) tb.click(); }
 else if(!on&&benchCameFrom){ const back=tabBtn(benchCameFrom); benchCameFrom=null; if(back) setTimeout(()=>back.click(),0); } benchPanel.classList.toggle('big',on); document.body.classList.toggle('bigbench',on); benchBig.textContent=on?'✕ Close big workbench':'⛶ Big AR workbench';
 const stream=$id('gVideo').srcObject; const ar=on&&!!stream; benchPanel.classList.toggle('ar',ar);
 if(ar){ arVideo.srcObject=stream; arVideo.play().catch(()=>{}); } bench.setAR(ar); if(on) window.scrollTo({top:0,behavior:'instant'}); }
benchBig.addEventListener('click',()=>bigBench(!benchPanel.classList.contains('big')));
(function arLoop(){ if(benchPanel.classList.contains('ar')){ const g=$id('gCanvas'); if(arHands.width!==g.width){ arHands.width=g.width; arHands.height=g.height; } const c=arHands.getContext('2d')!; c.clearRect(0,0,arHands.width,arHands.height); c.drawImage(g,0,0); } requestAnimationFrame(arLoop); })();
const optFace=$id('optFace'), optLook=$id('optLook'), optDepth=$id('optDepth'), optBody=$id('optBody'), optVoice=$id('optVoice'), optWake=$id('optWake'), senseNote=$id('senseNote');
function setReading(on: boolean){ optLook.checked=on; if(senses) senses.say('Reading mode '+(on?'on: look down or up to scroll.':'off.')); }
const setDepth=()=>{ document.body.classList.toggle('depth3d',optDepth.checked&&!!session); if(!optDepth.checked){ document.body.style.setProperty('--hx',0 as unknown as string); document.body.style.setProperty('--hy',0 as unknown as string); } };
optDepth.addEventListener('change',setDepth);
const mSenses=await import('./studio-senses.js');
const senses=mSenses.createSenses({
 el:{hud,help:helpBubble,dot}, opt:{face:()=>optFace.checked,lookScroll:()=>optLook.checked,depth:()=>optDepth.checked,body:()=>optBody.checked,wake:()=>optWake.checked},
 feedHands, handsSeenAt:()=>HP.handsAt, pinching:()=>HP.pinch, hoverEl:()=>HP.hoverEl, handState:()=>({right:HP.rTxt,left:HP.lTxt}),
 get bench(){ return bench; }, get scope3d(){ return scope3d; }, bigBench, setReading, reading:()=>optLook.checked, isBig:()=>benchPanel.classList.contains('big') });
$id('calBtn').addEventListener('click',()=>senses.calibrate());
optVoice.addEventListener('change',async()=>{ if(optVoice.checked){ const r=await senses.startVoice(); senseNote.textContent=r.msg; if(!r.ok) optVoice.checked=false; hud.hidden=false; } else { senses.stopVoice(); senseNote.textContent='Voice off.'; } });
window.FMSenses=senses; window.FMBig=bigBench; window.FMScopeYaw=()=>scope3d?scope3d.getYaw():null;
let scopeLoading: Promise<Scope3D | null> | null=null;
const ensureScope=()=>scopeLoading||(scopeLoading=(async()=>{ try{ const m3=await import('./studio-3d.js'); scope3d=m3.startScope3D(document.getElementById('scope3d'),{getHistory:()=>window.instHist||{}, getNow:()=>window.instNow?window.instNow():performance.now()}); }
catch(e){ const c=document.getElementById('scope3d'); if(c){ const n=document.createElement('p'); n.className='note'; n.textContent='The 3D view needs this page opened with start-studio.ps1.'; c.replaceWith(n); } console.error(e); } return scope3d; })());
function press(on: boolean){ hold.dispatchEvent(new PointerEvent(on?'pointerdown':'pointerup',{bubbles:true,cancelable:true,pointerId:7})); }
function setLight(v: string | number){ if(String(v)===light.value) return; light.value=String(v); vLight.value=String(v); light.dispatchEvent(new Event('input',{bubbles:true})); }
vLight.addEventListener('input',()=>setLight(vLight.value));
light.addEventListener('input',()=>{ vLight.value=light.value; });
const down: (e: Event) => void=e=>{ e.preventDefault(); press(true); }, up=()=>press(false);
vBtn.addEventListener('pointerdown',down);
['pointerup','pointerleave','pointercancel'].forEach(t=>vBtn.addEventListener(t,up));
function stopGestures(){
  if(!session) return;
  session.stop(); session=null; camWrap.hidden=true; if(!senses.voiceOn()) hud.hidden=true; setDepth(); if(benchPanel.classList.contains('big')) bigBench(false);
  gestBtn.textContent='Turn on hand gestures'; gestBtn.setAttribute('aria-pressed','false');
}
async function startGestures(){
  try{
    const mod=await import('./studio-gestures.js');
    camWrap.hidden=false;
    let lastLight: number | null=null;
    session=await mod.startGestures({
      video:document.getElementById('gVideo'), canvas:document.getElementById('gCanvas'),
      onHands:feedHands, oneHand:oneHandOn(), trackWidth:projOn()?640:480, onBody:(b)=>{ try{ window.dispatchEvent(new CustomEvent('fms-body',{detail:b})); }catch(e){} senses.onBody(b); }, onTick:()=>senses.hud(), getSwap:()=>swapHands.checked, getProfile:()=>handProfile||undefined, getTune:()=>handTune,
      getWants:()=>{ const dance=!!(window.FMDance&&window.FMDance.isOpen()); return { face:!dance&&(optFace.checked||optLook.checked||optDepth.checked||gameOn()), body:optBody.checked||gameOn(), focus:dance?'dance' as const:gameOn()?'game' as const:null }; },
      onError:(e,where)=>{ if(doctor) doctor.record({ key:'gest|'+where+'|'+(e&&(e as Error).message), title:where==='camera'?'The camera stopped':'Problem in hand tracking', detail:(e&&(e as Error).stack)||String(e), where }); else console.error(e); },
      onPinch:v=>{ if(handLight.checked && !appHands.checked) press(v); },
      onLight:v=>{ if(handLight.checked && !appHands.checked && v!==lastLight){ lastLight=v; setLight(v); } },
      onYaw:v=>{ if(handYaw.checked && scope3d) scope3d.setYaw(v); },
      onStatus:s=>{ gStatus.textContent=s; },
      vendorBase:'./vendor/', boostMode:boostMode(), onBoost:showBoost, getFpsCap:fpsCap
    });
    gestBtn.textContent='Turn off hand gestures'; gestBtn.setAttribute('aria-pressed','true');
    hud.hidden=false; setDepth();
    const m=session.models||{}; senseNote.textContent=m.face&&m.body?'Hands, face and body are all being tracked.':'Hands are tracked. '+(!m.face?'Face (head and eyes) is off: ':'')+(!m.body?'whole body is off: ':'')+'run get-models.ps1 once to add them.';
    if(senses) senses.calibrate();
    gNote.textContent='Show both hands. Right hand: point and pinch. Left hand: fist to scroll the page or turn the workbench.';
    return true;
  }catch(e){
    camWrap.hidden=true; session=null; gStatus.textContent='off';
    gNote.textContent='Gestures could not start ('+(e&&(e as Error).message?(e as Error).message:e)+'). Open this page with start-studio.ps1 and allow camera access.';
    console.error(e); return false;
  }
}
// 4.20 Camera settings: Low light boost and the speed limit (saved on this computer)
const optBoost=document.getElementById('optBoost') as HTMLSelectElement|null, optFpsCap=document.getElementById('optFpsCap') as HTMLSelectElement|null, boostNote=document.getElementById('boostNote');
function boostMode(): 'auto'|'on'|'off' { const v=optBoost?optBoost.value:'auto'; return v==='on'||v==='off'?v:'auto'; }
function fpsCap(): number { const n=Number(optFpsCap?optFpsCap.value:0); return n>0?n:0; }
function showBoost(b: import('./camera-boost.js').BoostState){
  if(!boostNote) return; const f=(n: number|null)=>n==null?'?':String(Math.round(n));
  boostNote.textContent=b.why==='off'?'Low light boost is off.':b.why==='not supported'?'This camera does not let the browser change its exposure, so the boost cannot help here. A lamp or window in front of you helps.'
    :b.why==='camera refused'?'The camera refused the boost, so it uses its own settings.':b.why==='not needed'?`Your camera gives ${f(b.baseFps)} frames a second. No boost needed.`
    :b.active?`Your camera gave ${f(b.baseFps)} frames a second. With the boost: ${f(b.boostFps)}.`
    :b.why==='too dark'?`Your camera gives ${f(b.baseFps)} frames a second. The room is too dark for the boost: a lamp or window in front of you helps.`
    :`Your camera gives ${f(b.baseFps)} frames a second. The boost did not make it faster here.`;
}
(function(){ for(const [el,key] of [[optBoost,'fms-light-boost'],[optFpsCap,'fms-fps-cap']] as const){ if(!el) continue;
  try{ const v=localStorage.getItem(key); if(v!==null&&[...el.options].some(o=>o.value===v)) el.value=v; }catch(e){}
  el.addEventListener('change',()=>{ try{ localStorage.setItem(key,el.value); }catch(e){} if(el===optBoost){ if(boostNote) boostNote.textContent='Measuring your camera...'; if(session) restartGestures(); } }); } })();
async function restartGestures(){ if(busy) return; busy=true; try{ stopGestures(); await startGestures(); } finally{ busy=false; } }
gestBtn.addEventListener('click', async ()=>{
  if(busy) return; busy=true;
  try{
    if(session){ stopGestures(); try{ localStorage.setItem('fms-gestures','off'); }catch(e){} }
    else if(await startGestures()){ try{ localStorage.setItem('fms-gestures','on'); }catch(e){} }
  } finally { busy=false; }
});
window.FMGest={ session:()=>session, restart:restartGestures };
/* 4.9: opening or closing the gesture school switches between one hand and two, so a first-time user never has to find the setting. */
// One-hand mode reads two hands while the gesture school is open, which needs the hand model loaded again.
// 4.19: the dance party needs no second hand, so opening or closing it no longer reloads the models (it froze the camera).
{ let was=twoHandsGame(); new MutationObserver(()=>{ const g=twoHandsGame(); if(g===was) return; was=g; const c=document.getElementById('oneHand'); if(session&&c&&c.checked) restartGestures(); }).observe(document.body,{attributes:true,attributeFilter:['class']}); }
/* ---- Lessons: the session labs open inside the studio ---- */
(function(){ const list=$id('lessonList'), view=$id('lessonView'), frame=$id('lessonFrame'), title=$id('lessonTitle');
 /* The frame is made as tall as the lab, so the page (and a fist scroll) moves through it. Measured from a fixed height so it cannot feed on itself. */
 const fit=()=>{ try{ const d=frame.contentDocument; if(!d||!d.documentElement||view.hidden) return; frame.style.height='600px'; frame.style.height=Math.max(600,d.documentElement.scrollHeight+8)+'px'; }catch(e){} };
 frame.addEventListener('load',()=>{ fit(); try{ frame.contentDocument!.addEventListener('click',()=>{ setTimeout(fit,60); setTimeout(fit,450); },true); }catch(e){} });
 addEventListener('resize',fit);
 document.querySelectorAll('.lcard').forEach(b=>b.addEventListener('click',()=>{ title.textContent=b.querySelector('b').textContent; frame.src='./labs/'+b.dataset.lab; list.hidden=true; view.hidden=false; window.scrollTo({top:0}); }));
 /* 4.21: the Year 9 and 10 story labs (site/learn) open here too, with this device's progress on each card. */
 const hub=document.getElementById('storyLabs'); let hubBusy=false;
 const openLab=(url: string,t: string)=>{ title.textContent=t; frame.src=url; list.hidden=true; view.hidden=false; window.scrollTo({top:0}); };
 const loadHub=()=>{ if(hubBusy||!hub) return; hubBusy=true; import('./studio-learnhub.js').then(m=>m.startLearnHub(hub,openLab)).catch(e=>console.error(e)).finally(()=>{ hubBusy=false; }); };
 document.addEventListener('click',(e)=>{ const t=e.target as Element; if(t&&t.closest&&t.closest('[data-tab="lessons"],[data-home="lessons"],[data-home="storylabs"]')) loadHub(); },true);
 $id('lessonBack').addEventListener('click',()=>{ view.hidden=true; list.hidden=false; frame.removeAttribute('src'); frame.style.height=''; loadHub(); });
})();
/* ---- Activity log and the "who is doing what" bar ---- */
let activity: Activity | null=null;
try{ const ma=await import('./studio-activity.js'); activity=ma.startActivity({ getStats:()=>session&&session.stats?session.stats():null, getHands:()=>session?{right:HP.rTxt,left:HP.lTxt}:null }); window.FMActivity=activity;
 /* ---------- Home screen and gesture school ---------- */
 { const home=document.getElementById('homeScreen'), skip=document.getElementById('homeSkip'); let mirror: Mirror | null=null, homeFocus: PageEl | null=null;
  const tabGo=(t: string)=>{ const b=document.querySelector('[role=tab][data-tab="'+t+'"]'); if(b) b.click(); };
  const camOn=()=>!!(session&&session.stats&&session.stats().running);
  // 6 Dec review H4: no longer ticks Face and Body (they stayed on all session); getWants turns them on while a game is open
  const camStart=()=>{ if(!camOn()) document.getElementById('gestBtn')!.click(); };
  const openGame=async()=>{ try{ if(!mirror){ const mm=await import('./studio-mirror.js'); mirror=mm.startMirror({ activity, cameraOn:camOn, startCamera:camStart, onDance:()=>{ void openDance(); }, onFinish:()=>{ closeHome(); tabGo('missions'); const s=document.getElementById('benchProject'); if(s){ s.value='led5v'; s.dispatchEvent(new Event('change',{bubbles:true})); } document.getElementById('benchPanel').scrollIntoView({block:'start'}); } }); window.FMMirror=mirror; } mirror.open(); }catch(e){ console.error(e); } };
  // 4.15 dance party: opened from the gesture school (or window.FMDanceOpen for the tests)
  const openDance=async()=>{ try{ if(!window.FMDance){ const md=await import('./studio-dance.js'); window.FMDance=md.startDance({ activity, cameraOn:camOn, startCamera:camStart }); } await window.FMDance!.open(); }catch(e){ console.error(e); } };
  window.FMDanceOpen=openDance;
  import('./studio-switch.js').then(m=>m.startSwitch()).catch(()=>{});
  import('./studio-class.js').then(m=>{ const d=document.getElementById('homeDoors'); if(!d||!m.apiBase()) return; d.hidden=false; const s=m.getSession(), t=document.getElementById('hdStu'); if(s&&t) t.textContent='Signed in as '+(s.name||s.ref); if(s&&t&&!document.getElementById('hdMe')){ const me=document.createElement('a'); me.id='hdMe'; me.className='hdoor'; me.setAttribute('href','../me/'); me.innerHTML='<b>My progress</b><small>Every chapter you finished</small>'; t.closest('.hdoor')?.after(me); }
    // 5 Dec: say plainly when the class server is not ready, instead of letting a sign-in fail with no reason
    void m.health().then(h=>{ if(h&&h.db==='current') return; const n=document.createElement('p'); n.id='hdNote'; n.className='hdnote'; n.setAttribute('role','status');
      n.textContent=h?'Class sign-in is being updated. Try again later. Your work still saves on this device.':'Class sign-in is not reachable right now. Your work still saves on this device.'; d.appendChild(n); d.classList.add('hd-off'); }); }).catch(()=>{});   // 4.28 sign-in doors (only where a class server exists)   // 4.26 switches and circuit sounds
  { const ht=document.getElementById('homeToday'); if(ht) import('./studio-hometoday.js').then(m=>m.fillHomeToday(ht)).catch(()=>{}); }   // 4.24 Today strip
  const openHome=()=>{ homeFocus=document.activeElement; home.classList.add('on'); window.FMModal?.open(home); home.querySelector('.big').focus(); activity!.log('home',{what:'open'}); };
  function closeHome(){ if(!home.classList.contains('on')) return; home.classList.remove('on'); window.FMModal?.close(home); if(homeFocus&&homeFocus.focus&&homeFocus!==document.body) homeFocus.focus(); }
  home.addEventListener('click',(e)=>{ const b=e.target.closest('[data-home]'); if(!b) return; const w=b.dataset.home!; activity!.log('home',{what:w});
   if(w==='game'){ openGame(); return; }
   closeHome();
   if(w==='bench'){ tabGo('bench'); }
   else if(w==='usb'){ tabGo('usb'); }
   else if(w==='signin'){ tabGo('lessons'); const t0=performance.now(); (function open(){ const d=document.querySelector('#storyLabs .lh-cls-box') as unknown as HTMLDetailsElement|null, who=document.querySelector('#storyLabs .lh-class');
     if(d){ d.open=true; d.scrollIntoView({block:'center'}); (d.querySelector('input[name=school]') as HTMLInputElement|null)?.focus(); } else if(who&&!d){ who.scrollIntoView({block:'center'}); } else if(performance.now()-t0<8000) setTimeout(open,150); })(); }   // 4.28 Student door
   else if(w==='storylabs'){ tabGo('lessons'); setTimeout(()=>{ const sp=document.getElementById('storyLabsPanel'); if(sp) sp.scrollIntoView({block:'start'}); },60); }
   else tabGo(w); });
  home.addEventListener('keydown',(e)=>{ if(e.key==='Escape') closeHome(); });
  try{ skip.checked=localStorage.getItem('fms-skip-home')==='1'; }catch(e){} skip.addEventListener('change',()=>{ try{ localStorage.setItem('fms-skip-home',skip.checked?'1':'0'); }catch(e){} });
  document.getElementById('homeBtn').addEventListener('click',openHome);
  window.FMHome={ open:openHome, close:closeHome, isOpen:()=>home.classList.contains('on'), game:openGame };
  if(!skip.checked) openHome(); } try{ const ms=await import('./studio-serial.js'); const so=document.getElementById('serOut'), sl=document.getElementById('serLive'), sn=document.getElementById('serNote'), sb=document.getElementById('serConnect');
  const serial=ms.startSerial({ onLine:(l)=>{ const atEnd=so.scrollTop+so.clientHeight>=so.scrollHeight-8; so.textContent+=l+'\n'; if(so.textContent.length>60000) so.textContent=so.textContent.slice(-40000); if(atEnd) so.scrollTop=so.scrollHeight; }, onState:(s)=>{ sl.textContent=s.open?'connected':'not connected'; sb.textContent=s.open?'Disconnect':'Connect'; if(s.msg) sn.textContent=s.msg; activity!.log('serial',{open:s.open,msg:String(s.msg||'').slice(0,60)}); } });
  window.FMSerial=serial;
  if(!ms.serialSupported()){ sb.disabled=true; sn.textContent='This browser cannot talk to USB boards. Open the studio in Chrome or Edge on a computer or Chromebook (phones and iPads cannot do this).'; }
  sb.addEventListener('click',()=>serial.state().open?serial.disconnect():serial.connect(document.getElementById('serBaud').value));
  document.getElementById('serClear').addEventListener('click',()=>{ so.textContent=''; });
  document.getElementById('serForm').addEventListener('submit',async(e)=>{ e.preventDefault(); const i=document.getElementById('serIn'); if(!i.value) return; if(await serial.send(i.value)){ so.textContent+='> '+i.value+'\n'; so.scrollTop=so.scrollHeight; i.value=''; } }); }catch(e){ console.error(e); } try{ const mw=await import('./wake-lock.js'); (window as any).FMWake=mw.keepAwake(); }catch(e){ console.error(e); } try{ const mr=await import('./studio-report.js'); const report=mr.startReport({ activity, version:'4.47', builtIn:(window.FMS_COLLECTOR||'') }); window.FMReport=report;
  const rUrl=document.getElementById('repUrl'), rSt=document.getElementById('repState');
  const rShow=()=>{ const s=report.state(); document.getElementById('repDev').textContent=s.device; if(document.activeElement!==rUrl) rUrl.value=s.url; rSt.textContent=!s.url?'Reports are off: no collector address is set. The log stays on this device.':!s.on?'Reports start when the agreement is accepted.':(s.lastErr?'Could not reach the collector ('+s.lastErr+'). '+s.queued+' waiting, will try again.':'Reports are on. Sent '+s.sent+' this visit, '+s.queued+' waiting.'+(s.lastOk?' Last sent '+new Date(s.lastOk).toLocaleTimeString()+'.':'')); };
  document.getElementById('agreeRead').addEventListener('click',()=>window.FMAgreeShow&&window.FMAgreeShow(true));
  rUrl.addEventListener('change',()=>{ if(!report.setUrl(rUrl.value)){ rSt.textContent='That address must start with https://'; return; } rShow(); });
  document.getElementById('repSend').addEventListener('click',async()=>{ await report.flush(true); rShow(); });
  report.onChange(rShow); setInterval(rShow,5000); rShow(); }catch(e){ console.error(e); }
 const cnt=$id('actCount'), paint=()=>{ cnt.textContent=activity!.count()+' entries'; $id('actLive').textContent=activity!.isOn()?'on':'off'; };
 $id('actOn').checked=activity.isOn(); $id('actOn').addEventListener('change',e=>{ activity!.setOn(e.target.checked); paint(); });
 $id('actDownload').addEventListener('click',()=>activity!.download());
 $id('actClear').addEventListener('click',()=>{ activity!.clear(); paint(); });
 setInterval(paint,2000); paint();
}catch(e){ console.error(e); }
(function(){ const bar=$id('whoBar'), now=$id('whoNow'), chip=(k: string)=>bar.querySelector('[data-who='+k+']');
 const set=(k: string,on: unknown,txt: string)=>{ const c=chip(k); c.classList.toggle('on',!!on); c.querySelector('b').textContent=txt; c.setAttribute('aria-pressed',String(!!on)); };
 const WHO: Record<string, string>={ hand:'✋ Hand', voice:'🎤 Voice', mouse:'🖱 Mouse', touch:'👆 Touch' };
 if(activity) activity.onEvent(e=>{ if(e.type==='click'&&e.what) now.textContent=(WHO[e.who as string]||e.who)+' clicked: '+(e.what as string).replace(/^#\S+ /,''); });
 const toggle=(el: PageEl)=>{ el.checked=!el.checked; el.dispatchEvent(new Event('change',{bubbles:true})); };
 chip('cam').addEventListener('click',()=>gestBtn.click());
 chip('hand').addEventListener('click',()=>{ if(!session) gestBtn.click(); else $id('guideBtn').click(); });
 chip('face').addEventListener('click',()=>toggle(optFace));
 chip('body').addEventListener('click',()=>toggle(optBody));
 chip('voice').addEventListener('click',()=>optVoice.click());
 const hk=(k: string)=>{ const e=hud.querySelector('[data-k='+k+']'); return e?e.textContent:''; };
 setInterval(()=>{ const st=session&&session.stats?session.stats():null, m=session?(session.models||{} as Models):{} as Models;
  set('cam',!!session, session?(st&&st.frames>3?Math.max(1,st.fps)+' pictures a second':'starting'):'off');
  set('hand',!!session&&HP.rTxt&&HP.rTxt!=='not seen', !session?'off':(HP.rTxt==='not seen'&&HP.lTxt==='not seen'?'show your hand':(HP.rTxt!=='not seen'?HP.rTxt:HP.lTxt)));
  set('face',!!session&&optFace.checked&&m.face, !session?'off':!m.face?'needs get-models.ps1':!optFace.checked?'off':(hk('head')||'looking for a face')+(hk('eyes')&&hk('eyes')!=='off'?', eyes '+hk('eyes').replace('looking ',''):''));
  set('body',!!session&&optBody.checked&&m.body, !session?'off':!m.body?'needs get-models.ps1':!optBody.checked?'off':(hk('body')||'looking for shoulders'));
  set('voice',senses.voiceOn(), senses.voiceOn()?(hk('voice')||'listening'):'off');
 },300);
})();

/* Switching between one hand and two hands reloads the hand model with the new setting, and is remembered. */
/* 6 Dec idea 5: projector mode. The teacher's one hand drives the Studio from across the room: a 64 px pointer, bigger
   buttons, and each frame read at 640 px wide (a hand 3 m away is small in the picture). Keyboard and mouse still work. */
(function(){ const c=document.getElementById('projMode') as HTMLInputElement|null; if(!c) return; try{ c.checked=localStorage.getItem('fms-projector')==='1'; }catch(e){}
 const apply=()=>{ document.body.classList.toggle('fms-projector',c.checked); };
 apply(); c.addEventListener('change',()=>{ try{ localStorage.setItem('fms-projector',c.checked?'1':'0'); }catch(e){} apply(); if(session) restartGestures(); }); })();
(function(){ const c=document.getElementById('oneHand'); try{ const v=localStorage.getItem('fms-onehand'); if(v!==null) c.checked=v==='1'; }catch(e){}
 c.addEventListener('change',()=>{ try{ localStorage.setItem('fms-onehand',c.checked?'1':'0'); }catch(e){} if(session) restartGestures(); }); })();
try{ const mc=await import('./studio-chip.js'); window.FMChip=mc.startChip({ panel:document.getElementById('chipPanel'), getCode:()=>window.FMStudio!.code(), getLightPercent:()=>light.value, getButton:()=>document.getElementById('hold').classList.contains('on'), onPins:(p)=>{ chipPins=p; } }); }catch(e){ console.error(e); }
try{ if(localStorage.getItem('fms-gestures')==='on') setTimeout(()=>{ if(!session) gestBtn.click(); },600); }catch(e){}
/* The page is usable now. The heavy 3D parts follow in the background, or at once when the Workbench is asked for. */
{ const idle=window.requestIdleCallback?((f: () => void)=>window.requestIdleCallback(f,{timeout:2500})):((f: () => void)=>setTimeout(f,400));
  document.addEventListener('click',(e)=>{ if(e.target.closest&&e.target.closest('[data-tab="bench"],[data-go="bench"],[data-home="bench"],#benchBig')) ensureBench(); },true);
  /* 4.11: the Kit parts page loads its code and models only when its tab is opened. */
  let kitLoading: Promise<KitApi | null> | null=null;
  const ensureKit=()=>kitLoading||(kitLoading=(async()=>{ try{ const mk=await import('./studio-kit.js'); const api=mk.startKit(document.getElementById('kitRoot')); window.FMKit=api; return api; }catch(e){ console.error(e); kitLoading=null; return null; } })());
  document.addEventListener('click',(e)=>{ if(e.target.closest&&e.target.closest('[data-tab="kit"],[data-go="kit"]')) ensureKit(); },true);
  let labLoading: Promise<boolean> | null=null;
  const ensureLab=()=>labLoading||(labLoading=new Promise((done)=>{ if(window.FMLab){ done(window.FMLabAttach?window.FMLabAttach():false); return; }
    const s=document.createElement('script'); s.src='./studio-lab3d.js';
    s.onload=()=>done(window.FMLabAttach?window.FMLabAttach():false); s.onerror=()=>{ if(window.FMLabFail) window.FMLabFail(); done(false); }; document.head.appendChild(s); }));
  // 4.38 (his 19:59 report): Chrome's "Desktop site" makes a phone or tablet draw the app at desktop width (Chrome then
  // ignores the page's viewport). The page cannot turn that setting off, so it notices it (a touch screen much narrower
  // than the page) and says in one line how to turn it off. Shown once per visit; Close hides it.
  { const tip=()=>{ try{ if(sessionStorage.getItem('fm-dsite-off')) return; }catch(e){ /* storage blocked */ }
      const touch=navigator.maxTouchPoints>0 && matchMedia('(pointer: coarse)').matches, scr=Math.min(screen.width,screen.height);
      if(!touch || scr>=820 || innerWidth<screen.width*1.4 || document.getElementById('dsiteTip')) return;
      const d=document.createElement('div'); d.id='dsiteTip'; d.setAttribute('role','status');
      d.style.cssText='position:fixed;left:8px;right:8px;top:8px;z-index:2147482000;background:#fff7d6;color:#16202a;border:3px solid #16202a;border-radius:16px;padding:14px 16px;font:600 28px/1.35 system-ui,sans-serif;display:flex;gap:14px;align-items:center;flex-wrap:wrap';
      const s=document.createElement('span'); s.style.flex='1 1 300px'; s.textContent='This phone is showing the desktop version. In Chrome tap ⋮ (top right) and untick "Desktop site": the app then fits your screen.';
      const b=document.createElement('button'); b.setAttribute('type','button'); b.textContent='Close'; b.style.cssText='font:800 28px system-ui;min-height:64px;padding:0 22px;border-radius:14px;border:3px solid #16202a;background:#16202a;color:#fff';
      b.addEventListener('click',()=>{ d.remove(); try{ sessionStorage.setItem('fm-dsite-off','1'); }catch(e){ /* storage blocked */ } });
      d.append(s,b); document.body.appendChild(d); };
    tip(); addEventListener('resize',()=>{ const d=document.getElementById('dsiteTip'); if(d && innerWidth<screen.width*1.4) d.remove(); else tip(); }); }
  window.FMReady=true; window.FMLoad={ lab:ensureLab, bench:ensureBench, scope:ensureScope };
  // 4.15 session projects and "How the chip works" (Lessons tab), loaded once the page is idle
  { const start=async()=>{ try{ const root=document.getElementById('projectsPanel'), cs=document.getElementById('chipSchool');
      if(root){ const mp=await import('./studio-projects.js'); window.FMProjects=mp.startProjects(root,{ compile:(code,onP)=>(window.FMChip as ReturnType<typeof import('./studio-chip.js').startChip>).compile(code,onP), log:(what,data)=>{ try{ activity&&activity.log&&activity.log('project',{ what, ...(data||{}) }); }catch(e){} } }); }
      if(cs){ const mc=await import('./studio-chipschool.js'); window.FMChipSchool=mc.startChipSchool(cs); } }catch(e){ console.error(e); } };
    if('requestIdleCallback' in window) requestIdleCallback(()=>{ void start(); },{ timeout:2500 }); else setTimeout(()=>{ void start(); },800); }
  // 4.13 header: measured height for the sticky column, and a slim header once the page is scrolled
  import('./studio-chrome.js').then((m)=>{ window.FMChrome=m.startChrome(); }).catch((e)=>console.error(e));
  // 4.12 the cast: animated characters on the Home stage, the cast row, and the studio buddy (all loaded lazily)
  { let castLoading: Promise<typeof import('./studio-cast') | null> | null=null;
    const ensureCast=()=>castLoading||(castLoading=import('./studio-cast.js').catch((e)=>{ console.error(e); castLoading=null; return null; }));
    const home=document.getElementById('homeScreen'), cv=document.getElementById('homeStageCv') as HTMLCanvasElement | null, bubble=document.getElementById('homeBubble');
    const conn=(navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    let starting: Promise<void> | null=null;
    const say=(text: string)=>{ if(bubble){ bubble.textContent=text; bubble.style.animation='none'; void bubble.offsetWidth; bubble.style.animation=''; } };
    const startStage=()=>starting||(starting=(async()=>{
      if(!cv||(conn&&conn.saveData)) return;
      const mc=await ensureCast(); if(!mc) return;
      const cast=await mc.loadCast();
      const hi=(id: string)=>{ const c=cast.find((x)=>x.id===id); if(c) say(c.hello); };
      const stage=mc.makeStage(cv,{ onHover:hi, onPick:hi });
      window.FMCast={ stage, cast };
      await stage.show(['watt','ohm','zip']);
      document.getElementById('homeStage')?.classList.add('live');
      // 4.27 raise your hand: when a hand appears after 3 s with none (camera on), the stage cast turn and wave, one after another
      let lastHand=-1e9, waving=false;
      window.addEventListener('fms-hands',(ev)=>{ const d=(ev as CustomEvent<Hands>).detail, now=performance.now(), any=!!(d&&(d.right||d.left)&&d.source!=='body');
        if(!any) return; const gap=now-lastHand; lastHand=now;
        if(gap<3000||waving||!home||!home.classList.contains('on')) return;
        waving=true; ['watt','ohm','zip'].forEach((id,i)=>setTimeout(()=>{ try{ stage.hello(id); }catch(e){} },i*220));
        say('I see you! Kia ora. Point at one of us to say hello.'); setTimeout(()=>{ waving=false; },2000);
        (window as Window & { FMWave?: number }).FMWave=((window as Window & { FMWave?: number }).FMWave||0)+1; });
    })());
    const whenHome=()=>{ if(home&&home.classList.contains('on')){ const ric=(window as Window & { requestIdleCallback?: (f: () => void) => number }).requestIdleCallback; if(ric) ric(()=>{ void startStage(); }); else setTimeout(()=>{ void startStage(); },300); } };
    whenHome();
    if(home) new MutationObserver(whenHome).observe(home,{ attributes:true, attributeFilter:['class'] });
    document.getElementById('castRow')?.addEventListener('click',async(e)=>{
      const b=(e.target as Element).closest<HTMLElement>('[data-cast]'); if(!b) return;
      const id=b.dataset.cast!;
      for(const x of Array.from(document.querySelectorAll('#castRow [data-cast]'))) x.setAttribute('aria-pressed',String(x===b));
      activity!.log('home',{what:'cast',id});
      await startStage(); const fc=window.FMCast;
      if(!fc){ return; }
      const i=fc.cast.findIndex((c)=>c.id===id), n=fc.cast.length, c=fc.cast[i];
      // 4.41: the character comes on with two of its friends, says hello, then shows its job ("working"); the card says who it is
      const fr=(c&&c.friends||[]).filter((f)=>fc.cast.some((x)=>x.id===f)).slice(0,2);
      const trio=fr.length===2?[fr[0]!,id,fr[1]!]:[fc.cast[(i+n-1)%n]!.id,id,fc.cast[(i+1)%n]!.id];
      await fc.stage.show(trio);
      fc.stage.hello(id); if(c) say(c.hello);
      setTimeout(()=>{ try{ fc.stage.play(id,'work'); }catch(e){ /* older stage */ } },1800);
      const card=document.getElementById('castCard');
      if(card&&c){ const nm=(f: string)=>{ const x=fc.cast.find((y)=>y.id===f); return x?x.name:f; };
        const esc=(s: string)=>s.replace(/[&<>"']/g,(ch)=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' } as Record<string,string>)[ch]!);
        card.innerHTML='<h4>'+esc(c.name)+' <small>'+esc(c.part)+'</small></h4>'+(c.story?'<p>'+esc(c.story)+'</p>':'')
          +'<p><span class="lbl">Teaches:</span> '+esc(c.teaches)+'</p>'+(c.working?'<p><span class="lbl">At work:</span> '+esc(c.working)+'</p>':'')
          +((c.friends||[]).length?'<p><span class="lbl">Friends:</span> '+esc((c.friends||[]).map(nm).join(', '))+'</p>':'');
        card.hidden=false; }
    });
    const q=+(new URLSearchParams(location.search).get('buddy')||0);
    setTimeout(async()=>{ const mc=await ensureCast(); if(!mc) return;
      window.FMBuddy=mc.startBuddy({ quietMs:q||30000, canShow:()=>!(home&&home.classList.contains('on'))&&!(window.FMMirror&&window.FMMirror.isOpen())&&!(session&&session.stats&&session.stats().running)&&!Array.from(document.querySelectorAll('[role=dialog]')).some((d)=>!['homeScreen','kitDetail','installBar'].includes(d.id)&&d.getClientRects().length>0) }); },q?0:5000);
  }
  /* Straight to the studio: the 3D lab bench is wanted now. Welcome screen showing: it can wait for a quiet moment. */
  const first=(window.FMHome&&window.FMHome.isOpen())?idle:((f: () => void)=>setTimeout(f,0));
  first(()=>{ ensureLab().then(()=>idle(()=>{ ensureBench().then(()=>idle(()=>ensureScope())); })); });
  /* A Home card pressed before the page was ready is carried out now. */
  if(window.__homeWant){ const b=window.__homeWant; window.__homeWant=null; b.removeAttribute('aria-busy'); b.click(); } }

/* ---- TypeScript only: none of this is in the built file ---- */
import type { Activity, BoardState, PinSnap, Point, Profile } from './types';
type Guide = Parameters<NonNullable<NonNullable<Parameters<typeof import('./studio-bench.js').startBench>[1]>['onGuide']>>[0];
/** Both hands for one camera frame, as sent to the page (source 'body' when the whole-body pointer made it). */
type Hands = { right: Hand | null; left: Hand | null; source?: string };
type Models = { face?: unknown; body?: unknown };
type Bench = ReturnType<typeof import('./studio-bench.js').startBench>;
type Scope3D = ReturnType<typeof import('./studio-3d.js').startScope3D>;
type Session = Awaited<ReturnType<typeof import('./studio-gestures.js').startGestures>>;
type Doctor = ReturnType<typeof import('./studio-doctor.js').startDoctor>;
type TuneUI = ReturnType<typeof import('./studio-tune.js').startTune>;
type Mirror = ReturnType<typeof import('./studio-mirror.js').startMirror>;
/** A hand as the page script reads it: what the tracker sends, plus the fields some senders add. */
type Hand = { pointer: Point; palm: Point; pinched: boolean; fist: boolean; anchor?: Point; gesture?: string; heldMs?: number; filtered?: boolean; clickPointer?: Point; ratio?: number | null };
/** The hand ring: where it is, what it is pressing, and what each hand is doing. */
interface HandPointer { x: number; y: number; pinch: boolean; mode: string | null; el: PageEl | null; hoverEl: PageEl | null; scrollY: number | null; sx?: number; sy?: number; iv?: number;   // iv: gap between hand readings, ms (smoothed), for the pointer glide lead
 vx?: number; vy?: number; px?: number; py?: number; at?: number; handsAt: number; bodyAt?: number; rTxt: string; lTxt: string; R?: Hand | null; L?: Hand | null; scope?: { x: number; yaw: number } | null }
/** An event as the page's own listeners use it: a pointer or a key, on a page element. */
type PageEv = PointerEvent & KeyboardEvent & { target: PageEl };
/** Any element of this page, found by id or selector and known to be there. The page script knows which kind each one is. */
type PageEl = { matches(selector: string): boolean; querySelector(selector: string): PageEl; closest(selector: string): PageEl | null; addEventListener(type: string, listener: (e: PageEv) => void, options?: boolean | AddEventListenerOptions): void; textContent: string } & HTMLElement & HTMLInputElement & HTMLSelectElement & HTMLCanvasElement & HTMLVideoElement & HTMLIFrameElement;
declare const document: Omit<Document, 'getElementById' | 'querySelector' | 'querySelectorAll' | 'createElement' | 'activeElement' | 'elementFromPoint' | 'addEventListener' | 'body'> & { getElementById(id: string): PageEl; querySelector(selector: string): PageEl; querySelectorAll(selector: string): NodeListOf<PageEl>; createElement(tag: string): PageEl; activeElement: PageEl; elementFromPoint(x: number, y: number): PageEl | null; addEventListener(type: string, listener: (e: PageEv) => void, options?: boolean | AddEventListenerOptions): void; body: PageEl };
import type { KitApi } from './studio-kit';
declare global {
  interface Window {
    FMBenchSources?: () => { sources: Record<string, number>; duty: Record<string, number> }; FMBench?: Bench | null; FMSenses?: unknown; FMBig?: (on: boolean) => void; FMScopeYaw?: () => number | null;
    FMGest?: { session(): Session | null; restart(): Promise<void> }; FMMirror?: Mirror | null; FMHome?: { open(): void; close(): void; isOpen(): boolean; game(): Promise<void> }; FMSerial?: unknown; FMReport?: unknown; FMChip?: unknown;
    FMLoad?: { lab(): Promise<boolean>; bench(): Promise<Bench | null>; scope(): Promise<Scope3D | null> }; FMAgreeShow?: (again?: boolean) => void; __homeWant?: HTMLElement | null; FMKit?: KitApi; FMCast?: { stage: import('./studio-cast').StageApi; cast: import('./studio-cast').CastMember[] }; FMBuddy?: { shown(): boolean; drawing(): boolean; dispose(): void };
  }
}
