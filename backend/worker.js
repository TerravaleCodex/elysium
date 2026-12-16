// Elysium Cloudflare Worker: locked bootstrap. No private data routes enabled.
const DATA_API = "https://ep-nameless-dew-bg4f856m.apirest.c-9.eu-central-1.aws.neon.tech/elysium/rest/v1";
const ORIGIN = "https://terravalecodex.github.io";
export default {
 async fetch(request, env) {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin");
  const headers = {"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Vary":"Origin"};
  if (origin === ORIGIN) headers["Access-Control-Allow-Origin"] = ORIGIN;
  const respond = (body,status=200) => new Response(JSON.stringify(body),{status,headers});
  if (origin && origin !== ORIGIN) return respond({error:"Forbidden origin"},403);
  if (request.method === "OPTIONS") {
   if (origin !== ORIGIN) return respond({error:"Forbidden origin"},403);
   return new Response(null,{status:204,headers:{...headers,"Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"Content-Type, Authorization","Access-Control-Max-Age":"600"}});
  }
  if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/health")) {
   let storage = "unavailable";
   try { if (env.VAULT) { await env.VAULT.list({limit:1}); storage = "connected"; } } catch {}
   return respond({service:"elysium-api",mode:"locked",storage,authentication:"owner-verification",sync:false},storage==="connected"?200:503);
  }
  if (url.pathname === "/session" && request.method === "GET") {
   const bearer = request.headers.get("Authorization");
   if (!bearer || !/^Bearer [A-Za-z0-9_.-]+$/.test(bearer) || bearer.length > 12000) return respond({authorized:false},401);
   try {
    const verify = await fetch(DATA_API+"/rpc/cerberus_owner",{method:"POST",headers:{"Authorization":bearer,"Content-Type":"application/json","Accept":"application/json"},body:"{}"});
    if (!verify.ok) return respond({authorized:false},verify.status===401||verify.status===403?401:503);
    const allowed = await verify.json();
    return allowed===true?respond({authorized:true}):respond({authorized:false},403);
   } catch { return respond({authorized:false},503); }
  }
  return respond({error:"Private data routes remain locked pending synchronisation implementation"},503);
 }
};
