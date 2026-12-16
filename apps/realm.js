import {auth,rpc} from './avalon/account.js';
export {auth,rpc};
export const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const uid=()=>crypto.randomUUID();
export const day=d=>{const x=d||new Date();return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
export const money=n=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(n/100);
export const pence=n=>Math.round(Number(n)*100);
export async function connect(realm,initial,render){
 let account,revision=0,state,dirty=false,busy=false,timer,blocked=false,retry=2000;
 const status=t=>$('#sync').textContent=t;
 const draft=()=>realm+'.pending.'+account;
 const retain=()=>{try{localStorage.setItem(draft(),JSON.stringify({revision,state}));return true}catch{return false}};
 function schedule(ms=700){clearTimeout(timer);if(dirty&&!blocked)timer=setTimeout(save,ms)}
 async function save(){if(!account||!dirty||busy||blocked)return;busy=true;const snapshot=structuredClone(state);try{status('Saving…');const r=await rpc('realm_save',{target:realm,expected_account:account,expected_revision:revision,snapshot});if(!r.saved){blocked=true;throw Error('Another device saved first. Export pending data before reloading.')}revision=r.revision;dirty=JSON.stringify(snapshot)!==JSON.stringify(state);retry=2000;if(dirty){retain();schedule()}else{localStorage.removeItem(draft());status('Synced privately')}}catch(e){status(e.message+(retain()?' · draft retained':' · keep tab open'));retry=Math.min(60000,retry*2);schedule(retry)}finally{busy=false}}
 $('#signin').onclick=()=>location.assign('../../cerberus/');
 try{const remote=await rpc('realm_read',{target:realm});account=remote.account;revision=remote.revision;state=remote.payload||structuredClone(initial);const pending=JSON.parse(localStorage.getItem(draft())||'null');if(pending?.state){state=pending.state;dirty=true;blocked=pending.revision!==revision;status(blocked?'Conflict · pending data restored':'Pending data restored');schedule()}else status('Synced privately');$('#signin').textContent='Sign out';$('#signin').onclick=async()=>{if(dirty&&!retain()){status('Cannot retain pending edits');return}await auth.signOut();location.reload()};$('#syncnow').hidden=false;$('#syncnow').onclick=save;$('#export').hidden=false;$('#export').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));a.download=realm+'-private-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};$('#locked').hidden=true;$('#workspace').hidden=false;render(state,()=>{dirty=true;retain();schedule()});window.addEventListener('online',()=>schedule(0));window.addEventListener('pagehide',()=>{if(dirty)retain()});setInterval(async()=>{if(dirty||busy||document.hidden||document.activeElement?.matches('input,textarea,select'))return;try{const r=await rpc('realm_read',{target:realm});if(r.account!==account){location.reload();return}if(!dirty&&!busy&&r.revision!==revision){revision=r.revision;state=r.payload||structuredClone(initial);render(state,()=>{dirty=true;retain();schedule()})}}catch{}},15000)}catch(e){status(e.message);$('#locked').textContent='Private workspace. Authenticate through Cerberus to continue.'}
}
