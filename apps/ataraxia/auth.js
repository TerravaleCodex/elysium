const CLOUD15="https://elysium-api.hu-cz-yeovil.workers.dev",AUTH15="https://ep-nameless-dew-bg4f856m.neonauth.c-9.eu-central-1.aws.neon.tech/elysium/auth",CHUNK15=8*1024*1024;
let cloudAuth15;
async function cloudToken15(force=false,guest=false){
 if(!guest)try{const device=JSON.parse(localStorage.getItem('elysium.trustedDevice')||'null');if(device?.secret&&/^[a-f0-9]{64}$/.test(device.secret)&&Date.parse(device.expiresAt)>Date.now()){const res=await fetch(CLOUD15+"/session",{headers:{Authorization:"Bearer device."+device.secret},cache:"no-store"});if(res.ok)return "device."+device.secret;if([401,403].includes(res.status))localStorage.removeItem('elysium.trustedDevice')}}catch{/* Fall back to the authenticated Discord session. */}

 if(!cloudAuth15){const mod=await import("https://esm.sh/@neondatabase/auth@0.7.0-beta?bundle");cloudAuth15=mod.createAuthClient(AUTH15)}
 const jwt=t=>typeof t==="string"&&/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(t);
 const valid=t=>{if(!jwt(t))return false;try{return JSON.parse(atob(t.split(".")[1].replace(/-/g,"+").replace(/_/g,"/"))).exp>Date.now()/1000+30}catch{return false}};
 let session=await cloudAuth15.getSession(force?{query:{disableCookieCache:true}}:undefined);
 if(!session.data?.user||session.error)session=await cloudAuth15.getSession({query:{disableCookieCache:true}});
 if(session.error||!session.data?.user)throw Error("CERBERUS_REQUIRED");
 let token=!force?[session.data?.session?.access_token,session.data?.session?.token].find(valid):null;
 if(!token){const res=await fetch(AUTH15+"/token",{credentials:"include",cache:"no-store",headers:{Accept:"application/json"}});if(res.ok){const body=await res.json();token=[body?.token,body?.data?.token].find(valid)}else if(![401,403].includes(res.status))throw Error("Authentication service unavailable (HTTP "+res.status+").")}
 if(!token&&typeof cloudAuth15.getJWTToken==="function"){try{const t=await cloudAuth15.getJWTToken();if(valid(t))token=t}catch{}}
 if(!token)throw Error("CERBERUS_REQUIRED");return token;
}
export async function api(path,body,force=false){
 const token=await cloudToken15(force,path==='/ariadne');
 const send=()=>fetch(CLOUD15+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},cache:'no-store',body:body?JSON.stringify(body):undefined});
 let r
 try{r=await send()}catch(error){if(body||!navigator.onLine)throw error}
 if(!body&&(!r||[502,503,504].includes(r.status))){
  await new Promise(resolve=>setTimeout(resolve,700))
  r=await send()
 }
 if(r.status===401&&!force)return api(path,body,true);
 if(!r.ok)throw Error(r.status===409?'Changed on another device. Refresh before retrying.':r.status===401||r.status===403?'Cerberus sign-in required':r.status===413?'Feed full. Remove older posts.':'Service unavailable. Try again.');
 return r.json()
}
export async function login(){
 const mod=await import("https://esm.sh/@neondatabase/auth@0.7.0-beta?bundle");
 const result=await mod.createAuthClient(AUTH15).signIn.social({provider:'discord',callbackURL:location.origin+location.pathname});
 if(result.error)throw Error('Sign-in unavailable');
 if(result.data?.url&&new URL(result.data.url).origin==='https://discord.com')location.assign(result.data.url)
}
