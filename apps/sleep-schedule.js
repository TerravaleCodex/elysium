import {auth} from './avalon/account.js';
import {rememberedToken} from './device-auth.js';
const API='https://elysium-api.hu-cz-yeovil.workers.dev/sleep/preference';
const AUTH='https://ep-nameless-dew-bg4f856m.neonauth.c-9.eu-central-1.aws.neon.tech/elysium/auth';
const valid=v=>typeof v==='string'&&/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(v);
async function token(){
 const jwt=t=>{try{return /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(t)&&JSON.parse(atob(t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).exp>Date.now()/1000+30}catch{return false}};
 try{
  const s=await auth.getSession();
  if(s.data?.user&&!s.error){
   let t=[s.data.session?.access_token,s.data.session?.token].find(jwt);
   if(!t){const r=await fetch(AUTH+'/token',{credentials:'include',cache:'no-store'});if(r.ok){const b=await r.json();t=[b.token,b.data?.token].find(jwt)}}
   if(!t&&typeof auth.getJWTToken==='function'){const x=await auth.getJWTToken();if(jwt(x))t=x}
   if(t)return t;
  }
 }catch{}
 const t=await rememberedToken();if(!t)throw Error('Reconnect Cerberus');return t;
}
let data=null,revision=null,epoch=0,readBusy=false,writeBusy=false,error='Checking private sleep window…',listeners=new Set();
const emit=()=>listeners.forEach(fn=>fn());
async function request(body){
 const r=await fetch(API,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+await token(),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store'});
 if(!r.ok)throw Error(r.status===409?'Changed on another device. Refresh and retry.':r.status===401||r.status===403?'Reconnect Cerberus':'Sleep preference unavailable');
 return r.json();
}
export function currentSleep(){return data}
export function onSleep(fn){listeners.add(fn);return()=>listeners.delete(fn)}
export async function refreshSleep(){
 if(readBusy||writeBusy)return;
 readBusy=true;const before=epoch;
 try{const r=await request();if(before!==epoch||writeBusy)return;const changed=revision!==r.revision||error;revision=r.revision;data=r.data;error='';if(changed)emit()}
 catch(e){if(before===epoch){error=e.message;emit()}}finally{readBusy=false}
}
export function bindSleep(root,lastNight){
 if(!root)return;
 root.innerHTML='<form class="sleep-window"><div><strong>Preferred sleep window</strong><p>Shown only on the Chronos clock. Separate from actual sleep records.</p></div><div class="sleep-times"><label>Bedtime<input name="start" type="time" required></label><label>Wake up<input name="end" type="time" required></label></div><div class="sleep-actions"><button>Save window</button><button type="button" data-clear>Clear</button>'+(lastNight?'<button type="button" data-last>Use last recorded night</button>':'')+'</div><small role="status"></small><button type="button" data-review hidden>Review current cloud version</button></form>';
 const f=root.querySelector('form'),status=f.querySelector('[role=status]');let dirty=false,expected=revision;
 function paint(){
  if(!root.isConnected){listeners.delete(paint);return}
  if(!dirty){f.elements.start.value=data?.start||'';f.elements.end.value=data?.end||'';expected=revision}
  f.querySelector('[data-review]').hidden=!(dirty&&expected!==revision);status.textContent=error|| (dirty?'Unsaved change':data?'Synced privately':'No preferred window set');
  f.querySelector('button:not([type])').disabled=revision===null||writeBusy;
  f.querySelector('[data-clear]').disabled=revision===null||writeBusy||!data;
 }
 f.querySelector('[data-review]').onclick=()=>{if(confirm('Review the current cloud window? Unsaved times will be cleared.')){dirty=false;paint()}};
 f.oninput=()=>{dirty=true;paint()};
 f.querySelector('[data-last]')?.addEventListener('click',()=>{f.elements.start.value=lastNight.start.slice(11,16);f.elements.end.value=lastNight.end.slice(11,16);dirty=true;paint()});
 async function commit(next){
  if(writeBusy||revision===null)return;
  if(next&&(!valid(next.start)||!valid(next.end)||next.start===next.end)){status.textContent='Choose two different times.';return}
  writeBusy=true;epoch++;paint();
  try{const r=await request({revision:expected,data:next});revision=r.revision;data=r.data;dirty=false;error='';emit()}
  catch(e){status.textContent=e.message;error=e.message;dirty=true;setTimeout(()=>void refreshSleep(),1000)}
  finally{writeBusy=false;paint()}
 }
 f.onsubmit=e=>{e.preventDefault();e.stopPropagation();void commit({start:f.elements.start.value,end:f.elements.end.value})};
 f.querySelector('[data-clear]').onclick=()=>{if(confirm('Clear the preferred sleep window in both apps?'))void commit(null)};
 listeners.add(paint);paint();
}
let started=false;
export function startSleep(){if(started)return;started=true;void refreshSleep();window.addEventListener('focus',refreshSleep);window.addEventListener('online',refreshSleep);setInterval(()=>{if(!document.hidden)void refreshSleep()},30000)}

export {token as ownerToken};
