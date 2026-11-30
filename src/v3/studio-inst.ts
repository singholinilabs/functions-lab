/* Instruments: read-only. Samples window.FMStudio.state().board and draws a scope and a logic analyser. Nothing here writes to the board. */
(function(){
  type Sample = { t: number; v: number };
  var PINS=[9,10,11,2], COL: Record<number, string>={9:'#FF4A4F',10:'#FFB020',11:'#3DDC84',2:'#5AA9E6'};
  var WIN=20000, KEEP=21000, hist: Record<number, Sample[]>={}, lastV: Record<number, number | null>={}, lastBeat=0;
  PINS.forEach(function(p){hist[p]=[];lastV[p]=null;});
  var canvas=document.getElementById('instScope') as HTMLCanvasElement | null, ctx=canvas?canvas.getContext('2d'):null;
  window.instHist=hist; window.instNow=function(){return performance.now();};
  var rows=document.getElementById('instRows')!, live=document.getElementById('instLive')!;
  var legend=document.getElementById('instLegend')!;
  legend.innerHTML=PINS.map(function(p){return '<span><span class="sw" style="background:'+COL[p]+'"></span>Pin '+p+'</span>';}).join('');

  function value(b: import('./types').BoardState,p: number){
    var mode=(b.mode||{})[p], out=(b.out||{})[p], duty=(b.duty||{})[p];
    if(mode==='OUTPUT' && duty!=null) return Math.max(0,Math.min(1,duty/255));
    return out==='HIGH'?1:0;
  }
  function sample(){
    var st: import('./types').StudioState | undefined; try{ st=window.FMStudio && window.FMStudio.state(); }catch(e){ return; }
    if(!st||!st.board) return;
    var now=performance.now();
    PINS.forEach(function(p){
      var v=value(st!.board,p), h=hist[p];
      if(lastV[p]===null || v!==lastV[p] || now-lastBeat>=100){ h.push({t:now,v:v}); lastV[p]=v; }
      while(h.length && now-h[0].t>KEEP) h.shift();
    });
    lastBeat=now;
    return st;
  }
  function stats(p: number,now: number){
    var h=hist[p], from=now-WIN, edges: number[]=[], high=0, total=0, cur=h.length?h[h.length-1].v:0;
    for(var i=0;i<h.length;i++){
      var a=h[i], b=h[i+1]||{t:now,v:a.v}, t0=Math.max(a.t,from), t1=Math.min(b.t,now);
      if(t1<=t0) continue;
      total+=t1-t0; high+=(t1-t0)*a.v;
      if(i>0 && h[i-1].v<0.5 && a.v>=0.5 && a.t>=from) edges.push(a.t);
    }
    var freq: number | null=null;
    if(edges.length>=2){ var span=edges[edges.length-1]-edges[0]; freq=(edges.length-1)/(span/1000); }
    return {cur:cur, freq:freq, duty: total? high/total*100 : null, edges:edges.length};
  }
  function drawScope(now: number){
    if(!ctx) return;
    var W=canvas!.width, H=canvas!.height, pad=6, lane=(H-pad*2)/PINS.length;
    ctx.clearRect(0,0,W,H); ctx.fillStyle='#0B1A24'; ctx.fillRect(0,0,W,H);
    ctx.strokeStyle='rgba(255,255,255,.08)'; ctx.lineWidth=1;
    for(var g=1;g<4;g++){ var gx=W*g/4; ctx.beginPath(); ctx.moveTo(gx,0); ctx.lineTo(gx,H); ctx.stroke(); }
    PINS.forEach(function(p,idx){
      var top=pad+idx*lane, y=function(v: number){ return top+lane*0.12+(1-v)*lane*0.76; };
      var h=hist[p]; if(!h.length) return;
      ctx!.strokeStyle=COL[p]; ctx!.lineWidth=2; ctx!.beginPath();
      var started=false, prevY=null;
      for(var i=0;i<h.length;i++){
        var a=h[i], b=h[i+1]||{t:now,v:a.v};
        var x0=W*(1-(now-a.t)/WIN), x1=W*(1-(now-b.t)/WIN);
        if(x1<0) continue; x0=Math.max(0,x0); x1=Math.min(W,x1);
        var ya=y(a.v);
        if(!started){ ctx!.moveTo(x0,ya); started=true; } else { ctx!.lineTo(x0,ya); }
        ctx!.lineTo(x1,ya);
        if(h[i+1]) ctx!.lineTo(x1,y(b.v));
      }
      ctx!.stroke();
      ctx!.fillStyle='rgba(255,255,255,.7)'; ctx!.font='12px sans-serif'; ctx!.fillText('D'+p,6,top+12);
    });
  }
  function drawTable(now: number){
    var html='', any=false;
    PINS.forEach(function(p){
      var s=stats(p,now); if(hist[p].length>1) any=true;
      html+='<tr><td>'+p+'</td><td>'+(s.cur?'HIGH':'LOW')+'</td><td>'+(s.freq==null?'-':s.freq.toFixed(2)+' Hz')+'</td><td>'+(s.duty==null?'-':s.duty.toFixed(0)+'%')+'</td><td>'+s.edges+'</td></tr>';
    });
    rows.innerHTML=html;
    live.textContent=any?'live':'waiting';
  }
  function tick(){
    var st=sample(); var now=performance.now();
    try{ drawScope(now); drawTable(now); }catch(e){ console.error('instruments',e); }
  }
  setInterval(tick,100);
  tick();
})();
