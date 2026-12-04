/* A small, friendly picture of an Arduino Uno with an LED (and optional button). Not a simulator of every pin: it draws what the missions need.
   boardSVG({led:0..1, button:bool, ledPin:'13'|'9', pressed:bool, floating:bool}) returns SVG markup. */
function boardSVG(o){
  o=o||{}; const led=Math.max(0,Math.min(1,o.led||0)), lit=led>0.02;
  const glow = lit ? '<circle cx="470" cy="150" r="46" fill="#fb7185" opacity="'+(0.12+0.3*led).toFixed(2)+'"/>' : '';
  let s='<svg class="board" viewBox="0 0 560 300" role="img" aria-label="Arduino Uno board wired to an LED'+(o.button?' and a push button':'')+'">';
  s+='<rect x="10" y="60" width="300" height="210" rx="14" fill="#0e7490" stroke="#164e63" stroke-width="3"/>';
  s+='<rect x="24" y="110" width="58" height="62" rx="4" fill="#cbd5e1" stroke="#64748b"/><text x="53" y="146" text-anchor="middle" font-size="11" fill="#334155" font-weight="700">USB</text>';
  s+='<rect x="150" y="130" width="86" height="64" rx="6" fill="#0f172a"/><text x="193" y="168" text-anchor="middle" font-size="12" fill="#94a3b8" font-family="monospace">ATmega</text>';
  s+='<text x="160" y="250" font-size="22" font-weight="800" fill="#ecfeff">UNO</text>';
  s+='<rect x="100" y="66" width="200" height="16" rx="3" fill="#0f172a"/>';           /* digital header */
  for(let i=0;i<10;i++){ s+='<rect x="'+(106+i*19.5)+'" y="70" width="9" height="8" fill="#fbbf24"/>'; }
  const pins=['13','12','11','10','9','8','7','6','5','4']; 
  for(let i=0;i<10;i++){ s+='<text x="'+(110.5+i*19.5)+'" y="58" text-anchor="middle" font-size="10" fill="#334155" font-weight="700">'+pins[i]+'</text>'; }
  s+='<text x="205" y="44" text-anchor="middle" font-size="11" fill="#64748b" font-weight="700">DIGITAL PINS</text>';
  /* wire pin 13 or 9 to resistor then LED then GND */
  const px = o.ledPin==='9' ? 110.5+4*19.5 : 110.5;
  s+='<path d="M'+px+' 74 V30 H400" stroke="'+(lit?'#f43f5e':'#475569')+'" stroke-width="4" fill="none"/>';
  s+='<rect x="400" y="18" width="46" height="24" rx="4" fill="#fde68a" stroke="#0f172a" stroke-width="2.5"/><text x="423" y="35" text-anchor="middle" font-size="11" font-weight="800" fill="#0f172a">220&#937;</text>';
  s+='<path d="M446 30 H470 V120" stroke="#475569" stroke-width="4" fill="none"/>';
  s+=glow+'<circle cx="470" cy="150" r="26" fill="'+(lit?'#fb7185':'#e2e8f0')+'" stroke="#0f172a" stroke-width="3" opacity="'+(lit?(0.45+0.55*led).toFixed(2):1)+'"/>';
  s+='<text x="470" y="156" text-anchor="middle" font-size="13" font-weight="800" fill="#0f172a">LED</text>';
  s+='<path d="M470 176 V262 H260" stroke="#0f172a" stroke-width="4" fill="none"/><text x="360" y="282" font-size="11" fill="#64748b" font-weight="700">to GND</text>';
  if(o.button){
    const down=!!o.pressed;
    s+='<path d="M'+(110.5+7*19.5)+' 74 V100 H365" stroke="'+(o.floating?'#a855f7':'#475569')+'" stroke-width="4" '+(o.floating?'stroke-dasharray="3 7" ':'')+'fill="none"/>';
    s+='<rect id="btnhit" x="365" y="86" width="64" height="48" rx="8" fill="'+(down?'#99f6e4':'#f1f5f9')+'" stroke="#0f172a" stroke-width="3" style="cursor:pointer" tabindex="0" role="button" aria-label="Push button. Press and hold."/>';
    s+='<circle cx="397" cy="110" r="'+(down?10:14)+'" fill="'+(down?'#14b8a6':'#94a3b8')+'" stroke="#0f172a" stroke-width="2.5" pointer-events="none"/>';
    s+='<text x="397" y="150" text-anchor="middle" font-size="11" fill="#64748b" font-weight="700">BUTTON (pin 7)</text>';
    s+='<path d="M429 110 H520 V262 H470" stroke="#0f172a" stroke-width="4" fill="none"/>';
  }
  return s+'</svg>';
}
