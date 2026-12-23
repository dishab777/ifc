import { supabaseAdmin } from "./supabase";
import { Query } from "./types";
import { publicSecondaryCategories } from "./public-categories";

const sorters: Record<string, [string, number]> = { "name-asc":["product_name",1], "name-desc":["product_name",-1], "price-asc":["_filterPrice",1], "price-desc":["_filterPrice",-1], code:["product_code",1], newest:["created_at",-1], ready:["ready_stock",-1] };
function source(remarks: unknown) { try { return remarks ? JSON.parse(String(remarks)) : {}; } catch { return {}; } }
function filterPrice(product: any) { const values = [product.corporate_price, source(product.customer_remarks).price, source(product.customer_remarks).without_branding, source(product.customer_remarks).with_branding].map(Number).filter(Number.isFinite); return values.length ? Math.min(...values) : null; }
function dto(product: any) { const visible = product.show_price === true; return { id:product.id, product_code:product.product_code, product_name:product.product_name, description:product.description, moq:product.moq, ready_stock:product.ready_stock, colours:product.colours||[], material:product.material, branding_options:product.branding_options||[], branding_area:product.branding_area, dimensions:product.dimensions, is_new_arrival:product.is_new_arrival, is_featured:product.is_featured, created_at:product.created_at, show_price:visible, ...(visible ? {corporate_price:product.corporate_price,mrp:product.mrp,customer_remarks:product.customer_remarks} : {}), category:product.categories ? {name:product.categories.name,slug:product.categories.slug} : null, primaryCategory:product.departments ? {name:product.departments.name,slug:product.departments.slug} : null, brand:product.brands ? {name:product.brands.name} : null }; }

export async function listProducts(query: Query = {}) {
  const db:any = supabaseAdmin();
  let productQuery = db.from("products").select("id,product_code,product_name,description,corporate_price,mrp,customer_remarks,show_price,moq,ready_stock,colours,material,branding_options,branding_area,dimensions,is_new_arrival,is_featured,created_at,categories(name,slug),departments(name,slug),brands(name)").eq("is_archived",false).eq("is_published",true);
  if (query.ids) productQuery = productQuery.in("id", query.ids);
  const {data,error} = await productQuery.limit(1000);
  if (error) throw error;
  let rows = (data||[]).map((product:any) => ({...product,_filterPrice:filterPrice(product)}));
  if (query.q) { const needle=query.q.toLowerCase(); rows=rows.filter((product:any)=>`${product.product_code} ${product.product_name} ${product.description||""}`.toLowerCase().includes(needle)); }
  if (query.primary) rows=rows.filter((product:any)=>product.departments?.slug===query.primary);
  if (query.category) rows=rows.filter((product:any)=>product.categories?.slug===query.category);
  if (query.brand) rows=rows.filter((product:any)=>product.brands?.name===query.brand);
  if (query.min !== undefined) rows=rows.filter((product:any)=>product._filterPrice !== null && product._filterPrice >= query.min!);
  if (query.max !== undefined) rows=rows.filter((product:any)=>product._filterPrice !== null && product._filterPrice <= query.max!);
  if (query.stock) rows=rows.filter((product:any)=>query.stock === "ready" ? product.ready_stock : !product.ready_stock);
  if (query.new) rows=rows.filter((product:any)=>product.is_new_arrival);
  const [key,direction] = sorters[query.sort||"newest"] || sorters.newest;
  rows.sort((left:any,right:any)=>((left[key]??"")>(right[key]??"")?1:(left[key]??"")<(right[key]??"")?-1:0)*direction);
  const total=rows.length,page=Math.max(1,query.page||1),limit=Math.min(100,Math.max(1,query.limit||24)),slice=rows.slice((page-1)*limit,page*limit),ids=slice.map((product:any)=>product.id);
  const {data:images}=ids.length ? await db.from("product_images").select("product_id,url,alt_text,sort_order,is_primary").in("product_id",ids).order("is_primary",{ascending:false}).order("sort_order") : {data:[]};
  return { products:slice.map((product:any)=>({...dto(product),product_images:(images||[]).filter((image:any)=>image.product_id===product.id).map((image:any)=>({url:image.url,alt_text:image.alt_text,sort_order:image.sort_order,is_primary:image.is_primary}))})), total,page,limit };
}

export async function listPrimaryCategories() {
  const {data,error}=await (supabaseAdmin() as any).from("departments").select("id,name,slug,description,display_order").eq("is_archived",false).eq("is_published",true).order("display_order").order("name");
  if (error) throw error; return data||[];
}
export async function listSecondaryCategories(primaryId?: string) {
  // A public secondary category must belong to a published primary category.
  // Unassigned legacy records remain available to admins for reconciliation,
  // but must not appear as customer-facing filter choices.
  let query:any=(supabaseAdmin() as any).from("categories").select("id,name,slug,department_id,short_description,display_order").eq("is_published",true).not("department_id","is",null).order("display_order").order("name");
  if (primaryId) query=query.eq("department_id",primaryId); const {data,error}=await query; if (error) throw error; return publicSecondaryCategories(data||[]);
}
/** Legacy name retained for homepage compatibility: these are secondary categories. */
export async function listCategories() { return listSecondaryCategories(); }
export async function listCollectionImages(categorySlugs:string[]) { const {products}=await listProducts({limit:60}); const result:Record<string,any[]>={}; categorySlugs.forEach(slug=>result[slug]=[]); products.forEach((product:any)=>{const slug=product.category?.slug;if(slug&&result[slug]&&product.product_images?.[0]&&result[slug].length<5)result[slug].push(product.product_images[0]);}); return result; }
export async function productByCode(code:string) { const {products}=await listProducts({q:code,limit:60}); return products.find((product:any)=>product.product_code===code)||null; }
