import {ataraxia} from "./ataraxia.js";
// Cerberus: all backup routes require a Neon-verified owner JWT.
const DATA_API="https://ep-nameless-dew-bg4f856m.apirest.c-9.eu-central-1.aws.neon.tech/elysium/rest/v1";
const ORIGIN="https://terravalecodex.github.io",CHUNK=8*1024*1024,MAX=8*1024*1024*1024;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
// Device credentials are opaque 256-bit secrets, validated by Neon on every request.
function deviceSecret(request){const m=/^Bearer device\.([a-f0-9]{64})$/.exec(request.headers.get("Authorization")||"");return m?.[1]||null}
// The managed REST gateway may require a JWT even for the device role.
// Only a rejected gateway request can retry. Never replay an ambiguous write.
const DEVICE_API="https://br-curly-cake-bger0i8j-cerberusdevice.compute.c-9.eu-central-1.aws.neon.tech/";
async function deviceRequest(secret,action,body={}){
 const res=await fetch(DATA_API+"/rpc/cerberus_device_"+action,{method:"POST",redirect:"error",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({device_secret:secret,...body})});
 if(res.status!==401||(await res.clone().json().catch(()=>null))?.code!=="PGRST302")return res;
 return fetch(DEVICE_API+action,{method:"POST",redirect:"error",headers:{Authorization:"Bearer device."+secret,"Content-Type":"application/json"},body:JSON.stringify(body)});
}
function dataRpc(request,name,args={}){
 const secret=deviceSecret(request);
 if(secret)return deviceRequest(secret,"rpc",{operation:name,args});
 return fetch(DATA_API+"/rpc/"+name,{method:"POST",headers:{Authorization:request.headers.get("Authorization")||"","Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(args)});
}
async function checkDevice(secret){
 try{
  const res=await deviceRequest(secret,"check");
  if(!res.ok){
   const error=await res.json().catch(()=>({}));
   const code=/^[A-Z0-9_]{4,16}$/.test(error?.code)?error.code:"upstream";
   return {status:503,reason:code,http:res.status};
  }
  const valid=await res.json();
  return {status:valid===true?200:valid===false?401:503};
 }catch{return {status:503,reason:"unavailable"}}
}
async function owner(request){
 const secret=deviceSecret(request);if(secret)return (await checkDevice(secret)).status;
 const bearer=request.headers.get("Authorization");
 if(!bearer||!/^Bearer [A-Za-z0-9_.-]+$/.test(bearer)||bearer.length>12000)return 401;
 try{const res=await fetch(DATA_API+"/rpc/cerberus_owner",{method:"POST",headers:{Authorization:bearer,"Content-Type":"application/json",Accept:"application/json"},body:"{}"});if(!res.ok)return [401,403].includes(res.status)?401:503;return (await res.json())===true?200:403}catch{return 503}
}
const STORAGE_LIMIT=10000000000,STORAGE_CAP=9500000000;
async function vaultUsage(vault){let bytes=0,count=0,cursor;do{const page=await vault.list({limit:1000,cursor});for(const o of page.objects){bytes+=o.size;count++}cursor=page.truncated?page.cursor:undefined}while(cursor);return {bytes,count,limit:STORAGE_LIMIT,cap:STORAGE_CAP}}
async function fitsVault(vault,key,size){const old=await vault.head(key);return (await vaultUsage(vault)).bytes-(old?.size||0)+size<=STORAGE_CAP}
async function readBounded(request,max){const reader=request.body?.getReader();if(!reader)throw Error("Missing body");let n=0,parts=[];try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>max){await reader.cancel();throw Error("Body too large")}parts.push(value)}const bytes=new Uint8Array(n);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.byteLength}return bytes}finally{reader.releaseLock()}}
export default{async fetch(request,env){
 const url=new URL(request.url),origin=request.headers.get("Origin"),headers={"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Vary":"Origin"};
 if(origin===ORIGIN)headers["Access-Control-Allow-Origin"]=ORIGIN;
 const respond=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
 if(origin&&origin!==ORIGIN)return respond({error:"Forbidden origin"},403);
 if(request.method==="OPTIONS"){if(origin!==ORIGIN)return respond({error:"Forbidden origin"},403);return new Response(null,{status:204,headers:{...headers,"Access-Control-Allow-Methods":"GET, PUT, POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type, Authorization, X-File-Name","Access-Control-Max-Age":"600"}})}
 if(["/ataraxia","/ataraxia/feed","/ariadne"].includes(url.pathname))return ataraxia(request,env,respond,owner,dataRpc,readBounded);
 if(url.pathname==='/eir/calendar'&&request.method==='GET'){
  const status=await owner(request);
  if(status!==200)return respond({},status);
  try{
   const r=await dataRpc(request,'realm_read',{target:'eir'});
   if(!r.ok)return respond({},503);
   const state=await r.json();
   const visits=state.payload?.Appointments||[];
   return respond(visits.filter(x=>x.share===true&&/^\d{4}-\d\d-\d\d$/.test(x.date)).map(x=>{
    const t=/^([01]\d|2[0-3]):[0-5]\d$/.test(x.time)?x.time:'';
    return {date:x.date,time:t,duration:Math.max(1,Math.min(1440,Number(x.duration)||30))};
   }));
  }catch{return respond({},503)}
 }
 if(url.pathname==='/mnemosyne/state'&&['GET','POST'].includes(request.method)){
  const status=await owner(request);
  if(status!==200)return respond({},status);
  const key='private/mnemosyne/v1.json';
  try{
   const old=await env.VAULT.get(key);
   const state=old?await old.json():{revision:'',payload:null};
   if(request.method==='GET')return respond({...state,account:'owner'});
   let bytes;
   try{bytes=await readBounded(request,3000000)}catch{return respond({error:'Notebook exceeds 3 MB of text.'},413)}
   const {expected_revision,snapshot}=JSON.parse(new TextDecoder().decode(bytes));
   if(expected_revision!==state.revision)return respond({saved:false});
   if(!Array.isArray(snapshot?.notes)||!Array.isArray(snapshot.books))return respond({},400);
   const revision=crypto.randomUUID();
   const saved=await env.VAULT.put(key,JSON.stringify({revision,payload:snapshot}),{onlyIf:old?{etagMatches:old.etag}:{etagDoesNotMatch:'*'}});
   return respond({saved:!!saved,revision});
  }catch{return respond({},503)}
 }
 const libraryPath=url.pathname.match(/^\/(eir|mnemosyne)\/files(?:\/([^/]+))?$/);
 if(libraryPath){
  const status=await owner(request);
  if(status!==200)return respond({},status);
  const prefix='private/'+libraryPath[1]+'/documents/',id=libraryPath[2]||'';
  if(id&&!uuid.test(id))return respond({},404);
  try{
   if(request.method==='GET'&&!id){
    let cursor;const files=[];
    do{
     const page=await env.VAULT.list({prefix,cursor,include:['customMetadata']});
     for(const o of page.objects)files.push({id:o.key.slice(prefix.length),name:decodeURIComponent(o.customMetadata.name),size:o.size,uploaded:o.uploaded});
     cursor=page.truncated?page.cursor:undefined;
    }while(cursor);
    return respond(files);
   }
   if(request.method==='GET'&&id){
    const o=await env.VAULT.get(prefix+id);
    if(!o)return respond({},404);
    return new Response(o.body,{headers:{...headers,'Content-Type':'application/octet-stream','Content-Disposition':'attachment','Content-Security-Policy':"default-src 'none'"}});
   }
   if(request.method==='POST'&&id&&url.search==='?remove'){
    await env.VAULT.delete(prefix+id);return respond({removed:true});
   }
   if(request.method==='POST'&&!id){
    const name=encodeURIComponent(decodeURIComponent(request.headers.get('X-File-Name')||'').replace(/[\/\\\x00-\x1f]/g,'_'));
    if(!name||name.length>800)return respond({error:'Use a shorter file name.'},400);
    let bytes;
    try{bytes=await readBounded(request,10*1024*1024)}catch{return respond({error:'Choose a file up to 10 MB.'},413)}
    const sig=Array.from(bytes.slice(0,8)).map(b=>b.toString(16).padStart(2,'0')).join('');
    const textFile=libraryPath[1]==='mnemosyne'&&/\.(txt|md|csv)$/i.test(name);
    if(!textFile&&![['.pdf','255044462d'],['.png','89504e470d0a1a0a'],['.jpg','ffd8ff'],['.jpeg','ffd8ff']].some(([ext,magic])=>name.toLowerCase().endsWith(ext)&&sig.startsWith(magic)))return respond({error:'Unsupported file type.'},400);
    const key=prefix+crypto.randomUUID();
    if(!await fitsVault(env.VAULT,key,bytes.length))return respond({error:'Storage limit reached.'},507);
    await env.VAULT.put(key,bytes,{customMetadata:{name}});
    return respond({saved:true,id:key.slice(prefix.length)});
   }
   return respond({},405);
  }catch{return respond({},503)}
 }
 // Owner-only shared preferred sleep window. No sleep logs or notes are stored here.
 if(url.pathname==="/sleep/preference"&&["GET","POST"].includes(request.method)){
  const status=await owner(request);if(status!==200)return respond({error:"Cerberus required"},status);
  const key="private/sleep-preference/v1.json";
  try{
   const old=await env.VAULT.get(key),previous=old?await old.json():{revision:"",data:null};
   if(request.method==="GET")return respond(previous);
   const input=JSON.parse(new TextDecoder().decode(await readBounded(request,2048)));
   if(input.revision!==previous.revision)return respond({error:"Sleep preference changed. Refresh first."},409);
   const data=input.data;
   const valid=v=>typeof v==="string"&&/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(v);
   if(data!==null&&(!data||!valid(data.start)||!valid(data.end)||data.start===data.end))return respond({error:"Choose different valid times."},400);
   const next={revision:crypto.randomUUID(),data:data===null?null:{start:data.start,end:data.end}};
   const result=await env.VAULT.put(key,JSON.stringify(next),{onlyIf:old?{etagMatches:old.etag}:{etagDoesNotMatch:"*"}});
   return result?respond(next):respond({error:"Sleep preference changed. Refresh first."},409);
  }catch{return respond({error:"Sleep preference unavailable"},503)}
 }
 // Uploaded artwork is private until referenced by the live schedule.
 if(url.pathname==="/zion/covers"&&request.method==="POST"){
  const status=await owner(request);if(status!==200)return respond({error:"Reconnect Cerberus"},status);
  let bytes;
  try{bytes=await readBounded(request,512000)}catch{return respond({error:"Cover exceeds 500 KB"},413)}
  const sig=new TextDecoder().decode(bytes.slice(0,16));
  if(!sig.startsWith("RIFF")||!/^WEBPVP8[ LX]/.test(sig.slice(8)))return respond({error:"Invalid WebP"},400);
  const id=crypto.randomUUID(),key="private/zion/covers/"+id;
  if(!await fitsVault(env.VAULT,key,bytes.length))return respond({error:"Storage limit reached"},507);
  await env.VAULT.put(key,bytes);
  return respond({id});
 }
 if(request.method==="GET"&&url.pathname.startsWith("/zion/covers/")){
  const id=url.pathname.slice("/zion/covers/".length);
  if(!uuid.test(id))return respond({},404);
  if(request.headers.has("Authorization")){
   const status=await owner(request);if(status!==200)return respond({},status);
  }else{
   const feed=await env.VAULT.get("public/haruki/schedule-v1.json","json");
   if(!Object.values(feed?.weeks||{}).some(list=>list.some(e=>e.art===url.origin+url.pathname)))return respond({},404);
  }
  const obj=await env.VAULT.get("private/zion/covers/"+id);
  return obj?new Response(obj.body,{headers:{...headers,"Content-Type":"image/webp","Content-Security-Policy":"default-src 'none'"}}):respond({},404);
 }
 // Private owner workspace, entirely separate from the public weekly feed.
 if(url.pathname==="/zion/private"&&["GET","POST"].includes(request.method)){
  const status=await owner(request);
  if(status!==200)return respond({error:"Cerberus required"},status);
  const key="private/zion/v1.json";
  try{
   const old=await env.VAULT.get(key);
   const snapshot=old?await old.json():{revision:"",data:null};
   if(request.method==="GET")return respond(snapshot);
   const req=JSON.parse(new TextDecoder().decode(await readBounded(request,2000000)));
   if(req.revision!==snapshot.revision)return respond({error:"Revision changed"},409);
   const data={};
   for(const k of ["streamPlans","creators","streamLinks","games"]){
    const rows=k==="games"&&req.data?.games===undefined?snapshot.data?.games||[]:req.data?.[k];
    if(!Array.isArray(rows)||rows.some(x=>!x||typeof x.id!=="string"||!x.id)||new Set(rows.map(x=>x.id)).size!==rows.length)return respond({error:"Invalid records"},400);
    data[k]=rows;
   }
   const revision=crypto.randomUUID();
   const result=await env.VAULT.put(key,JSON.stringify({revision,data}),{onlyIf:old?{etagMatches:old.etag}:{etagDoesNotMatch:"*"}});
   return result?respond({revision,saved:true}):respond({error:"Revision changed"},409);
  }catch{return respond({error:"Unable to sync Zion"},503)}
 }
 if(url.pathname==="/haruki/schedule"&&["GET","POST"].includes(request.method)){
  const key="public/haruki/schedule-v1.json";
  if(request.method==="POST"){
   const status=await owner(request);if(status!==200)return respond({error:"Reconnect Cerberus"},status);
  }
  try{
   const old=await env.VAULT.get(key);
   const feed=old?await old.json():{revision:"",weeks:{}};
   if(request.method==="GET")return respond(feed);
   const body=JSON.parse(new TextDecoder().decode(await readBounded(request,64000)));
   if(body.revision!==feed.revision)return respond({error:"Schedule changed. Refresh before publishing."},409);
   const {week,events}=body;
   if(!/^20\d\d-\d\d-\d\d$/.test(week)||new Date(week).getUTCDay()!==1||!Array.isArray(events)||events.length>70)return respond({error:"Invalid week"},400);
   const clean=events.map(e=>{
    const event={};
    for(const field of ["title","game","guest","profile","art","status","at"]){
     const v=e[field]??"";
     if(typeof v!=="string"||v.length>500)throw Error();
     event[field]=v.trim();
    }
    for(const u of [event.profile,event.art])if(u&&new URL(u).protocol!=="https:")throw Error();
    const stamp=new Date(event.at),local=stamp.toLocaleDateString("sv-SE",{timeZone:"Europe/London"});
    if(!event.title||stamp.toISOString()!==event.at||!(Date.parse(local)>=Date.parse(week)&&Date.parse(local)<Date.parse(week)+604800000)||!["Published","Cancelled","Rescheduled","Surprise"].includes(event.status))throw Error();
    return event;
   });
   if(clean.length)feed.weeks[week]=clean;else delete feed.weeks[week];
   feed.revision=crypto.randomUUID();
   const written=await env.VAULT.put(key,JSON.stringify(feed),{onlyIf:old?{etagMatches:old.etag}:{etagDoesNotMatch:"*"}});
   return written?respond(feed):respond({error:"Schedule changed. Refresh first."},409);
  }catch{return respond({error:"Schedule unavailable or invalid event details"},400)}
 }
 // Optional synthetic check. Never read a user credential or expose upstream response bodies.
 if(request.method==="GET"&&url.pathname==="/health"&&url.searchParams.has("devices")){
  const probe=await checkDevice("0".repeat(64));
  return respond({deviceValidation:probe.status===401?"ready":"unavailable",http:probe.http,reason:probe.reason},probe.status===401?200:503)
 }
 if(request.method==="GET"&&["/","/health"].includes(url.pathname)){let storage="unavailable";try{if(env.VAULT){await env.VAULT.list({limit:1});storage="connected"}}catch{}return respond({service:"elysium-api",mode:"owner-sync",storage,authentication:"owner-verification",trustedDevices:true,sync:true,manualBackup:true},storage==="connected"?200:503)}
 if(url.pathname==="/session"&&request.method==="GET"){const status=await owner(request);return respond({authorized:status===200},status)}
 // Narrow device API; the database validates the credential again for every operation.
 if(url.pathname==="/device/rpc"&&request.method==="POST"){
  const secret=deviceSecret(request);if(!secret)return respond({error:"Trusted device required"},401);
  const status=await owner(request);if(status!==200)return respond({error:"Trusted device unavailable"},status);
  try{
   const body=JSON.parse(new TextDecoder().decode(await readBounded(request,5*1024*1024)));
   const allowed=new Set(["realm_read","realm_save","avalon_read","avalon_save","chronos_finance_feed"]);
   if(!allowed.has(body.operation)||!body.args||typeof body.args!=="object"||Array.isArray(body.args))return respond({error:"Operation not permitted"},403);
   const result=await dataRpc(request,body.operation,body.args);
   if(!result.ok){if([401,403].includes(result.status))return respond({error:"Application access denied"},403);return respond({error:"Private application request failed"},result.status===400?400:503)}
   return respond(await result.json());
  }catch{return respond({error:"Private application request failed"},503)}
 }
 if(url.pathname==="/device/forget"&&request.method==="POST"){
  const secret=deviceSecret(request);if(!secret)return respond({error:"Trusted device required"},401);
  try{const res=await deviceRequest(secret,"forget");if(!res.ok)return respond({error:"Device revocation unavailable"},503);return respond({forgotten:true})}catch{return respond({error:"Device revocation unavailable"},503)}
 }
 if(url.pathname==="/storage"&&request.method==="GET"){const status=await owner(request);if(status!==200)return respond({error:"Owner authentication required"},status);try{return respond(await vaultUsage(env.VAULT))}catch{return respond({error:"Storage usage unavailable"},503)}}
 if(url.pathname==="/eden/moves"&&["GET","POST"].includes(request.method)){
 const status=await owner(request);if(status!==200)return respond({error:"Owner authentication required"},status);
 try{const res=await dataRpc(request,"elysium_sync_read",{});if(!res.ok)return respond({error:"Cloud state unavailable"},503);const remote=await res.json(),revision=remote.revision;if(!revision)return respond({revision:0,moves:[]});const prefix="private/eden-moves/"+revision+"/";
 if(request.method==="POST"){const body=JSON.parse(new TextDecoder().decode(await readBounded(request,65536)));if(body.revision!==revision)return respond({error:"Cloud revision changed"},409);if(!Array.isArray(body.moves)||body.moves.length>100)return respond({error:"Invalid moves"},400);const ids=new Set((remote.payload?.workspace?.workspace?.media||[]).map(m=>String(m.id)));for(const m of body.moves){if(!ids.has(m.id)||typeof m.board!=="string"||!m.board.trim()||m.board.length>250)return respond({error:"Invalid image or board"},400)}for(const m of body.moves){const key=prefix+encodeURIComponent(m.id),value=JSON.stringify({id:m.id,board:m.board});if(!await fitsVault(env.VAULT,key,new TextEncoder().encode(value).length))return respond({error:"Storage limit reached"},507);await env.VAULT.put(key,value)}return respond({saved:true,revision})}
 let cursor,moves=[];do{const list=await env.VAULT.list({prefix,cursor,limit:1000});for(const o of list.objects){const obj=await env.VAULT.get(o.key);if(obj)moves.push(await obj.json())}cursor=list.truncated?list.cursor:undefined}while(cursor);return respond({revision,moves});
 }catch{return respond({error:"Move sync unavailable"},503)}}
 const appRoute=url.pathname.match(/^\/apps\/(avalon|styx|naberius)\/sync$/);
 if(appRoute&&["GET","POST"].includes(request.method)){
 const status=await owner(request);if(status!==200)return respond({error:"Owner authentication required"},status);
 try{
 const rpc=(name,body)=>dataRpc(request,name,body);
 const app_name=appRoute[1];
 if(request.method==="GET"){const res=await rpc("elysium_app_read",{app_name});if(!res.ok)return respond({error:"App state unavailable"},503);return respond(await res.json())}
 const body=JSON.parse(new TextDecoder().decode(await readBounded(request,4096)));
 if(!Number.isSafeInteger(body.expectedRevision)||body.expectedRevision<0||!uuid.test(body.backupId||""))return respond({error:"Invalid sync request"},400);
 const stored=await env.VAULT.get("private/backups/"+body.backupId+"/manifest.json");if(!stored)return respond({error:"Backup not completed"},409);
 const manifest=await stored.json();if(manifest.app!==app_name)return respond({error:"App mismatch"},400);
 const res=await rpc("elysium_app_commit",{app_name,expected_revision:body.expectedRevision,snapshot:{backupId:body.backupId,manifest}});if(!res.ok)return respond({error:"App commit failed"},503);const result=await res.json();return respond(result,result.conflict?409:200);
 }catch{return respond({error:"App sync failed"},503)}
 }
 if(url.pathname==="/sync"&&["GET","POST"].includes(request.method)){
 const status=await owner(request);if(status!==200)return respond({error:"Owner authentication required"},status);
 try{
 const rpc=(name,body)=>dataRpc(request,name,body);
 if(request.method==="GET"){const res=await rpc("elysium_sync_read",{});if(!res.ok)return respond({error:"Cloud state unavailable"},503);return respond(await res.json())}
 const body=JSON.parse(new TextDecoder().decode(await readBounded(request,4096)));
 if(!Number.isSafeInteger(body.expectedRevision)||body.expectedRevision<0||!uuid.test(body.backupId||""))return respond({error:"Invalid sync request"},400);
 const prefix="private/backups/"+body.backupId+"/",stored=await env.VAULT.get(prefix+"manifest.json");if(!stored)return respond({error:"Backup not completed"},409);
 const manifest=await stored.json(),parts=[];if(manifest.workspaceBytes>12*1024*1024)return respond({error:"Workspace too large"},413);
 let remaining=manifest.workspaceBytes;for(let i=0;remaining>0;i++){const obj=await env.VAULT.get(manifest.hashes?"private/objects/"+manifest.hashes[i]:prefix+"chunks/"+String(i).padStart(5,"0"),{range:{offset:0,length:Math.min(CHUNK,remaining)}});if(!obj)return respond({error:"Snapshot missing"},409);const bytes=new Uint8Array(await obj.arrayBuffer());if(!bytes.length||bytes.length>remaining)return respond({error:"Snapshot invalid"},409);parts.push(bytes);remaining-=bytes.length}
 const workspace=JSON.parse(await new Blob(parts).text());if(workspace.format!=="elysium-workspace-v1"||!workspace.workspace||typeof workspace.workspace!=="object")return respond({error:"Invalid workspace"},400);
 const res=await rpc("elysium_sync_commit",{expected_revision:body.expectedRevision,snapshot:{backupId:body.backupId,workspace,manifest}});if(!res.ok)return respond({error:"Neon commit failed"},503);const result=await res.json();return respond(result,result.conflict?409:200);
 }catch{return respond({error:"Cloud sync failed"},503)}
 }
 // Content-addressed chunks shared by all workspace snapshots.
 const cas=url.pathname.match(/^\/objects\/([a-f0-9]{64})$/);
 if(cas&&["GET","PUT"].includes(request.method)){
 const status=await owner(request);if(status!==200)return respond({error:"Owner authentication required"},status);
 try{const key="private/objects/"+cas[1];if(request.method==="GET"){const obj=await env.VAULT.get(key);if(!obj)return respond({error:"Object missing"},404);return new Response(obj.body,{headers:{...headers,"Content-Type":"application/octet-stream"}})}
 const bytes=await readBounded(request,CHUNK);const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");if(hash!==cas[1])return respond({error:"Hash mismatch"},400);if(!await env.VAULT.head(key)){if(!await fitsVault(env.VAULT,key,bytes.length))return respond({error:"Eden cloud storage limit reached (95%)"},507);await env.VAULT.put(key,bytes);}return respond({saved:true,bytes:bytes.length});
 }catch{return respond({error:"Object operation failed"},503)}}
 if(url.pathname==="/objects/check"&&request.method==="POST"){const status=await owner(request);if(status!==200)return respond({error:"Owner authentication required"},status);try{const hashes=JSON.parse(new TextDecoder().decode(await readBounded(request,65536)));if(!Array.isArray(hashes)||hashes.length>100||hashes.some(h=>!(/^[a-f0-9]{64}$/).test(h)))return respond({error:"Invalid hashes"},400);const missing=[];for(const h of hashes)if(!await env.VAULT.head("private/objects/"+h))missing.push(h);return respond({missing})}catch{return respond({error:"Object check failed"},503)}}
 const download=url.pathname.match(/^\/backups\/([0-9a-f-]+)\/download\/(\d+)$/);
 if(download&&request.method==="GET"&&uuid.test(download[1])){
 const status=await owner(request);if(status!==200)return respond({error:"Owner authentication required"},status);
 try{const prefix="private/backups/"+download[1]+"/",m=await env.VAULT.get(prefix+"manifest.json");if(!m)return respond({error:"Backup missing"},404);const manifest=await m.json(),i=Number(download[2]);if(!Number.isSafeInteger(i)||i<0||i>=manifest.chunkCount)return respond({error:"Invalid chunk"},400);const obj=await env.VAULT.get(manifest.hashes?"private/objects/"+manifest.hashes[i]:prefix+"chunks/"+String(i).padStart(5,"0"));if(!obj)return respond({error:"Chunk missing"},404);return new Response(obj.body,{headers:{...headers,"Content-Type":"application/octet-stream"}})}catch{return respond({error:"Download failed"},503)}
 }
 const match=url.pathname.match(/^\/backups\/([0-9a-f-]+)\/(chunks\/(\d+)|complete)$/);
 if(!match||!uuid.test(match[1]))return respond({error:"Not found"},404);
 const status=await owner(request);if(status!==200)return respond({error:status===403?"Owner access denied":"Authentication unavailable"},status);
 if(!env.VAULT)return respond({error:"Vault unavailable"},503);
 const prefix="private/backups/"+match[1]+"/",manifestKey=prefix+"manifest.json";
 try{
 if(await env.VAULT.head(manifestKey))return respond({error:"Backup already completed"},409);
 if(request.method==="PUT"&&match[3]!==undefined){
 const index=Number(match[3]);if(!Number.isSafeInteger(index)||index<0||index>=MAX/CHUNK)return respond({error:"Invalid chunk index"},400);
 const bytes=await readBounded(request,CHUNK);if(!bytes.length)return respond({error:"Empty chunk"},400);
 const key=prefix+"chunks/"+String(index).padStart(5,"0");if(!await fitsVault(env.VAULT,key,bytes.length))return respond({error:"Cloud storage limit reached (95%)"},507);await env.VAULT.put(key,bytes,{httpMetadata:{contentType:"application/octet-stream"}});
 return respond({saved:true,index,bytes:bytes.length});
 }
 if(request.method==="POST"&&match[2]==="complete"){
 const body=JSON.parse(new TextDecoder().decode(await readBounded(request,4*1024*1024)));
 const {totalBytes,chunkCount,workspaceBytes,files}=body;
 if(body.format!=="elysium-backup-v1"||!Number.isSafeInteger(totalBytes)||totalBytes<1||totalBytes>MAX||chunkCount!==Math.ceil(totalBytes/CHUNK)||!Number.isSafeInteger(workspaceBytes)||workspaceBytes<1||workspaceBytes>totalBytes||!Array.isArray(files)||files.length>50000)return respond({error:"Invalid manifest"},400);
 let offset=workspaceBytes;const ids=new Set();for(const f of files){if(typeof f.id!=="string"||!f.id||ids.has(f.id)||!Number.isSafeInteger(f.size)||f.size<0||f.offset!==offset||typeof f.mime!=="string")return respond({error:"Invalid file manifest"},400);ids.add(f.id);offset+=f.size}
 if(offset!==totalBytes)return respond({error:"Invalid backup size"},400);
 // List all chunks and validate their stored sizes before publishing a manifest.
 let cursor,seen=0;if(body.hashes){if(!Array.isArray(body.hashes)||body.hashes.length!==chunkCount||body.hashes.some(h=>!(/^[a-f0-9]{64}$/).test(h)))return respond({error:"Invalid hashes"},400);for(let i=0;i<chunkCount;i++){const obj=await env.VAULT.head("private/objects/"+body.hashes[i]);if(!obj||obj.size!==Math.min(CHUNK,totalBytes-i*CHUNK))return respond({error:"Missing object"},409);seen++}}else do{const listing=await env.VAULT.list({prefix:prefix+"chunks/",cursor,limit:1000});for(const obj of listing.objects){const suffix=obj.key.slice((prefix+"chunks/").length),i=Number(suffix);if(!/^\d{5}$/.test(suffix)||i<0||i>=chunkCount||obj.size!==Math.min(CHUNK,totalBytes-i*CHUNK))return respond({error:"Chunk verification failed"},409);seen++}cursor=listing.truncated?listing.cursor:undefined}while(cursor);
 if(seen!==chunkCount)return respond({error:"Incomplete backup"},409);
 const savedAt=new Date().toISOString();const manifestText=JSON.stringify({...body,id:match[1],savedAt});if(!await fitsVault(env.VAULT,manifestKey,new TextEncoder().encode(manifestText).length))return respond({error:"Cloud storage limit reached (95%)"},507);await env.VAULT.put(manifestKey,manifestText,{httpMetadata:{contentType:"application/json"}});
 return respond({saved:true,id:match[1],savedAt,totalBytes,chunkCount});
 }
 return respond({error:"Method not allowed"},405);
 }catch{return respond({error:"Backup operation failed"},503)}
}};


