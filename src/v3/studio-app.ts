(function(){
'use strict';
/* ---- Types (TypeScript only: none of this is in the built file) ---- */
/** A page element as this file uses it: found by $ and known to be there. */
type El = HTMLElement & { textContent: string; value: string; checked: boolean; disabled: boolean; open: boolean; options: HTMLOptionsCollection; setAttribute(name: string, value: string | number | boolean): void };
/** An SVG element made by mk. */
type SvgEl = SVGGeometryElement & { setAttribute(name: string, value: string | number): void; _x: number; _y: number };
/** The function machine drawing: its parts, and what redraws its output panel. */
type Machine = Record<'gIn' | 'gMac' | 'gOut' | 'inLab' | 'chips' | 'portR' | 'portB' | 'name' | 'kind' | 'kindT' | 'idle' | 'gear' | 'idleT' | 'prev' | 'inner' | 'lamp' | 'outLab' | 'out', SvgEl> & { outRender: (() => void) | null; prevFn: (() => void) | null; outLive: (() => void) | null; cur: string };
type Draw = (k: number) => void;
type Attrs = Record<string, string | number>;
type Ldr = { V: number; read: number; l: number };
/** What an asker sampled before its scene ran: volts (digitalRead), the light sensor (analogRead), or the text to print (null: Serial not started, undefined: variable not set). */
type Sample = number | Ldr | string | null | undefined;
type Scene = (v: string[], id: number, sample?: Sample) => Promise<Draw | void>;
/** One block of the student's program. then and else are there when t is 'if'. */
interface Block { id: string; t: string; a: Record<string, string>; then: Block[]; else: Block[] }
interface Prog { setup: Block[]; loop: Block[] }
interface Run { id: number; loops: number; debt: number; setupDone?: boolean }
/** One line of the run log (window.FMStudio.state().events). */
interface LogEvent { t: string; pin?: number; val?: string | number; text?: string; bad?: boolean; res?: boolean; loop: number; ms: number; pressed: number; light: number; out: Record<string, string>; vars: Record<string, number | null> }
/** A block in a mission's starter program: no id yet. */
interface StartBlock { t: string; a: Record<string, string>; then: StartBlock[]; else: StartBlock[] }
interface SavedProject { prog: Prog; board?: string; ts?: number }
type Timed = { _t?: ReturnType<typeof setTimeout> };
/** The running action: every animation belongs to one. */
interface Act { id: number; kind: string; paused?: boolean; stepping?: boolean }
interface BoardSpec { name: string; vcc: number; chip: string; core: string; mhz: number; flash: string; sram: string; eeprom: string; dig: string; pwm: number[]; ain: string; adc: string; dac: string | null; timers: string[]; comms: string[]; irq: string | null; current: string | null; extras: string[] }
interface FnSpec { kind: string; ico: string; kid: string; ret?: string; args: [string, string[]][]; desc: () => string }
/** The pins as the teaching run keeps them. Keys are pin numbers. */
interface Board { mode: Record<string, string>; out: Record<string, string>; duty: Record<string, number | null>; serial: number | null; vars: Record<string, number | null> }
interface Led { wire: SvgEl; glow: SvgEl; led: SvgEl; on: string; off: string; mb: SvgEl; mt: SvgEl; vt: SvgEl }
type World = { leds: Record<string, Led> } & Record<'sub' | 'vcc' | 'w2' | 'plus' | 'btn' | 'lever' | 'm2' | 'm2t' | 'v2' | 'wa' | 'va' | 'sun' | 'ring' | 'clk' | 'hand', SvgEl>;
/* ============================================================
   1. Helpers
   ============================================================ */
const $: (s: string) => El=s=>document.querySelector(s) as El, $$: (s: string) => El[]=s=>Array.from(document.querySelectorAll(s)) as El[];
const NS='http://www.w3.org/2000/svg', MONO='Consolas, monospace';
const mk=(t: string,a: Attrs,p?: Node | null)=>{const e=document.createElementNS(NS,t) as SvgEl;for(const k in a)e.setAttribute(k,a[k] as string);if(p)p.appendChild(e);return e};
const txt=(p: Node,x: number,y: number,s: string | number,o?: Attrs)=>{const t=mk('text',Object.assign({x,y,'font-size':14,'font-family':'Arial',fill:'#0E2433'},o||{}),p);t.textContent=s as string;return t};
const esc: (s: unknown) => string=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const RM=!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const STOP={stop:true};
const SPEED: Record<string, number>={slow:1.7,normal:1,fast:0.45,turbo:0};
let speed='normal';
/* the action token: every animation belongs to one action; Stop or a new action makes old ones end at once */
let ACT: Act | null=null, actSeq=0;
const alive: (id?: number) => boolean=id=>!!ACT&&ACT!.id===id;
function check(id: number){ if(!alive(id)) throw STOP; }
function sleep(ms: number,id?: number){ return new Promise<void>((res,rej)=>{ const t0=performance.now(); const tick=()=>{ if(id&&!alive(id)) return rej(STOP); if(id&&ACT!.paused&&!ACT!.stepping){ return setTimeout(tick,40);} if(performance.now()-t0>=ms) return res(); setTimeout(tick,Math.min(40,ms)); }; tick(); }); }
/* waits for real time, but stops the clock while paused (used for delay()) */
function waitReal(ms: number,id: number,onTick?: (share: number) => void){ return new Promise<number>((res,rej)=>{ let done=0, last=performance.now(); const tick=()=>{ if(!alive(id)) return rej(STOP); const now=performance.now(); if(!ACT!.paused||ACT!.stepping) done+=now-last; last=now; if(onTick) onTick(Math.min(1,done/ms)); if(done>=ms) return res(done); setTimeout(tick,30); }; tick(); }); }
const ease: (t: number) => number=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
function tween(ms: number,fn: (p: number) => void,id?: number){ const k=SPEED[speed]; const dur=RM?Math.min(ms,80):ms*(k||0.2); return new Promise<void>((res,rej)=>{ if(dur<=0){fn(1);return res();} const t0=performance.now(); const f: FrameRequestCallback=now=>{ if(id&&!alive(id)){return rej(STOP);} const p=Math.min(1,(now-t0)/dur); fn(ease(p)); if(p<1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); }); }
let booting=true; /* never write while starting up: a slow storage read must not overwrite saved work with defaults */
function store(k: string,v: unknown){ if(booting) return; try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} }
function load<T>(k: string,d: T): T{ try{ const v=JSON.parse(localStorage.getItem(k) as string); return v==null?d:v; }catch(e){ return d; } }
function toast(msg: string){ const t=$('#toast'); t.textContent=msg; t.hidden=false; clearTimeout((toast as Timed)._t); (toast as Timed)._t=setTimeout(()=>t.hidden=true,2600); }
function party(){ if(RM) return; const p=$('#party'); p.innerHTML=''; const cols=['#D98A3A','#2FB3A3','#E5484D','#F5C451','#6C8CD5']; for(let i=0;i<40;i++){ const s=document.createElement('i'); s.style.left=Math.random()*100+'%'; s.style.background=cols[i%5]; s.style.animationDelay=(Math.random()*0.4)+'s'; p.appendChild(s);} setTimeout(()=>p.innerHTML='',2400); }
function confirmBox(msg: string){ return new Promise<boolean>(res=>{ const m=$('#modal'); $('#modalMsg').textContent=msg; m.hidden=false; window.FMModal?.open(m); const prev=document.activeElement as HTMLElement | null; $('#modalYes').focus();
  const done: (v: boolean) => void=v=>{ m.hidden=true; window.FMModal?.close(m); $('#modalYes').onclick=$('#modalNo').onclick=null; document.removeEventListener('keydown',kd); try{prev&&prev.focus();}catch(e){} res(v); };
  const kd: (e: KeyboardEvent) => void=e=>{ if(e.key==='Escape') done(false); };
  $('#modalYes').onclick=()=>done(true); $('#modalNo').onclick=()=>done(false); document.addEventListener('keydown',kd); }); }

/* ============================================================
   2. Levels and words
   ============================================================ */
let level: string=load('fms-level','builder'); if(!['explorer','builder','coder'].includes(level)) level='builder';
const L=<T,>(e: T,b: T,c?: T)=>level==='explorer'?e:level==='builder'?b:(c===undefined?b:c);
/* Any Arduino: the functions, pins 2, 9, 10, 11 and A0, and analogRead's default 0 to 1023 range are the same on all of these.
   Only the operating voltage differs (Arduino Language Reference, analogRead and analogReadResolution). */
/* What is inside each board. Checked against the Arduino store tech specs and the chip makers' datasheets
   (Microchip ATmega328P, ATmega2560, ATmega32U4, ATmega4809, SAM D21; Renesas RA4M1; Nordic nRF52840). */
const BOARDS: Record<string, BoardSpec>={
 uno:{name:'Uno R3',vcc:5,chip:'ATmega328P',core:'8-bit AVR',mhz:16,flash:'32 KB (0.5 KB used by the bootloader)',sram:'2 KB',eeprom:'1 KB',dig:'14',pwm:[3,5,6,9,10,11],ain:'6 (A0 to A5)',adc:'10-bit',dac:null,
  timers:['Timer0 · 8-bit','Timer1 · 16-bit','Timer2 · 8-bit','Watchdog timer'],comms:['UART (Serial) × 1 · pins 0 and 1','I2C × 1 · A4 (SDA), A5 (SCL)','SPI × 1 · pins 10 to 13','USB through a second chip (ATmega16U2)'],irq:'pins 2 and 3',current:'20 mA recommended, 40 mA absolute maximum',extras:['ICSP programming header','Reset button']},
 nano:{name:'Nano',vcc:5,chip:'ATmega328',core:'8-bit AVR',mhz:16,flash:'32 KB (2 KB used by the bootloader)',sram:'2 KB',eeprom:'1 KB',dig:'14',pwm:[3,5,6,9,10,11],ain:'8 (A0 to A7)',adc:'10-bit',dac:null,
  timers:['Timer0 · 8-bit','Timer1 · 16-bit','Timer2 · 8-bit','Watchdog timer'],comms:['UART (Serial) × 1','I2C × 1','SPI × 1','USB through an FTDI FT232RL chip'],irq:'pins 2 and 3',current:null,extras:['Fits straight into a breadboard','Same chip family as the Uno']},
 every:{name:'Nano Every',vcc:5,chip:'ATmega4809',core:'8-bit AVR (megaAVR 0-series)',mhz:20,flash:'48 KB',sram:'6 KB',eeprom:'256 bytes',dig:'14',pwm:[3,5,6,9,10],ain:'8 (A0 to A7)',adc:'10-bit',dac:null,
  timers:['TCA0 · 16-bit with 3 compare channels','TCB0 to TCB3 · four 16-bit timers','RTC · 16-bit real-time counter','Watchdog timer'],comms:['UART × 1 on the pins (the chip has 4)','I2C × 1','SPI × 1','USB through a second chip (ATSAMD11)'],irq:'every digital pin',current:null,extras:['Nano size: fits straight into a breadboard','Every digital pin can trigger an interrupt']},
 mega:{name:'Mega 2560',vcc:5,chip:'ATmega2560',core:'8-bit AVR',mhz:16,flash:'256 KB (8 KB used by the bootloader)',sram:'8 KB',eeprom:'4 KB',dig:'54',pwm:[2,3,4,5,6,7,8,9,10,11,12,13,44,45,46],ain:'16 (A0 to A15)',adc:'10-bit',dac:null,
  timers:['Timer0, Timer2 · 8-bit','Timer1, Timer3, Timer4, Timer5 · 16-bit','Watchdog timer'],comms:['UART (Serial) × 4','I2C × 1','SPI × 1','USB through a second chip (ATmega16U2)'],irq:'pins 2, 3, 18, 19, 20, 21',current:null,extras:['Lots of pins for big projects']},
 leo:{name:'Leonardo / Micro',vcc:5,chip:'ATmega32U4',core:'8-bit AVR',mhz:16,flash:'32 KB (4 KB used by the bootloader)',sram:'2.5 KB',eeprom:'1 KB',dig:'20',pwm:[3,5,6,9,10,11,13],ain:'12 (A0 to A11)',adc:'10-bit',dac:null,
  timers:['Timer0 · 8-bit','Timer1, Timer3 · 16-bit','Timer4 · 10-bit high-speed timer','Watchdog timer'],comms:['UART × 1 (Serial1 on pins 0 and 1)','I2C × 1','SPI × 1','Native USB: can act as a keyboard or mouse'],irq:'pins 0, 1, 2, 3, 7',current:'40 mA per pin',extras:['USB is built into the main chip']},
 r4m:{name:'Uno R4 Minima',vcc:5,chip:'Renesas RA4M1',core:'32-bit Arm Cortex-M4',mhz:48,flash:'256 KB',sram:'32 KB',eeprom:'8 KB',dig:'14',pwm:[3,5,6,9,10,11],ain:'6 (A0 to A5)',adc:'up to 14-bit (analogRead still gives 0 to 1023 unless you change it)',dac:'12-bit DAC on A0',
  timers:['GPT · 2 × 32-bit PWM timers','GPT · 6 × 16-bit PWM timers','AGT · 2 low-power timers','Real-time clock (RTC)','Watchdog timer'],comms:['UART','I2C','SPI','CAN bus (needs an add-on transceiver)','Native USB-C: can act as a keyboard or mouse'],irq:null,current:null,extras:['Operational amplifier (op-amp)','Capacitive touch sensing','Same layout as the Uno R3']},
 r4w:{name:'Uno R4 WiFi',vcc:5,chip:'Renesas RA4M1',core:'32-bit Arm Cortex-M4',mhz:48,flash:'256 KB',sram:'32 KB',eeprom:'8 KB',dig:'14',pwm:[3,5,6,9,10,11],ain:'6 (A0 to A5)',adc:'up to 14-bit (analogRead still gives 0 to 1023 unless you change it)',dac:'12-bit DAC on A0',
  timers:['GPT · 2 × 32-bit PWM timers','GPT · 6 × 16-bit PWM timers','AGT · 2 low-power timers','Real-time clock (RTC)','Watchdog timer'],comms:['UART','I2C (plus a Qwiic plug)','SPI','CAN bus (needs an add-on transceiver)','Wi-Fi and Bluetooth (ESP32-S3 chip)','Native USB-C: keyboard or mouse'],irq:null,current:null,extras:['12 × 8 red LED matrix','Operational amplifier (op-amp)','Same layout as the Uno R3']},
 n33iot:{name:'Nano 33 IoT',vcc:3.3,chip:'SAMD21',core:'32-bit Arm Cortex-M0+',mhz:48,flash:'256 KB',sram:'32 KB',eeprom:'none',dig:'14',pwm:[2,3,5,6,9,10,11,12,16,17,19],ain:'8',adc:'12-bit (analogRead gives 0 to 1023 by default)',dac:'10-bit DAC on 1 pin',
  timers:['TCC · 3 × 24-bit control timers','TC · up to 5 × 16-bit timers','RTC · 32-bit real-time clock','Watchdog timer'],comms:['UART × 1','I2C · A4 (SDA), A5 (SCL)','SPI · pins 11 to 13','Wi-Fi and Bluetooth LE (u-blox NINA-W102)','Native USB'],irq:'all digital pins',current:'7 mA per pin',extras:['6-axis motion sensor (LSM6DS3)','Security chip (ATECC608A)']},
 n33ble:{name:'Nano 33 BLE',vcc:3.3,chip:'nRF52840',core:'32-bit Arm Cortex-M4F',mhz:64,flash:'1 MB',sram:'256 KB',eeprom:'none',dig:'14',pwm:[2,3,4,5,6,7,8,9,10,11,12,13],ain:'8',adc:'12-bit (analogRead gives 0 to 1023 by default)',dac:null,
  timers:['5 × 32-bit timers','3 × real-time counters (RTC)','4 PWM units with 4 channels each','Watchdog timer'],comms:['UART × 1','I2C × 1','SPI × 1','Bluetooth 5 Low Energy','Native USB'],irq:'all digital pins',current:'15 mA per pin',extras:['9-axis motion sensor (accelerometer, gyroscope, magnetometer)']},
 zero:{name:'Zero (SAMD21)',vcc:3.3,chip:'SAMD21G18',core:'32-bit Arm Cortex-M0+',mhz:48,flash:'256 KB',sram:'32 KB',eeprom:'none (up to 16 KB can be imitated in flash)',dig:'20',pwm:[3,4,5,6,8,9,10,11,12,13],ain:'6',adc:'12-bit (analogRead gives 0 to 1023 by default)',dac:'10-bit DAC on 1 pin',
  timers:['TCC · 3 × 24-bit control timers','TC · up to 5 × 16-bit timers','RTC · 32-bit real-time clock','Watchdog timer'],comms:['UART × 2','I2C','SPI','Native USB'],irq:'all pins except pin 4',current:'7 mA per pin',extras:['Built-in debugger (EDBG)','The MKR boards use the same SAMD21 chip']}};
const OLDKEY: Record<string, string>={r4:'r4m',n33:'n33iot',mkr:'zero'};
let board: string=load('fms-board','uno'); if(OLDKEY[board]) board=OLDKEY[board]; if(!BOARDS[board]) board='uno';
const BD=()=>BOARDS[board];
const VCC=()=>BD().vcc, VS=()=>(VCC()===5?'5 V':'3.3 V'), MA=()=>Math.round((VCC()-2)/220*1000);
/* the functions (machines) */
const FN: Record<string, FnSpec>={
 pinMode:{kind:'doer',ico:'📌',kid:'Pin setter',args:[['pin',['9','10','11','2']],['mode',['OUTPUT','INPUT']]],
  desc:()=>L('Tells a pin its job: give out power to a light (OUTPUT) or listen to a button (INPUT).','Makes a pin an OUTPUT (to drive something) or an INPUT (to read something). Gives nothing back.','Sets the pin’s data direction: OUTPUT drives the pin to 5 V or 0 V, INPUT makes it high impedance so it can be read. Returns void.')},
 digitalWrite:{kind:'doer',ico:'💡',kid:'Light switch',args:[['pin',['9','10','11']],['value',['HIGH','LOW']]],
  desc:()=>L('Turns a light ON (HIGH) or OFF (LOW).','Sets an output pin to '+VS()+' (HIGH) or 0 V (LOW). Gives nothing back.','Drives an OUTPUT pin to the board voltage, '+VS()+' (HIGH), or 0 V (LOW). On an INPUT pin, HIGH only turns on the weak internal pull-up. Returns void.')},
 analogWrite:{kind:'doer',ico:'🌗',kid:'Dimmer',args:[['pin',['9','10','11']],['value',['0','64','128','191','255']]],
  desc:()=>L('Makes a light dim or bright. 0 is off, 255 is full on.','Sets the brightness of an LED on a PWM pin (~) with a number from 0 to 255. Gives nothing back.','Starts PWM on the pin: a square wave whose duty cycle is value ÷ 255 (about 490 Hz on pin 9 and 10 of an Uno, 980 Hz on some pins). Average voltage = '+VS()+' × value ÷ 255. Sets the pin to OUTPUT itself. Returns void.')},
 delay:{kind:'doer',ico:'⏳',kid:'Waiting timer',args:[['ms',['100','250','500','1000','2000','3000','5000']]],
  desc:()=>L('Waits. 1000 means 1 second.','Makes the board wait. Nothing else happens while it waits. Gives nothing back.','Blocks for the given milliseconds. Nothing else in loop() runs, so inputs are not read while it waits. Returns void.')},
 'Serial.begin':{kind:'doer',ico:'🔌',kid:'Start chatting',args:[['speed',['9600','115200']]],
  desc:()=>L('Starts talking to the computer. Both sides must use the same speed.','Starts talking to the computer at a speed (baud rate). The Serial Monitor must match. Gives nothing back.','Opens the UART at the given baud rate (bits per second). The Serial Monitor must use the same rate. Returns void.')},
 'Serial.println':{kind:'doer',ico:'✉️',kid:'Message sender',args:[['value',['"Hello"','"Kia ora"','pressed','light']]],
  desc:()=>L('Sends a message to the computer screen.','Sends a value to the Serial Monitor, then starts a new line. Gives nothing back to your program.','Sends the value as ASCII characters, then carriage return and new line. Returns the number of bytes written, which we ignore here.')},
 digitalRead:{kind:'asker',ico:'👆',kid:'Button checker',ret:'pressed',args:[['pin',['2']]],
  desc:()=>L('Checks the button. Pressed gives 1, not pressed gives 0.','Checks a pin and gives back HIGH (1) or LOW (0). You give the answer a name.','Samples the pin voltage: above about 0.6 × the board voltage reads HIGH, below about 0.3 × reads LOW ('+(0.6*VCC()).toFixed(1)+' V and '+(0.3*VCC()).toFixed(1)+' V on this '+VS()+' board). Returns HIGH or LOW.')},
 analogRead:{kind:'asker',ico:'☀️',kid:'Light meter',ret:'light',args:[['pin',['A0']]],
  desc:()=>L('Measures the light. Bright gives a big number, dark gives a small number.','Measures the voltage on an analogue pin and gives back a number from 0 to 1023.','ADC at the default 10 bits on every Arduino: reading = V ÷ '+VS()+' × 1023 (steps of about '+(VCC()/1024*1000).toFixed(1)+' mV). Returns 0 to 1023.')}};
const BLOCK: Record<string, string>={ /* block type -> function name */
 pinMode:'pinMode',write:'digitalWrite',awrite:'analogWrite',delay:'delay',begin:'Serial.begin',println:'Serial.println',dread:'digitalRead',aread:'analogRead',if:'if'};
const KCOL: Record<string, string>={doer:'#B3363B',asker:'#1C7D72',decide:'#A65E17'};
const PINNAME: Record<string, string>={9:'red light',10:'yellow light',11:'green light',2:'button'};
const PINICO: Record<string, string>={9:'🔴',10:'🟡',11:'🟢',2:'👆'};

/* ============================================================
   3. Board model and drawing
   ============================================================ */
const B={} as Board;
/* ---------- the 3D lab (three.js). If 3D is not available, the circuit diagram is used instead. ---------- */
let LAB: Lab3D | null=null, labView='3d';
/* how bright each LED is, 0 to 1: digitalWrite gives full or off, analogWrite (PWM) gives a share, an INPUT pin with HIGH only glows faintly */
function ledLevel(p: number | string){ const hi=B.out[p]==='HIGH', o=B.mode[p]==='OUTPUT'; if(!hi) return 0; if(!o) return 0.12; const d=B.duty&&B.duty[p]; return d==null?1:Math.max(0.06,d/255); }
function labState(){ const s=ldr(); return {duty:Object.assign({},B.duty||{}),boardName:BD().name,chip:BD().chip,pwm:BD().pwm,vcc:VCC(),vs:VS(),mode:B.mode,out:B.out,held,light:s.l,ldrV:s.V,ldrRead:s.read,serial:B.serial,monitorBaud:$('#mbaud').value,serialLines:$('#serial').textContent.split('\n').filter(Boolean)}; }
function labUpdate(){ if(!LAB||!B.mode) return; try{ LAB.update(labState()); }catch(e){ console.error(e); } }
function labPing(k: number | string){ if(LAB&&labView==='3d') try{ LAB.ping(String(k)); }catch(e){} }
function powerOn(){ Object.assign(B,{mode:{9:'INPUT',10:'INPUT',11:'INPUT',2:'INPUT'},out:{9:'LOW',10:'LOW',11:'LOW'},duty:{9:null,10:null,11:null},serial:null,vars:{pressed:null,light:null}}); setVar('pressed',null); setVar('light',null); drawBoard(); }
let held=false;
const W=$('#world'), w={leds:{}} as World;
(function drawStatic(){
 mk('rect',{x:10,y:14,width:120,height:272,rx:12,fill:'#16374A'},W); txt(W,22,40,'Arduino',{fill:'#fff','font-weight':700,'font-size':16}); w.sub=txt(W,22,58,'',{fill:'#8EA4B0','font-size':11}); w.vcc=txt(W,22,76,'',{fill:'#F0B27A','font-size':11,'font-weight':700});
 const pin=(y: number,l: string)=>{txt(W,124,y+5,l,{fill:'#F0B27A','text-anchor':'end','font-weight':700});mk('circle',{cx:132,cy:y,r:4,fill:'#F0B27A'},W);};
 const gnd=(x: number,y: number)=>mk('path',{d:`M${x} ${y} V${y+4} M${x-12} ${y+4} H${x+12} M${x-8} ${y+10} H${x+8} M${x-4} ${y+16} H${x+4}`,stroke:'#2F6FB3','stroke-width':2.5,fill:'none'},W);
 const res=(x: number,y: number,l: string)=>{mk('rect',{x:x-2,y:y-9,width:56,height:18,fill:'#fff'},W);mk('polyline',{points:`${x},${y} ${x+5},${y-8} ${x+15},${y+8} ${x+25},${y-8} ${x+35},${y+8} ${x+45},${y-8} ${x+52},${y}`,stroke:'#0E2433','stroke-width':2.2,fill:'none'},W);txt(W,x+26,y-13,l,{'text-anchor':'middle','font-size':11,fill:'#4A6070'});};
 ([[9,46,'#FF4A4F','#6B2427','red'],[10,96,'#FFB020','#6B5420','yellow'],[11,146,'#3DDC84','#1E5A3A','green']] as [number, number, string, string, string][]).forEach(([p,y,on,off,nm])=>{
  pin(y,String(p)); const wire=mk('path',{d:`M132 ${y} H460 V${y+10}`,stroke:'#5B7280','stroke-width':3,fill:'none'},W);
  const glow=mk('circle',{cx:282,cy:y,r:24,fill:on,opacity:0},W);
  const led=mk('path',{d:`M270 ${y-11} L292 ${y} L270 ${y+11} Z`,fill:off,stroke:'#0E2433','stroke-width':2},W); mk('path',{d:`M292 ${y-11} V${y+11}`,stroke:'#0E2433','stroke-width':2.5},W);
  res(350,y,'220 Ω'); gnd(460,y+10); txt(W,304,y+22,nm,{'font-size':11,fill:'#4A6070'});
  const mb=mk('rect',{x:142,y:y+8,width:62,height:16,rx:5,fill:'#E6EEEE'},W); const mt=txt(W,173,y+20,'INPUT',{'text-anchor':'middle','font-size':10,'font-weight':700,fill:'#4A6070'});
  const vt=txt(W,214,y-6,'0 V',{'font-size':11,'font-weight':700,fill:'#4A6070'});
  w.leds[p]={wire,glow,led,on,off,mb,mt,vt}; });
 /* button on pin 2 */
 pin(222,'2'); w.w2=mk('path',{d:'M132 222 H300',stroke:'#5B7280','stroke-width':3,fill:'none'},W);
 mk('path',{d:'M300 222 V192',stroke:'#5B7280','stroke-width':3,fill:'none'},W); w.plus=txt(W,286,192,'+5V',{'text-anchor':'end','font-size':11,'font-weight':700,fill:'#E5484D'});
 w.btn=mk('g',{style:'cursor:pointer'},W); mk('rect',{x:288,y:190,width:40,height:32,fill:'transparent'},w.btn);
 w.lever=mk('line',{x1:300,y1:218,x2:318,y2:196,stroke:'#D98A3A','stroke-width':4,'stroke-linecap':'round'},w.btn);
 mk('circle',{cx:300,cy:194,r:3,fill:'#0E2433'},W); mk('circle',{cx:300,cy:218,r:3,fill:'#0E2433'},W); txt(W,324,212,'button',{'font-size':11,fill:'#4A6070'});
 mk('path',{d:'M300 222 H350',stroke:'#5B7280','stroke-width':3,fill:'none'},W); res(350,222,'10 kΩ'); mk('path',{d:'M402 222 H460 V230',stroke:'#5B7280','stroke-width':3,fill:'none'},W); gnd(460,230);
 w.m2=mk('rect',{x:142,y:230,width:62,height:16,rx:5,fill:'#E6EEEE'},W); w.m2t=txt(W,173,242,'INPUT',{'text-anchor':'middle','font-size':10,'font-weight':700,fill:'#4A6070'});
 w.v2=txt(W,214,216,'0 V',{'font-size':11,'font-weight':700,fill:'#4A6070'});
 /* light sensor on A0 */
 pin(272,'A0'); w.wa=mk('path',{d:'M132 272 H300',stroke:'#5B7280','stroke-width':3,fill:'none'},W);
 mk('rect',{x:300,y:262,width:40,height:20,rx:5,fill:'#fff',stroke:'#0E2433','stroke-width':2},W); mk('polyline',{points:'304,272 309,266 314,278 319,266 324,278 329,266 336,272',stroke:'#C0392B','stroke-width':2,fill:'none'},W);
 txt(W,348,276,'light sensor',{'font-size':11,fill:'#4A6070'}); w.va=txt(W,214,266,'',{'font-size':11,'font-weight':700,fill:'#4A6070'});
 w.sun=txt(W,430,278,'☀️',{'font-size':18});
 w.ring=mk('circle',{r:14,fill:'none',stroke:'#D98A3A','stroke-width':4,opacity:0},W);
 w.clk=mk('g',{opacity:0},W); mk('circle',{cx:520,cy:40,r:18,fill:'#fff',stroke:'#A65E17','stroke-width':3},w.clk); w.hand=mk('line',{x1:520,y1:40,x2:520,y2:27,stroke:'#A65E17','stroke-width':3,'stroke-linecap':'round'},w.clk);
})();
function ldr(){ const l=Math.max(0,Math.min(100,+$('#light').value))/100, lux=Math.pow(10,-1+4*l), R=Math.min(1e6,10000*Math.pow(lux/10,-0.7)), V=VCC()*10000/(R+10000); return {V,read:Math.max(0,Math.min(1023,Math.round(V/VCC()*1023))),l}; }
function pinVolts(){ return B.mode[2]==='OUTPUT'?0:(held?VCC():0); }
function drawBoard(){
 for(const p of [9,10,11]){ const e=w.leds[p], hi=B.out[p]==='HIGH', o=B.mode[p]==='OUTPUT', bright=hi&&o, dim=hi&&!o, lv=ledLevel(p), pw=bright&&B.duty&&B.duty[p]!=null;
  e.led.setAttribute('fill',bright?(pw?mixc(e.off,e.on,0.3+0.7*lv):e.on):dim?mixc(e.off,e.on,0.35):e.off); e.glow.setAttribute('opacity',bright?0.5*lv:dim?0.12:0);
  e.wire.setAttribute('stroke',bright?'#D98A3A':'#5B7280'); e.vt.textContent=pw?(VCC()*B.duty[p]!/255).toFixed(1)+' V avg':bright?VS():dim?L('a tiny bit','weak','pull-up only'):'0 V';
  e.mb.setAttribute('fill',o?'#FBEBDD':'#E3F4F1'); e.mt.textContent=B.mode[p]; e.mt.setAttribute('fill',o?'#A65E17':'#1C7D72'); }
 const o2=B.mode[2]==='OUTPUT'; w.m2.setAttribute('fill',o2?'#FBEBDD':'#E3F4F1'); w.m2t.textContent=B.mode[2]; w.m2t.setAttribute('fill',o2?'#A65E17':'#1C7D72');
 w.lever.setAttribute('x2',held?300:318); w.lever.setAttribute('y2',held?194:196); w.v2.textContent=held?VS():'0 V'; w.sub.textContent=BD().name; w.vcc.textContent=VS()+' board'; w.plus.textContent='+'+VS().replace(' ',''); w.w2.setAttribute('stroke',held?'#D98A3A':'#5B7280');
 const s=ldr(); w.va.textContent=s.V.toFixed(2)+' V'; w.sun.textContent=s.l>0.6?'☀️':s.l>0.3?'⛅':'🌙'; w.wa.setAttribute('stroke',mixc('#5B7280','#D98A3A',s.V/VCC()));
 /* one board, every view: the 3D lab and the machine follow the same state */
 if(typeof labUpdate==='function') labUpdate(); if(typeof liveMachine==='function') liveMachine(); }
function mixc(a: string,b: string,t: number){ const p: (c: string) => number[]=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)); const A=p(a),Bc=p(b); return '#'+A.map((v,i)=>Math.round(v+(Bc[i]-v)*t).toString(16).padStart(2,'0')).join(''); }
function ping(x: number,y: number,id?: number){ w.ring.setAttribute('cx',x); w.ring.setAttribute('cy',y); return tween(500,k=>{w.ring.setAttribute('r',10+18*k);w.ring.setAttribute('opacity',1-k);},id); }
function setVar(n: string,v: number | null){ const el=$('#v_'+n); B.vars[n]=v; el.textContent=v===null?'?':String(v); if(v!==null){ el.classList.add('flash'); setTimeout(()=>el.classList.remove('flash'),450);} }
function serialPrint(t: string){ const s=$('#serial'); const lines=s.textContent?s.textContent.split('\n'):[]; lines.push(t); s.textContent=lines.slice(-60).join('\n'); s.scrollTop=s.scrollHeight; labUpdate(); }

