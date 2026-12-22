import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const allowed = new Set(["https://qualitydepartment.netlify.app"]);
const digest = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))), b => b.toString(16).padStart(2,"0")).join("");
Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  const preview = /^https:\/\/deploy-preview-\d+--qualitydepartment\.netlify\.app$/.test(origin);
  const cors = {"Access-Control-Allow-Origin": allowed.has(origin) || preview ? origin : "https://qualitydepartment.netlify.app", "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods":"POST, OPTIONS", "Vary":"Origin"};
  const reply = (ok:boolean, code:string) => new Response(JSON.stringify({ok,code}),{headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
  if(req.method==="OPTIONS") return new Response(null,{status:204,headers:cors});
  if(req.method!=="POST" || (!allowed.has(origin)&&!preview)) return reply(false,"invalid");
  try {
    const raw=await req.text();
    if(raw.length>4096) return reply(false,"invalid");
    const p=JSON.parse(raw);
    const string=(key:string)=>typeof p[key]==="string"?p[key].trim():"";
    const email=string("email").toLowerCase(),name=string("name"),department=string("department"),faculty=string("faculty");
    const password=typeof p.password==="string"?p.password:"";
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||email.endsWith("@faculty-ranking.example.com")||password.length<8||new TextEncoder().encode(password).length>72||name.length<3||department.length<2||faculty.length<2||[name,department,faculty].some(s=>s.length>200)) return reply(false,"invalid");
    const c=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
    const hash=await digest(email);
    const {data:permitted,error:gateError}=await c.rpc("faculty_ranking_registration_gate",{fingerprint:hash});
    if(gateError||permitted!==true) return reply(false,gateError?"unavailable":"rate");
    // Use an isolated, non-deliverable login address: unverified contact email never becomes a privileged Auth identity.
    const alias="pps-"+hash.slice(0,48)+"@faculty-ranking.example.com";
    const {data,error}=await c.auth.admin.createUser({email:alias,password,email_confirm:true,app_metadata:{faculty_ranking_only:true,faculty_ranking_contact:email},user_metadata:{faculty_ranking_profile:{name,department,faculty}}});
    if(error||!data.user) return reply(false,error?.code==="email_exists"||error?.code==="user_already_exists"?"existing":"unavailable");
    const {error:profileError}=await c.rpc("faculty_ranking_registration_finish",{account_id:data.user.id});
    // A successful sign-in also finishes the profile, so a temporary RPC failure is recoverable.
    return reply(true,profileError?"recoverable":"registered");
  } catch {return reply(false,"unavailable");}
});
