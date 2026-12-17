import {rememberedRpc,forgetDevice} from '../device-auth.js';
const AUTH="https://ep-nameless-dew-bg4f856m.neonauth.c-9.eu-central-1.aws.neon.tech/elysium/auth",API="https://ep-nameless-dew-bg4f856m.apirest.c-9.eu-central-1.aws.neon.tech/elysium/rest/v1";
export const auth=(await import("https://esm.sh/@neondatabase/auth@0.7.0-beta?bundle")).createAuthClient(AUTH);
const deviceOps=new Set(["realm_read","realm_save","avalon_read","avalon_save","chronos_finance_feed"]);
export async function signOut(){await forgetDevice();return auth.signOut()}
export async function rpc(name,body={}){
 const fallback=async()=>{if(deviceOps.has(name)){const d=await rememberedRpc(name,body);if(d.available)return d.value}throw Error("Discord sign-in required")};
 let session;try{session=await auth.getSession();if(session.error||!session.data?.user)session=await auth.getSession({query:{disableCookieCache:true}})}catch{return fallback()}
 if(session.error||!session.data?.user)return fallback();
 const jwt=t=>{if(typeof t!=="string"||! /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(t))return false;try{return JSON.parse(atob(t.split(".")[1].replace(/-/g,"+").replace(/_/g,"/"))).exp>Date.now()/1000+30}catch{return false}};
 async function token(force=false){let t=!force?[session.data?.session?.access_token,session.data?.session?.token].find(jwt):null;if(!t){try{const r=await fetch(AUTH+"/token",{credentials:"include",cache:"no-store"});if(r.ok){const d=await r.json();t=[d.token,d.data?.token].find(jwt)}}catch{}}if(!t&&typeof auth.getJWTToken==="function"){try{const q=await auth.getJWTToken();if(jwt(q))t=q}catch{}}return t}
 let t=await token();if(!t)return fallback();const request=()=>fetch(API+"/rpc/"+name,{method:"POST",headers:{Authorization:"Bearer "+t,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(body),cache:"no-store"});let res=await request();if(res.status===401){t=await token(true);if(!t)return fallback();res=await request()}if(res.status===401)return fallback();if(!res.ok)throw Error(res.status===403?"Application access denied":"Application request failed ("+res.status+")");return res.json()
}
export async function login(){const result=await auth.signIn.social({provider:"discord",callbackURL:"https://terravalecodex.github.io/elysium/apps/avalon/cerberus/"});if(result.error)throw Error("Discord sign-in failed");if(result.data?.url){const u=new URL(result.data.url);if(u.protocol!=="https:"||u.hostname!=="discord.com")throw Error("Unexpected sign-in destination");location.assign(u.href)}}