/* ============================================================
   4. The machine drawing and scenes
   ============================================================ */
const M=$('#mc'), m={} as Machine;
(function(){
 /* three parts: inputs, machine, output. On a phone the output part moves under the machine (see layoutMachine). */
 const GI=m.gIn=mk('g',{},M), GM=m.gMac=mk('g',{},M), GO=m.gOut=mk('g',{},M);
 mk('rect',{x:10,y:30,width:170,height:230,rx:14,fill:'#F1F5F4'},GI); m.inLab=txt(GI,95,22,'INPUTS',{'text-anchor':'middle','font-size':12,'font-weight':700,fill:'#4A6070'});
 m.chips=mk('g',{},GI);
 mk('rect',{x:216,y:34,width:268,height:228,rx:20,fill:'#0E2433'},GM);
 mk('rect',{x:202,y:128,width:22,height:34,rx:5,fill:'#16374A'},GM); m.portR=mk('rect',{x:476,y:128,width:22,height:34,rx:5,fill:'#16374A'},GM);
 m.portB=mk('g',{opacity:0},GM); mk('rect',{x:333,y:254,width:34,height:22,rx:5,fill:'#16374A'},m.portB); mk('path',{d:'M350 278 V300 M342 292 L350 300 L358 292',stroke:'#D98A3A','stroke-width':3,fill:'none','stroke-linecap':'round'},m.portB);
 m.name=txt(GM,350,62,'',{'text-anchor':'middle','font-size':20,'font-family':MONO,'font-weight':700,fill:'#fff'});
 m.kind=mk('rect',{x:282,y:72,width:136,height:20,rx:6,fill:'#B3363B'},GM); m.kindT=txt(GM,350,86,'',{'text-anchor':'middle','font-size':12,'font-weight':700,fill:'#fff'});
 mk('rect',{x:230,y:100,width:240,height:152,rx:10,fill:'#0B1C27'},GM);
 m.idle=mk('g',{},GM); m.gear=txt(m.idle,350,170,'⚙️',{'text-anchor':'middle','font-size':40}); m.idleT=txt(m.idle,350,214,'',{'text-anchor':'middle','font-size':12,fill:'#8EA4B0'});
 m.prev=mk('g',{},GM);
 m.inner=mk('g',{},GM);
 m.lamp=mk('circle',{cx:462,cy:50,r:7,fill:'#4A3A14'},GM);
 mk('rect',{x:530,y:30,width:180,height:230,rx:14,fill:'#F1F5F4'},GO); m.outLab=txt(GO,620,22,'',{'text-anchor':'middle','font-size':12,'font-weight':700,fill:'#4A6070'});
 m.out=mk('g',{},GO);
})();
/* wide: inputs | machine | output in one row. Narrow (phones): inputs | machine, then the output panel under the machine, so text stays readable. */
let NARROW=false; const mqN=window.matchMedia?window.matchMedia('(max-width:640px)'):null;
function layoutMachine(){ NARROW=!!(mqN&&mqN.matches);
 if(NARROW){ M.setAttribute('viewBox','0 0 500 560'); m.gOut.setAttribute('transform','translate(-270 300)'); m.portR.setAttribute('opacity',0); m.portB.setAttribute('opacity',1); }
 else { M.setAttribute('viewBox','0 0 720 280'); m.gOut.removeAttribute('transform'); m.portR.setAttribute('opacity',1); m.portB.setAttribute('opacity',0); } }
layoutMachine(); if(mqN){ if(mqN.addEventListener) mqN.addEventListener('change',layoutMachine); else if(mqN.addListener) mqN.addListener(layoutMachine); }
function chip(p: Node,x: number,y: number,label: string | number,col?: string){ const g=mk('g',{transform:`translate(${x} ${y})`},p); const wd=Math.min(160,Math.max(56,String(label).length*9+22)); mk('rect',{x:-wd/2,y:-15,width:wd,height:30,rx:15,fill:col||'#D98A3A'},g); txt(g,0,5,label,{'text-anchor':'middle','font-size':14,'font-family':MONO,'font-weight':700,fill:'#fff'}); g._x=x; g._y=y; return g; }
const move=(g: SvgEl,x: number,y: number,ms: number,id?: number)=>{ const x0=g._x,y0=g._y; return tween(ms,k=>g.setAttribute('transform',`translate(${x0+(x-x0)*k} ${y0+(y-y0)*k})`),id).then(()=>{g._x=x;g._y=y;}); };
function stage(n: number){ $$('#stages span').forEach(s=>s.classList.toggle('on',+s.dataset.s! ===n)); }
function machineFor(name: string,vals?: string[] | null){
 const isIf=name==='if', F=FN[name]||{kind:'decide',kid:'Decider',ico:'🔀'};
 m.name.textContent=isIf?'if':name; m.kind.setAttribute('fill',KCOL[F.kind]);
 m.kindT.textContent=L(F.ico+' '+F.kid, F.kind==='doer'?'DOER · ACT':F.kind==='asker'?'ASKER · READ':'DECIDE', F.kind==='doer'?'DOER · returns nothing':F.kind==='asker'?'ASKER · returns a value':'DECIDE · if / else');
 m.inLab.textContent=L('WHAT GOES IN','INPUTS (arguments)','ARGUMENTS'); m.chips.innerHTML=''; m.inner.innerHTML=''; m.out.innerHTML=''; m.prev.innerHTML=''; m.outRender=null; m.prevFn=null; m.outLive=null; m.cur=name; m.gear.setAttribute('opacity',1); m.idle.setAttribute('opacity',1); m.idleT.textContent=L('press Run to look inside','press Run to look inside','Run or Step to look inside');
 (vals||[]).forEach((v,i,a)=>chip(m.chips,95,(a.length>1?115:145)+i*60,v)); if(!vals||!vals.length) txt(m.chips,95,150,isIf?'a question':'no inputs',{'text-anchor':'middle','font-size':13,fill:'#8EA4B0'});
 m.outLab.textContent=F.kind==='asker'?L('GIVES BACK','GIVES BACK','RETURNS'):F.kind==='doer'?L('WHAT HAPPENS','DOES','SIDE EFFECT'):'GOES TO';
 $('#st3').textContent=F.kind==='asker'?'3 · The answer comes back':F.kind==='doer'?'3 · The board changes':'3 · The right path runs';
 m.out.removeAttribute('data-result');
 if(F.kind==='doer'){ const nb=L('nothing comes back','nothing comes back','returns void');
  if(B.out&&(name==='digitalWrite'||name==='analogWrite'||name==='delay')){ m.outLab.textContent=L('LIGHTS NOW','BOARD NOW','STATE NOW'); m.outRender=()=>{ m.out.innerHTML=''; [9,10,11].forEach((q,i)=>ledRow(q,72+i*48,false)); OT(620,240,nb,{'font-size':11,fill:'#8EA4B0'}); }; m.outRender(); }
  else if(B.mode&&name==='pinMode'){ m.outLab.textContent=L('PIN JOBS NOW','BOARD NOW','STATE NOW'); m.outRender=()=>{ m.out.innerHTML=''; [9,10,11,2].forEach((q,i)=>modeRow(q,60+i*40,false)); OT(620,240,nb,{'font-size':11,fill:'#8EA4B0'}); }; m.outRender(); }
  else { txt(m.out,620,140,nb,{'text-anchor':'middle','font-size':13,fill:'#8EA4B0'}); txt(m.out,620,160,L('the board changes ↓','it changes the board ↓','changes pin or port state ↓'),{'text-anchor':'middle','font-size':13,fill:'#8EA4B0'}); } }
 if(F.kind==='asker'&&B.mode){ m.prevFn=()=>askerPreview(name); m.prevFn(); }
}
/* Askers, before they run: show what the pin feels RIGHT NOW. It changes live when you press the button or move the lamp. */
function askerPreview(name: string){ m.prev.innerHTML=''; if(+m.idle.getAttribute('opacity')! !==1) return;
 m.gear.setAttribute('opacity',0); const P=(x: number,y: number,s: string | number,o?: Attrs)=>txt(m.prev,x,y,s,Object.assign({'text-anchor':'middle',fill:'#E6EDF2','font-size':12.5},o||{}));
 if(name==='digitalRead'){ const v=pinVolts(), hi=v>0.6*VCC(); m.idleT.textContent='';
  P(350,128,L('Right now the button is…','Right now pin 2 feels','Pin 2 now'),{fill:'#8EA4B0'}); P(350,166,held?L('👆 PRESSED','👆 '+VS(),VS()):L('✋ not pressed','✋ 0 V','0 V'),{'font-size':20,'font-weight':700,fill:held?'#FF8A8E':'#9DB4E8'});
  P(350,200,L('If you run it, you get ','Run it and it gives back ','would return ')+(hi?'1':'0'),{fill:'#F0B27A','font-weight':700}); P(350,234,L('Hold the button and watch!','Hold the button: this changes live','live preview: sampled when run'),{'font-size':11,fill:'#8EA4B0'}); }
 else { const s=ldr(); m.idleT.textContent='';
  P(350,128,L('Right now the light is…','Right now A0 feels','A0 now'),{fill:'#8EA4B0'}); P(350,166,L(s.l>0.6?'☀️ bright':s.l>0.3?'⛅ medium':'🌙 dark',s.V.toFixed(2)+' V',s.V.toFixed(3)+' V'),{'font-size':20,'font-weight':700,fill:'#F0B27A'});
  P(350,200,L('If you run it, you get about ','Run it and it gives back ','would return ')+s.read,{fill:'#7FD6CB','font-weight':700}); P(350,234,L('Move the lamp and watch!','Move the lamp slider: this changes live','live preview: sampled when run'),{'font-size':11,fill:'#8EA4B0'}); } }
/* called whenever the board changes (button, lamp, board type, pins): keeps the machine in step with the lab */
function liveMachine(){ if(!m||!m.out) return;
 if(m.prevFn&&+m.idle.getAttribute('opacity')! ===1) m.prevFn();
 if(m.outRender) m.outRender();
 if(m.outLive) m.outLive(); }
