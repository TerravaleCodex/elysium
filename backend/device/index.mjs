// Branch-local adapter for the three existing credential-checked Cerberus procedures.
// No caller-controlled SQL, connection options, upstream headers or query logging.
const reply=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}})
const methods=new Map([
 ['/check','select public.cerberus_device_check($1::text) as result'],
 ['/forget','select public.cerberus_device_forget($1::text) as result'],
 ['/rpc','select public.cerberus_device_rpc($1::text,$2::text,$3::jsonb) as result']
])
export default {async fetch(request){
 try{
  const path=new URL(request.url).pathname
  const probe=path==='/ready'&&request.method==='GET'
  const query=methods.get(probe?'/check':path)
  if(!probe&&(request.method!=='POST'||!query))return reply({},404)
  const auth=request.headers.get('Authorization')||''
  if(!probe&&!/^Bearer device\.[a-f0-9]{64}$/.test(auth))return reply({},401)
  const params=[probe?'0'.repeat(64):auth.slice(14)]
  if(path==='/rpc'){
   if(+request.headers.get('Content-Length')>18*1024*1024)return reply({},413)
   const {operation,args}=await request.json()
   if(typeof operation!=='string'||operation.length>64||!args||typeof args!=='object'||Array.isArray(args))return reply({},400)
   params.push(operation,JSON.stringify(args))
  }
  let db=process.env.DATABASE_URL
  if(!db)return reply({error:'configuration'},503)
  const connection=new URL(db);connection.pathname='/elysium';connection.search='?sslmode=require';db=connection.href
  const host=connection.hostname
  if(!/^ep-nameless-dew-bg4f856m(-pooler)?\.c-9\.eu-central-1\.aws\.neon\.tech$/.test(host))return reply({error:'endpoint'},503)
  const response=await fetch('https://api.c-9.eu-central-1.aws.neon.tech/sql',{
   method:'POST',redirect:'error',headers:{'Content-Type':'application/json','Neon-Connection-String':db},
   body:JSON.stringify({query,params}),signal:AbortSignal.timeout(15000)
  })
  const value=await response.json()
  if(!response.ok&&probe) console.log({status:response.status,code:String(value.code||'').slice(0,12),reason:['password','role','database','endpoint','connection string','header','function','SSL','does not exist','permission denied'].filter(x=>String(value.message).includes(x)),dbMatch:new URL(db).pathname==='/elysium'},503)
  if(!response.ok)return reply({error:'database'},value.code==='42501'?403:503)
  const result=value.rows?.[0]?.result
  if(probe)console.log('device validation',response.status,typeof result)
  if(probe)return result===false?reply({ready:true}):reply({error:'invalid result'},503)
  if(path==='/rpc'?result===undefined:typeof result!=='boolean')return reply({},503)
  return reply(result)
 }catch{return reply({error:'unavailable'},503)}
}}
