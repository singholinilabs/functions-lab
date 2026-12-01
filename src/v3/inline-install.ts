(function(){
 var bar=document.getElementById('installBar')!,go=document.getElementById('installGo')!,no=document.getElementById('installNo')!,msg=document.getElementById('installMsg')!,sub=document.getElementById('installSub')!,ev: InstallPromptEvent | null=null;
 var KEY='fms-install-later',log=function(a: string){try{window.FMActivity&&window.FMActivity.log&&window.FMActivity.log('install',{step:a})}catch(e){}};
 function standalone(){return ((window.matchMedia as typeof matchMedia | undefined)&&matchMedia('(display-mode: standalone)').matches)||(navigator as Navigator & { standalone?: boolean }).standalone===true}
 function snoozed(){try{return Date.now()-(+localStorage.getItem(KEY)!||0)<3*864e5}catch(e){return false}}
 function show(){if(standalone()||snoozed())return;bar.classList.add('on');log('shown')}
 function hide(){bar.classList.remove('on')}
 window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();ev=e as InstallPromptEvent;go.hidden=false;show()});
 window.addEventListener('appinstalled',function(){hide();log('installed')});
 go.addEventListener('click',function(){if(!ev)return hide();ev.prompt();ev.userChoice.then(function(c){log(c&&c.outcome||'closed');ev=null;hide()})});
 no.addEventListener('click',function(){try{localStorage.setItem(KEY,String(Date.now()))}catch(e){}hide();log('later')});
 /* iPhone and iPad: Safari has no install event, so show the two taps instead */
 var ua=navigator.userAgent,ios=/iPad|iPhone|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 if(ios&&location.protocol==='https:'){msg.textContent='Add Function Machines Studio to your Home Screen';sub.textContent='Tap the Share button, then "Add to Home Screen".';go.hidden=true;setTimeout(show,2500)}
 window.FMInstall={show:function(){try{localStorage.removeItem(KEY)}catch(e){}bar.classList.add('on')},canPrompt:function(){return !!ev}};
})();
/** The browser's install offer (Chrome, Edge and Android). Not in the standard DOM types yet. */
interface InstallPromptEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