const I=(t: string,a: Attrs)=>mk(t,a,m.inner);
const IT=(x: number,y: number,s: string | number,o?: Attrs)=>txt(m.inner,x,y,s,Object.assign({fill:'#E6EDF2','font-size':12.5},o||{}));
const bits: (c: string) => string=c=>c.charCodeAt(0).toString(2).padStart(8,'0');
const SCENE={
 async pinMode(v: string[],id: number){ const p=v[0], out=v[1]==='OUTPUT';
  IT(350,118,L(`Give pin ${p} a job`,`Pin ${p} gets a direction`,`Pin ${p}: set the data direction`),{'text-anchor':'middle'});
  I('rect',{x:318,y:146,width:64,height:44,rx:8,fill:'#16374A',stroke:'#D98A3A','stroke-width':2}); IT(350,173,(PINICO[p]||'')+' pin '+p,{'text-anchor':'middle','font-weight':700});
  const a=I('path',{d:out?'M386 168 H448 M438 158 L448 168 L438 178':'M448 168 H386 M396 158 L386 168 L396 178',stroke:out?'#F0B27A':'#7FD6CB','stroke-width':4,fill:'none','stroke-linecap':'round',opacity:0});
  await tween(700,k=>a.setAttribute('opacity',k),id);
  IT(350,222,out?L('OUTPUT: it can power a light','OUTPUT: pushes '+VS()+' or 0 V out','OUTPUT: low impedance, drives '+VS()+' or 0 V'):L('INPUT: it listens','INPUT: only listens','INPUT: high impedance, reads the voltage'),{'text-anchor':'middle',fill:out?'#F0B27A':'#7FD6CB','font-weight':700});
  await tween(500,()=>{},id); },
 async digitalWrite(v: string[],id: number){ const p=+v[0], hi=v[1]==='HIGH', weak=hi&&B.mode[p]!=='OUTPUT';
  IT(350,118,L(`Switch the ${PINNAME[p]} ${hi?'ON':'OFF'}`,`A switch joins pin ${p} to ${VS()} or 0 V`,`Pin ${p} output stage: connect to VCC or GND`),{'text-anchor':'middle'});
  I('path',{d:'M250 144 H300',stroke:'#E5484D','stroke-width':4}); IT(250,138,L('ON',VS(),VS()+' (VCC)'),{fill:'#FF8A8E','font-weight':700});
  I('path',{d:'M250 212 H300',stroke:'#6C8CD5','stroke-width':4}); IT(250,230,L('OFF','0 V','0 V (GND)'),{fill:'#9DB4E8','font-weight':700});
  I('circle',{cx:330,cy:178,r:5,fill:'#F0B27A'}); I('path',{d:'M330 178 H440',stroke:'#F0B27A','stroke-width':4}); IT(440,170,(PINICO[p]||'')+' pin '+p,{'text-anchor':'end',fill:'#F0B27A','font-weight':700});
  const lv=I('line',{x1:330,y1:178,x2:302,y2:178,stroke:'#fff','stroke-width':5,'stroke-linecap':'round'}); const ty=hi?144:212;
  await tween(700,k=>lv.setAttribute('y2',178+(ty-178)*k),id);
  IT(385,204,weak?L('Oops! Pin not ready, very dim','INPUT pin: tiny current only','INPUT: pull-up on, about 0.1 mA'):hi?L('Light ON! 💡','pin '+p+' is now '+VS(),'pin '+p+' = '+VS()+', about '+MA()+' mA through 220 Ω'):L('Light OFF','pin '+p+' is now 0 V','pin '+p+' = 0 V, no current'),{'text-anchor':'middle',fill:weak||hi?'#FF8A8E':'#9DB4E8','font-weight':700});
  await tween(450,()=>{},id); },
 async analogWrite(v: string[],id: number){ const p=+v[0], val=+v[1], pwm=BD().pwm.includes(p), d=pwm?val/255:(val>=128?1:0);
  IT(350,112,L(`Dim the ${PINNAME[p]}`,`PWM: on for ${Math.round(d*100)} % of each tiny moment`,`PWM duty ${Math.round(d*100)} % on D${p}`),{'text-anchor':'middle'});
  const x0=246,x1=454,yH=150,yL=200,per=52; let path=`M${x0} ${yL}`; for(let x=x0;x<x1;x+=per){ const xe=x+per*d; if(d>0){ path+=` V${yH} H${Math.min(x1,xe)}`; } if(d<1){ path+=` V${yL} H${Math.min(x1,x+per)}`; } else path+=` H${Math.min(x1,x+per)}`; }
  const wv=I('path',{d:path,stroke:'#F0B27A','stroke-width':3,fill:'none','stroke-linejoin':'round','stroke-dasharray':'2000','stroke-dashoffset':'2000'});
  IT(240,yH+4,VS(),{'text-anchor':'end','font-size':11,fill:'#FF8A8E'}); IT(240,yL+4,'0 V',{'text-anchor':'end','font-size':11,fill:'#9DB4E8'});
  await tween(900,k=>wv.setAttribute('stroke-dashoffset',String(2000*(1-k))),id);
  IT(350,236,pwm?L(`${Math.round(d*100)} % on → ${d<0.4?'dim':d<0.9?'medium':'bright'}`,`average ≈ ${(VCC()*d).toFixed(1)} V`,`V̄ = ${VS()} × ${val}/255 = ${(VCC()*d).toFixed(2)} V`):L('This pin cannot dim','not a ~ pin: just ON or OFF','no PWM on this pin'),{'text-anchor':'middle',fill:pwm?'#F0B27A':'#FF8A8E','font-weight':700});
  await tween(400,()=>{},id); },
 async delay(v: string[],id: number): Promise<Draw>{ const ms=+v[0];
  IT(350,118,L('Wait… and count','A timer counts the milliseconds','Busy-wait: the CPU does nothing else'),{'text-anchor':'middle'});
  I('circle',{cx:350,cy:178,r:42,fill:'none',stroke:'#2B5A70','stroke-width':8}); const arc=I('circle',{cx:350,cy:178,r:42,fill:'none',stroke:'#D98A3A','stroke-width':8,'stroke-dasharray':'0 999',transform:'rotate(-90 350 178)'});
  const n=IT(350,184,L('0 s','0 ms','0 ms'),{'text-anchor':'middle','font-size':17,'font-weight':700,'font-family':MONO,fill:'#fff'});
  IT(350,244,L('Nothing else happens now','nothing else runs until '+ms,'button presses are missed until '+ms+' ms'),{'text-anchor':'middle',fill:'#F0B27A'});
  return k=>{ const c=2*Math.PI*42; arc.setAttribute('stroke-dasharray',`${c*k} 999`); n.textContent=level==='explorer'?(ms*k/1000).toFixed(1)+' s':Math.round(ms*k)+' ms'; }; },
 async 'Serial.begin'(v: string[],id: number){ const sp=+v[0];
  IT(350,118,L('Plug in a chat line to the computer','The USB link starts at a fixed speed','UART starts: '+sp+' baud'),{'text-anchor':'middle'});
  I('path',{d:'M250 178 H420',stroke:'#7FD6CB','stroke-width':4,'stroke-dasharray':'2 8','stroke-linecap':'round'});
  I('rect',{x:420,y:160,width:40,height:30,rx:4,fill:'#16374A',stroke:'#7FD6CB','stroke-width':2}); IT(440,204,'💻',{'text-anchor':'middle','font-size':14});
  IT(350,232,L('Speed: '+sp,sp+' bits/s ≈ '+(sp/10)+' letters/s','10 bits per character → '+(sp/10)+' chars/s'),{'text-anchor':'middle',fill:'#F0B27A','font-weight':700});
  const d=I('circle',{cx:250,cy:178,r:6,fill:'#F0B27A'}); await tween(800,k=>d.setAttribute('cx',250+170*k),id); },
 async 'Serial.println'(v: string[],id: number,text: string | null | undefined){
  IT(350,118,L('Send a message ✉️','Each letter is sent as a code','Each char → ASCII → 8 bits'),{'text-anchor':'middle'});
  if(text===null){ IT(350,180,L('✕ Not connected yet','✕ nothing is sent','✕ UART not started'),{'text-anchor':'middle','font-size':16,fill:'#FF8A8E','font-weight':700}); await tween(600,()=>{},id); return; }
  if(text===undefined){ IT(350,180,'? '+L('No answer to send yet','no value yet','variable not set yet'),{'text-anchor':'middle','font-size':15,fill:'#FF8A8E','font-weight':700}); await tween(600,()=>{},id); return; }
  if(level==='explorer'){ const env=IT(260,184,'✉️',{'font-size':28}); IT(440,184,'💻',{'font-size':26,'text-anchor':'end'}); await tween(800,k=>env.setAttribute('x',260+130*k),id); IT(350,232,'"'+text+'"',{'text-anchor':'middle','font-size':15,fill:'#fff','font-weight':700}); await tween(300,()=>{},id); return; }
  const chars=text.slice(0,3).split(''); let y=146;
  for(const c of chars){ const row=mk('g',{opacity:0},m.inner); txt(row,258,y,`'${c}'`,{fill:'#fff','font-family':MONO,'font-weight':700}); txt(row,296,y,'→ '+c.charCodeAt(0),{fill:'#7FD6CB','font-family':MONO}); if(level==='coder') txt(row,348,y,'→ '+bits(c),{fill:'#F0B27A','font-family':MONO});
   await tween(320,k=>row.setAttribute('opacity',k),id); y+=24; }
  IT(258,y+4,(text.length>3?'… then the rest, ':'')+L('','then a new line','then \\r\\n'),{fill:'#B7CAD3','font-size':12}); await tween(400,()=>{},id); },
 async digitalRead(v: string[],id: number,volts: number){
  const hi=volts>0.6*VCC(), V5=VCC();
  if(level==='explorer'){ IT(350,118,'Is the button pressed?',{'text-anchor':'middle'}); IT(350,182,hi?'👆 YES':'✋ NO',{'text-anchor':'middle','font-size':28}); IT(350,232,hi?'YES gives 1':'NO gives 0',{'text-anchor':'middle',fill:hi?'#FF8A8E':'#9DB4E8','font-weight':700,'font-size':15}); await tween(800,()=>{},id); return; }
  IT(350,118,L('','The pin checks the voltage it feels','Sample pin '+v[0]+' against the logic thresholds'),{'text-anchor':'middle'});
  const x=262,y0=242,y1=132,Y: (V: number) => number=V=>y0-(y0-y1)*V/V5, TH=+(0.6*V5).toFixed(1), TL=+(0.3*V5).toFixed(1);
  I('rect',{x,y:y1,width:26,height:y0-y1,rx:4,fill:'#16374A',stroke:'#5B7280'}); IT(x-6,Y(V5)+4,VS(),{'text-anchor':'end','font-size':11,fill:'#8EA4B0'}); IT(x-6,Y(0)+4,'0 V',{'text-anchor':'end','font-size':11,fill:'#8EA4B0'});
  I('line',{x1:x-4,y1:Y(TH),x2:x+150,y2:Y(TH),stroke:'#FF8A8E','stroke-dasharray':'4 4'}); IT(x+34,Y(TH)-4,L('','above '+TH+' V = HIGH','≥ '+TH+' V (about 0.6 × VCC) = HIGH'),{'font-size':11,fill:'#FF8A8E'});
  I('line',{x1:x-4,y1:Y(TL),x2:x+150,y2:Y(TL),stroke:'#9DB4E8','stroke-dasharray':'4 4'}); IT(x+34,Y(TL)+14,L('','below '+TL+' V = LOW','≤ '+TL+' V (about 0.3 × VCC) = LOW'),{'font-size':11,fill:'#9DB4E8'});
  const f=I('rect',{x:x+3,y:y0,width:20,height:0,fill:'#D98A3A'}); await tween(800,k=>{const yy=Y(volts*k);f.setAttribute('y',yy);f.setAttribute('height',y0-yy);},id);
  IT(462,150,`${volts.toFixed(1)} V → ${hi?'HIGH (1)':'LOW (0)'}`,{'text-anchor':'end','font-size':14,'font-weight':700,fill:hi?'#FF8A8E':'#9DB4E8','font-family':MONO}); await tween(400,()=>{},id); },
 async analogRead(v: string[],id: number,s: Ldr){
  IT(350,118,L('How bright is it?','A converter turns volts into a number','ADC (10-bit default): volts → 0 to 1023'),{'text-anchor':'middle'});
  const x=262,y0=232,y1=134,Y: (V: number) => number=V=>y0-(y0-y1)*V/VCC(), X=x+70;
  if(level!=='explorer'){ I('rect',{x,y:y1,width:26,height:y0-y1,rx:4,fill:'#16374A',stroke:'#5B7280'}); IT(x-6,y1+4,VS(),{'text-anchor':'end','font-size':11,fill:'#8EA4B0'}); IT(x-6,y0+4,'0 V',{'text-anchor':'end','font-size':11,fill:'#8EA4B0'}); }
  else IT(x+12,y1+40,s.l>0.6?'☀️':s.l>0.3?'⛅':'🌙',{'text-anchor':'middle','font-size':30});
  const f=level!=='explorer'?I('rect',{x:x+3,y:y0,width:20,height:0,fill:'#D98A3A'}):null;
  I('rect',{x:X,y:y1,width:26,height:y0-y1,rx:4,fill:'#16374A',stroke:'#5B7280'}); IT(X+32,y1+4,'1023',{'font-size':11,fill:'#8EA4B0'}); IT(X+32,y0+4,'0',{'font-size':11,fill:'#8EA4B0'});
  const f2=I('rect',{x:X+3,y:y0,width:20,height:0,fill:'#2FB3A3'});
  if(f) await tween(700,k=>{const yy=Y(s.V*k);f.setAttribute('y',yy);f.setAttribute('height',y0-yy);},id);
  const num=IT(X+70,Y(s.V)+6,'0',{'font-size':18,'font-weight':700,fill:'#7FD6CB','font-family':MONO});
  await tween(800,k=>{const yy=Y(s.V*k);f2.setAttribute('y',yy);f2.setAttribute('height',y0-yy);num.textContent=Math.round(s.read*k) as unknown as string;},id);
  IT(350,250,L(s.read>500?'Big number: bright!':'Small number: dark!',`${s.V.toFixed(2)} V → ${s.read}`,`${s.V.toFixed(2)} V ÷ ${VS()} × 1023 ≈ ${s.read}`),{'text-anchor':'middle','font-family':MONO,fill:'#F0B27A','font-weight':700}); await tween(400,()=>{},id); },
 async if(cond: unknown,id: number,res: boolean,text: string){
  IT(350,118,L('Decide: yes or no?','DECIDE: the if checks the question','Evaluate the condition, choose a branch'),{'text-anchor':'middle'});
  I('path',{d:'M350 136 L430 176 L350 216 L270 176 Z',fill:'#16374A',stroke:'#D98A3A','stroke-width':2.5}); IT(350,181,text,{'text-anchor':'middle','font-family':MONO,fill:'#fff','font-size':12});
  const y=IT(440,150,L('YES →','true → do the first part','true → if-branch'),{'font-size':12,fill:'#5B7280'}), n=IT(258,246,L('NO →','false → do the else part','false → else-branch'),{'font-size':12,fill:'#5B7280'});
  await tween(500,()=>{},id); const t=res?y:n; t.setAttribute('fill',res?'#FF8A8E':'#9DB4E8'); t.setAttribute('font-weight',700); await tween(500,()=>{},id); }};
/* After a Doer runs, the output panel shows what changed on the board, right next to the machine. */
const OT=(x: number,y: number,s: string | number,o?: Attrs)=>txt(m.out,x,y,s,Object.assign({'text-anchor':'middle','font-size':12,fill:'#4A6070'},o||{}));
function ledRow(p: number,y: number,hl: boolean){ const e=w.leds[p], hi=B.out[p]==='HIGH', o=B.mode[p]==='OUTPUT', bright=hi&&o, dim=hi&&!o, lv=ledLevel(p);
 if(hl) mk('rect',{x:540,y:y-19,width:160,height:38,rx:10,fill:'#FFF6EC',stroke:'#D98A3A','stroke-width':2},m.out);
 if(bright) mk('circle',{cx:566,cy:y,r:17,fill:e.on,opacity:0.35*lv},m.out);
 mk('circle',{cx:566,cy:y,r:11,fill:bright?(lv<1?mixc(e.off,e.on,0.3+0.7*lv):e.on):dim?mixc(e.off,e.on,0.35):e.off,stroke:'#0E2433','stroke-width':2,'data-led':p,'data-state':bright?'on':dim?'dim':'off'},m.out);
 OT(586,y-2,L(PINNAME[p],'pin '+p,'pin '+p),{'text-anchor':'start','font-size':12,'font-weight':700,fill:'#0E2433'});
 OT(586,y+13,bright?L('ON 💡','ON · '+VS(),'HIGH · '+VS()):dim?L('very dim','dim (INPUT)','pull-up only'):L('off','OFF · 0 V','LOW · 0 V'),{'text-anchor':'start','font-size':11,fill:bright?'#B3363B':dim?'#A65E17':'#4A6070'}); }
function modeRow(p: number,y: number,hl: boolean){ const o=B.mode[p]==='OUTPUT';
 if(hl) mk('rect',{x:540,y:y-16,width:160,height:32,rx:10,fill:'#FFF6EC',stroke:'#D98A3A','stroke-width':2},m.out);
 OT(552,y+4,(PINICO[p]||'')+' '+p,{'text-anchor':'start','font-size':12,'font-weight':700,fill:'#0E2433'});
 mk('rect',{x:606,y:y-10,width:84,height:20,rx:6,fill:o?'#FBEBDD':'#E3F4F1'},m.out); OT(648,y+4,B.mode[p],{'font-size':11,'font-weight':700,fill:o?'#A65E17':'#1C7D72','data-mode':p}); }
function showResult(name: string,vals: string[],sample: unknown,warn?: boolean){ m.out.innerHTML=''; m.out.setAttribute('data-result',name); m.outRender=null; m.outLive=null;
 m.outLab.textContent=L('WHAT HAPPENED','ON THE BOARD NOW','BOARD STATE NOW');
 const foot: (s: string) => SvgEl=s=>OT(620,250,s,{'font-size':11,fill:'#4A6070'});
 if(name==='digitalWrite'||name==='analogWrite'){ const p=+vals[0]; m.outRender=()=>{ m.out.innerHTML=''; [9,10,11].forEach((q,i)=>ledRow(q,72+i*48,q===p)); foot(L('The lab bench lit up too','Same as the lab bench','Mirrors the lab bench')); }; m.outRender(); return; }
 if(name==='pinMode'){ const p=+vals[0]; m.outRender=()=>{ m.out.innerHTML=''; [9,10,11,2].forEach((q,i)=>modeRow(q,60+i*40,q===p)); foot(warn?L('⚠ Check the tip above','⚠ Read the tip above','⚠ See status message'):L('Pin job saved','Mode saved on the board','DDR bit updated')); }; m.outRender(); return; }
 if(name==='delay'){ m.outRender=()=>{ m.out.innerHTML=''; [9,10,11].forEach((q,i)=>ledRow(q,72+i*48,false)); OT(620,224,'⏱ '+L(`waited ${(+vals[0])/1000} s`,`waited ${vals[0]} ms`,`blocked ${vals[0]} ms`),{'font-size':13,'font-weight':700,fill:'#0E2433','font-family':MONO}); foot(L('Lights stayed the same','LEDs held their state','outputs unchanged')); }; m.outRender(); return; }
 if(name==='Serial.begin'){ const ok=String(B.serial)===$('#mbaud').value; OT(620,100,'🔌',{'font-size':36}); OT(620,146,B.serial+' baud',{'font-size':15,'font-weight':700,fill:'#0E2433','font-family':MONO}); OT(620,174,ok?L('✓ Same speed as the screen','✓ Monitor matches','✓ Monitor rate matches'):L('✗ Screen uses another speed','✗ Monitor is at '+$('#mbaud').value,'✗ Monitor at '+$('#mbaud').value),{'font-size':12,'font-weight':700,fill:ok?'#1C7D72':'#B3363B'}); return; }
 if(name==='Serial.println'){ mk('rect',{x:545,y:70,width:150,height:110,rx:8,fill:'#0E2433'},m.out); OT(620,62,L('Computer screen','Serial Monitor','Serial Monitor'),{'font-size':11,'font-weight':700});
  const lines=$('#serial').textContent.split('\n').filter(Boolean).slice(-4); const fresh=!(sample===null||sample===undefined);
  if(!fresh){ OT(620,128,sample===null?L('✕ not connected','✕ nothing sent','✕ UART closed'):L('✕ no answer yet','✕ no value yet','✕ unset variable'),{'font-size':13,'font-weight':700,fill:'#FF8A8E'}); }
  else lines.forEach((t,i)=>OT(556,92+i*24,t.length>16?t.slice(0,15)+'…':t,{'text-anchor':'start','font-family':MONO,'font-size':13,fill:i===lines.length-1?'#7FD6CB':'#8EA4B0','font-weight':i===lines.length-1?700:400}));
  foot(fresh?(warn?L('Jumbled! Speeds differ','Garbled: baud mismatch','baud mismatch'):L('Message arrived ✉️','Printed, then a new line','printed + CRLF')):L('Nothing arrived','Nothing printed','no bytes sent')); return; } }
async function giveBack(name: string,val: number,id: number){ m.out.innerHTML=''; m.outRender=null; m.outLive=null; m.out.setAttribute('data-result',name==='pressed'?'digitalRead':'analogRead'); const c=NARROW?chip(m.out,620,-20,String(val),'#1C7D72'):chip(m.out,487,145,String(val),'#1C7D72'); await move(c,620,128,450,id);
 txt(m.out,620,178,`${name} = ${val}`,{'text-anchor':'middle','font-size':15,'font-family':MONO,'font-weight':700,fill:'#1C7D72'}); txt(m.out,620,208,L('its name: ','named: ','assigned to: ')+name,{'text-anchor':'middle','font-size':12,fill:'#4A6070'});
 /* the answer is a snapshot; show what the pin is doing NOW, so learners see why they must read again */
 const nowT=txt(m.out,620,246,'',{'text-anchor':'middle','font-size':11.5,'font-weight':700,fill:'#A65E17','data-now':name});
 m.outLive=()=>{ const now=name==='pressed'?(pinVolts()>0.6*VCC()?1:0):ldr().read; nowT.textContent=now===val?L('✓ still the same now','✓ the pin still matches','✓ input unchanged'):L(`Now it would be ${now}. Run again!`,`Pin now gives ${now}: read again`,`input now ${now}; re-read to update`); nowT.setAttribute('fill',now===val?'#1C7D72':'#A65E17'); };
 m.outLive(); }

/* ============================================================
   5. Running one call: the same path for programs and single tries
   ============================================================ */
