import {supabase} from "@/integrations/supabase/client";
import {useEffect,useState} from "react";
import {Camera,Check} from "lucide-react";
import {Button} from "@/components/ui/button";
type Item={code:string;name:string};
type Kind="carro"|"moto";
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
export function VehicleCatalog({type,onPick}:{type:Kind;color:string;onPick:(v:{brand:string;model:string;year?:string;brandCode:string;modelCode:string;yearCode:string})=>void}){
 const [brand,setBrand]=useState("");const [model,setModel]=useState("");const [year,setYear]=useState("");
 const [photo,setPhoto]=useState("");const [credit,setCredit]=useState("");const [photoError,setPhotoError]=useState(false);
 const root="/"+(type==="moto"?"motorcycles":"cars")+"/brands";
 const brands=useCatalog(root),models=useCatalog(brand?root+"/"+encodeURIComponent(brand)+"/models":""),years=useCatalog(brand&&model?root+"/"+encodeURIComponent(brand)+"/models/"+encodeURIComponent(model)+"/years":"");
 const b=brands.items.find(x=>x.code===brand),m=models.items.find(x=>x.code===model);
 const selectedYear=years.items.find(x=>x.code===year);
 type ReferencePhoto={brand_key:string;model_key:string;image_url:string;source_url:string;author:string;license:string;reference_year:number|null};
 const [reference,setReference]=useState<ReferencePhoto|null>(null);
 const normalize=(value:string)=>value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
 const selectionKey=type+":"+brand+":"+model;
 const [loadedKey,setLoadedKey]=useState("");
 useEffect(()=>{
  setPhoto("");setCredit("");setReference(null);setPhotoError(false);setLoadedKey("");if(!b||!m)return;
  let alive=true;
  const client=supabase as unknown as {from:(table:string)=>{select:(columns:string)=>{eq:(column:string,value:string)=>PromiseLike<{data:ReferencePhoto[]|null;error:unknown}>}}};
  void (async()=>{try{
   const {data,error}=await client.from("vehicle_reference_photos").select("brand_key,model_key,image_url,source_url,author,license,reference_year").eq("type",type);
   if(!alive||error)return;
   const brandName=normalize(b.name),modelName=normalize(m.name);
   const match=(data||[]).filter(row=>brandName.startsWith(row.brand_key)&&modelName.startsWith(row.model_key)).sort((a,b)=>b.model_key.length-a.model_key.length)[0];
   if(match){setPhoto(match.image_url);setCredit(match.source_url);setReference(match);setLoadedKey(selectionKey);}
  }catch{/* optional reference imagery must never block registration */}})();
  return()=>{alive=false;};
 },[type,brand,model,b?.name,m?.name]);
 const cls="h-9 w-full rounded-lg border border-border bg-background px-2 text-sm text-foreground";
 const hasPhoto=!!photo&&!photoError&&loadedKey===selectionKey;
 return <section className="space-y-2 rounded-xl border border-border bg-background/60 p-3 text-foreground">
 <div className="flex items-center justify-between gap-2"><div><h3 className="text-sm font-semibold">Catálogo brasileiro</h3><p className="text-xs text-muted-foreground">Selecione marca, modelo e ano · FIPE</p></div><span className="rounded-md border border-border px-2 py-1 text-[10px] text-muted-foreground">FIPE</span></div>
 <div className="grid gap-2">
 <div className="grid min-w-0 gap-2 sm:grid-cols-3">
 <label className="grid gap-1 text-xs font-medium">Marca<select className={cls} value={brand} disabled={brands.busy} onChange={e=>{setBrand(e.target.value);setModel("");setYear("");}}><option value="">{brands.busy?"Carregando…":"Selecione a marca"}</option>{brands.items.map(x=><option key={x.code} value={x.code}>{x.name}</option>)}</select></label>
 <label className="grid gap-1 text-xs font-medium">Modelo / versão<select className={cls} value={model} disabled={!brand||models.busy} onChange={e=>{setModel(e.target.value);setYear("");}}><option value="">{models.busy?"Carregando…":"Selecione o modelo"}</option>{models.items.map(x=><option key={x.code} value={x.code}>{x.name}</option>)}</select></label>
 <label className="grid gap-1 text-xs font-medium">Ano-modelo<select className={cls} value={year} disabled={!model||years.busy} onChange={e=>setYear(e.target.value)}><option value="">{years.busy?"Carregando…":"Selecione o ano"}</option>{years.items.map(x=><option key={x.code} value={x.code}>{x.name}</option>)}</select></label>
 </div>
 {hasPhoto?<div className="flex items-center gap-3 rounded-lg border border-border p-2"><img src={photo} onError={()=>setPhotoError(true)} alt={"Foto de referência de "+b?.name+" "+m?.name} className="h-20 w-32 shrink-0 rounded object-contain"/><div className="min-w-0 text-xs"><p className="font-medium">{b?.name} {m?.name}</p><p className="text-muted-foreground">Foto de referência{reference?.reference_year?" · "+reference.reference_year:""} · ano e versão podem variar.</p>{credit?<a href={credit} target="_blank" rel="noreferrer" className="text-muted-foreground underline">{reference?reference.author+" · "+reference.license:"Fonte e licença"}</a>:null}</div></div>:m?<p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Camera className="size-4"/>Foto de referência indisponível.</p>:null}
 </div>
 {brands.error||models.error||years.error?<div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">Catálogo indisponível. <Button type="button" size="sm" variant="outline" onClick={()=>{if(brands.error)brands.retry();if(models.error)models.retry();if(years.error)years.retry();}}>Tentar novamente</Button></div>:null}
 <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2"><span className="text-xs text-muted-foreground">Não encontrou? Preencha manualmente.</span><Button type="button" size="sm" className="h-9 bg-amber-400 text-black hover:bg-amber-300" disabled={!b||!m||!selectedYear} onClick={()=>{if(!b||!m||!selectedYear)return;const y=selectedYear.name.match(/^\d{4}/)?.[0];onPick({brand:b.name,model:m.name,year:y&&y!=="3200"?y:undefined,brandCode:brand,modelCode:model,yearCode:year});}}><Check className="size-4"/>Usar seleção</Button></div>
 </section>;
}
