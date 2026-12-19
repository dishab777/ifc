import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { adminFromRequest, writeAudit } from "@/lib/admin";
import { supabaseAdmin } from "@/lib/supabase";
const schema=z.object({company_name:z.string().trim().min(2).max(120),logo_url:z.string().url().nullable().optional(),contact_details:z.record(z.string(),z.string()).optional(),pdf_footer:z.string().max(250).optional()});
export async function PUT(request:NextRequest){const admin=await adminFromRequest(request,true);if(!admin)return NextResponse.json({error:"Forbidden"},{status:403});const parsed=schema.safeParse(await request.json());if(!parsed.success)return NextResponse.json({error:parsed.error.flatten()},{status:422});const db:any=supabaseAdmin(),{data:before}=await db.from("company_settings").select("*").eq("id",true).maybeSingle(),{data,error}=await db.from("company_settings").upsert({id:true,...parsed.data,updated_at:new Date().toISOString()}).select().single();if(error)return NextResponse.json({error:error.message},{status:400});await writeAudit(admin.user.id,"settings.updated","company_settings","true",before,data);return NextResponse.json(data)}
