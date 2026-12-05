import { supabaseAdmin } from "./supabase"; import { publicFields, Query } from "./types";
const safeSort: Record<string,string> = {"price-asc":"corporate_price.asc","price-desc":"corporate_price.desc","name-asc":"product_name.asc","name-desc":"product_name.desc","newest":"created_at.desc","code":"product_code.asc","ready":"ready_stock.desc,created_at.desc"};
export async function listProducts(query:Query={}) { const s=supabaseAdmin(); const page=Math.max(1,query.page||1), limit=Math.min(60,Math.max(1,query.limit||24)); let r=s.from('public_products').select(publicFields,{count:'exact'}); if(query.q){const q=query.q.replace(/[,%()]/g,' '); r=r.or(`product_code.ilike.%${q}%,product_name.ilike.%${q}%,description.ilike.%${q}%,keywords.ilike.%${q}%`)} if(query.category)r=r.eq('category_slug',query.category); if(query.brand)r=r.eq('brand_name',query.brand); if(query.min!==undefined)r=r.gte('corporate_price',query.min); if(query.max!==undefined)r=r.lte('corporate_price',query.max); if(query.stock==='ready')r=r.eq('ready_stock',true); if(query.stock==='out')r=r.eq('ready_stock',false); if(query.new)r=r.eq('is_new_arrival',true); const [field,dir]=(safeSort[query.sort||'newest']||safeSort.newest).split('.'); r=r.order(field,{ascending:dir==='asc'}).range((page-1)*limit,page*limit-1); const {data,error,count}=await r; if(error)throw error;
  const products=data||[]; const ids=products.map((product:any)=>product.id); const imagesByProduct=new Map<string,any[]>();
  if(ids.length){const {data:images,error:imageError}=await s.from('product_images').select('product_id,url,alt_text,sort_order').in('product_id',ids).order('sort_order');if(imageError)throw imageError;for(const image of images||[]){const list=imagesByProduct.get(image.product_id)||[];list.push({url:image.url,alt_text:image.alt_text,sort_order:image.sort_order});imagesByProduct.set(image.product_id,list)}}
  return {products:products.map((p:any)=>({...p,category:p.category_name?{name:p.category_name,slug:p.category_slug}:null,brand:p.brand_name?{name:p.brand_name}:null,product_images:imagesByProduct.get(p.id)||[]})),total:count||0,page,limit}; }
export async function listCategories(){const {data,error}=await supabaseAdmin().from('public_products').select('category_name,category_slug').not('category_slug','is',null).limit(500);if(error)throw error;const unique=new Map<string,{name:string;slug:string}>();for(const item of data||[]){if(item.category_name&&item.category_slug)unique.set(item.category_slug,{name:item.category_name,slug:item.category_slug})}return [...unique.values()].sort((a,b)=>a.name.localeCompare(b.name));}
export async function listCollectionImages(categorySlugs:string[]){
  if(!categorySlugs.length)return {} as Record<string,{url:string;alt_text:string|null}[]>;
  const client=supabaseAdmin();
  const {data:products,error:productsError}=await client.from('public_products').select('id,product_code,category_slug').in('category_slug',categorySlugs).order('created_at',{ascending:false}).limit(500);
  if(productsError)throw productsError;
  const productRows=products||[];
  const productIds=productRows.map((product:any)=>product.id);
  const result:Record<string,{url:string;alt_text:string|null}[]>={};
  for(const slug of categorySlugs)result[slug]=[];
  if(!productIds.length)return result;
  const {data:images,error:imageError}=await client.from('product_images').select('product_id,url,alt_text,sort_order').in('product_id',productIds).order('sort_order',{ascending:true});
  if(imageError)throw imageError;
  const productsById=new Map<string,{product_code:string;category_slug:string}>();
  for(const product of productRows)productsById.set(product.id,{product_code:product.product_code,category_slug:product.category_slug});
  const seen=new Map<string,Set<string>>();
  for(const image of images||[]){
    const product=productsById.get(image.product_id);
    if(!product||!image.url||!(/^(https?:\/\/|\/)/i).test(image.url))continue;
    const categoryImages=result[product.category_slug];
    if(!categoryImages||categoryImages.length>=5)continue;
    const categorySeen=seen.get(product.category_slug)||new Set<string>();
    if(categorySeen.has(image.url))continue;
    categorySeen.add(image.url);
    seen.set(product.category_slug,categorySeen);
    categoryImages.push({url:image.url,alt_text:image.alt_text||product.product_code});
  }
  return result;
}
export async function productByCode(code:string){const {products}=await listProducts({q:code,limit:10});const product=products.find((p:any)=>p.product_code===code);if(!product)return null;const {data:images}=await supabaseAdmin().from('product_images').select('url,alt_text,sort_order').eq('product_id',product.id).order('sort_order');return {...product,product_images:images||[]}}
