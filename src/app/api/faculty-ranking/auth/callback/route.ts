import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
export async function GET(request:NextRequest) {
 const locale=request.nextUrl.searchParams.get("locale");
 const lang=locale==="uz"||locale==="en"?locale:"ru";
 const response=NextResponse.redirect(new URL(`/${lang}/faculty-ranking/teacher`,request.url));
 const code=request.nextUrl.searchParams.get("code");
 if(code){
  const client=createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{
   cookies:{getAll:()=>request.cookies.getAll(),setAll:items=>{for(const {name,value,options} of items)response.cookies.set(name,value,options)}}
  });
  await client.auth.exchangeCodeForSession(code);
 }
 return response;
}
