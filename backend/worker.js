// Cerberus: all backup routes require a Neon-verified owner JWT.
const DATA_API="https://ep-nameless-dew-bg4f856m.apirest.c-9.eu-central-1.aws.neon.tech/elysium/rest/v1";
const ORIGIN="https://terravalecodex.github.io",CHUNK=8*1024*1024,MAX=8*1024*1024*1024;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
async function owner(request){
 const bearer=request.headers.get("Authorization");
 if(!bearer||!/^Bearer [A-Za-z0-9_.-]+$/.test(bearer)||bearer.length>12000)return 401;
 try{const res=await fetch(DATA_API+"/rpc/cerberus_owner",{method:"POST",headers:{Authorization:bearer,"Content-Type":"application/json",Accept:"application/json"},body:"{}"});if(!res.ok)return [401,403].includes(res.status)?401:503;return (await res.json())===true?200:403}catch{return 503}
}
async function readBounded(request,max){const reader=request.body?.getReader();if(!reader)throw Error("Missing body");let n=0,parts=[];try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>max){await reader.cancel();throw Error("Body too large")}parts.push(value)}const bytes=new Uint8Array(n);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.byteLength}return bytes}finally{reader.releaseLock()}}
export default{async fetch(request,env){
 const url=new URL(request.url),origin=request.headers.get("Origin"),headers={"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Vary":"Origin"};
 if(origin===ORIGIN)headers["Access-Control-Allow-Origin"]=ORIGIN;
 const respond=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
 if(origin&&origin!==ORIGIN)return respond({error:"Forbidden origin"},403);
 if(request.method==="OPTIONS"){if(origin!==ORIGIN)return respond({error:"Forbidden origin"},403);return new Response(null,{status:204,headers:{...headers,"Access-Control-Allow-Methods":"GET, PUT, POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type, Authorization","Access-Control-Max-Age":"600"}})}
 if(request.method==="GET"&&["/","/health"].includes(url.pathname)){let storage="unavailable";try{if(env.VAULT){await env.VAULT.list({limit:1});storage="connected"}}catch{}return respond({service:"elysium-api",mode:"owner-backup",storage,authentication:"owner-verification",sync:false,manualBackup:true},storage==="connected"?200:503)}
 if(url.pathname==="/session"&&request.method==="GET"){const status=await owner(request);return respond({authorized:status===200},status)}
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
 await env.VAULT.put(prefix+"chunks/"+String(index).padStart(5,"0"),bytes,{httpMetadata:{contentType:"application/octet-stream"}});
 return respond({saved:true,index,bytes:bytes.length});
 }
 if(request.method==="POST"&&match[2]==="complete"){
 const body=JSON.parse(new TextDecoder().decode(await readBounded(request,4*1024*1024)));
 const {totalBytes,chunkCount,workspaceBytes,files}=body;
 if(body.format!=="elysium-backup-v1"||!Number.isSafeInteger(totalBytes)||totalBytes<1||totalBytes>MAX||chunkCount!==Math.ceil(totalBytes/CHUNK)||!Number.isSafeInteger(workspaceBytes)||workspaceBytes<1||workspaceBytes>totalBytes||!Array.isArray(files)||files.length>50000)return respond({error:"Invalid manifest"},400);
 let offset=workspaceBytes;const ids=new Set();for(const f of files){if(typeof f.id!=="string"||!f.id||ids.has(f.id)||!Number.isSafeInteger(f.size)||f.size<0||f.offset!==offset||typeof f.mime!=="string")return respond({error:"Invalid file manifest"},400);ids.add(f.id);offset+=f.size}
 if(offset!==totalBytes)return respond({error:"Invalid backup size"},400);
 // List all chunks and validate their stored sizes before publishing a manifest.
 let cursor,seen=0;do{const listing=await env.VAULT.list({prefix:prefix+"chunks/",cursor,limit:1000});for(const obj of listing.objects){const suffix=obj.key.slice((prefix+"chunks/").length),i=Number(suffix);if(!/^\d{5}$/.test(suffix)||i<0||i>=chunkCount||obj.size!==Math.min(CHUNK,totalBytes-i*CHUNK))return respond({error:"Chunk verification failed"},409);seen++}cursor=listing.truncated?listing.cursor:undefined}while(cursor);
 if(seen!==chunkCount)return respond({error:"Incomplete backup"},409);
 const savedAt=new Date().toISOString();await env.VAULT.put(manifestKey,JSON.stringify({...body,id:match[1],savedAt}),{httpMetadata:{contentType:"application/json"}});
 return respond({saved:true,id:match[1],savedAt,totalBytes,chunkCount});
 }
 return respond({error:"Method not allowed"},405);
 }catch{return respond({error:"Backup operation failed"},503)}
}};