function say(h: string,cls?: string){ const s=$('#status'); s.innerHTML=h; s.className='status'+(cls?' '+cls:''); }
function textFor(vals: string[]){ if(!B.serial) return null; const v=vals[0]; if(v.startsWith('"')) return v.slice(1,-1); return B.vars[v]===null?undefined:String(B.vars[v]); }
/* returns [message, isWarning] and changes the board. Inputs are sampled ONCE at the start, so the picture and the answer always agree. */
async function callFn(name: string,vals: string[],id: number){
 const turbo=speed==='turbo';
 let sample: Sample=null;
 if(name==='digitalRead') sample=pinVolts();
 if(name==='analogRead') sample=ldr();
 if(name==='Serial.println') sample=textFor(vals);
 if(!turbo){
  machineFor(name,vals); stage(1); m.lamp.setAttribute('fill','#F5C451');
  for(const c of Array.from(m.chips.querySelectorAll('g')) as SvgEl[]){ await move(c,213,145,360,id); c.setAttribute('opacity',0); }
  if(vals&&vals.length){ txt(m.chips,95,140,vals.join(', '),{'text-anchor':'middle','font-size':14,'font-family':MONO,'font-weight':700,fill:'#8EA4B0'}); txt(m.chips,95,162,L('went in →','went in →','passed in →'),{'text-anchor':'middle','font-size':12,fill:'#8EA4B0'}); }
  stage(2); m.idle.setAttribute('opacity',0); m.prev.innerHTML=''; m.inner.innerHTML='';
 }
 let tick: Draw | void | null=null;
 if(!turbo) tick=await (SCENE as unknown as Record<string, Scene>)[name](vals,id,sample);
 if(!turbo){ stage(3); m.lamp.setAttribute('fill','#4A3A14'); }
 const ret=await effect(name,vals,id,sample,tick,turbo);
 if(!turbo&&alive(id)&&FN[name]&&FN[name].kind==='doer') showResult(name,vals,sample,!!ret[1]);
 return ret;
}
async function effect(name: string,vals: string[],id: number,sample: Sample,tick: Draw | void | null,turbo: boolean): Promise<[string, boolean?]>{
 switch(name){
 case 'pinMode':{ const p=+vals[0]; B.mode[p]=vals[1]; drawBoard(); if(!turbo) labPing(p); if(!turbo) await ping(173,p===2?238:[0,0,0,0,0,0,0,0,0,62,112,162][p],id);
  if(p===2&&vals[1]==='OUTPUT') return [L('Pin 2 has the button, so it should LISTEN (INPUT).','Pin 2 is wired to a button. To read the button it must be an INPUT.','Pin 2 as OUTPUT fights the button circuit. Use INPUT.'),true];
  if(p!==2&&vals[1]==='INPUT') return [L(`Pin ${p} is set to listen, but it has a light. Use OUTPUT.`,`Pin ${p} has an LED. It needs OUTPUT to light it properly.`,`Pin ${p} drives an LED: INPUT leaves it high impedance.`),true];
  return [L(`Pin ${p} now has a job: ${vals[1]==='OUTPUT'?'power a light':'listen'}.`,`Pin ${p} is now an <b>${vals[1]}</b>. Nothing comes back.`,`pinMode(${p}, ${vals[1]}) done. Returns void.`)]; }
 case 'digitalWrite':{ const p=+vals[0]; B.out[p]=vals[1]; if(B.duty) B.duty[p]=null; drawBoard(); if(!turbo) labPing(p); if(!turbo) await ping(282,[0,0,0,0,0,0,0,0,0,46,96,146][p],id);
  logEv({t:'write',pin:p,val:vals[1]});
  if(vals[1]==='HIGH'&&B.mode[p]!=='OUTPUT') return [L(`The ${PINNAME[p]} is only very dim. Use the Pin setter first: pinMode(${p}, OUTPUT).`,`The LED is <b>very dim</b>: pin ${p} is still an INPUT. Add <b>pinMode(${p}, OUTPUT)</b> in setup().`,`Pin ${p} is INPUT, so HIGH only enabled the internal pull-up (dim LED). Add pinMode(${p}, OUTPUT).`),true];
  return [vals[1]==='HIGH'?L(`The ${PINNAME[p]} is ON! 💡`,`Pin ${p} gives <b>${VS()}</b>, so the LED lights.`,`Pin ${p} HIGH: ${VS()} across LED + 220 Ω, about ${MA()} mA.`):L(`The ${PINNAME[p]} is OFF.`,`Pin ${p} gives <b>0 V</b>, so the LED goes off.`,`Pin ${p} LOW: 0 V, no current.`)]; }
 case 'analogWrite':{ const p=+vals[0], v=+vals[1], pwm=BD().pwm.includes(p); B.duty=B.duty||{}; B.mode[p]='OUTPUT';
  if(pwm){ B.duty[p]=v; B.out[p]=v>0?'HIGH':'LOW'; } else { B.duty[p]=null; B.out[p]=v>=128?'HIGH':'LOW'; }
  drawBoard(); if(!turbo) labPing(p); if(!turbo) await ping(282,[0,0,0,0,0,0,0,0,0,46,96,146][p],id); logEv({t:'pwm',pin:p,val:v});
  if(!pwm) return [L(`Pin ${p} cannot dim on the ${BD().name}, so it is just ON or OFF.`,`Pin ${p} is not a PWM (~) pin on the ${BD().name}, so analogWrite acts like digitalWrite: ${v>=128?'HIGH':'LOW'}.`,`D${p} has no PWM on ${BD().name}: value ${v} is rounded to ${v>=128?'HIGH':'LOW'}.`),true];
  const pc=Math.round(v/255*100), av=(VCC()*v/255).toFixed(2);
  return [v===0?L(`The ${PINNAME[p]} is OFF.`,`Pin ${p} duty 0 %: the LED is off.`,`D${p} PWM 0 %: 0 V.`):v===255?L(`The ${PINNAME[p]} is fully ON.`,`Pin ${p} duty 100 %: same as HIGH.`,`D${p} PWM 100 %: constant ${VS()}.`):L(`The ${PINNAME[p]} is ${pc<40?'dim':'half bright'} (${pc} %).`,`Pin ${p} is on <b>${pc} %</b> of the time, so the LED looks dimmer. Average about ${av} V.`,`D${p} PWM duty ${pc} % → mean ${av} V. The LED actually flickers faster than the eye can see.`)]; }
 case 'delay':{ const ms=+vals[0]; w.clk.setAttribute('opacity',1); stage(2);
  /* keep honest timing on slow computers: time lost to a stalled screen is paid back from the next delay */
  const R=RUN_ACTIVE()?RUN:null; let want=ms; if(R&&R.debt>0){ const pay=Math.min(R.debt,ms*0.1); want=ms-pay; R.debt-=pay; }
  let spent=want;
  try{ spent=await waitReal(want,id,k=>{ if(tick) tick(k); const a=k*2*Math.PI*ms/1000; w.hand.setAttribute('x2',520+13*Math.sin(a)); w.hand.setAttribute('y2',40-13*Math.cos(a)); if(LAB) LAB.setTimer(k,ms); }); } finally { if(LAB) LAB.setTimer(null); }
  if(R) R.debt=Math.min(2000,(R.debt||0)+Math.max(0,spent-want-35));
  w.clk.setAttribute('opacity',0); if(!turbo) stage(3);
  return [L(`Waited ${ms/1000} second${ms===1000?'':'s'}.`,`Waited ${ms} ms. Nothing else happened while it waited.`,`delay(${ms}) returned after ${ms} ms of blocking.`)]; }
 case 'Serial.begin':{ B.serial=+vals[0]; labUpdate(); if(!turbo) labPing('usb'); const mt=String(B.serial)===$('#mbaud').value;
  return [mt?L('Chat line ready! 🔌','Talking at <b>'+vals[0]+'</b> baud, same as the Serial Monitor.','UART open at '+vals[0]+' baud. Monitor matches.'):L('Chat line started, but the screen uses a different speed.','Talking at '+vals[0]+' baud, but the Monitor is at '+$('#mbaud').value+'. Text will look like rubbish.','Baud mismatch: '+vals[0]+' vs Monitor '+$('#mbaud').value+'.'),!mt]; }
 case 'Serial.println':{ if(sample===null) return [L('Nothing came out. Start chatting first with Serial.begin.','Nothing appears: <b>Serial.begin()</b> has not run yet.','No output: Serial.begin() was never called.'),true];
  if(sample===undefined) return [L(`There is no answer in ${vals[0]} yet. Check first!`,`<b>${vals[0]}</b> has no value yet. Read it first.`,`${vals[0]} is unset. Assign it before printing.`),true];
  if(!turbo) labPing('usb'); const bad=String(B.serial)!==$('#mbaud').value; const shown=bad?(sample as string).replace(/./g,()=>'⸮ÿ¿'[Math.floor(Math.random()*3)]):sample; serialPrint(shown as string); logEv({t:'print',text:sample as string,bad});
  return bad?[L('Jumbled letters! The two speeds do not match.','Rubbish appears: the board and the Serial Monitor use <b>different speeds</b>.','Garbled: bits sampled at the wrong baud rate.'),true]:[L(`Message sent: "${esc(sample)}" ✉️`,`Sent <b>${esc(sample)}</b>, then a new line.`,`Printed "${esc(sample)}" + CRLF.`)]; }
 case 'digitalRead':{ const val=(sample as number)>0.6*VCC()?1:0; if(!turbo){ labPing(2); labPing('button'); await giveBack('pressed',val,id); ping(132,222,id).catch(()=>{}); } setVar('pressed',val); logEv({t:'read',val});
  if(B.mode[2]==='OUTPUT') return [L('Pin 2 must LISTEN to read the button.','Pin 2 is an OUTPUT, so it cannot read the button. Set it to INPUT.','Pin 2 is OUTPUT; the read returns the output latch, not the button.'),true];
  return [L(val?'Pressed! The answer is 1.':'Not pressed. The answer is 0.',`It gave back <b>${val}</b> (${val?'HIGH':'LOW'}). <b>pressed</b> now means ${val}.`,`digitalRead(2) returned ${val?'HIGH':'LOW'} → pressed = ${val}.`)]; }
 case 'analogRead':{ if(!turbo){ labPing('A0'); labPing('ldr'); await giveBack('light',(sample as Ldr).read,id); ping(132,272,id).catch(()=>{}); } setVar('light',(sample as Ldr).read); logEv({t:'aread',val:(sample as Ldr).read});
  return [L(`The light number is ${(sample as Ldr).read}. ${(sample as Ldr).read>500?'Bright!':'Quite dark.'}`,`Measured ${(sample as Ldr).V.toFixed(2)} V and gave back <b>${(sample as Ldr).read}</b>.`,`analogRead(A0) = ${(sample as Ldr).read} (${(sample as Ldr).V.toFixed(3)} V).`)]; }
 }
 return ['',false];
}

/* ============================================================
   6. Program model, editor and code generator
   ============================================================ */
let uid=1; const nid=()=>'b'+(uid++);
const DEF: Record<string, Record<string, string>>={pinMode:{pin:'9',mode:'OUTPUT'},write:{pin:'9',val:'HIGH'},awrite:{pin:'9',val:'128'},delay:{ms:'1000'},begin:{speed:'9600'},println:{v:'"Hello"'},dread:{pin:'2'},aread:{pin:'A0'},if:{left:'pressed',op:'==',right:'HIGH'}};
const OPTS: Record<string, Record<string, string[]>>={pinMode:{pin:['9','10','11','2'],mode:['OUTPUT','INPUT']},write:{pin:['9','10','11'],val:['HIGH','LOW']},awrite:{pin:['9','10','11'],val:['0','64','128','191','255']},delay:{ms:['100','250','500','1000','2000','3000','5000']},begin:{speed:['9600','115200']},println:{v:['"Hello"','"Kia ora"','pressed','light']},
 if:{left:['pressed','light'],op:['==','!=','<','>'],right:['HIGH','LOW','100','200','300','400','500','600','700','800']}};
function mkBlock(t: string,a?: Record<string, string>){ const b={id:nid(),t,a:Object.assign({},DEF[t],a||{})} as Block; if(t==='if'){b.then=[];b.else=[];} return b; }
let prog: Prog={setup:[],loop:[]};
let target='loop';
function listByPath(p: string,pr?: Prog): Block[] | null{ pr=pr||prog; if(p==='setup'||p==='loop') return pr[p]; const [id,part]=p.split('.'); const b=findBlock(id,pr); return b?b[part as 'then' | 'else']:null; }
function findBlock(id: string,pr?: Prog){ pr=pr||prog; const walk: (list: Block[]) => Block | null=list=>{ for(const b of list){ if(b.id===id) return b; if(b.t==='if'){ const r=walk(b.then)||walk(b.else); if(r) return r; } } return null; }; return walk(pr.setup)||walk(pr.loop); }
function findParent(id: string){ const walk=(list: Block[],path: string): { list: Block[]; i: number; path: string } | null=>{ for(let i=0;i<list.length;i++){ const b=list[i]; if(b.id===id) return {list,i,path}; if(b.t==='if'){ const r=walk(b.then,b.id+'.then')||walk(b.else,b.id+'.else'); if(r) return r; } } return null; }; return walk(prog.setup,'setup')||walk(prog.loop,'loop'); }
function validCond(a: Record<string, string>){ if(a.left==='pressed'){ if(!['==','!='].includes(a.op)) a.op='=='; if(!['HIGH','LOW'].includes(a.right)) a.right='HIGH'; } else { if(['HIGH','LOW'].includes(a.right)) a.right='300'; } return a; }
function rightOpts(a: Record<string, string>){ return a.left==='pressed'?['HIGH','LOW']:OPTS.if.right.filter(x=>!['HIGH','LOW'].includes(x)); }
function opOpts(a: Record<string, string>){ return a.left==='pressed'?['==','!=']:['<','>','==','!=']; }
/* sanitise anything loaded from storage or missions */
function cleanList(list: Block[] | null | undefined,depth: number){ if(!Array.isArray(list)) return []; const out: Block[]=[]; for(const r of list){ if(!r||!BLOCK[r.t]) continue; if(r.t==='if'&&depth>0) continue; const b=mkBlock(r.t,{}); for(const k in b.a){ const v=r.a&&r.a[k]; const o=r.t==='if'?(k==='left'?OPTS.if.left:k==='op'?OPTS.if.op:OPTS.if.right):(OPTS[r.t]&&OPTS[r.t][k]); if(v!=null&&(!o||o.includes(String(v)))) b.a[k]=String(v); } if(r.t==='if'){ validCond(b.a); b.then=cleanList(r.then,depth+1); b.else=cleanList(r.else,depth+1); } out.push(b); } return out; }
function setProg(p: Partial<Prog> | null | undefined){ prog={setup:cleanList(p&&p.setup,0),loop:cleanList(p&&p.loop,0)}; if(!listByPath(target)) target='loop'; renderEditor(); }
function condText(a: Record<string, string>){ return `${a.left} ${a.op} ${a.right}`; }
/* code generation with a map from each line to its block */
function genCode(pr?: Prog){ pr=pr||prog; const lines: { t: string; id: string | null }[]=[]; const used: Record<string, boolean>={pressed:false,light:false};
 const scan: (l: Block[]) => void=l=>l.forEach(b=>{ if(b.t==='dread') used.pressed=true; if(b.t==='aread') used.light=true; if(b.t==='println'&&!b.a.v.startsWith('"')) used[b.a.v]=true; if(b.t==='if'){ used[b.a.left]=true; scan(b.then); scan(b.else);} }); scan(pr.setup); scan(pr.loop);
 const add=(t: string,id?: string)=>lines.push({t,id:id||null});
 add('// Made with Function Machines Studio');
 add('// Works on any Arduino (Uno, Nano, Mega, Leonardo, Uno R4, Nano 33, MKR): pick your board in the IDE.');
 if(used.pressed) add('int pressed = 0;     // the button answer');
 if(used.light) add('int light = 0;       // the light answer');
 if(used.pressed||used.light) add('');
 const st=(b: Block,ind: number)=>{ const a=b.a, s=' '.repeat(ind);
  switch(b.t){
   case 'pinMode': add(`${s}pinMode(${a.pin}, ${a.mode});`,b.id); break;
   case 'write': add(`${s}digitalWrite(${a.pin}, ${a.val});`,b.id); break;
   case 'awrite': add(`${s}analogWrite(${a.pin}, ${a.val});${s?'':''}`,b.id); break;
   case 'delay': add(`${s}delay(${a.ms});`,b.id); break;
   case 'begin': add(`${s}Serial.begin(${a.speed});`,b.id); break;
   case 'println': add(`${s}Serial.println(${a.v});`,b.id); break;
   case 'dread': add(`${s}pressed = digitalRead(${a.pin});`,b.id); break;
   case 'aread': add(`${s}light = analogRead(${a.pin});`,b.id); break;
   case 'if': add(`${s}if (${condText(a)}) {`,b.id); b.then.forEach(c=>st(c,ind+2)); if(b.else.length){ add(`${s}} else {`,b.id+':else'); b.else.forEach(c=>st(c,ind+2)); } add(`${s}}`,b.id+':end'); break; } };
 add('void setup() {'); pr.setup.forEach(b=>st(b,2)); add('}'); add(''); add('void loop() {'); pr.loop.forEach(b=>st(b,2)); add('}');
 return lines; }
function hlCode(t: string){ let code=t, com=''; const i=t.indexOf('//'); if(i>=0){code=t.slice(0,i);com=t.slice(i);}
 code=esc(code).replace(/\b(void|int|if|else)\b/g,'<span class="kw">$1</span>').replace(/\b(HIGH|LOW|OUTPUT|INPUT)\b/g,'<span class="hi">$1</span>').replace(/\b(\d+)\b/g,'<span class="nm">$1</span>');
 return code+(com?`<span class="cm">${esc(com)}</span>`:''); }
function renderCode(){ const lines=genCode(); $('#code').innerHTML=lines.map((l,i)=>`<span class="ln" data-b="${l.id||''}"><span class="no">${i+1}</span>${hlCode(l.t)||' '}</span>`).join(''); }
/* block labels per level */
function blockLabel(b: Block){ const F=FN[BLOCK[b.t]]||{ico:'🔀',kid:'Decider'};
 if(b.t==='if') return L('🔀 If','🔀 if','if (');
 const name=BLOCK[b.t];
 if(b.t==='dread') return L('👆 Button checker → pressed','👆 pressed = digitalRead(','pressed = digitalRead(');
 if(b.t==='aread') return L('☀️ Light meter → light','☀️ light = analogRead(','light = analogRead(');
 return L(F.ico+' '+F.kid,F.ico+' '+name+'(',name+'('); }
function sel(bid: string,key: string,opts: string[],val: string,aria: string){ return `<select data-b="${bid}" data-k="${key}" aria-label="${esc(aria)}">${opts.map(o=>`<option${o===val?' selected':''}>${esc(o)}</option>`).join('')}</select>`; }
function blockHTML(b: Block,inIf: boolean): string{ const kind=b.t==='if'?'decide':(FN[BLOCK[b.t]].kind); const a=b.a; let inner='';
 const tools=`<span class="tools"><button type="button" data-act="up" data-b="${b.id}" aria-label="Move up" title="Move up">↑</button><button type="button" data-act="down" data-b="${b.id}" aria-label="Move down" title="Move down">↓</button><button type="button" data-act="explain" data-b="${b.id}" aria-label="Look inside this machine" title="Look inside">?</button><button type="button" data-act="del" data-b="${b.id}" aria-label="Delete block" title="Delete">✕</button></span>`;
 const close=level==='explorer'?'':')';
 switch(b.t){
  case 'pinMode': inner=`${blockLabel(b)} ${level==='explorer'?'pin':''} ${sel(b.id,'pin',OPTS.pinMode.pin,a.pin,'pin')}${level==='explorer'?' job':','} ${sel(b.id,'mode',OPTS.pinMode.mode,a.mode,'mode')}${close}`; break;
  case 'write': inner=`${blockLabel(b)} ${level==='explorer'?'pin':''} ${sel(b.id,'pin',OPTS.write.pin,a.pin,'pin')}${level==='explorer'?' turn':','} ${sel(b.id,'val',OPTS.write.val,a.val,'value')}${close}${level==='explorer'?' '+(a.val==='HIGH'?'(ON)':'(OFF)'):''}`; break;
  case 'awrite': inner=`${blockLabel(b)} ${level==='explorer'?'pin':''} ${sel(b.id,'pin',OPTS.awrite.pin,a.pin,'pin')}${level==='explorer'?' brightness':','} ${sel(b.id,'val',OPTS.awrite.val,a.val,'brightness 0 to 255')}${close}${level==='explorer'?' ('+Math.round(+a.val/255*100)+' %)':''}`; break;
  case 'delay': inner=`${blockLabel(b)} ${sel(b.id,'ms',OPTS.delay.ms,a.ms,'milliseconds')}${close}${level==='explorer'?' ms ('+(+a.ms/1000)+' s)':''}`; break;
  case 'begin': inner=`${blockLabel(b)} ${level==='explorer'?'speed':''} ${sel(b.id,'speed',OPTS.begin.speed,a.speed,'baud rate')}${close}`; break;
  case 'println': inner=`${blockLabel(b)} ${sel(b.id,'v',OPTS.println.v,a.v,'value to print')}${close}`; break;
  case 'dread': inner=`${blockLabel(b)}${level==='explorer'?'':' 2'+close}`; break;
  case 'aread': inner=`${blockLabel(b)}${level==='explorer'?'':' A0'+close}`; break;
  case 'if': {
   const cond=`${sel(b.id,'left',OPTS.if.left,a.left,'left side')} ${sel(b.id,'op',opOpts(a),a.op,'comparison')} ${sel(b.id,'right',rightOpts(a),a.right,'right side')}`;
   const list=(arr: Block[],part: string,title: string)=>{ const path=b.id+'.'+part; return `<div class="sect sub${target===path?' tgt':''}" data-path="${path}"><div class="shead"><span>${title}</span><button type="button" class="btn small" data-act="target" data-path="${path}">${target===path?'✓ Adding here':'Add here'}</button></div>${arr.length?arr.map(c=>blockHTML(c,true)).join(''):`<div class="empty">${L('Empty: add a block here','empty','(empty)')}</div>`}</div>`; };
   return `<div class="blk decide" data-id="${b.id}"><div class="row"><span class="grip" title="Drag to move" aria-hidden="true">⠿</span><span class="lbl">${blockLabel(b)} ${cond}${level==='coder'?' )':''}</span>${tools}</div>${list(b.then,'then',L('YES: do this','then (if true)','{ … }'))}${list(b.else,'else',L('NO: do this','else (if false)','else { … }'))}</div>`; }
 }
 return `<div class="blk ${kind}" data-id="${b.id}"><span class="grip" title="Drag to move" aria-hidden="true">⠿</span><span class="lbl">${inner}</span>${tools}</div>`; }
function renderEditor(){
 const ed=$('#editor');
 const sect=(name: 'setup' | 'loop',title: string,hint: string)=>`<div class="sect${target===name?' tgt':''}" data-path="${name}"><div class="shead"><span>${title} <span class="hint">${hint}</span></span><button type="button" class="btn small" data-act="target" data-path="${name}">${target===name?'✓ Adding here':'Add here'}</button></div>${prog[name].length?prog[name].map(b=>blockHTML(b,false)).join(''):`<div class="empty">${L('Empty: tap a coloured button above to add a block','empty: add blocks with the buttons above','// empty')}</div>`}</div>`;
 ed.innerHTML=sect('setup',L('🚀 Start (setup)','void setup()','void setup() {'),L('runs once','runs once at the start','called once after reset'))+sect('loop',L('🔁 Again and again (loop)','void loop()','void loop() {'),L('repeats forever','repeats forever','called repeatedly'));
 const tg=target==='setup'?L('Start','setup()','setup()'):target==='loop'?L('Again and again','loop()','loop()'):(target.endsWith('.then')?L('the YES part','the if (true) part','if-branch'):L('the NO part','the else part','else-branch'));
 $('#targetLbl').innerHTML=`${L('New blocks go into','New blocks go into','Insert into')}: <b>${tg}</b>`;
 renderPalette(); renderCode(); renderLint(); save(); if(curBlock) markCur(curBlock);
 histPush(); initDrag();
}
/* ---------- undo and redo: every change to the program is a snapshot ---------- */
const HIST={list:[] as string[],i:-1,quiet:false};
function histPush(){ if(HIST.quiet) return; const j=JSON.stringify(prog); if(HIST.list[HIST.i]===j) return; HIST.list.splice(HIST.i+1); HIST.list.push(j); if(HIST.list.length>100) HIST.list.shift(); HIST.i=HIST.list.length-1; histUI(); }
function histUI(){ const u=$('#undoBtn'), r=$('#redoBtn'); if(!u) return; const busy=RUN_ACTIVE(); u.disabled=busy||HIST.i<=0; r.disabled=busy||HIST.i>=HIST.list.length-1; }
function histGo(d: number){ if(RUN_ACTIVE()){ toast(L('Stop the program first.','Stop the program before undoing.','Stop execution first.')); return; } const k=HIST.i+d; if(k<0||k>=HIST.list.length) return; HIST.i=k; HIST.quiet=true; try{ prog=JSON.parse(HIST.list[k]); if(!listByPath(target)) target='loop'; renderEditor(); } finally { HIST.quiet=false; } histUI(); onProgramEdit(); toast(d<0?L('Undone ↶','Undone ↶','Undo'):L('Redone ↷','Redone ↷','Redo')); }
$('#undoBtn').onclick=()=>histGo(-1); $('#redoBtn').onclick=()=>histGo(1);
document.addEventListener('keydown',e=>{ if(!(e.ctrlKey||e.metaKey)||e.altKey) return; const tg=e.target&&(e.target as El).tagName; if(tg==='INPUT'||tg==='TEXTAREA') return; if(!$('#modal').hidden||!$('#projBox').hidden) return; const k=e.key.toLowerCase(); if(k==='z'&&!e.shiftKey){ e.preventDefault(); histGo(-1); } else if(k==='y'||(k==='z'&&e.shiftKey)){ e.preventDefault(); histGo(1); } });
/* ---------- drag and drop (SortableJS): grab the ⠿ handle with a finger, pen or mouse ---------- */
let SORTS: { destroy(): void }[]=[];
function initDrag(){ SORTS.forEach(x=>{ try{ x.destroy(); }catch(e){} }); SORTS=[]; if(typeof Sortable!=='function') return;
 $$('#editor .sect').forEach(sec=>{ SORTS.push(Sortable.create(sec,{ group:{name:'prog',put:(to,from,el)=>!(el.classList.contains('decide')&&to.el.classList.contains('sub'))}, draggable:'.blk', handle:'.grip', filter:'.shead,.empty', preventOnFilter:false, animation:RM?0:180, easing:'cubic-bezier(.2,.8,.2,1)', ghostClass:'drag-ghost', chosenClass:'drag-chosen', forceFallback:true, fallbackTolerance:3, fallbackOnBody:true, swapThreshold:0.6, invertSwap:true, emptyInsertThreshold:24, forceAutoScrollFallback:false, scrollSensitivity:80,
  onStart:()=>{ if(navigator.vibrate) try{ navigator.vibrate(10); }catch(e){} document.body.classList.add('dragging'); },
  onEnd:ev=>{ document.body.classList.remove('dragging'); const id=ev.item.dataset.id, from=ev.from.dataset.path!, to=ev.to.dataset.path!;
   if(RUN_ACTIVE()){ toast(L('Stop the program first.','Stop the program before moving blocks.','Stop execution before editing structure.')); renderEditor(); return; }
   const src=listByPath(from), dst=listByPath(to); if(!src||!dst){ renderEditor(); return; }
   const i=src.findIndex(b=>b.id===id); if(i<0){ renderEditor(); return; } const [b]=src.splice(i,1);
   if(b.t==='if'&&to.includes('.')){ src.splice(i,0,b); renderEditor(); return; }
   dst.splice(Math.min(dst.length,ev.newDraggableIndex==null?dst.length:ev.newDraggableIndex),0,b); renderEditor(); onProgramEdit(); } })); }); }
