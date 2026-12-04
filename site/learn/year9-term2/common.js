/* Shared helpers for Year 9 Term 2 missions (Arduino Uno). No dependencies. */
const MISSIONS = [
  {id:'m1',ready:true,file:'m1-blink.html',n:'01',title:'Hello, light',blurb:'Your first sketch. Make an LED blink, then speed it up until your eyes give up.'},
  {id:'m2',ready:true,file:'m2-button.html',n:'02',title:'Ask the button',blurb:'Read a button. Find out why a pin left alone goes haywire.'},
  {id:'m3',ready:false,file:'m3-breathe.html',n:'03',title:'Make it breathe',blurb:'PWM: fade an LED smoothly with a pin that only knows on and off.'},
  {id:'m4',ready:false,file:'m4-night-light.html',n:'04',title:'Night light',blurb:'Read the LDR from Term 1 with analogRead and switch on in the dark.'},
  {id:'m5',ready:false,file:'m5-tune.html',n:'05',title:'Play a tune',blurb:'Make a buzzer play notes and a short melody.'},
  {id:'m6',ready:false,file:'m6-reaction-game.html',n:'06',title:'Reaction game',blurb:'Boss level: combine LED, button and timing into a two-player game.'}
];
const KEY = 'fm9t2_';
function isDone(id){ try{ return localStorage.getItem(KEY+id)==='1'; }catch(e){ return false; } }
function setDone(id){ try{ localStorage.setItem(KEY+id,'1'); }catch(e){} }
const $ = (s,r=document)=>r.querySelector(s);
const $$ = (s,r=document)=>Array.from(r.querySelectorAll(s));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function fmtR(r){ if(r>=1e6) return +(r/1e6).toFixed(2)+' MΩ'; if(r>=1e3) return +(r/1e3).toFixed(1)+' kΩ'; return Math.round(r)+' Ω'; }
function fmtI(a){ const m=a*1000; if(m>=1) return +m.toFixed(1)+' mA'; return +(m*1000).toFixed(0)+' µA'; }
function fmtF(f){ return f>=1? +f.toFixed(2)+' Hz' : +(f).toFixed(3)+' Hz'; }
/* LDR model: 200 kΩ in the dark, about 500 Ω in bright light. L is 0 to 100. */
function ldr(L){ return 200000*Math.pow(0.0025, L/100); }

const FM = {
  id:null, steps:[], got:new Set(),
  init(id, steps){
    this.id=id; this.steps=steps;
    const idx = MISSIONS.findIndex(m=>m.id===id);
    $('#top').innerHTML = '<div class="top"><div class="in"><a class="home" href="index.html">← Missions</a><div class="pbar"><i id="pfill"></i></div><span class="pcount" id="pcount">0/'+steps.length+'</span></div></div>';
    this.idx=idx; if(isDone(id)) setTimeout(()=>Sync.mountSend(id),0);
    this.draw();
  },
  tick(k){
    if(!this.steps.includes(k) || this.got.has(k)) return;
    this.got.add(k); this.draw(); Sync.add(this.id,k);
    const n=$('[data-step="'+k+'"] .num'); if(n){ n.classList.add('ok','pop'); n.textContent='✓'; }
    if(this.got.size===this.steps.length){ setDone(this.id); Sync.add(this.id,'*'); Sync.mountSend(this.id); const s=$('#showoff'); if(s){ s.classList.remove('hide'); s.scrollIntoView({behavior:'smooth',block:'center'}); } }
  },
  draw(){
    $('#pfill').style.width = (100*this.got.size/this.steps.length)+'%';
    $('#pcount').textContent = this.got.size+'/'+this.steps.length;
  },
  nav(){
    const i=this.idx, p=MISSIONS[i-1], n=MISSIONS[i+1];
    const el=$('#nextrow'); if(!el) return;
    el.innerHTML = (p?'<a class="btn" href="'+p.file+'">← '+p.title+'</a>':'<span></span>') + (n&&n.ready?'<a class="btn pri" href="'+n.file+'">Next: '+n.title+' →</a>':(n?'<span class="mono">Next mission is coming soon</span>':'<a class="btn pri" href="index.html">Back to all missions</a>'));
  }
};
function quiz(box, key, correct, okMsg, badMsg){
  $$('.opt',box).forEach(b=>b.addEventListener('click',()=>{
    const fb=$('.fb',box);
    if(b.dataset.v===correct){ b.classList.add('on'); fb.className='say g fb'; fb.innerHTML=okMsg; FM.tick(key); }
    else { b.classList.add('bad'); fb.className='say fb'; fb.innerHTML=badMsg; }
  }));
}
function copyText(btn, getText){
  btn.addEventListener('click',async()=>{
    const t=getText(); let ok=false;
    try{ await navigator.clipboard.writeText(t); ok=true; }catch(e){}
    if(!ok){ const ta=document.createElement('textarea'); ta.value=t; document.body.appendChild(ta); ta.select(); try{ ok=document.execCommand('copy'); }catch(e){} ta.remove(); }
    const old=btn.textContent; btn.textContent= ok?'Copied':'Select the text and copy it'; setTimeout(()=>btn.textContent=old,1800);
  });
}

/* ---- Class sync: switched on in step 4 of the backend plan (school code + student ID + PIN, unit 'y9t2').
   Until then progress saves on this device only. The calls below keep the same names the missions use. */
const UNIT = 'y9t2';
const Sync = { add(){}, flush(){}, mountSend(){}, on(){ return false; } };
