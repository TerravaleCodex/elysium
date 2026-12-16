// Elysium Cloudflare Worker: locked bootstrap. No private data routes enabled.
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
   return respond({service:"elysium-api",mode:"locked",storage,authentication:"pending",sync:false},storage==="connected"?200:503);
  }
  return respond({error:"Cerberus authentication is not configured; private routes are locked"},503);
 }
};
