import {esc} from '../realm.js?v=3';
import {ownerToken} from '../sleep-schedule.js?v=1535';
const api='https://elysium-api.hu-cz-yeovil.workers.dev/eir/files';
async function call(path='',method='GET',file){
 const headers={Authorization:'Bearer '+await ownerToken()};
 if(file)headers['X-File-Name']=encodeURIComponent(file.name);
 const r=await fetch(api+path,{method,headers,body:file,cache:'no-store',credentials:'omit',redirect:'error'});
 if(!r.ok)throw Error((await r.json()).error||'Private files unavailable. Check Cerberus and try again.');
 return r;
}
export function files(root){
 root.innerHTML=`<section><h2>Private documents</h2><p>PDF, JPG or PNG · up to 10 MB each</p><form id="upload"><input required type="file" aria-label="Choose document" accept=".pdf,.png,.jpg,.jpeg"><button class="primary">Upload document</button></form><p role="status"></p><div id="docs"></div></section>`;
 const docs=root.querySelector('#docs'),msg=root.querySelector('[role=status]'),form=root.querySelector('form');
 async function run(task){
  docs.inert=true;form.inert=true;msg.textContent='Connecting…';
  try{await task()}catch(err){msg.textContent=err.message}finally{docs.inert=false;form.inert=false}
 }
 async function load(){
  const list=await (await call()).json();
  msg.textContent=list.length?'':'No documents uploaded.';
  docs.innerHTML=list.sort((a,b)=>b.uploaded.localeCompare(a.uploaded)).map(x=>`<article><h3>${esc(x.name)}</h3><p>${esc(x.uploaded.slice(0,10))} · ${Math.ceil(x.size/1024)} KB</p><button data-get="${esc(x.id)}">Download</button> <button data-del="${esc(x.id)}">Remove</button></article>`).join('');
  docs.onclick=e=>{
   const {get,del}=e.target.dataset,x=list.find(o=>o.id===(get||del));if(!x)return;
   if(del&&confirm('Permanently remove this document?'))run(async()=>{await call('/'+del+'?remove','POST');await load()});
   if(get)run(async()=>{
    const blob=await (await call('/'+get)).blob(),a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download=x.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);msg.textContent='';
   });
  };
 }
 form.onsubmit=e=>{
  e.preventDefault();const file=form.querySelector('input').files[0];
  if(file.size>10485760){msg.textContent='Choose a file up to 10 MB.';return}
  run(async()=>{await call('','POST',file);form.reset();await load();msg.textContent='Uploaded privately.'});
 };
 run(load);
}
