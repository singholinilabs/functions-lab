/* Shared helpers for Year 9 Term 1 missions. No dependencies. */
const MISSIONS = [
  {id:'m1',file:'m1-first-circuit.html',n:'01',title:'Close the loop',blurb:'Why electricity needs a full circle, and what Ohm’s law really says.'},
  {id:'m2',file:'m2-led-break-it.html',n:'02',title:'Make an LED pop',blurb:'Predict, break it on purpose, then work out the resistor.'},
  {id:'m3',file:'m3-light-divider.html',n:'03',title:'Teach a circuit to see',blurb:'An LDR and a resistor turn light into a voltage.'},
  {id:'m4',file:'m4-transistor-switch.html',n:'04',title:'The tiny switch',blurb:'A trickle of current controls a big one.'},
  {id:'m5',file:'m5-555-blink.html',n:'05',title:'The heartbeat chip',blurb:'Tune a 555 timer to blink fast, slow or in between.'},
  {id:'m6',file:'m6-snack-thief-alarm.html',n:'06',title:'Snack-thief alarm',blurb:'Build and test the full alarm. Boss level.'}
];
const KEY = 'fm9t1_';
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
    el.innerHTML = (p?'<a class="btn" href="'+p.file+'">← '+p.title+'</a>':'<span></span>') + (n?'<a class="btn pri" href="'+n.file+'">Next: '+n.title+' →</a>':'<a class="btn pri" href="index.html">Back to all missions</a>');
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

/* ---- Class sync (optional). Offline-first: progress always saves on this device; if the student has joined a class, it is also sent to the API.
   Set FM_API to your Worker address when deployed (e.g. 'https://function-machines-api.YOURNAME.workers.dev'). Empty = sync off. */
const FM_API = '';
const Sync = {
  get(){ try{ return JSON.parse(localStorage.getItem(KEY+'sync')||'null'); }catch(e){ return null; } },
  set(v){ try{ localStorage.setItem(KEY+'sync', JSON.stringify(v)); }catch(e){} },
  q(){ try{ return JSON.parse(localStorage.getItem(KEY+'q')||'[]'); }catch(e){ return []; } },
  saveQ(a){ try{ localStorage.setItem(KEY+'q', JSON.stringify(a.slice(-200))); }catch(e){} },
  on(){ return !!(FM_API && this.get()); },
  add(m,s){ if(!this.on()) return; const a=this.q(); if(!a.some(x=>x.m===m&&x.s===s)) a.push({m,s}); this.saveQ(a); clearTimeout(this.t); this.t=setTimeout(()=>this.flush(),800); },
  async flush(){
    const st=this.get(), a=this.q(); if(!FM_API||!st||!a.length) return;
    try{
      const r=await fetch(FM_API+'/api/progress',{method:'POST',headers:{'Authorization':'Bearer '+st.token,'Content-Type':'application/json'},body:JSON.stringify({items:a.slice(0,20)})});
      if(r.ok){ this.saveQ(a.slice(20)); if(a.length>20) this.flush(); } else if(r.status===401){ this.set(null); }
    }catch(e){ /* offline: keep the queue, try again next time */ }
  },
  async join(code,nickname){
    const r=await fetch(FM_API+'/api/join',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,nickname})});
    const j=await r.json().catch(()=>({}));
    if(!r.ok) throw new Error(j.error||'failed');
    this.set({token:j.token,className:j.className,nickname:j.nickname});
    MISSIONS.forEach(m=>{ if(isDone(m.id)) this.add(m.id,'*'); });
    return j;
  },
  mountSend(id){
    const box=document.getElementById('showoff'); if(!box||!this.on()||document.getElementById('sendbtn')) return;
    const d=document.createElement('div'); d.className='row'; d.innerHTML='<button class="btn" id="sendbtn">Send my build log to my teacher (optional)</button><span class="mono" id="sendmsg"></span>';
    box.appendChild(d);
    document.getElementById('sendbtn').onclick=async()=>{
      const m=document.getElementById('sendmsg'), st=this.get(), t=(document.getElementById('log')||{}).textContent||'';
      if(!t.trim()){ m.textContent='Nothing to send yet.'; return; }
      try{ const r=await fetch(FM_API+'/api/submit',{method:'POST',headers:{'Authorization':'Bearer '+st.token,'Content-Type':'application/json'},body:JSON.stringify({m:id,text:t})}); m.textContent=r.ok?'Sent. You can send again to replace it.':'Could not send. Try again later.'; }catch(e){ m.textContent='You are offline. Try again later.'; }
    };
  },
  leave(){ this.set(null); this.saveQ([]); }
};
window.addEventListener('online',()=>Sync.flush()); if(typeof document!=='undefined') setTimeout(()=>Sync.flush(),1500);
