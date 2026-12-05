/* The agreement screen: shown before anything else on the public site until the agreement is accepted (4.8, 4.9). */
(function(){var A=window.FMAgree,g=document.getElementById('agreeGate')!,$=function(i: string){return document.getElementById(i)!};
function others(v: boolean){document.body.classList.toggle('fms-gate',!!v);for(var i=0;i<document.body.children.length;i++){var c=document.body.children[i] as HTMLElement;if(c!==g&&c.tagName!=='SCRIPT'&&c.tagName!=='STYLE')c.inert=v}}
function show(read?: boolean){g.hidden=false;$('agMain').hidden=false;$('agDeclined').hidden=true;$('agFull').hidden=!read;$('agMore').setAttribute('aria-expanded',read?'true':'false');$('agYes').hidden=$('agNo').hidden=$('agMore').hidden=!!read;$('agClose').hidden=!read;others(true);g.scrollTop=0;(read?$('agClose'):$('agYes')).focus()}
function hide(){g.hidden=true;others(false);if(window.FMModal)window.FMModal.reapply()}
if(window.MutationObserver)new MutationObserver(function(){if(!g.hidden)others(true)}).observe(document.body,{childList:true});
$('agYes').onclick=function(){A!.accept();hide()};
$('agMore').onclick=function(){var f=$('agFull');f.hidden=!f.hidden;(this as HTMLElement).setAttribute('aria-expanded',f.hidden?'false':'true');(this as HTMLElement).textContent=f.hidden?'Read the full agreement':'Hide the full agreement'};
$('agNo').onclick=function(){$('agMain').hidden=true;$('agDeclined').hidden=false;$('agBack').focus()};
$('agBack').onclick=function(){show(false)};
$('agClose').onclick=hide;
window.FMAgreeShow=show;
if(A&&!A.agreed()){g.hidden=false;document.body.classList.add('fms-gate');addEventListener('DOMContentLoaded',function(){if(!A!.agreed())show(false)})}
})();
