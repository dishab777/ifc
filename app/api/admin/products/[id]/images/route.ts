import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { randomUUID } from "crypto";
import { adminFromRequest, writeAudit } from "@/lib/admin";
import { supabaseAdmin } from "@/lib/supabase";

const allowed = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxBytes = 8 * 1024 * 1024;
function refresh(code:string){revalidatePath("/");revalidatePath("/catalogue");revalidatePath(`/catalogue/${encodeURIComponent(code)}`);}

export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}){
  const admin=await adminFromRequest(request);if(!admin)return NextResponse.json({error:"Forbidden"},{status:403});
  const {id}=await params;const form=await request.formData();const image=form.get("image");
  if(!(image instanceof File)||!allowed.has(image.type)||image.size>maxBytes)return NextResponse.json({error:"Choose a JPEG, PNG, or WebP image smaller than 8 MB."},{status:422});
  const {data:product}=await supabaseAdmin().from("products").select("id,product_code").eq("id",id).maybeSingle();if(!product)return NextResponse.json({error:"Product not found"},{status:404});
  const extension=image.type==="image/png"?"png":image.type==="image/webp"?"webp":"jpg",key=`products/${id}/${randomUUID()}.${extension}`,originalKey=`products/${id}/${randomUUID()}.${extension}`,body=Buffer.from(await image.arrayBuffer());
  const originals=await supabaseAdmin().storage.from("catalogue-originals").upload(originalKey,body,{contentType:image.type,upsert:false});if(originals.error)return NextResponse.json({error:`Original upload failed: ${originals.error.message}`},{status:400});
  const upload=await supabaseAdmin().storage.from("catalogue-images").upload(key,body,{contentType:image.type,upsert:false});if(upload.error){await supabaseAdmin().storage.from("catalogue-originals").remove([originalKey]);return NextResponse.json({error:`Image upload failed: ${upload.error.message}`},{status:400});}
  const {data:publicUrl}=supabaseAdmin().storage.from("catalogue-images").getPublicUrl(key);const {data,error}=await supabaseAdmin().from("product_images").insert({product_id:id,url:publicUrl.publicUrl,alt_text:product.product_code,sort_order:0}).select().single();
  if(error){await supabaseAdmin().storage.from("catalogue-images").remove([key]);await supabaseAdmin().storage.from("catalogue-originals").remove([originalKey]);return NextResponse.json({error:error.message},{status:400});}
  await writeAudit(admin.user.id,"product.image_uploaded","product_image",data.id,undefined,{product_id:id,url:data.url});refresh(product.product_code);return NextResponse.json(data,{status:201});
}

export async function DELETE(request:NextRequest,{params}:{params:Promise<{id:string}>}){const admin=await adminFromRequest(request);if(!admin)return NextResponse.json({error:"Forbidden"},{status:403});const {id}=await params;const imageId=request.nextUrl.searchParams.get("imageId");if(!imageId)return NextResponse.json({error:"Image id required"},{status:422});const {data:image}=await supabaseAdmin().from("product_images").select("id,url,product_id,products(product_code)").eq("id",imageId).eq("product_id",id).maybeSingle();if(!image)return NextResponse.json({error:"Image not found"},{status:404});const {error}=await supabaseAdmin().from("product_images").delete().eq("id",imageId);if(error)return NextResponse.json({error:error.message},{status:400});const marker="/object/public/catalogue-images/",at=image.url.indexOf(marker);if(at>=0)await supabaseAdmin().storage.from("catalogue-images").remove([decodeURIComponent(image.url.slice(at+marker.length))]);await writeAudit(admin.user.id,"product.image_removed","product_image",imageId,image,undefined);const code=(image.products as any)?.product_code;if(code)refresh(code);return NextResponse.json({ok:true});}