/* ---------- my projects: save, open, export and import ---------- */
function projAll(){ const p=load<Record<string, SavedProject>>('fms-projects',{}); return p&&typeof p==='object'&&!Array.isArray(p)?p:{}; }
function projRender(){ const P=projAll(), names=Object.keys(P).sort((a,b)=>(P[b].ts||0)-(P[a].ts||0));
 $('#projList').innerHTML=names.length?names.map(n=>`<li><b title="${esc(n)}">${esc(n)}</b><small>${new Date(P[n].ts||0).toLocaleDateString('en-NZ')}</small><button type="button" class="btn small" data-po="${esc(n)}">Open</button><button type="button" class="btn small" data-pd="${esc(n)}" aria-label="Delete ${esc(n)}">🗑</button></li>`).join(''):`<li class="none">${L('No saved projects yet. Give your program a name and press Save.','No saved projects yet. Name your program and press Save.','No saved projects.')}</li>`; }
function projOpen(){ if(RUN_ACTIVE()) stopAll(); projRender(); $('#projBox').hidden=false; $('#projName').focus(); }
function projClose(){ $('#projBox').hidden=true; $('#projBtn').focus(); }
$('#projBtn').onclick=projOpen; $('#projClose').onclick=projClose;
$('#projBox').addEventListener('click',e=>{ if((e.target as El).id==='projBox') projClose(); });
$('#projBox').addEventListener('keydown',e=>{ if(e.key==='Escape'){ e.preventDefault(); projClose(); } });
$('#projForm').addEventListener('submit',e=>{ e.preventDefault(); const n=$('#projName').value.trim().slice(0,40); if(!n){ $('#projName').focus(); return; } const P=projAll(); P[n]={prog:JSON.parse(JSON.stringify(prog)),board,ts:Date.now()}; try{ localStorage.setItem('fms-projects',JSON.stringify(P)); toast(L('Saved! 💾','Saved “'+n+'”','Saved '+n)); }catch(err){ toast('Could not save: storage is full or blocked.'); } $('#projName').value=''; projRender(); });
$('#projList').addEventListener('click',async e=>{ const o=(e.target as El).closest<HTMLElement>('[data-po]'), d=(e.target as El).closest<HTMLElement>('[data-pd]'); const P=projAll();
 if(o){ const it=P[o.dataset.po!]; if(!it) return; if(prog.setup.length+prog.loop.length&&!(await confirmBox(L('Open this project? Your blocks now will be replaced.','Open “'+o.dataset.po+'”? This replaces the blocks you have now.','Replace current program?')))) return; stopAll(); target='loop'; setProg(it.prog); if(it.board&&BOARDS[it.board]&&it.board!==board){ $('#boardSel').value=it.board; ($('#boardSel').onchange as () => void)(); } projClose(); toast(L('Opened! 📂','Opened “'+o.dataset.po+'”','Opened')); }
 if(d){ if(!(await confirmBox(L('Delete this saved project?','Delete the saved project “'+d.dataset.pd+'”? This cannot be undone.','Delete saved project?')))) return; delete P[d.dataset.pd!]; try{ localStorage.setItem('fms-projects',JSON.stringify(P)); }catch(err){} projRender(); } });
$('#projExport').onclick=()=>{ const data=JSON.stringify({app:'Function Machines Studio',version:1,board,prog},null,1); const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([data],{type:'application/json'})); a.download='my_program.json'; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },500); toast(L('Downloaded my_program.json','Downloaded my_program.json','Exported')); };
$('#projImport').onchange=e=>{ const f=(e.target as HTMLInputElement).files&&(e.target as HTMLInputElement).files![0]; (e.target as HTMLInputElement).value=''; if(!f) return; if(f.size>200000){ toast('That file is too big to be a program.'); return; } const r=new FileReader(); r.onload=()=>{ try{ const d=JSON.parse(r.result as string); if(!d||!d.prog) throw 0; stopAll(); target='loop'; setProg(d.prog); if(d.board&&BOARDS[d.board]&&d.board!==board){ $('#boardSel').value=d.board; ($('#boardSel').onchange as () => void)(); } projClose(); toast(L('Program loaded! 🎉','Imported the program','Imported')); }catch(err){ toast(L('That file is not a program from this app.','That file is not a Function Machines program.','Invalid program file.')); } }; r.readAsText(f); };
function renderPalette(){ const inIf=target.includes('.');
 const items=[['pinMode','doer'],['write','doer'],['awrite','doer'],['delay','doer'],['begin','doer'],['println','doer'],['dread','asker'],['aread','asker'],['if','decide']];
 $('#palette').innerHTML=items.map(([t,k])=>{ const F=FN[BLOCK[t]]; const lab=t==='if'?L('🔀 If…','🔀 if / else','if / else'):L(F.ico+' '+F.kid,F.ico+' '+BLOCK[t],BLOCK[t]); const dis=t==='if'&&inIf; return `<button type="button" class="${k}" data-add="${t}"${dis?' disabled title="An if cannot go inside another if here"':''}>+ ${lab}</button>`; }).join(''); }
/* editor events (one listener for everything) */
$('#editor').addEventListener('change',e=>{ const s=e.target as El; if(s.tagName!=='SELECT') return; const b=findBlock(s.dataset.b!); if(!b) return; b.a[s.dataset.k!]=s.value; if(b.t==='if') validCond(b.a); const keep={b:s.dataset.b,k:s.dataset.k}; renderEditor(); const n=$(`#editor select[data-b="${keep.b}"][data-k="${keep.k}"]`); if(n) n.focus(); onProgramEdit(); });
$('#editor').addEventListener('click',e=>{ const btn=(e.target as El).closest('button'); if(!btn) return; const act=btn.dataset.act;
 if(act==='target'){ target=btn.dataset.path!; renderEditor(); const n=$(`#editor button[data-act="target"][data-path="${target}"]`); if(n) n.focus(); return; }
 const id=btn.dataset.b!; const loc=findParent(id); if(!loc) return;
 if(act==='del'){ if(RUN_ACTIVE()) { toast(L('Stop the program first.','Stop the program before deleting.','Stop execution before editing structure.')); return; } loc.list.splice(loc.i,1); if(target.startsWith(id+'.')) target='loop'; renderEditor(); onProgramEdit(); const n=$('#editor button[data-act="target"]'); if(n) n.focus(); return; }
 if(act==='up'||act==='down'){ if(RUN_ACTIVE()){ toast(L('Stop the program first.','Stop the program before moving blocks.','Stop execution before editing structure.')); return; } const j=loc.i+(act==='up'?-1:1); if(j<0||j>=loc.list.length) return; const t=loc.list[loc.i]; loc.list[loc.i]=loc.list[j]; loc.list[j]=t; renderEditor(); onProgramEdit(); const n=$(`#editor button[data-act="${act}"][data-b="${id}"]`); if(n) n.focus(); return; }
 if(act==='explain'){ const b=findBlock(id)!; if(b.t==='if'){ toast(L('The Decider asks a yes or no question.','if checks a question, then runs one part.','if evaluates its condition and runs one branch.')); return; } openMachine(BLOCK[b.t],b); }
});
$('#palette').addEventListener('click',e=>{ const btn=(e.target as El).closest<HTMLButtonElement>('button[data-add]'); if(!btn||btn.disabled) return; if(RUN_ACTIVE()){ toast(L('Stop the program first.','Stop the program before adding blocks.','Stop execution before editing structure.')); return; } const list=listByPath(target); if(!list){ target='loop'; return; } const b=mkBlock(btn.dataset.add!); list.push(b); renderEditor(); onProgramEdit(); const n=$(`#editor [data-id="${b.id}"] select, #editor [data-id="${b.id}"] button`); if(n) n.focus(); });
/* code checker (friendly lint) */
function lintProg(pr?: Prog){ pr=pr||prog; const out: string[]=[]; const all: { b: Block; where: string }[]=[]; const walk=(l: Block[],where: string): void=>l.forEach(b=>{ all.push({b,where}); if(b.t==='if'){ walk(b.then,where); walk(b.else,where);} }); walk(pr.setup,'setup'); walk(pr.loop,'loop');
 const setupMode: Record<string, string>={}; pr.setup.forEach(b=>{ if(b.t==='pinMode') setupMode[b.a.pin]=b.a.mode; });
 const begun=pr.setup.some(b=>b.t==='begin');
 const writes=[...new Set(all.filter(x=>x.b.t==='write').map(x=>x.b.a.pin))];
 writes.forEach(p=>{ if(setupMode[p]!=='OUTPUT') out.push(L(`The ${PINNAME[p]} (pin ${p}) needs a Pin setter in Start: pinMode(${p}, OUTPUT).`,`Pin ${p} is written to, but setup() has no <b>pinMode(${p}, OUTPUT)</b>. The LED will be very dim.`,`digitalWrite(${p}) without pinMode(${p}, OUTPUT) in setup(): pin stays INPUT (pull-up only).`)); });
 if(all.some(x=>x.b.t==='println')&&!begun) out.push(L('You send messages, but Start has no Serial.begin.','Serial.println is used, but setup() has no <b>Serial.begin(9600)</b>.','Serial.println without Serial.begin() in setup(): nothing is sent.'));
 if(all.some(x=>x.b.t==='begin'&&x.where==='loop')) out.push(L('Serial.begin belongs in Start, not in the loop.','<b>Serial.begin</b> should be in setup(), not loop().','Serial.begin() in loop() re-initialises the UART every pass.'));
 if(all.some(x=>x.b.t==='pinMode'&&x.where==='loop')) out.push(L('Pin setters belong in Start.','<b>pinMode</b> usually goes in setup(), so it runs once.','pinMode() in loop() is redundant: set it once in setup().'));
 if(setupMode['2']==='OUTPUT') out.push(L('Pin 2 has the button: set it to INPUT.','Pin 2 has the button, so it should be an <b>INPUT</b>.','pinMode(2, OUTPUT) conflicts with the button circuit.'));
 const usesPressed=all.some(x=>(x.b.t==='if'&&x.b.a.left==='pressed')||(x.b.t==='println'&&x.b.a.v==='pressed')); if(usesPressed&&!all.some(x=>x.b.t==='dread')) out.push(L('You use pressed, but never check the button.','<b>pressed</b> is used, but there is no digitalRead to fill it.','pressed is read but never assigned by digitalRead().'));
 const usesLight=all.some(x=>(x.b.t==='if'&&x.b.a.left==='light')||(x.b.t==='println'&&x.b.a.v==='light')); if(usesLight&&!all.some(x=>x.b.t==='aread')) out.push(L('You use light, but never use the Light meter.','<b>light</b> is used, but there is no analogRead to fill it.','light is read but never assigned by analogRead().'));
 const loopHasWrite=all.some(x=>x.where==='loop'&&x.b.t==='write'), loopHasDelay=all.some(x=>x.where==='loop'&&x.b.t==='delay'), readsInput=all.some(x=>x.where==='loop'&&(x.b.t==='dread'||x.b.t==='aread'));
 const pins: Record<string, Set<string>>={}; all.filter(x=>x.where==='loop'&&x.b.t==='write').forEach(x=>{ (pins[x.b.a.pin]=pins[x.b.a.pin]||new Set()).add(x.b.a.val); });
 if(loopHasWrite&&!loopHasDelay&&!readsInput&&Object.values(pins).some(s=>s.size>1)) out.push(L('Your light turns on and off too fast to see. Add a Waiting timer.','The LED switches on and off with no <b>delay</b>, so on a real board it just looks dim. Add delays.','No delay between HIGH and LOW: the toggle is ~µs, so the LED looks dimly lit.'));
 all.filter(x=>x.b.t==='awrite'&&!BD().pwm.includes(+x.b.a.pin)).slice(0,1).forEach(x=>out.push(L(`Pin ${x.b.a.pin} cannot dim on the ${BD().name}.`,`Pin ${x.b.a.pin} has no PWM (~) on the ${BD().name}, so analogWrite will only switch it fully on or off.`,`analogWrite(${x.b.a.pin}) on a non-PWM pin of ${BD().name}: digital output only.`)));
 if(!pr.loop.length) out.push(L('The Again and again part is empty, so nothing keeps happening.','loop() is empty, so nothing happens after setup().','loop() is empty.'));
 return out; }
function renderLint(){ const L2=lintProg(); $('#lint').innerHTML=L2.length?L2.map(x=>`<li>${x}</li>`).join(''):`<li class="ok">${L('✓ Looks good! Press Run.','✓ No problems found.','✓ No warnings.')}</li>`; }
function save(){ store('fms-prog',prog); }
function markCur(bid: string | null){ $$('#editor .blk.cur').forEach(e=>e.classList.remove('cur')); $$('#code .ln.cur').forEach(e=>e.classList.remove('cur')); if(!bid) return; const el=$(`#editor .blk[data-id="${bid}"]`); if(el){ el.classList.add('cur'); } const lns=$$(`#code .ln[data-b="${bid}"]`); lns.forEach(l=>l.classList.add('cur')); const first=lns[0]; if(first){ const pre=$('#code'); const t=first.offsetTop-pre.offsetTop; if(t<pre.scrollTop||t>pre.scrollTop+pre.clientHeight-30) pre.scrollTop=Math.max(0,t-60); } }
let curBlock: string | null=null;

/* ============================================================
   7. The interpreter
   ============================================================ */
let RUN: Run | null=null; /* {id, loops, paused, stepping} */
const RUN_ACTIVE=()=>!!(RUN&&ACT&&ACT!.id===RUN!.id);
let EV: LogEvent[]=[]; function logEv(e: Partial<LogEvent> & { t: string }){ if(!RUN_ACTIVE()&&!(ACT&&ACT!.kind==='single')) return; e.loop=RUN?RUN!.loops:0; e.ms=Math.round(performance.now()); e.pressed=held?1:0; e.light=ldr().read; e.out=Object.assign({},B.out); e.vars=Object.assign({},B.vars); EV.push(e as LogEvent); if(EV.length>4000) EV.splice(0,1000); }
function setRunUI(){ const on=RUN_ACTIVE(); const paused=on&&ACT!.paused;
 $('#run').textContent=on?'↺ Restart':'▶ Run'; $('#pause').disabled=!on; $('#pause').textContent=paused?'▶ Resume':'⏸ Pause'; $('#stop').disabled=!on; $('#step').disabled=on&&!paused;
 $('#newProg').disabled=on; if(typeof histUI==='function') histUI(); }
function stopAll(msg?: string){ const was=RUN_ACTIVE(); ACT=null; RUN=null; if(LAB) LAB.setTimer(null); curBlock=null; markCur(null); stage(0); w.clk.setAttribute('opacity',0); m.lamp.setAttribute('fill','#4A3A14'); setRunUI(); singleUI(); if(msg) say(msg); return was; }
async function runProgram(stepFirst?: boolean){
 const id=++actSeq; ACT={id,kind:'prog',paused:!!stepFirst,stepping:false}; RUN={id,loops:0} as Run; EV=[];
 powerOn(); $('#serial').textContent=''; setRunUI(); turboNote();
 say(L('Starting! First the Start part runs once.','Running: <b>setup()</b> runs once, then <b>loop()</b> repeats.','Reset → setup() → loop() forever.'));
 try{
  for(const b of prog.setup) await exec(b,id,'setup');
  check(id); RUN!.setupDone=true;
  while(true){ check(id);
   if(!prog.loop.length){ say(L('The Again and again part is empty. Add blocks to make something happen.','loop() is empty: the board is running, but has nothing to do.','loop() is empty: spinning with no work.')); await gate(id); await sleep(400,id); continue; }
   for(const b of prog.loop) await exec(b,id,'loop');
   RUN!.loops++; if(tab==='missions') missionCheck(); } /* missions only advance on the Missions tab */
 }catch(e){ if(e!==STOP){ console.error(e); say('Something went wrong: '+esc((e as Error).message||e),'warn'); stopAll(); } }
}
/* wait here while paused; a Step lets exactly one statement through */
async function gate(id: number){ check(id); if(!ACT!.paused) return; ACT!.stepping=false; setRunUI();
 await new Promise<void>((res,rej)=>{ const t=()=>{ if(!alive(id)) return rej(STOP); if(!ACT!.paused||ACT!.stepping) return res(); setTimeout(t,40); }; t(); }); }
async function exec(b: Block,id: number,where: string){
 check(id); curBlock=b.id; markCur(b.id); await gate(id); check(id);
 const turbo=speed==='turbo', t0=performance.now();
 if(b.t==='if'){ const a=b.a; const lv=B.vars[a.left]; let res: boolean;
  if(lv===null) res=false; else { const r=a.right==='HIGH'?1:a.right==='LOW'?0:+a.right; res=a.op==='=='?lv===r:a.op==='!='?lv!==r:a.op==='<'?lv<r:lv>r; }
  const txtc=condText(a);
  if(!turbo){ machineFor('if',[`${a.left} = ${lv===null?'?':lv}`]); stage(1); await tween(250,()=>{},id); stage(2); m.idle.setAttribute('opacity',0); m.prev.innerHTML=''; await SCENE.if(a,id,res,txtc); stage(3); }
  say(lv===null?L(`${a.left} has no answer yet, so the answer is NO.`,`<b>${a.left}</b> has no value yet, so the if is false.`,`${a.left} unset (treated as 0): condition false.`):L(`Question: ${txtc}? ${res?'YES':'NO'}!`,`<b>DECIDE</b>: is ${txtc}? ${a.left} is ${lv}, so <b>${res?'yes':'no'}</b>.`,`if (${txtc}) with ${a.left} = ${lv} → ${res}.`));
  logEv({t:'if',res});
  if(turbo) await sleep(80,id); ACT!.stepping=false;
  for(const c of (res?b.then:b.else)) await exec(c,id,where);
  return; }
 const name=BLOCK[b.t], vals=argsOf(b);
 if(!turbo||b.t==='delay') say(L(`${FN[name].ico} The ${FN[name].kid} is working…`,`Running <b>${esc(name)}(${esc(vals.join(', '))})</b>…`,`${esc(name)}(${esc(vals.join(', '))})`));
 const [msg,warn]=await callFn(name,vals,id);
 check(id); say(msg,warn?'warn':'');
 if(!turbo&&FN[name]&&FN[name].kind==='doer'&&name!=='delay') await tween(900,()=>{},id); /* let learners see the board result before the next machine */
 const min=turbo?90:120; const left=min-(performance.now()-t0); if(left>0) await sleep(left,id);
 if(turbo&&b.t!=='delay'&&RUN){ const took=performance.now()-t0; RUN!.debt=Math.min(2000,(RUN!.debt||0)+Math.max(0,took-min-25)); }
 ACT!.stepping=false;
}
function argsOf(b: Block): string[]{ const a=b.a; switch(b.t){ case 'pinMode':return [a.pin,a.mode]; case 'write':return [a.pin,a.val]; case 'awrite':return [a.pin,a.val]; case 'delay':return [a.ms]; case 'begin':return [a.speed]; case 'println':return [a.v]; case 'dread':return ['2']; case 'aread':return ['A0']; } return []; }
$('#run').onclick=()=>{ if(tab==='machines'){ runSingle(); return; } stopAll(); runProgram(false); };
$('#stop').onclick=()=>{ stopAll(L('Stopped. Press Run to start again.','Stopped. Press <b>Run</b> to start again.','Execution stopped.')); };
$('#pause').onclick=()=>{ if(!RUN_ACTIVE()) return; ACT!.paused=!ACT!.paused; ACT!.stepping=false; setRunUI(); if(ACT!.paused) say(L('Paused. Press Step to go one at a time.','Paused. <b>Step</b> runs one line, <b>Resume</b> carries on.','Paused (statement boundary).')); };
$('#step').onclick=()=>{ if(tab==='machines'){ runSingle(); return; } if(!RUN_ACTIVE()){ stopAll(); runProgram(true); setTimeout(()=>{ if(ACT&&ACT!.paused){ ACT!.stepping=true; } },0); return; } if(ACT!.paused){ ACT!.stepping=true; } };
$('#speed').onchange=e=>{ speed=(e.target as El).value; store('fms-speed',speed); turboNote(); };
function turboNote(){ if(speed==='turbo'&&tab!=='machines'&&!(ACT&&ACT!.kind==='single')){ machineFor('digitalWrite',[]); m.name.textContent='⚡ Turbo'; m.kindT.textContent=L('Super fast!','machine hidden','machine view off'); m.idleT.textContent=L('Watch the board and the blocks','Watch the board, blocks and code','Board, blocks and code still update'); } }

/* ============================================================
   8. Machines tab: one call at a time
   ============================================================ */
