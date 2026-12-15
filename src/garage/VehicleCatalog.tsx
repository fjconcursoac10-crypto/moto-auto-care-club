import {golSelecaoVersions,gol2014Photo,isVolkswagen,normalizeVehicle} from "./golSelecao";
import {supabase} from "@/integrations/supabase/client";
import {useEffect,useState} from "react";
import {Check} from "lucide-react";
import {VehiclePhoto} from "./VehiclePhoto";
import {Button} from "@/components/ui/button";
type Item={code:string;name:string};
type Kind="carro"|"moto";
export type CatalogSelection={brand:string;model:string;year?:string;brandCode:string;modelCode:string;yearCode:string;fipeCode?:string;fuelTank?:number};
const cache=new Map<string,Item[]>();
const base="https://fipe.parallelum.com.br/api/v2";
async function get(path:string,signal:AbortSignal):Promise<Item[]>{
 if(cache.has(path))return cache.get(path)!;
 const r=await fetch(base+path,{signal});if(!r.ok)throw Error("Catálogo indisponível");
 const items=await r.json();if(!Array.isArray(items))throw Error("Resposta inválida");
 const result=items.filter(x=>x&&typeof x.name==="string"&&x.code!=null).map(x=>({code:String(x.code),name:x.name}));cache.set(path,result);return result;
}
function useCatalog(path:string){
 const [state,setState]=useState<{path:string;items:Item[];busy:boolean;error:boolean}>({path:"",items:[],busy:false,error:false});
 const [attempt,retry]=useState(0);
 useEffect(()=>{if(!path)return;const c=new AbortController();const timer=setTimeout(()=>c.abort(),12000);let alive=true;setState({path,items:[],busy:true,error:false});get(path,c.signal).then(items=>{if(alive)setState({path,items,busy:false,error:false});}).catch(()=>{if(alive)setState({path,items:[],busy:false,error:true});}).finally(()=>clearTimeout(timer));return()=>{alive=false;clearTimeout(timer);c.abort();};},[path,attempt]);
 return {...(state.path===path?state:{items:[],busy:!!path,error:false}),retry:()=>retry(n=>n+1)};
}
type Photo={image_url:string;source_url:string;author:string;license:string;reference_year?:number|null;family?:boolean};
type DbPhoto=Photo&{brand_key:string;model_key:string};
const normalize=(value:string)=>value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
const plain=(s:string)=>new DOMParser().parseFromString(s,"text/html").body.textContent?.trim()||"";
const photoCache=new Map<string,Photo[]>();
async function findPhotos(type:Kind,brand:string,model:string,yearName:string|undefined,signal:AbortSignal):Promise<Photo[]>{
 const key=[type,brand,model,yearName].join(":");
 const cached=photoCache.get(key);if(cached)return cached;
 const photos:Photo[]=[];
 const brandKey=isVolkswagen(brand)?"volkswagen":normalize(brand),modelKey=normalize(model);
 const selectedYear=Number(yearName?.match(/^\d{4}/)?.[0]||0);
 if(type==="carro"&&isVolkswagen(brand)&&/^gol(?!f)/.test(modelKey)&&selectedYear===2014)photos.push(gol2014Photo);
 try{
  const client=supabase as unknown as {from:(table:string)=>{select:(columns:string)=>{eq:(column:string,value:string)=>PromiseLike<{data:DbPhoto[]|null;error:unknown}>}}};
  const {data}=await client.from("vehicle_reference_photos").select("brand_key,model_key,image_url,source_url,author,license,reference_year").eq("type",type);
  for(const row of (data||[]).filter(x=>brandKey===(isVolkswagen(x.brand_key)?"volkswagen":x.brand_key)&&modelKey.startsWith(x.model_key)).sort((a,b)=>b.model_key.length-a.model_key.length||Math.abs((a.reference_year||0)-selectedYear)-Math.abs((b.reference_year||0)-selectedYear))){
   photos.push({...row,family:row.brand_key==="amazonas"});
  }
 }catch{/* reference catalog is optional */}
 if(signal.aborted)return [];
 // Search only model names, never account information. Require brand and distinctive model token in the file title.
 const modelHead=model.trim().match(/^[a-z]+[\s-]*\d+[a-z]*/i)?.[0]||model.trim().split(/[\s/]+/)[0]||"";
 const modelToken=normalize(modelHead);
 const brandToken=brandKey==="vw"?"volkswagen":brandKey;
 if(modelToken.length>=3){
  try{
   const p=new URLSearchParams({action:"query",generator:"search",gsrnamespace:"6",gsrlimit:"12",gsrsearch:brand+" "+modelHead,prop:"imageinfo",iiprop:"url|mime|extmetadata",iiurlwidth:"480",format:"json",origin:"*"});
   const request=new AbortController();const cancel=()=>request.abort();signal.addEventListener("abort",cancel,{once:true});const timeout=setTimeout(cancel,5000);
   let response:Response;
   try{if(signal.aborted)request.abort();response=await fetch("https://commons.wikimedia.org/w/api.php?"+p,{signal:request.signal});}finally{clearTimeout(timeout);signal.removeEventListener("abort",cancel);}
   if(response.ok){
    type Info={url:string;thumburl?:string;descriptionurl:string;mime:string;extmetadata?:Record<string,{value:string}>};
    const json=await response.json() as {query?:{pages?:Record<string,{title:string;imageinfo?:Info[]}>}};
    const candidates=Object.values(json.query?.pages||{}).filter(page=>{
     const title=normalize(page.title.replace(/^File:/i,""));
     const words=page.title.replace(/^File:/i,"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
     const exactToken=/^[a-z]+$/.test(modelToken)?words.split(/[^a-z0-9]+/).includes(modelToken):title.includes(modelToken);
     return title.includes(brandToken)&&exactToken&&!/(logo|emblem|brochure|diagram|manual|drawing|badge|engine)/i.test(page.title);
    }).sort((a,b)=>Number(b.title.includes(String(selectedYear)))-Number(a.title.includes(String(selectedYear))));
    for(const page of candidates){
     const info=page.imageinfo?.[0];if(!info||!/^image\/(jpeg|png|webp)$/.test(info.mime))continue;
     const license=plain(info.extmetadata?.["LicenseShortName"]?.value||"");
     const author=plain(info.extmetadata?.["Artist"]?.value||"");
     const image_url=info.thumburl||info.url;
     if(!/^(CC BY(?:-SA)? |CC0|Public domain)/i.test(license)||!author||!/^https:\/\/upload\.wikimedia\.org\//.test(image_url)||!/^https:\/\/commons\.wikimedia\.org\//.test(info.descriptionurl))continue;
     if(!photos.some(x=>x.source_url===info.descriptionurl))photos.push({image_url,source_url:info.descriptionurl,author,license});
     if(photos.length>=4)break;
    }
   }
  }catch{/* network failures must not block registration */}
 }
 if(!signal.aborted&&photos.length)photoCache.set(key,photos);
 return photos;
}

export function VehicleCatalog({type,onPick}:{type:Kind;color:string;onPick:(v:CatalogSelection)=>void}){
 const [brand,setBrand]=useState("");const [model,setModel]=useState("");const [year,setYear]=useState("");
 const [photoIndex,setPhotoIndex]=useState(0);
 const [photoState,setPhotoState]=useState<{key:string;busy:boolean;items:Photo[]}>({key:"",busy:false,items:[]});
 const root="/"+(type==="moto"?"motorcycles":"cars")+"/brands";
 const brands=useCatalog(root);
 const brandItems=type==="carro"&&(brand==="local-vw"||!brands.items.some(x=>isVolkswagen(x.name)))?[...brands.items,{code:"local-vw",name:"Volkswagen"}].sort((a,b)=>a.name.localeCompare(b.name,"pt-BR")):brands.items;
 const b=brandItems.find(x=>x.code===brand);
 const vw=type==="carro"&&!!b&&isVolkswagen(b.name);
 const models=useCatalog(brand&&brand!=="local-vw"?root+"/"+encodeURIComponent(brand)+"/models":"");
 const variantOf=(name:string)=>{const n=normalizeVehicle(name);return n.startsWith("gol")&&n.includes("selecao")&&n.includes("16")?golSelecaoVersions[n.includes("imotion")?1:0]:undefined;};
 const modelItems=vw?[...models.items,...golSelecaoVersions.filter(v=>model==="local-"+v.code||!models.items.some(x=>variantOf(x.name)?.code===v.code)).map(v=>({code:"local-"+v.code,name:v.model}))].sort((a,b)=>a.name.localeCompare(b.name,"pt-BR")):models.items;
 const m=modelItems.find(x=>x.code===model);
 const variant=vw&&m?variantOf(m.name):undefined;
 const years=useCatalog(brand&&model&&!model.startsWith("local-")?root+"/"+encodeURIComponent(brand)+"/models/"+encodeURIComponent(model)+"/years":"");
 const is2014=(name:string)=>name.trim().slice(0,4)==="2014";
 const yearItems=variant&&(year==="local-2014"||!years.items.some(x=>is2014(x.name)))?[...years.items,{code:"local-2014",name:"2014 · Flex"}].sort((a,b)=>b.name.localeCompare(a.name,"pt-BR")):years.items;
 const selectedYear=yearItems.find(x=>x.code===year);
 const selected2014=!!variant&&!!selectedYear&&is2014(selectedYear.name);
 const selectionKey=type+":"+brand+":"+model+":"+year;
 useEffect(()=>{
  if(!b||!m)return;
  const controller=new AbortController();
  const key=selectionKey;
  setPhotoIndex(0);setPhotoState({key,busy:true,items:[]});
  void findPhotos(type,b.name,m.name,selectedYear?.name,controller.signal).then(items=>{
   if(!controller.signal.aborted)setPhotoState({key,busy:false,items});
  }).catch(()=>{if(!controller.signal.aborted)setPhotoState({key,busy:false,items:[]});});
  return()=>controller.abort();
 },[selectionKey,b?.name,m?.name,selectedYear?.name]);
 const cls="h-9 w-full min-w-0 rounded-lg border border-border bg-background px-2 text-sm text-foreground";
 const state=photoState.key===selectionKey?photoState:{key:selectionKey,busy:!!m,items:[]};
 const reference=(selected2014&&state.busy&&photoIndex===0)?gol2014Photo:state.items[photoIndex];
 return <section className="space-y-2 rounded-xl border border-border bg-background/60 p-3 text-foreground">
 <div className="flex items-center justify-between gap-2"><div><h3 className="text-sm font-semibold">Catálogo brasileiro</h3><p className="text-xs text-muted-foreground">Selecione marca, modelo e ano · FIPE</p></div><span className="rounded-md border border-border px-2 py-1 text-[10px] text-muted-foreground">FIPE</span></div>

 <div className="grid gap-2">
 <div className="grid min-w-0 gap-2 sm:grid-cols-3">
 <label className="grid gap-1 text-xs font-medium">Marca<select className={cls} value={brand} disabled={brands.busy&&!brandItems.length} onChange={e=>{setBrand(e.target.value);setModel("");setYear("");}}><option value="">{brands.busy?"Carregando…":"Selecione a marca"}</option>{brandItems.map(x=><option key={x.code} value={x.code}>{x.name}</option>)}</select></label>
 <label className="grid gap-1 text-xs font-medium">Modelo / versão<select className={cls} value={model} disabled={!brand||(models.busy&&!modelItems.length)} onChange={e=>{setModel(e.target.value);setYear("");}}><option value="">{models.busy?"Carregando…":"Selecione o modelo"}</option>{modelItems.map(x=><option key={x.code} value={x.code}>{x.name}</option>)}</select></label>
 <label className="grid gap-1 text-xs font-medium">Ano-modelo<select className={cls} value={year} disabled={!model||(years.busy&&!yearItems.length)} onChange={e=>setYear(e.target.value)}><option value="">{years.busy?"Carregando…":"Selecione o ano"}</option>{yearItems.map(x=><option key={x.code} value={x.code}>{x.name}</option>)}</select></label>
 </div>
 {m?<div className="flex min-w-0 items-center gap-3 rounded-lg border border-border bg-card p-2" aria-live="polite">
 {reference?<><img key={reference.image_url} src={reference.image_url} onError={()=>setPhotoIndex(n=>n+1)} alt={"Fotografia de referência: "+b?.name+" "+m.name} className="h-24 w-36 shrink-0 rounded-md object-contain" decoding="async" referrerPolicy="no-referrer"/><div className="min-w-0 text-xs"><p className="font-semibold">{b?.name} {m.name}</p><p className="mt-1 text-muted-foreground">{reference.family?"Foto de referência da família; acabamento e versão podem variar.":"Foto de referência; ano, cor e versão podem variar."}</p><a href={reference.source_url} target="_blank" rel="noreferrer" className="mt-1 block break-words text-[10px] text-muted-foreground underline">{reference.author} · {reference.license}</a>{state.items.length>1?<button type="button" onClick={()=>setPhotoIndex(n=>(n+1)%state.items.length)} className="mt-1 text-xs font-medium underline">Outra foto</button>:null}</div></>:<><VehiclePhoto vehicle={{type,brand:b?.name||"",model:m.name,year:Number(selectedYear?.name?.slice(0,4)||0)}} compact className="garage-catalog-fallback"/><div className="min-w-0 text-xs"><p className="font-semibold">{b?.name} {m.name}</p><p className="mt-1 text-muted-foreground">{state.busy?"Buscando fotografias do modelo…":"Foto do modelo indisponível. Exibindo uma representação ilustrativa."}</p></div></>}
 </div>:null}
 </div>
 {brands.error||models.error||years.error?<div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">Parte do catálogo remoto está indisponível. As opções locais continuam utilizáveis. <Button type="button" size="sm" variant="outline" onClick={()=>{if(brands.error)brands.retry();if(models.error)models.retry();if(years.error)years.retry();}}>Tentar novamente</Button></div>:null}
 {selected2014?<div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-card p-2 text-xs sm:grid-cols-3"><div><span className="block text-muted-foreground">Motor</span><strong>1.6 Total Flex 8V</strong></div><div><span className="block text-muted-foreground">Câmbio</span><strong>{variant?.transmission}</strong></div><div><span className="block text-muted-foreground">Tanque / FIPE</span><strong>55 L · {variant?.code}</strong></div></div>:null}
 <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2"><span className="text-xs text-muted-foreground">Não encontrou? Preencha manualmente.</span><Button type="button" size="sm" className="h-9 bg-amber-400 text-black hover:bg-amber-300" disabled={!b||!m||!selectedYear} onClick={()=>{if(!b||!m||!selectedYear)return;const y=selectedYear.name.match(/^\d{4}/)?.[0];onPick({brand:vw?"Volkswagen":b.name,model:selected2014&&variant?variant.model:m.name,...(y&&y!=="3200"?{year:y}:{}),brandCode:brand,modelCode:model,yearCode:year,...(selected2014&&variant?{fipeCode:variant.code,fuelTank:55}:{})});}}><Check className="size-4"/>Usar seleção</Button></div>
 </section>;
}
