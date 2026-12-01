/* Test mode: only loaded when the address ends with ?test=1 */
if(new URLSearchParams(location.search).get('test')==='1'){ try{ const m=await import('./studio-test.js'); m.startTestPanel({ version:(document.getElementById('appVersion')!.textContent!.match(/version ([0-9.]+)/)||[])[1]||'' }); }catch(e){ console.error(e); } }
export {};