let mfn='digitalWrite', mvals: string[] | null=null;
let bmode=load('fms-bmode','ready'); if(!['ready','blank'].includes(bmode)) bmode='ready';
/* Ready = as if setup() already ran: LEDs are OUTPUT, the button pin is INPUT, Serial is open at the Monitor speed. Blank = just powered on. */
function prepBoard(){ powerOn(); if(bmode==='ready'){ B.mode[9]=B.mode[10]=B.mode[11]='OUTPUT'; B.mode[2]='INPUT'; B.serial=+$('#mbaud').value; } drawBoard();
 $$('#bmode button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.bm===bmode));
 $('#bmnote').textContent=bmode==='ready'?L('The lights are ready to switch on. Try the Light switch!','Like after setup(): pins 9, 10, 11 are OUTPUT, pin 2 is INPUT, Serial is on.','State after setup(): D9–D11 OUTPUT, D2 INPUT, UART open.'):L('Nothing is set up yet. Use the Pin setter first!','Fresh board: every pin is INPUT and Serial is off. Try pinMode first.','Reset state: all pins INPUT (high impedance), UART closed.'); }
$('#bmode').addEventListener('click',e=>{ const b=(e.target as El).closest<HTMLElement>('button[data-bm]'); if(!b||(ACT&&ACT!.kind==='single')) return; bmode=b.dataset.bm!; store('fms-bmode',bmode); prepBoard(); if(!ACT) machineFor(mfn,mvals); say(bmode==='ready'?L('Board ready! Pick a machine and press Run.','Board set up like after setup(). Press <b>Run</b>.','Post-setup state loaded.'):L('Board just switched on. Everything is off.','Board reset: all pins INPUT, Serial off.','Power-on reset state.')); });
function renderFbtns(){ const g=(title: string,cls: string,list: string[])=>`<div class="fgroup"><p class="${cls}">${title}</p>${list.map(f=>`<button type="button" class="fbtn ${FN[f].kind}" data-f="${f}" aria-pressed="${f===mfn}">${L(FN[f].ico+' '+FN[f].kid+' · ','','')}${f}()</button>`).join('')}</div>`;
 $('#fbtns').innerHTML=g(L('Doers: they DO something','Doers · ACT','Doers · return void'),'k-doer',['pinMode','digitalWrite','analogWrite','delay','Serial.begin','Serial.println'])+g(L('Askers: they give an ANSWER','Askers · READ','Askers · return a value'),'k-asker',['digitalRead','analogRead']); }
function renderArgs(){ const F=FN[mfn]; if(!mvals||mvals.length!==F.args.length) mvals=F.args.map(a=>a[1][0]);
 $('#args').innerHTML=F.args.map((a,i)=>`<label class="ctl">${a[0]} <select data-i="${i}" aria-label="${a[0]}">${a[1].map(o=>`<option${o===mvals![i]?' selected':''}>${esc(o)}</option>`).join('')}</select></label>`).join('');
 const call=`${mfn}(${mvals.join(', ')});`; $('#callline').innerHTML=hlCode(F.ret?`${F.ret} = ${call}`:call); $('#fdesc').textContent=F.desc(); if(!(ACT&&ACT!.kind==='single')) machineFor(mfn,mvals); }
$('#fbtns').addEventListener('click',e=>{ const b=(e.target as El).closest<HTMLElement>('.fbtn'); if(!b||(ACT&&ACT!.kind==='single')) return; mfn=b.dataset.f!; mvals=null; renderFbtns(); renderArgs(); const n=$(`#fbtns .fbtn[data-f="${CSS.escape(mfn)}"]`); if(n) n.focus(); say(L('Pick what goes in, then press Run.','Pick the inputs, then press <b>Run</b>.','Choose arguments, then Run.')); });
$('#args').addEventListener('change',e=>{ const s=e.target as El; if(s.tagName!=='SELECT') return; mvals![+s.dataset.i!]=s.value; renderArgs(); const n=$(`#args select[data-i="${s.dataset.i}"]`); if(n) n.focus(); });
function singleUI(){ const busy=!!(ACT&&ACT!.kind==='single'); $$('#fbtns button,#args select,#bmode button').forEach(e=>e.disabled=busy); if(tab==='machines'){ $('#run').disabled=busy; $('#step').disabled=busy; $('#run').textContent='▶ Run'; } else $('#run').disabled=false; }
async function runSingle(){ if(ACT) return; const id=++actSeq; ACT={id,kind:'single',paused:false}; singleUI(); const was=speed; if(speed==='turbo') speed='normal';
 say(L(`${FN[mfn].ico} The ${FN[mfn].kid} is working…`,`Running <b>${esc(mfn)}(${esc(mvals!.join(', '))})</b>…`,`${esc(mfn)}(${esc(mvals!.join(', '))})`));
 try{ const [msg,warn]=await callFn(mfn,mvals!.slice(),id); say(msg,warn?'warn':''); }
 catch(e){ if(e!==STOP){ console.error(e); say('Something went wrong: '+esc((e as Error).message||e),'warn'); } }
 finally{ speed=was; if(ACT&&ACT!.id===id) ACT=null; singleUI(); stage(0); } }
function openMachine(name: string,b: Block){ setTab('machines'); mfn=name; mvals=argsOf(b); renderFbtns(); renderArgs(); say(L('Press Run to look inside this machine.','Press <b>Run</b> to look inside this machine.','Run to inspect this call.')); }

/* ============================================================
   9. Missions (Use → Modify → Create)
   ============================================================ */
const P=(setup: StartBlock[],loop: StartBlock[])=>({setup,loop});
const blk=(t: string,a: Record<string, string>,then?: StartBlock[],els?: StartBlock[])=>{ const b={t,a} as StartBlock; if(t==='if'){b.then=then||[];b.else=els||[];} return b; };
const evs: (t: string) => LogEvent[]=t=>EV.filter(e=>e.t===t);
const MISSIONS=[
 {id:'blink',ico:'💡',title:()=>L('Welcome to your first Arduino program','Welcome to your first Arduino program','Welcome to your first Arduino program'),
  intro:()=>L('Make the red light flash on and off.','Turn an LED on and off with digitalWrite and delay.','Toggle pin 9 with digitalWrite and timing with delay().'),
  start:P([blk('pinMode',{pin:'9',mode:'OUTPUT'})],[blk('write',{pin:'9',val:'HIGH'}),blk('delay',{ms:'1000'}),blk('write',{pin:'9',val:'LOW'}),blk('delay',{ms:'1000'})]),
  steps:[
   {k:'Use',t:()=>L('Press Run and watch the red light blink 2 times.','Press <b>Run</b>. Watch the red LED blink twice.','Run it for two full loops.'),ok:()=>RUN&&RUN!.loops>=2},
   {k:'Modify',t:()=>L('Make it blink faster: change both waits to 250 or 500. Then Run.','Make it blink faster: change both delays to less than 1000, then Run for one loop.','Shorten both delays (< 1000 ms) and run one loop.'),ok:()=>{ const d=prog.loop.filter(b=>b.t==='delay'); return d.length>=2&&d.every(b=>+b.a.ms<1000)&&RUN&&RUN!.loops>=1; }},
   {k:'Create',t:()=>L('Make the green light blink too! (Pin setter for pin 11, and switch pin 11 ON and OFF.)','Add the green LED on pin 11 so it blinks too. Remember its pinMode.','Blink pin 11 as well: pinMode(11, OUTPUT) and HIGH/LOW writes.'),ok:()=>{ const w11=evs('write').filter(e=>e.pin===11); return w11.some(e=>e.val==='HIGH')&&w11.some(e=>e.val==='LOW')&&prog.setup.some(b=>b.t==='pinMode'&&b.a.pin==='11'&&b.a.mode==='OUTPUT'); }}]},
 {id:'button',ico:'👆',title:()=>L('Button light','Button lamp','Button: digital input + if'),
  intro:()=>L('The light comes on when you press the button.','Read the button with digitalRead and decide with if.','Read pin 2 and branch on its value.'),
  start:P([blk('pinMode',{pin:'9',mode:'OUTPUT'}),blk('pinMode',{pin:'2',mode:'INPUT'})],[blk('dread',{pin:'2'}),blk('if',{left:'pressed',op:'==',right:'HIGH'},[blk('write',{pin:'9',val:'HIGH'})],[blk('write',{pin:'9',val:'LOW'})])]),
  steps:[
   {k:'Use',t:()=>L('Press Run, then hold the 👆 button. The red light turns ON!','Press <b>Run</b>, then hold the 👆 button. The LED should light while you hold it.','Run, hold the button, and observe pin 9 follow it.'),ok:()=>evs('write').some(e=>e.pin===9&&e.val==='HIGH'&&e.vars.pressed===1)},
   {k:'Modify',t:()=>L('Swap it! Make the light ON when NOT pressed. Change the YES part to OFF and the NO part to ON.','Make it the opposite: LED on when <i>not</i> pressed. Then test both.','Invert the logic: pin 9 HIGH when pressed == LOW. Test both states.'),ok:()=>{ const w9=evs('write').filter(e=>e.pin===9); return w9.some(e=>e.val==='HIGH'&&e.vars.pressed===0)&&w9.some(e=>e.val==='LOW'&&e.vars.pressed===1); }},
   {k:'Create',t:()=>L('Green when NOT pressed, red when pressed. Use pins 9 and 11!','Make the green LED (11) light when not pressed and the red LED (9) when pressed.','Pressed → 9 HIGH, 11 LOW. Released → 9 LOW, 11 HIGH.'),ok:()=>{ const w=evs('write'); return w.some(e=>e.pin===9&&e.val==='HIGH'&&e.vars.pressed===1)&&w.some(e=>e.pin===11&&e.val==='HIGH'&&e.vars.pressed===0)&&w.some(e=>e.pin===11&&e.val==='LOW'&&e.vars.pressed===1); }}]},
 {id:'night',ico:'🌙',title:()=>L('Night light','Night light','Light sensor: analogRead + threshold'),
  intro:()=>L('A light that turns on by itself when it gets dark.','Measure light with analogRead and compare it with a threshold.','Compare the ADC reading with a threshold to drive pin 9.'),
  start:P([blk('pinMode',{pin:'9',mode:'OUTPUT'}),blk('begin',{speed:'9600'})],[blk('aread',{pin:'A0'}),blk('println',{v:'light'}),blk('if',{left:'light',op:'<',right:'300'},[blk('write',{pin:'9',val:'HIGH'})],[blk('write',{pin:'9',val:'LOW'})]),blk('delay',{ms:'250'})]),
  steps:[
   {k:'Use',t:()=>L('Press Run, then press 🌙 to make it dark. The light turns ON!','Press <b>Run</b>, then make it dark with 🌙 or the slider. The LED turns on.','Run and drive the reading below the threshold.'),ok:()=>evs('write').some(e=>e.pin===9&&e.val==='HIGH'&&e.vars.light!==null&&e.vars.light<300)},
   {k:'Modify',t:()=>L('Change the number in the Decider from 300 to 500. Then Run.','Change the threshold from 300 to 500, then Run for one loop.','Set the threshold to 500 and run.'),ok:()=>{ const f: (b: Block) => boolean=b=>b.t==='if'&&b.a.left==='light'&&b.a.right==='500'; return prog.loop.some(f)&&RUN&&RUN!.loops>=1; }},
   {k:'Create',t:()=>L('When it is bright, make the GREEN light turn on!','When it is bright, light the green LED (11) instead. Remember pinMode(11, OUTPUT).','Bright → pin 11 HIGH. Dark → pin 11 LOW.'),ok:()=>evs('write').some(e=>e.pin===11&&e.val==='HIGH'&&e.vars.light!==null&&e.vars.light>=300)&&prog.setup.some(b=>b.t==='pinMode'&&b.a.pin==='11'&&b.a.mode==='OUTPUT')}]},
 {id:'traffic',ico:'🚦',title:()=>L('Traffic light','Traffic light','Traffic light: sequencing'),
  intro:()=>L('Green, yellow, red, again and again.','Three LEDs in order: green, yellow, red.','Sequence three outputs with timing.'),
  start:P([blk('pinMode',{pin:'9',mode:'OUTPUT'}),blk('pinMode',{pin:'10',mode:'OUTPUT'}),blk('pinMode',{pin:'11',mode:'OUTPUT'})],[blk('write',{pin:'11',val:'HIGH'}),blk('delay',{ms:'3000'}),blk('write',{pin:'11',val:'LOW'}),blk('write',{pin:'10',val:'HIGH'}),blk('delay',{ms:'1000'}),blk('write',{pin:'10',val:'LOW'}),blk('write',{pin:'9',val:'HIGH'}),blk('delay',{ms:'3000'}),blk('write',{pin:'9',val:'LOW'})]),
  steps:[
   {k:'Use',t:()=>L('Press Run. Watch green, then yellow, then red.','Press <b>Run</b> and watch one full cycle. Try Turbo to see it at real speed.','Run one full cycle.'),ok:()=>RUN&&RUN!.loops>=1},
   {k:'Modify',t:()=>L('Make the green light stay on longer: change its wait to 5000.','Make green last longer: change the first delay to 5000.','Set the green phase to 5000 ms.'),ok:()=>{ const i=prog.loop.findIndex(b=>b.t==='write'&&b.a.pin==='11'&&b.a.val==='HIGH'); const d=i>=0?prog.loop.slice(i+1).find(b=>b.t==='delay'):null; return !!d&&d.a.ms==='5000'&&RUN&&RUN!.loops>=1; }},
   {k:'Create',t:()=>L('Make the yellow light flash two times before red.','Make the yellow LED flash twice before red (on, wait, off, wait, on…).','Pin 10 must go HIGH at least twice within one loop.'),ok:()=>{ const byLoop: Record<number, number>={}; evs('write').filter(e=>e.pin===10&&e.val==='HIGH').forEach(e=>byLoop[e.loop]=(byLoop[e.loop]||0)+1); return Object.values(byLoop).some(n=>n>=2); }}]},
 {id:'chat',ico:'✉️',title:()=>L('Talk to the computer','Serial messages','Serial: baud and printing'),
  intro:()=>L('Send messages to the computer screen.','Send text to the Serial Monitor.','Print to the UART and see why baud rates must match.'),
  start:P([blk('begin',{speed:'9600'})],[blk('println',{v:'"Kia ora"'}),blk('delay',{ms:'1000'})]),
  steps:[
   {k:'Use',t:()=>L('Press Run. Look at the Serial Monitor: Kia ora!','Press <b>Run</b> and watch "Kia ora" appear in the Serial Monitor.','Run and read the Serial Monitor.'),ok:()=>evs('print').some(e=>!e.bad&&e.text==='Kia ora')},
   {k:'Modify',t:()=>L('Change the Monitor speed to 115200. See the jumbled letters? Then change it back!','Set the Monitor speed to 115200 and see the rubbish. Then set it back to 9600 and see clean text.','Create a baud mismatch, then fix it.'),ok:()=>{ const p=evs('print'); const i=p.findIndex(e=>e.bad); return i>=0&&p.slice(i+1).some(e=>!e.bad); }},
   {k:'Create',t:()=>L('Send the light number: add a Light meter and send light.','Print the light reading: add analogRead and Serial.println(light).','Print a live analogRead value.'),ok:()=>evs('print').some(e=>!e.bad&&/^\d+$/.test(e.text!))}]}
];
let mission=load('fms-mission','blink'); if(!MISSIONS.find(x=>x.id===mission)) mission='blink';
let progress: Record<string, number>=load('fms-progress',{}); if(typeof progress!=='object'||!progress) progress={};
function mstate(id: string){ const p=progress[id]; return Number.isInteger(p)&&p>=0&&p<=3?p:0; }
function renderMissions(){ $('#mlist').innerHTML=MISSIONS.map(x=>`<button type="button" data-m="${x.id}" aria-pressed="${x.id===mission}">${x.ico} ${esc(x.title())}${mstate(x.id)>=3?' ✓':''}</button>`).join('');
 const M=MISSIONS.find(x=>x.id===mission)!, done=mstate(M.id);
 $('#mbody').innerHTML=`<p style="margin:0 0 6px">${M.intro()}</p><button type="button" class="btn small" id="loadStart">📥 ${L('Get the starter blocks','Load the starter program','Load starter program')}</button><ol class="steps">${M.steps.map((s,i)=>`<li class="${i<done?'done':i===done?'now':'lock'}"><span class="st">${i<done?'✓ ':''}${['1','2','3'][i]} · ${s.k}</span><br>${i<=done?s.t():L('Finish the step above first','Unlocks after the step above','Locked')}</li>`).join('')}</ol>${done>=3?`<p class="status win" style="margin-top:8px">🏆 ${L('Mission complete! Try the next one.','Mission complete! Pick the next mission.','All three stages complete.')}</p>`:''}`;
 $('#loadStart').onclick=async()=>{ const has=prog.setup.length+prog.loop.length>0; if(has&&!(await confirmBox(L('Swap your blocks for the starter blocks?','Replace your program with the starter program?','Replace the current program?')))) return; stopAll(); setProg(JSON.parse(JSON.stringify(M.start))); say(L('Starter blocks ready! Follow step 1.','Starter program loaded. Follow step 1.','Starter loaded.')); }; }
/* Picking a mission loads its starter program, so Run plays that mission (not the last one).
   If the learner has built their own blocks, ask first so nothing is lost. */
const progKey: (pr: { setup?: unknown[]; loop?: unknown[] }) => string=pr=>JSON.stringify({setup:(pr.setup||[]),loop:(pr.loop||[])},(k,v)=>k==='id'?undefined:v);
const isStarterOrEmpty=()=>{ if(prog.setup.length+prog.loop.length===0) return true; const k=progKey(prog); return MISSIONS.some(x=>progKey(x.start)===k); };
$('#mlist').addEventListener('click',async e=>{ const b=(e.target as El).closest<HTMLElement>('button[data-m]'); if(!b) return; const changed=b.dataset.m!==mission;
 mission=b.dataset.m!; store('fms-mission',mission); renderMissions(); const n=$(`#mlist button[data-m="${mission}"]`); if(n) n.focus();
 if(!changed) return; const M=MISSIONS.find(x=>x.id===mission)!; if(progKey(prog)===progKey(M.start)) return;
 if(isStarterOrEmpty()||(await confirmBox(L('Swap your blocks for the '+M.title()+' starter blocks?','Load the '+M.title()+' starter program? It replaces your current program.','Replace the current program with the '+M.title()+' starter?')))){
  stopAll(); setProg(JSON.parse(JSON.stringify(M.start))); say(L(M.title()+' blocks ready! Follow step 1.',M.title()+' starter program loaded. Follow step 1.',M.title()+' starter loaded.')); }
 else say(L('Your own blocks are still here. Tap "Get the starter blocks" when you are ready.','Your own program is still loaded. Tap "Load the starter program" when you are ready.','Current program kept. Use "Load starter program" to switch.')); });
function missionCheck(){ const M=MISSIONS.find(x=>x.id===mission)!; let s=mstate(M.id), moved=false;
 while(s<3){ let ok=false; try{ ok=!!M.steps[s].ok(); }catch(e){ ok=false; } if(!ok) break; s++; moved=true; }
 if(moved){ progress[M.id]=s; store('fms-progress',progress); renderMissions(); party(); toast(s>=3?L('🏆 Mission complete!','🏆 Mission complete!','Mission complete.'):L('⭐ Step done! Next step unlocked.','⭐ Step complete. Next step unlocked.','Stage complete.')); } }
function onProgramEdit(){ /* edits never fake progress: checks that need running wait for the next loop */ }
setInterval(()=>{ if(RUN_ACTIVE()&&tab==='missions') missionCheck(); },700);

/* ============================================================
   10. Quiz
   ============================================================ */
const QZ: Record<string, [string, string[], number, string][]>={
 explorer:[
  ['What does digitalWrite(9, HIGH) do?',['Turns the light ON','Turns the light OFF','Waits'],0,'HIGH means ON.'],
  ['delay(1000) means…',['Wait 1 second','Go super fast','Turn on 1000 lights'],0,'1000 milliseconds is 1 second.'],
  ['The loop part runs…',['Again and again','Only once','Never'],0,'loop() repeats forever.'],
  ['The setup part runs…',['Once, at the start','Again and again','Only at night'],0,'setup() runs one time when the board starts.'],
  ['Will the same code work on a different Arduino board?',['Yes, the code is the same','No, you must write it again'],0,'All Arduino boards use the same functions. Only the size and the number of pins change.'],
  ['The Light meter gives a BIG number when it is…',['Bright','Dark'],0,'More light gives a bigger number.'],
  ['Which machine gives you an ANSWER back?',['Button checker (digitalRead)','Waiting timer (delay)','Light switch (digitalWrite)'],0,'Askers give answers. digitalRead tells you if the button is pressed.']],
 builder:[
  ['Which of these is an Asker (gives a value back)?',['analogRead(A0)','digitalWrite(9, HIGH)','delay(500)'],0,'analogRead gives back a number from 0 to 1023.'],
  ['You forgot pinMode(9, OUTPUT). What happens to the LED?',['It is very dim','It is extra bright','The code will not upload'],0,'The pin is still an INPUT, so only a tiny current flows.'],
  ['light is 250 and the threshold is 300. Does if (light < 300) run its first part?',['Yes','No'],0,'250 is less than 300, so the condition is true.'],
  ['The Monitor shows rubbish. What is the most likely cause?',['Different speeds (baud rates)','A broken LED','delay is too long'],0,'Serial.begin and the Monitor must use the same baud rate.'],
  ['You move your program from an Uno to a Nano 33 IoT. What changes?',['The board runs at 3.3 V instead of 5 V; the code stays the same','You must rename every function','analogRead stops working'],0,'Same code. You only pick the new board in the IDE. HIGH is now 3.3 V and analogRead still gives 0 to 1023.'],
  ['Which compares two values?',['==','=','=>'],0,'One = gives a name a value. Two == asks a question.'],
  ['While delay(3000) runs, you press the button. What happens?',['Nothing notices until the delay ends','The LED turns on at once','The program stops'],0,'delay blocks everything else.']],
 coder:[
  ['A0 reads 2.50 V on a 5 V board. analogRead returns about…',['512','250','1023'],0,'2.50 ÷ 5 × 1023 ≈ 512.'],
  ['On a 5 V AVR board, digitalRead is guaranteed HIGH above…',['3.0 V (0.6 × VCC)','1.0 V','4.9 V'],0,'VIH min is 0.6 × VCC = 3.0 V.'],
  ['About how many characters per second does 9600 baud send?',['960','9600','96'],0,'Each character takes 10 bits (start + 8 data + stop).'],
  ['digitalWrite(9, HIGH) on a pin left as INPUT does what?',['Enables the internal pull-up','Drives 5 V at full current','Nothing at all'],0,'Writing HIGH to an INPUT pin turns on the ~20–50 kΩ pull-up.'],
  ['if (pressed = HIGH) always runs its first part because…',['= assigns HIGH, which is true','HIGH is a string','if ignores its condition'],0,'Assignment returns the assigned value (1), which is true.'],
  ['Serial.println("A") sends the code for A, which is…',['65','97','1'],0,"'A' is ASCII 65 (01000001)."]]};
function shuffle<T>(a: T[]){ a=a.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
function renderQuiz(){ const qs=QZ[level]; $('#qlevel').textContent='· '+L('Explorer questions','Builder questions','Coder questions'); let right=0,ans=0;
 $('#quiz').innerHTML=''; $('#qscore').textContent='';
 qs.forEach(([q,o,a,e],qi)=>{ const d=document.createElement('div'); d.className='qitem'; d.innerHTML=`<p class="q">${qi+1}. ${esc(q)}</p>`;
  const order=shuffle(o.map((_,i)=>i)); order.forEach(i=>{ const t=o[i]; const b=document.createElement('button'); b.type='button'; b.className='btn opt'; b.textContent=t; b.dataset.i=i as unknown as string; b.onclick=()=>{ d.querySelectorAll<HTMLButtonElement>('.opt').forEach(x=>{ const k=+x.dataset.i!; x.disabled=true; if(k===a) x.classList.add('right'); else if(k===i) x.classList.add('wrong');}); const f=document.createElement('p'); f.className='fb'; f.innerHTML=(i===a?'<span class="ok">Ka pai! </span>':'<span class="no">Not quite. </span>')+esc(e); d.appendChild(f); ans++; if(i===a) right++; if(ans===qs.length) $('#qscore').textContent=`${L('You got','Score:','Score:')} ${right} / ${qs.length} ${right===qs.length?'🏆':''}`; }; d.appendChild(b); });
  $('#quiz').appendChild(d); }); }
$('#qagain').onclick=renderQuiz;

/* ============================================================
   11. Tabs, levels, board controls, export
   ============================================================ */
let tab='missions';
const TOOLTABS=['bench','controls','usb','activity'];
function setTab(t: string){ if(t===tab) return; if(ACT&&!TOOLTABS.includes(t)) stopAll(); tab=t; store('fms-tab',t);
 $$('nav.tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===t));
 const work=['missions','build','machines'].includes(t); $('#workArea').hidden=!work; $('#quizTab').hidden=t!=='quiz'; $('#notesTab').hidden=t!=='notes'; $('#lessonsTab').hidden=t!=='lessons'; $('#specsTab').hidden=t!=='specs'; $('#benchTab').hidden=t!=='bench'; $('#controlsTab').hidden=t!=='controls'; $('#usbTab').hidden=t!=='usb'; $('#activityTab').hidden=t!=='activity'; $('#kitTab').hidden=t!=='kit'; window.scrollTo(0,0);
 if(t==='specs'){ if(!$('#specBoardSel').options.length) $('#specBoardSel').innerHTML=$('#boardSel').innerHTML; $('#specBoardSel').value=$('#boardSel').value; renderSpec(); }
 $('#missionPanel').hidden=t!=='missions'; $('#editorPanel').hidden=!(t==='missions'||t==='build'); $('#machinePick').hidden=t!=='machines';
 $('#pause').hidden=$('#stop').hidden=t==='machines'; $('#step').textContent=t==='machines'?'▶ Run once':'⏭ Step'; $('#step').hidden=t==='machines';
 if(t==='machines'){ prepBoard(); renderFbtns(); renderArgs(); say(L('Pick a machine, choose what goes in, then press Run.','Pick a function and its inputs, then press <b>Run</b>.','Select a function and arguments, then Run.')); }
 else if(work&&!ACT){ powerOn(); machineFor('digitalWrite',[]); turboNote(); say(L('Press Run to watch your program.','Press <b>Run</b> to watch your program, or <b>Step</b> to go one line at a time.','Run, or Step one statement at a time.')); }
 if(t==='quiz') renderQuiz();
 setRunUI(); singleUI(); }
$$('nav.tabs button').forEach(b=>b.onclick=()=>setTab(b.dataset.tab!));
$$('[data-go]').forEach(b=>b.addEventListener('click',()=>setTab(b.dataset.go!)));
$('nav.tabs').addEventListener('keydown',e=>{ if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft') return; const bs=$$('nav.tabs button'); const i=bs.indexOf(document.activeElement as El); if(i<0) return; const j=(i+(e.key==='ArrowRight'?1:-1)+bs.length)%bs.length; bs[j].focus(); setTab(bs[j].dataset.tab!); });
function setLevel(lv: string){ level=lv; store('fms-level',lv); document.body.className='lv-'+lv; $$('.levels button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lv===lv));
 renderEditor(); renderMissions(); drawBoard(); if(tab==='machines'){ prepBoard(); renderFbtns(); renderArgs(); } if(tab==='quiz') renderQuiz(); if(!ACT) machineFor(tab==='machines'?mfn:'digitalWrite',tab==='machines'?mvals:[]);
 $('#codeBox').open=lv!=='explorer'; if(typeof boardNote==='function') boardNote(); if(typeof renderSpec==='function'&&$('#specChip')) renderSpec(); if(typeof renderConn==='function'&&$('#conn')) renderConn(); }
$$('.levels button').forEach(b=>b.onclick=()=>setLevel(b.dataset.lv!));
const hb=$('#hold'); const down: (e?: Event) => void=e=>{ if(e&&e.preventDefault) e.preventDefault(); held=true; hb.classList.add('on'); drawBoard(); }, up=()=>{ held=false; hb.classList.remove('on'); drawBoard(); };
hb.addEventListener('pointerdown',down); ['pointerup','pointerleave','pointercancel'].forEach(t=>hb.addEventListener(t,up)); hb.addEventListener('contextmenu',e=>e.preventDefault());
hb.addEventListener('keydown',e=>{ if((e.key===' '||e.key==='Enter')&&!e.repeat) down(e); }); hb.addEventListener('keyup',e=>{ if(e.key===' '||e.key==='Enter') up(); }); hb.addEventListener('blur',up);
w.btn.addEventListener('pointerdown',down); ['pointerup','pointerleave','pointercancel'].forEach(t=>w.btn.addEventListener(t,up));
window.addEventListener('blur',up);
$('#light').addEventListener('input',drawBoard); $('#dark').onclick=()=>{ $('#light').value=8 as unknown as string; drawBoard(); }; $('#bright').onclick=()=>{ $('#light').value=90 as unknown as string; drawBoard(); };
$('#clear').onclick=()=>{ $('#serial').textContent=''; labUpdate(); };
$('#mbaud').onchange=()=>{ labUpdate(); liveMachine(); if(B.serial&&String(B.serial)!==$('#mbaud').value) say(L('The screen speed is different now. Messages will look jumbled.','The Monitor speed no longer matches the board. Text will look like rubbish.','Baud mismatch introduced.'),'warn'); };
$('#newProg').onclick=async()=>{ if(prog.setup.length+prog.loop.length&&!(await confirmBox(L('Clear all your blocks?','Clear the whole program?','Clear the program?')))) return; stopAll(); target='loop'; setProg({setup:[],loop:[]}); };
function codeText(){ return genCode().map(l=>l.t).join('\n')+'\n'; }
$('#copyCode').onclick=async()=>{ const t=codeText(); let ok=false; try{ if(navigator.clipboard&&window.isSecureContext){ await navigator.clipboard.writeText(t); ok=true; } }catch(e){}
 if(!ok){ const ta=document.createElement('textarea'); ta.value=t; ta.setAttribute('readonly',''); ta.style.position='fixed'; ta.style.opacity='0'; document.body.appendChild(ta); ta.select(); try{ ok=document.execCommand('copy'); }catch(e){} ta.remove(); }
 toast(ok?L('Code copied! 📋','Code copied. Paste it into the Arduino IDE.','Copied to clipboard.'):L('Could not copy. Use Download instead.','Copy is blocked here. Use Download .ino instead.','Clipboard blocked; use Download.')); };
let DL: { save(file: { filename: string; data: string }): Promise<unknown> } | null=null; try{ if(window.claude&&typeof window.claude.use==='function') window.claude.use('downloads').then(d=>{DL=d;}).catch(()=>{}); }catch(e){}
$('#dlCode').onclick=async()=>{ if(DL){ try{ await DL.save({filename:'my_sketch.ino',data:codeText()}); toast(L('Saved my_sketch.ino','Downloaded my_sketch.ino','my_sketch.ino downloaded')); }catch(e){ toast(L('Download cancelled.','The download did not happen. Try Copy code instead.','Download declined or blocked.')); } return; }
 const blob=new Blob([codeText()],{type:'text/plain'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='my_sketch.ino'; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },500); toast(L('Saved my_sketch.ino','Downloaded my_sketch.ino','my_sketch.ino downloaded')); };
document.addEventListener('keydown',e=>{ if(!$('#modal').hidden) return; const tg=(e.target as El).tagName; if(['INPUT','SELECT','TEXTAREA','BUTTON'].includes(tg)) return; if(e.key===' '&&$('#workArea').hidden===false&&tab!=='machines'){ e.preventDefault(); if(RUN_ACTIVE()) $('#pause').click(); else $('#run').click(); } });
document.addEventListener('visibilitychange',()=>{ if(document.hidden&&RUN_ACTIVE()&&!ACT!.paused){ ACT!.paused=true; setRunUI(); say(L('Paused while you were away.','Paused because the page was hidden.','Auto-paused (page hidden).')); } });

/* ============================================================
   12. Start up
   ============================================================ */
speed=load('fms-speed','normal'); if(!(speed in SPEED)) speed='normal'; $('#speed').value=speed;
/* Your board: same code, only the voltage changes */
$('#boardSel').innerHTML=Object.entries(BOARDS).map(([k,v])=>`<option value="${k}"${k===board?' selected':''}>${esc(v.name)} · ${v.vcc} V</option>`).join('');
function boardNote(){ $('#boardNote').textContent=L('Every Arduino uses the same code. Pick the one you have!','Same code on every Arduino. Only the voltage changes: HIGH is '+VS()+' on this board.','Same API and pins on all boards. VCC = '+VS()+'; analogRead() defaults to 10 bits (0 to 1023) everywhere.'); }
$('#boardSel').onchange=()=>{ board=$('#boardSel').value; store('fms-board',board); drawBoard(); boardNote(); renderSpec(); renderConn(); if(tab==='machines'&&!ACT){ renderArgs(); } toast(L('Board changed. Same code!','Board: '+BD().name+'. Your code does not change.','Board set to '+BD().name+' ('+VS()+').')); };
boardNote();
/* What is inside your board: no datasheet needed */
$('#specBoardSel').addEventListener('change',()=>{ $('#boardSel').value=$('#specBoardSel').value; $('#boardSel').dispatchEvent(new Event('change')); });
function renderSpec(){ const b=BD(); const miss=[9,10,11].filter(p=>!b.pwm.includes(p));
 $('#specChip').textContent=b.chip+' ('+b.name+')'; $('#specSub').textContent=L('Peek inside the brain','No datasheet needed','Peripheral summary');
 const tile=(ico: string,title: string,body: string,cls?: string)=>`<div class="tile ${cls||''}"><div class="t-h"><span class="t-i" aria-hidden="true">${ico}</span>${title}</div>${body}</div>`;
 const list: (a: string[]) => string=a=>`<ul>${a.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`, tn: (t: string) => string=t=>`<p class="tn">${t}</p>`;
 const T=[
  tile('🧠',L('The brain','Processor','CPU'),`<b>${esc(b.chip)}</b><br>${esc(b.core)} · ${b.mhz} MHz`+tn(L(`It does about ${b.mhz} million tiny steps every second.`,`Its clock ticks ${b.mhz} million times a second.`,`${b.mhz} MHz core clock.`))),
  tile('💾','Memory',`<dl><dt>Flash</dt><dd>${esc(b.flash)}</dd><dt>SRAM</dt><dd>${esc(b.sram)}</dd><dt>EEPROM</dt><dd>${esc(b.eeprom)}</dd></dl>`+tn(L('Flash keeps your program. SRAM is scrap paper that is wiped when the power goes off. EEPROM is a tiny notebook that remembers.','Flash stores your sketch. SRAM holds variables while it runs and forgets when the power goes off. EEPROM keeps data with the power off.','Flash: program memory. SRAM: volatile runtime data. EEPROM: non-volatile data.'))),
  tile('⏱','Timers',list(b.timers)+tn(L('Timers count clock ticks. delay() and dimming use them.','Timers count clock ticks. millis(), delay() and analogWrite (PWM) are built on them.','Hardware counters off the system clock: the core uses one for millis()/delay(), others generate PWM.'))),
  tile('📏',L('Volt meter (ADC)','Analogue to digital (ADC)','ADC'),`${esc(b.ain)} inputs · ${esc(b.adc)}`+tn(L('It turns a voltage into a number from 0 to 1023.','It turns a voltage into a number. analogRead gives 0 to 1023 on every Arduino by default.','reading = V ÷ VCC × 1023 at the default 10-bit setting.'))),
  tile('🎚','DAC',b.dac?esc(b.dac)+tn(L('It can make a real in-between voltage.','It makes a true analogue voltage on that pin.','True analogue output (not PWM).')):L('None','None','None')+tn(L('It fakes in-between levels by switching on and off very fast (PWM).','No true analogue output: analogWrite uses PWM instead.','Analogue output only through PWM.'))),
  tile('🌊',L('Dimmer pins (PWM)','PWM pins (~)','PWM'),`${b.pwm.length} pins: ${b.pwm.join(', ')}`+tn(miss.length?L(`Pin ${miss.join(', ')} can only be fully on or off on this board.`,`Pin ${miss.join(', ')} has no PWM here: digitalWrite works, but analogWrite cannot dim it.`,`No PWM on D${miss.join(', D')}.`):L('Pins 9, 10 and 11 (our LEDs) can all dim.','Pins 9, 10 and 11 (our LEDs) can all use analogWrite to dim.','D9, D10 and D11 are PWM-capable.')),miss.length?'warn':''),
  tile('📡',L('Talking to other things','Communication','Communication'),list(b.comms)),
  tile('⚡',L('Instant alerts (interrupts)','External interrupts','Interrupts'),b.irq?esc(b.irq)+tn(L('These pins can stop the program at once when something happens.','attachInterrupt() works on these pins.','attachInterrupt()-capable pins.')):L('See the board guide','See the board datasheet','See the datasheet')),
  tile('🔌',L('Power','Power and pins','Electrical'),`<b>${b.vcc} V logic</b> · ${esc(b.dig)} digital pins${b.current?'<br>'+esc(b.current):''}`+tn(b.vcc===5?L('HIGH means 5 volts.','HIGH = 5 V on this board.','Logic HIGH ≈ 5 V.'):L('HIGH means 3.3 volts. Never put 5 V on its pins!','HIGH = 3.3 V. Never connect 5 V to its pins: it can damage the board.','3.3 V I/O: do not apply 5 V.')),b.vcc===5?'':'warn')];
 if(b.extras&&b.extras.length) T.push(tile('✨',L('Extra goodies','Extras','Extras'),list(b.extras)));
 $('#spec').innerHTML=`<div class="tiles">${T.join('')}</div><p class="note">✓ ${L('The pins used here (2, 9, 10, 11 and A0) are all on this board.','The pins used in this studio (2, 9, 10, 11 and A0) are all on this board, so your code works unchanged.','All studio pins (D2, D9, D10, D11, A0) are present.')}${L('',' Sources: Arduino store tech specs and the chip makers’ datasheets.',' Sources: Arduino store tech specs; Microchip, Renesas and Nordic datasheets.')}</p>`; }
renderSpec();
/* ---------- what goes where: every connection in plain words (also drives the 3D tracing) ---------- */
const SUP=()=>VCC()===5?'5V':'3.3V';
const LEDINFO: Record<number, { c: string; name: string; wire: string; cA: number }>={9:{c:'#ff4d4d',name:'red',wire:'red',cA:3},10:{c:'#facc15',name:'yellow',wire:'yellow',cA:9},11:{c:'#22c55e',name:'green',wire:'green',cA:15}};
function netInfo(id: string){ const s=SUP();
 const m=/^([DK])(9|10|11)$/.exec(id);
 if(m&&m[1]==='D'){ const p=+m[2], I=LEDINFO[p]; return {c:I.c,title:L(`Pin ${p} to the ${I.name} light`,`D${p} → ${I.name} LED + leg`,`D${p} → LED anode`),steps:[`pin <b>~${p}</b>`,`${I.wire} wire`,`hole <b>${I.cA}h</b>`,`strip ${I.cA} (f to j)`,`LED <b>+ leg</b> (long) in ${I.cA}f`],why:L('When the pin is ON, power flows into the light.','When D'+p+' is HIGH it pushes '+VS()+' into the LED’s + leg (anode).','Pin sources current into the anode.')}; }
 if(m&&m[1]==='K'){ const p=+m[2], I=LEDINFO[p]; return {c:I.c,title:L(`From the ${I.name} light back to GND`,`${I.name} LED − leg → 220 Ω → GND`,`cathode → 220 Ω → GND`),steps:[`LED <b>− leg</b> (short, flat side) in ${I.cA+1}f`,`strip ${I.cA+1}`,`<b>220 Ω</b> from ${I.cA+1}h`,`back <b>− rail</b> (GND)`],why:L('The resistor keeps the light and the pin safe.','The resistor limits the current to about '+MA()+' mA so the LED and the pin stay safe.','I ≈ ('+VS()+' − Vf) ÷ 220 Ω ≈ '+MA()+' mA.')}; }
 if(id==='GND') return {c:'#60a5fa',title:L('The way back (GND)','Ground (GND): the return path','GND net'),steps:['pin <b>GND</b>','black wire','front <b>− rail</b>','link at column 30','back − rail','every resistor'],why:L('Electricity always needs a way back to the board.','Current flows out of a pin and must return to GND to make a complete circuit.','Common return for all loads.')};
 if(id==='5V') return {c:'#ef4444',title:L(`Power (${s})`,`${s} supply rail`,`${s} net`),steps:[`pin <b>${s}</b>`,'red wire','front <b>+ rail</b>','jumpers at 20 and 26','button left leg (20)','light sensor left leg (26)'],why:s==='3.3V'?L('This board uses 3.3 V, so we use the 3.3V pin.','On a 3.3 V board we power the parts from 3.3V, so the input pins never see more than 3.3 V.','3.3 V I/O: supply the divider from 3V3.'):L('This feeds the button and the light sensor.','The supply for the button and the light sensor.','Supply for the input circuits.')};
 if(id==='D2') return {c:'#3b82f6',title:L('Button to pin 2','Button → D2 (with pull-down)','D2 net'),steps:['pin <b>2</b>','blue wire','hole <b>22e</b>','button right leg (22)','<b>10 kΩ</b> pull-down','front − rail'],why:L('Not pressed: pin 2 reads 0. Pressed: it reads 1.','Not pressed: the 10 kΩ pulls D2 down to 0 V (LOW). Pressed: the button joins D2 to '+s+' (HIGH).','Pull-down keeps D2 defined when the switch is open.')};
 if(id==='A0') return {c:'#f59e0b',title:L('Light sensor to A0','Light sensor → A0 (voltage divider)','A0 net'),steps:['pin <b>A0</b>','orange wire','hole <b>28e</b>','light sensor right leg (28)','<b>10 kΩ</b> to front − rail','meter red probe (28b)'],why:L('More light gives a bigger number.','The light sensor and the 10 kΩ make a voltage divider: more light, more volts on A0.','V(A0) = VCC × 10k ÷ (R_LDR + 10k).')};
 return null; }
const PARTINFO: Record<string, { t: string; nets: string[] }>={led9:{t:'Red LED',nets:['D9','K9']},led10:{t:'Yellow LED',nets:['D10','K10']},led11:{t:'Green LED',nets:['D11','K11']},r9:{t:'220 Ω resistor (red LED)',nets:['K9','GND']},r10:{t:'220 Ω resistor (yellow LED)',nets:['K10','GND']},r11:{t:'220 Ω resistor (green LED)',nets:['K11','GND']},button:{t:'Push button',nets:['5V','D2']},rpd:{t:'10 kΩ pull-down resistor',nets:['D2','GND']},ldr:{t:'Light sensor (LDR)',nets:['5V','A0']},rldr:{t:'10 kΩ resistor (divider)',nets:['A0','GND']}};
function describeTrace(info: TraceInfo | null){ if(!info) return null;
 const nets=info.part&&PARTINFO[info.part]?PARTINFO[info.part].nets:(info.nets||[]);
 const blocks=nets.map(netInfo).filter(Boolean) as NonNullable<ReturnType<typeof netInfo>>[]; if(!blocks.length) return null;
 const head=info.part&&PARTINFO[info.part]?`<h4><i style="--c:${blocks[0].c}"></i>${esc(PARTINFO[info.part].t)}: ${L('where each leg goes','where each leg goes','leg connections')}</h4>`:'';
 return head+blocks.map(b=>`<div class="tblk" style="--c:${b.c}">${head?`<b>${b.title}</b>`:`<h4><i style="--c:${b.c}"></i>${b.title}</h4>`}<div class="path">${b.steps.map(x=>`<span>${x}</span>`).join('<em>→</em>')}</div><p class="why">${b.why}</p></div>`).join(''); }
const CIRCUITS=()=>[
 {ids:['D9','K9'],c:'#ff4d4d',t:L('Red light','Red LED on D9','D9 LED'),sub:'D9 → red wire → column 3 → LED + leg · − leg → 220 Ω → GND'},
 {ids:['D10','K10'],c:'#facc15',t:L('Yellow light','Yellow LED on D10','D10 LED'),sub:'D10 → yellow wire → column 9 → LED + leg · − leg → 220 Ω → GND'},
 {ids:['D11','K11'],c:'#22c55e',t:L('Green light','Green LED on D11','D11 LED'),sub:'D11 → green wire → column 15 → LED + leg · − leg → 220 Ω → GND'},
 {ids:['5V','D2'],c:'#3b82f6',t:L('Button','Button on D2','D2 button'),sub:SUP()+' → button (columns 20 to 22) → D2, with 10 kΩ to GND'},
 {ids:['5V','A0'],c:'#f59e0b',t:L('Light sensor','Light sensor on A0','A0 divider'),sub:SUP()+' → light sensor (columns 26 to 28) → A0, with 10 kΩ to GND'},
 {ids:['5V'],c:'#ef4444',t:L('Power',SUP()+' power','Supply'),sub:SUP()+' pin → red wire → + rail'},
 {ids:['GND'],c:'#60a5fa',t:L('The way back','Ground (GND)','GND'),sub:'GND pin → black wire → − rails → every resistor'}];
// 4.9: a breadboard picture replaces the wiring written in words. Each circuit is one group (data-ci) that can be tapped.
function connPicture(sel: string[]){ const X: (c: number) => number=c=>40+(c-1)*19.6, Y: Record<string, number>={hdr:26,plus:66,a:92,b:106,c:120,d:134,e:148,f:176,g:190,minus:222};
 const on: (i: number) => boolean=i=>{ const c=CIRCUITS()[i]; return !!(sel.length&&c.ids.length===sel.length&&c.ids.every(x=>sel.includes(x))); };
 const pins: Record<string, number>={'5V':X(18),'GND':X(6),'D2':X(22),'D9':X(3),'D10':X(9),'D11':X(15),'A0':X(28)};
 const wire=(x1: number,y1: number,x2: number,y2: number,col: string)=>`<path d="M${x1} ${y1} C${x1} ${(y1+y2)/2} ${x2} ${(y1+y2)/2} ${x2} ${y2}" fill="none" stroke="#0003" stroke-width="6" stroke-linecap="round"/><path d="M${x1} ${y1} C${x1} ${(y1+y2)/2} ${x2} ${(y1+y2)/2} ${x2} ${y2}" fill="none" stroke="${col}" stroke-width="4" stroke-linecap="round"/>`;
 const res=(x: number,y1: number,y2: number,label: string)=>`<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="#8a8a8a" stroke-width="2"/><rect x="${x-5}" y="${(y1+y2)/2-13}" width="10" height="26" rx="4" fill="#d9b382" stroke="#8a6a3a"/><line x1="${x-5}" y1="${(y1+y2)/2-6}" x2="${x+5}" y2="${(y1+y2)/2-6}" stroke="#c0392b" stroke-width="2"/><line x1="${x-5}" y1="${(y1+y2)/2}" x2="${x+5}" y2="${(y1+y2)/2}" stroke="#c0392b" stroke-width="2"/><line x1="${x-5}" y1="${(y1+y2)/2+6}" x2="${x+5}" y2="${(y1+y2)/2+6}" stroke="#6b4423" stroke-width="2"/><text x="${x+9}" y="${(y1+y2)/2+4}">${label}</text>`;
 const led=(c: number,col: string)=>`<line x1="${X(c)}" y1="${Y.c}" x2="${X(c)}" y2="${Y.b-4}" stroke="#8a8a8a" stroke-width="2"/><line x1="${X(c+1)}" y1="${Y.c}" x2="${X(c+1)}" y2="${Y.b-4}" stroke="#8a8a8a" stroke-width="2"/><circle cx="${(X(c)+X(c+1))/2}" cy="${Y.b-12}" r="12" fill="${col}" stroke="#0005"/><text x="${X(c)-4}" y="${Y.c+14}">+</text><text x="${X(c+1)-3}" y="${Y.c+14}">−</text>`;
 const G=(i: number,body: string)=>`<g data-ci="${i}" class="${on(i)?'on':''}" role="button" tabindex="0" aria-label="${esc(CIRCUITS()[i].t)}">${body}</g>`;
 let holes=''; for(let c=1;c<=30;c++) for(const r of ['a','b','c','d','e','f','g']) holes+=`<circle class="hole" cx="${X(c)}" cy="${Y[r]}" r="2.2"/>`;
 const ledG=(i: number,pin: string,c: number,col: string)=>G(i,wire(pins[pin],Y.hdr+8,X(c),Y.a,col)+led(c,col)+res(X(c+1),Y.d,Y.minus,'220 Ω'));
 const C=CIRCUITS();
 return `<div class="connPic${sel.length?' sel':''}"><svg viewBox="0 0 640 250" role="group" aria-label="Picture of the breadboard: three LEDs on pins 9, 10 and 11, a button on pin 2 and a light sensor on A0">
 <rect x="24" y="52" width="600" height="188" rx="10" fill="#f1ead6" stroke="#cfc6ac"/><rect x="24" y="158" width="600" height="8" fill="#e2d9c0"/>
 <line x1="34" y1="${Y.plus}" x2="614" y2="${Y.plus}" stroke="#ef4444" stroke-width="3"/><text x="28" y="${Y.plus-6}" style="fill:#ef4444">+</text>
 <line x1="34" y1="${Y.minus}" x2="614" y2="${Y.minus}" stroke="#3b82f6" stroke-width="3"/><text x="28" y="${Y.minus+14}" style="fill:#3b82f6">−</text>${holes}
 <rect x="24" y="6" width="600" height="30" rx="6" fill="#0f766e"/>${Object.entries(pins).map(([n,x])=>`<rect x="${x-6}" y="20" width="12" height="12" fill="#111"/><text x="${x}" y="16" text-anchor="middle" style="fill:#fff">${n==='5V'?SUP():n}</text>`).join('')}
 ${G(5,wire(pins['5V'],Y.hdr+8,X(18),Y.plus,'#ef4444'))}${G(6,wire(pins['GND'],Y.hdr+8,X(6),Y.minus,'#111827'))}
 ${ledG(0,'D9',3,C[0].c)}${ledG(1,'D10',9,C[1].c)}${ledG(2,'D11',15,C[2].c)}
 ${G(3,wire(X(20),Y.plus,X(20),Y.c,'#ef4444')+`<rect x="${X(20)-6}" y="${Y.c-10}" width="${X(22)-X(20)+12}" height="24" rx="4" fill="#374151"/><circle cx="${X(21)}" cy="${Y.c+2}" r="7" fill="#3b82f6"/><text x="${X(21)}" y="${Y.c+30}" text-anchor="middle">button</text>`+wire(pins['D2'],Y.hdr+8,X(22),Y.a,C[3].c)+res(X(23),Y.f,Y.minus,'10 kΩ')+`<line x1="${X(22)}" y1="${Y.f}" x2="${X(23)}" y2="${Y.f}" stroke="#8a8a8a" stroke-width="2"/><line x1="${X(22)}" y1="${Y.c+14}" x2="${X(22)}" y2="${Y.f}" stroke="#8a8a8a" stroke-width="2" stroke-dasharray="3 3"/>`)}
 ${G(4,wire(X(26),Y.plus,X(26),Y.c,'#ef4444')+`<line x1="${X(26)}" y1="${Y.c}" x2="${X(28)}" y2="${Y.c}" stroke="#8a8a8a" stroke-width="2"/><circle cx="${X(27)}" cy="${Y.c}" r="11" fill="#fde68a" stroke="#b45309"/><path d="M${X(27)-6} ${Y.c-3} h4 v6 h4 v-6 h4" fill="none" stroke="#b45309" stroke-width="1.5"/><text x="${X(27)}" y="${Y.c+28}" text-anchor="middle">light sensor</text>`+wire(pins['A0'],Y.hdr+8,X(28),Y.a,C[4].c)+res(X(29),Y.f,Y.minus,'10 kΩ')+`<line x1="${X(28)}" y1="${Y.f}" x2="${X(29)}" y2="${Y.f}" stroke="#8a8a8a" stroke-width="2"/><line x1="${X(28)}" y1="${Y.c}" x2="${X(28)}" y2="${Y.f}" stroke="#8a8a8a" stroke-width="2" stroke-dasharray="3 3"/>`)}
 </svg></div>`; }
function renderConn(sel?: string[]){ sel=sel||(LAB?LAB.selected:[]); $('#conn').innerHTML=connPicture(sel)+CIRCUITS().map((c,i)=>`<button type="button" data-ci="${i}" style="--c:${c.c}" aria-pressed="${!!(sel!.length&&c.ids.length===sel!.length&&c.ids.every(x=>sel!.includes(x)))}"><i></i><span><b>${c.t}</b></span></button>`).join(''); }
$('#conn').addEventListener('click',e=>{ const b=(e.target as El).closest<HTMLElement>('[data-ci]'); if(!b) return; const c=CIRCUITS()[+b.dataset.ci!];
 if(!LAB||labView!=='3d'){ renderConn(b.classList.contains('on')||b.getAttribute('aria-pressed')==='true'?[]:c.ids); return; }
 if(b.getAttribute('aria-pressed')==='true'||b.classList.contains('on')){ LAB.trace([]); return; }
 LAB.trace(c.ids,{nets:c.ids}); $('#labWrap').scrollIntoView({behavior:RM?'auto':'smooth',block:'nearest'}); });
function setLabView(v: string,keep?: boolean){ if(v==='3d'&&!LAB&&!labPending) v='2d'; labView=v; if(!labPending&&!keep) store('fms-labview',v);
 $$('[data-lv3]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lv3===v));
 $('#lab3d').hidden=$('#labBar').hidden=$('#labHint').hidden=v!=='3d'; $('#world').hidden=v!=='2d'; if(LAB&&v==='3d') LAB.resize(); }
/* The 3D engine (studio-lab3d.js) is big, so it is loaded after the page is usable. Until it arrives the 3D view shows a
   short "getting ready" line. attachLab() builds the 3D bench and brings it up to date with everything that happened meanwhile. */
let labPending=!window.FMLab;
function labFail(){ labPending=false; LAB=null; if($('#no3d')) return; const b=$('[data-lv3="3d"]'); b.disabled=true; b.title='3D needs WebGL, which this browser has turned off. The circuit diagram works everywhere.'; $('#boardNote').insertAdjacentHTML('afterend','<p class="note" id="no3d">3D is not available on this computer, so you are seeing the circuit diagram. Everything else works the same.</p>');  if(labView==='3d') setLabView('2d',true); }
function attachLab(){ if(LAB) return true; labPending=false;
 try{ if(!window.FMLab) throw new Error('3D engine missing');
 let qpar=null; try{ qpar=new URLSearchParams(location.search).get('quality'); }catch(e){}
 LAB=window.FMLab.createLab($('#lab3d'),{reducedMotion:RM,quality:qpar==='high'||qpar==='low'?qpar:'auto',describe:describeTrace,onSelect:ids=>renderConn(ids),onPin:k=>toast(L('Pin ','Pin ','Pin ')+k+L(' is not used here.',' is not connected in this circuit.',' unconnected.')),onButton:v=>{ if(v) down(); else up(); },onLamp:()=>{ $('#light').value=+$('#light').value>40?8 as unknown as string:90 as unknown as string; drawBoard(); toast(+$('#light').value>40?L('Lamp ON ☀️','Lamp on: bright','Lamp: bright'):L('Lamp OFF 🌙','Lamp off: dark','Lamp: dark')); }});
}catch(e){ console.error(e); labFail(); return false; }
 for(const [id,fn] of [['#tagsOn','setLabels'],['#partsOn','setParts'],['#flowOn','setFlow']]){ const c=$(id) as El & HTMLInputElement; if(c&&c.checked!==c.defaultChecked) (LAB as unknown as Record<string, (on: boolean) => void>)[fn](c.checked); }
 if($('#xrayBtn').getAttribute('aria-pressed')==='true') LAB.setXray(true);
 setLabView(load<string>('fms-labview','3d')==='2d'?'2d':'3d'); labUpdate(); return true; }
window.FMLabAttach=attachLab; window.FMLabFail=labFail;
if(!labPending) attachLab();
setLabView(load<string>('fms-labview','3d')==='2d'?'2d':'3d');
$$('[data-lv3]').forEach(b=>b.onclick=()=>setLabView(b.dataset.lv3!));
$$('[data-cam]').forEach(b=>b.onclick=()=>{ if(!LAB) return; LAB.setView(b.dataset.cam!); $$('[data-cam]').forEach(x=>x.setAttribute('aria-pressed',x===b)); });
$('#tagsOn').onchange=e=>{ if(LAB) LAB.setLabels((e.target as El).checked); };
$('#xrayBtn').onclick=()=>{ if(!LAB) return; const on=$('#xrayBtn').getAttribute('aria-pressed')!=='true'; $('#xrayBtn').setAttribute('aria-pressed',on); LAB.setXray(on); toast(on?L('X-ray: see the hidden metal strips','X-ray on: the orange strips show which holes are joined','X-ray: breadboard bus strips'):L('X-ray off','X-ray off','X-ray off')); };
renderConn([]);
$('#partsOn').onchange=e=>{ if(LAB) LAB.setParts((e.target as El).checked); };
if(window.matchMedia&&window.matchMedia('(max-width:640px)').matches){ $('#partsOn').checked=false; if(LAB) (LAB as Lab3D).setParts(false); }
$('#flowOn').onchange=e=>{ if(LAB) LAB.setFlow((e.target as El).checked); };
powerOn();
const saved=load<Prog | null>('fms-prog',null); const startMission=MISSIONS.find(x=>x.id===mission)!;
setProg(saved&&(Array.isArray(saved.setup)||Array.isArray(saved.loop))?saved:JSON.parse(JSON.stringify(startMission.start)));
setLevel(level); renderMissions(); machineFor('digitalWrite',[]);
const t0=load('fms-tab','missions'); tab=''; setTab(['missions','build','machines','quiz','notes'].includes(t0)?t0:'missions');
booting=false;
/* ---------- dark mode: follows the device until you choose ---------- */
(function(){ const saved=load<string | null>('fms-theme',null); const sys=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)');
 const apply: (d: boolean) => void=d=>{ document.body.classList.toggle('dark',d); $('#themeBtn').textContent=d?'☀️':'🌙'; $('#themeBtn').setAttribute('aria-pressed',d); const mt=document.querySelector('meta[name="theme-color"]'); if(mt) mt.setAttribute('content',d?'#0b1220':'#0d9488'); };
 apply(saved==null?!!(sys&&sys.matches):saved==='dark');
 if(sys&&sys.addEventListener) sys.addEventListener('change',e=>{ if(load('fms-theme',null)==null) apply(e.matches); });
 $('#themeBtn').onclick=()=>{ const d=!document.body.classList.contains('dark'); apply(d); store('fms-theme',d?'dark':'light'); };
})();
/* ---------- the 1-minute tour: never pops up by itself, a red dot invites new users ---------- */
/* tab labels: icon and word in their own spans, so phones can stack them in the bottom bar */
$$('nav.tabs button').forEach(b=>{ const t=b.textContent.trim(), i=t.indexOf(' '); if(i>0&&!b.querySelector('.ti')) b.innerHTML=`<span class="ti" aria-hidden="true">${t.slice(0,i)}</span><span class="tl">${t.slice(i+1)}</span>`; });
const TOUR=[
 {el:'.levels',t:()=>'Pick your level',p:()=>'Explorer uses friendly words, Builder shows real Arduino names, Coder shows every detail. You can switch any time.'},
 {el:'#mlist',t:()=>'Missions',p:()=>'Each mission has three steps: Use it, change it (Modify), then make your own (Create).'},
 {el:'#editorPanel',t:()=>'Build your program',p:()=>'Add blocks from the coloured buttons. Drag the ⠿ handle to move a block. Undo with ↶ if you make a mistake.'},
 {el:'#run',t:()=>'Run it',p:()=>'Run plays your program. Step goes one block at a time, so you can see each machine think.'},
 {el:'#labWrap',t:()=>'The lab bench',p:()=>'Drag to turn, pinch to zoom. Tap any wire, leg or part to see exactly where it connects. X-ray shows the hidden strips inside the breadboard.'},
 {el:'#connBox',t:()=>'Circuit picture',p:()=>'Every connection in plain words. Tap a line to light up its path on the bench.'}];
let tourI=-1;
function tourShow(i: number){ $$('.tour-hl').forEach(e=>e.classList.remove('tour-hl')); if(i<0||i>=TOUR.length){ tourI=-1; $('#tour').hidden=true; store('fms-toured',1); $('#tourDot').hidden=true; return; }
 tourI=i; const s=TOUR[i], el=$(s.el); if(tab!=='missions'&&(s.el==='#mlist')) setTab('missions'); if(!el||!el.offsetParent){ tourShow(i+1); return; }
 el.classList.add('tour-hl'); el.scrollIntoView({behavior:RM?'auto':'smooth',block:'center'});
 $('#tourT').textContent=s.t(); $('#tourP').textContent=s.p(); $('#tourN').textContent=(i+1)+' of '+TOUR.length; $('#tourNext').textContent=i===TOUR.length-1?'Done':'Next'; $('#tour').hidden=false;
 setTimeout(()=>{ if(tourI!==i) return; const r=el.getBoundingClientRect(), T=$('#tour'), tw=T.offsetWidth, th=T.offsetHeight, vw=innerWidth, vh=innerHeight; let x=Math.min(Math.max(8,r.left+12),vw-tw-8), y=r.bottom+12, up=false; if(y+th>vh-8){ y=Math.max(8,r.top-th-12); up=true; } const hb=(getComputedStyle($('header')).position==='sticky'?$('header').getBoundingClientRect().bottom:0)+8; if(r.height>vh*0.6||r.top<hb){ up=false; y=Math.min(vh-th-8,Math.max(hb,r.top+16)); }
  T.style.left=x+'px'; T.style.top=y+'px'; T.classList.toggle('up',up); T.style.setProperty('--ax',Math.min(tw-30,Math.max(14,r.left+30-x))+'px'); $('#tourNext').focus({preventScroll:true}); },RM?0:380); }
$('#tourBtn').onclick=()=>tourShow(0); $('#tourNext').onclick=()=>tourShow(tourI+1); $('#tourSkip').onclick=()=>tourShow(-1);
$('#tour').addEventListener('keydown',e=>{ if(e.key==='Escape') tourShow(-1); });
if(!load('fms-toured',0)) $('#tourDot').hidden=false;
/* read-only hook for automated tests and curious teachers */
window.FMStudio={quizKey:()=>QZ[level].map(q=>q[1][q[2]]),state:()=>({level,tab,speed,bmode,narrow:NARROW,running:RUN_ACTIVE(),paused:!!(ACT&&ACT!.paused),loops:RUN?RUN!.loops:0,board:JSON.parse(JSON.stringify(B)),held,events:EV.slice(),prog:JSON.parse(JSON.stringify(prog)),progress:JSON.parse(JSON.stringify(progress)),mission,cur:curBlock,act:ACT?ACT!.kind:null}),code:codeText,lint:()=>lintProg(),lab:()=>LAB?LAB.info():null,labView:()=>labView,labPos:k=>LAB?LAB.screenPos(k):null,trace:(ids)=>LAB&&LAB.trace(ids,{nets:ids}),wiring:()=>LAB?LAB.wiring():null};

/* ---------- feedback: a short form that opens a ready-to-send email. No server, nothing stored, no personal data. ---------- */
(function(){ const FB_TO='singholini@gmail.com', box=$('#fbBox'); let ease='', opener: HTMLElement | null=null;
 function device(){ const u=navigator.userAgent||''; const ipad=/iPad/.test(u)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const dev=ipad?'iPad':/iPhone/.test(u)?'iPhone':/Android/.test(u)?(/Mobile/.test(u)?'Android phone':'Android tablet'):/CrOS/.test(u)?'Chromebook':/Windows/.test(u)?'Windows computer':/Mac/.test(u)?'Mac':'Other';
  const br=/Edg\//.test(u)?'Edge':/CriOS|Chrome\//.test(u)?'Chrome':/FxiOS|Firefox\//.test(u)?'Firefox':/Safari\//.test(u)?'Safari':'Other browser';
  const app=(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches)||(navigator as Navigator & { standalone?: boolean }).standalone?'home screen app':'browser';
  return dev+', '+br+', '+app+', screen '+Math.round(innerWidth)+' x '+Math.round(innerHeight)+', 3D '+(LAB?'on':'off'); }
 function text(){ const g=$('#fbGood').value.trim(), f=$('#fbFix').value.trim();
  return 'Function Machines Studio feedback\n\nPart: '+$('#fbPart').value+'\nHow easy (1 to 5): '+(ease||'not chosen')+'\n\nWhat worked well:\n'+(g||'-')+'\n\nWhat to improve:\n'+(f||'-')+'\n\nLevel: '+level+'\nDevice: '+device()+'\n'; }
 function open(){ opener=document.activeElement as HTMLElement | null; box.hidden=false; $('#fbEase button').focus(); }
 function close(){ box.hidden=true; if(opener&&opener.focus) opener.focus(); }
 $('#fbBtn').onclick=open; $('#fbBtn2').onclick=open; $('#fbClose').onclick=close;
 box.addEventListener('click',e=>{ if(e.target===box) close(); });
 box.addEventListener('keydown',e=>{ if(e.key==='Escape'){ e.preventDefault(); close(); } });
 $$('#fbEase button').forEach(b=>b.onclick=()=>{ ease=b.dataset.v!; $$('#fbEase button').forEach(x=>x.setAttribute('aria-pressed',x===b)); });
 $('#fbForm').addEventListener('submit',e=>{ e.preventDefault(); const t=text();
  const href='mailto:'+FB_TO+'?subject='+encodeURIComponent('Function Machines Studio feedback')+'&body='+encodeURIComponent(t);
  window.FMStudio&&(window.FMStudio.lastFeedback=href);
  location.href=href; toast('Your email app should open with the message ready. Thank you!'); });
 $('#fbCopy').onclick=async()=>{ const t=text(); let ok=false;
  try{ await navigator.clipboard.writeText(t); ok=true; }catch(e){ try{ const ta=document.createElement('textarea'); ta.value=t; ta.setAttribute('readonly',''); ta.style.position='fixed'; ta.style.opacity='0'; document.body.appendChild(ta); ta.select(); ok=document.execCommand('copy'); ta.remove(); }catch(_){} }
  toast(ok?'Copied. Paste it into an email to '+FB_TO+'.':'Could not copy here. Please email '+FB_TO+'.'); };
 window.FMFeedback={text,device};
})();
})();
/* ---- TypeScript only: things other scripts put on the page ---- */
/** The 3D lab bench (studio-lab3d.js), as this file calls it. */
interface TraceInfo { part?: string; nets?: string[] }
interface Lab3D { selected: string[]; update(state: object): void; ping(key: string): void; resize(): void; info(): unknown; screenPos(key: string): unknown; setFlow(on: boolean): void; setLabels(on: boolean): void; setParts(on: boolean): void; setTimer(share: number | null, ms?: number): void; setView(view: string): void; setXray(on: boolean): void; trace(ids: string[], options?: { nets: string[] }): unknown; wiring(): unknown }
interface Lab3DOptions { reducedMotion: boolean; quality: string; describe(info: TraceInfo | null): string | null; onSelect(ids: string[]): void; onPin(key: string): void; onButton(down: boolean): void; onLamp(): void }
interface Window { FMLab?: { createLab(el: HTMLElement, options: Lab3DOptions): Lab3D }; FMLabAttach?: () => boolean; FMLabFail?: () => void; FMFeedback?: { text(): string; device(): string }; claude?: { use(name: string): Promise<{ save(file: { filename: string; data: string }): Promise<unknown> }> } }
/** SortableJS (vendor/sortable.min.js), the parts used here. */
interface SortableEvent { item: HTMLElement; from: HTMLElement; to: HTMLElement; newDraggableIndex?: number | null }
interface SortableStatic { (...args: never[]): unknown; create(el: HTMLElement, options: { group?: { name: string; put?: (to: { el: HTMLElement }, from: unknown, el: HTMLElement) => boolean }; onStart?: () => void; onEnd?: (ev: SortableEvent) => void; [option: string]: unknown }): { destroy(): void } }
declare const Sortable: SortableStatic | undefined;
