import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { redirect } from "next/navigation";
export async function requireAdmin() { const store = await cookies(); const client = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { cookies:{ getAll:()=>store.getAll(), setAll:()=>{} } }); const {data:{user}}=await client.auth.getUser(); if(!user) redirect('/admin/login'); const {data}=await client.from('admin_profiles').select('role').eq('id',user.id).single(); if(!data) redirect('/admin/login'); return user; }
