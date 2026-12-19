// Personal records and companion publications live in separate objects.
const root='private/ataraxia/v1/', account=/^[a-zA-Z0-9_-]{8,128}$/;
const str=(s,max=4000)=>typeof s==='string'?s.slice(0,max):'';
function visible(p){
 return {id:str(p.id,40),at:p.at,until:p.until,topic:str(p.topic,50),
   body:str(p.body),feel:str(p.feel,300),impact:str(p.impact,600),need:str(p.need,600)};
}
export async function ataraxia(request,env,respond,owner,dataRpc,readBounded){
 const route=new URL(request.url).pathname, write=request.method==='POST';
 if(!write&&request.method!=='GET')return respond({},405);
 const vault=env.VAULT, now=Date.now();
 async function read(key){
  const old=await vault.get(root+key);
  return {old,state:old?await old.json():{revision:'',data:null}};
 }
 async function save(key,old,data){
  const revision=crypto.randomUUID();
  const result=await vault.put(root+key,JSON.stringify({revision,data}),{onlyIf:old?{etagMatches:old.etag}:{etagDoesNotMatch:'*'}});
  return result?respond({revision}):respond({},409);
 }
 async function body(max){
  try{return JSON.parse(new TextDecoder().decode(await readBounded(request,max)))}catch{return null}
 }
 try{
  if(route==='/ariadne'){
   const bearer=request.headers.get('Authorization')||'';
   if(!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(bearer)||bearer.length>12000)return respond({},401);
   // Only consume the subject after Neon accepts this JWT for an authenticated RPC.
   const proof=await dataRpc(request,'cerberus_owner');
   if(!proof.ok||typeof await proof.json()!=='boolean')return respond({},401);
   const id=JSON.parse(atob(bearer.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).sub;
   if(typeof id!=='string'||!account.test(id))return respond({},403);
   const {state:{data}}=await read('feed');
   if(!data?.channel||data.recipient!==id||data.paused)return respond({id,access:false},write?403:200);
   const key='availability/'+data.channel;
   const {old,state}=await read(key);
   if(write){
    const input=await body(4096);
    if(!input||input.revision!==state.revision)return respond({},409);
    return save(key,old,{text:str(input.text,300),at:now,until:now+12*3600000});
   }
   return respond({id,access:true,revision:state.revision,availability:state.data?.until>now?state.data:null,
    posts:data.posts.filter(p=>!p.until||p.until>now).map(visible)});
  }
  const status=await owner(request);
  if(status!==200)return respond({},status);
  const key=route==='/ataraxia'?'private':'feed';
  const {old,state}=await read(key);
  if(!write){
   if(key==='feed'&&state.data?.channel){
    const a=(await read('availability/'+state.data.channel)).state.data;
    if(a?.until>now)state.availability=a;
   }
   return respond(state);
  }
  const input=await body(6000000);
  if(!input)return respond({},400);
  if(input.revision!==state.revision)return respond({},409);
  if(key==='private'){
   if(!Array.isArray(input.data?.entries))return respond({},400);
   return save(key,old,input.data);
  }
  const data=state.data||{recipient:'',posts:[],paused:true};
  switch(input.action){
   case 'grant':
    if(data.recipient||typeof input.id!=='string'||!account.test(input.id))return respond({},400);
    return save(key,old,{recipient:input.id,channel:crypto.randomUUID(),paused:false,posts:[]});
   case 'revoke':return save(key,old,null);
   case 'pause':data.paused=!data.paused;break;
   case 'remove':data.posts=data.posts.filter(p=>p.id!==input.id);break;
   case 'publish':{
    if(!data.recipient||data.paused||!str(input.post?.body).trim())return respond({},400);
    const hours=[1,6,24,168,0].includes(input.hours)?input.hours:24;
    data.posts.unshift(visible({...input.post,id:crypto.randomUUID(),at:now,until:hours?now+hours*3600000:0}));
    if(JSON.stringify(data).length>1200000)return respond({},413);
    break;
   }
   default:return respond({},400);
  }
  return save(key,old,data);
 }catch{return respond({error:'Storage or identity unavailable'},503)}
}
