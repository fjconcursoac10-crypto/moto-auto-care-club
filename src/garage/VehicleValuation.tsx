import {useEffect,useState,useCallback} from "react";
import {RefreshCw,ChartLine,ExternalLink,Plus,Trash2} from "lucide-react";
import {supabase} from "@/integrations/supabase/client";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {golSelecaoFor} from "./golSelecao";
import {VehicleCatalog,type CatalogSelection} from "./VehicleCatalog";
import {money,type Vehicle} from "./lib";

type Quote={price:string;codeFipe:string;referenceMonth:string;modelYear:number;brand:string;model:string;fuel?:string};
type Point={month:string;price:string;reference?:string};
type Listing={url:string;price:number;city:string;date:string};
type RecordRow={vehicle_id:string;vehicle_signature:string;fipe_code:string|null;year_code:string|null;quote:Quote|null;history:Point[];checked_at:string|null;region:string;comparables:Listing[]};
type Result={data:RecordRow|null;error:{message:string}|null};
const db=()=> (supabase as unknown as {from:(name:string)=>{select:(columns:string)=>{eq:(key:string,value:string)=>{maybeSingle:()=>PromiseLike<Result>}};upsert:(row:RecordRow)=>PromiseLike<{error:{message:string}|null}>}}).from("vehicle_valuation");
const base="https://fipe.parallelum.com.br/api/v2";
const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
const signature=(v:Vehicle)=>[v.type,norm(v.brand),norm(v.model),norm(v.version||""),v.year].join(":");
const parse=(s:string)=>Number(String(s).replace(/[^\d,.]/g,"").replace(/\./g,"").replace(",","."));
const kind=(v:Vehicle)=>v.type==="moto"?"motorcycles":"cars";
const monthKey=(d:Date)=>d.toLocaleDateString("sv-SE",{timeZone:"America/Rio_Branco"}).slice(0,7);
const fresh=(s:string|null)=>!!s&&monthKey(new Date(s))===monthKey(new Date())&&Date.now()-Date.parse(s)<86400000*7;
async function api<T>(path:string):Promise<T>{
 const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),12000);
 try{const r=await fetch(base+path,{signal:controller.signal});if(!r.ok)throw Error("Consulta FIPE indisponível. Tente novamente.");return await r.json() as T;}finally{clearTimeout(timer);}
}
async function quoteAt(v:Vehicle,path:string){
 const q=await api<Quote>(path);
 if(!q||!/^\d{6}-\d$/.test(q.codeFipe)||!q.referenceMonth||!Number.isFinite(parse(q.price))||parse(q.price)<=0||Number(q.modelYear)!==Number(v.year))throw Error("A cotação não corresponde ao ano-modelo cadastrado.");
 return q;
}
async function save(row:RecordRow){const {error}=await db().upsert(row);if(error)throw Error(error.message);return row;}
const blank=(v:Vehicle):RecordRow=>({vehicle_id:v.id,vehicle_signature:signature(v),fipe_code:null,year_code:null,quote:null,history:[],checked_at:null,region:"Feijó - AC",comparables:[]});
async function refresh(v:Vehicle,row:RecordRow,path:string,yearCode:string){
 const quote=await quoteAt(v,path);
 let history=[...row.history.filter(p=>p.month.toLowerCase()!==quote.referenceMonth.toLowerCase()),{month:quote.referenceMonth,price:quote.price}];
 try{const h=await api<{priceHistory?:Point[]}>("/"+kind(v)+"/"+quote.codeFipe+"/years/"+encodeURIComponent(yearCode)+"/history");if(Array.isArray(h.priceHistory)&&h.priceHistory.length)history=h.priceHistory.filter(p=>p.month&&parse(p.price)>0).sort((a,b)=>Number(b.reference||0)-Number(a.reference||0)).slice(0,24);}catch{/* latest quote remains usable */}
 return save({...row,quote,fipe_code:quote.codeFipe,year_code:yearCode,history,checked_at:new Date().toISOString()});
}
const active=new Map<string,Promise<RecordRow>>();
function update(v:Vehicle,row:RecordRow,path:string,year:string){
 const key=v.id+":"+signature(v)+":"+path;
 const old=active.get(key);if(old)return old;
 const p=refresh(v,row,path,year).finally(()=>active.delete(key));active.set(key,p);return p;
}
function useValuation(v:Vehicle){
 const sig=signature(v);
 const [row,setRow]=useState<RecordRow|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState("");
 const load=useCallback(async(force=false)=>{
  setBusy(true);setError("");
  try{const result=await db().select("*").eq("vehicle_id",v.id).maybeSingle();if(result.error)throw Error(result.error.message);
   const current=result.data?.vehicle_signature===sig?result.data:blank(v);setRow(current);
   if(current.fipe_code&&current.year_code&&(force||!fresh(current.checked_at))){
    setRow(await update(v,current,"/"+kind(v)+"/"+current.fipe_code+"/years/"+encodeURIComponent(current.year_code),current.year_code));
   }else if(!current.fipe_code){
    const known=golSelecaoFor(v);
    if(known){const {path,yearCode}=await selectionPath(v,{brandCode:"",modelCode:"",yearCode:"",fipeCode:known.code});setRow(await update(v,current,path,yearCode));}
   }
  }catch(e){setError(e instanceof Error?e.message:"Consulta indisponível.");}finally{setBusy(false);}
 },[v.id,sig]);
 useEffect(()=>{void load();const check=()=>{if(document.visibilityState==="visible")void load();};document.addEventListener("visibilitychange",check);const timer=window.setInterval(check,6*60*60*1000);return()=>{document.removeEventListener("visibilitychange",check);window.clearInterval(timer);};},[load]);
 return {row:row?.vehicle_signature===sig?row:null,setRow,busy,setBusy,error,setError,load};
}
async function selectionPath(vehicle:Vehicle,selection:Pick<CatalogSelection,"brandCode"|"modelCode"|"yearCode"|"fipeCode">){
 if(selection.fipeCode){
  const root="/"+kind(vehicle)+"/"+encodeURIComponent(selection.fipeCode);
  const years=await api<{code:string;name:string}[]>(root+"/years");
  const matches=years.filter(y=>String(y.code).split("-")[0]===String(vehicle.year));
  if(matches.length!==1)throw Error("Não foi possível identificar o ano-modelo exato na FIPE.");
  const yearCode=String(matches[0]!.code);
  return {path:root+"/years/"+encodeURIComponent(yearCode),yearCode};
 }
 return {path:"/"+kind(vehicle)+"/brands/"+encodeURIComponent(selection.brandCode)+"/models/"+encodeURIComponent(selection.modelCode)+"/years/"+encodeURIComponent(selection.yearCode),yearCode:selection.yearCode};
}
export async function linkFipeSelection(vehicle:Vehicle,selection:Pick<CatalogSelection,"brandCode"|"modelCode"|"yearCode"|"fipeCode">){
 const {path,yearCode}=await selectionPath(vehicle,selection);
 return update(vehicle,blank(vehicle),path,yearCode);
}
export function ValuationSummary({vehicle}:{vehicle:Vehicle}){
 const {row,busy}=useValuation(vehicle);
 return <div className="mt-2 rounded-md border border-border px-2 py-1.5 text-xs"><span className="text-muted-foreground">FIPE {row?.quote?"· "+row.quote.referenceMonth:""}</span><strong className="ml-2 text-foreground">{row?.quote?row.quote.price:busy?"Consultando…":"Vincular no veículo"}</strong>{row?.quote&&!fresh(row.checked_at)?<span className="block text-muted-foreground">Última cotação salva</span>:null}</div>;
}
export function VehicleValuation({vehicle}:{vehicle:Vehicle}){
 const {row,setRow,busy,setBusy,error,setError,load}=useValuation(vehicle);
 const [choosing,setChoosing]=useState(false),[region,setRegion]=useState<string|null>(null),[city,setCity]=useState(""),[price,setPrice]=useState(""),[url,setUrl]=useState("");
 const [notice,setNotice]=useState("");
 const current=row??blank(vehicle);
 const validListings=current.comparables.filter(x=>Date.now()-Date.parse(x.date)<=45*86400000&&x.price>0);
 const sorted=validListings.map(x=>x.price).sort((a,b)=>a-b);
 const median=sorted.length>=3?(sorted[Math.floor((sorted.length-1)/2)]!+sorted[Math.ceil((sorted.length-1)/2)]!)/2:null;
 const searchRegion=(region??current.region).trim();
 const search="https://www.google.com/search?q="+encodeURIComponent([vehicle.brand,vehicle.model,vehicle.version,vehicle.year,"venda",searchRegion,"OLX Webmotors"].filter(Boolean).join(" "));
 const bind=async(v:CatalogSelection)=>{
  if(Number(v.year)!==Number(vehicle.year)){setError("Escolha o mesmo ano-modelo do veículo cadastrado.");return;}
  setBusy(true);setError("");
  try{const {path,yearCode}=await selectionPath(vehicle,v);
   setRow(await update(vehicle,{...current,history:[]},path,yearCode));setChoosing(false);
  }catch(e){setError(e instanceof Error?e.message:"Não foi possível vincular.");}finally{setBusy(false);}
 };
 const persist=async(next:RecordRow)=>{setBusy(true);setError("");try{setRow(await save(next));return true;}catch(e){setError(e instanceof Error?e.message:"Não foi possível salvar.");return false;}finally{setBusy(false);}};
 const add=async()=>{
  const n=Number(price.replace(/\./g,"").replace(",","."));
  let parsed:URL;try{parsed=new URL(url.trim());if(parsed.protocol!=="https:"&&parsed.protocol!=="http:")throw Error();}catch{setNotice("Informe o link válido do anúncio.");return;}
  if(!city.trim()||!Number.isFinite(n)||n<=0){setNotice("Informe cidade e preço válido.");return;}
  if(current.comparables.some(x=>x.url===parsed.href)){setNotice("Este anúncio já foi incluído.");return;}
  if(current.comparables.length>=30){setNotice("Remova um anúncio antigo para continuar.");return;}
  if(await persist({...current,region:searchRegion,comparables:[...current.comparables,{url:parsed.href,city:city.trim(),price:n,date:new Date().toISOString()}]})){setPrice("");setUrl("");setNotice("");}
 };
 return <section className="garage-vehicle-valuation rounded-xl border border-border bg-card p-3 text-card-foreground space-y-3">
  <div className="garage-valuation-heading flex flex-wrap items-center justify-between gap-2"><div className="flex min-w-0 items-center gap-2"><ChartLine className="size-5 text-amber-600 dark:text-amber-400"/><div><h2 className="text-sm font-semibold">Valor de mercado</h2><p className="text-xs text-muted-foreground">FIPE nacional e pesquisa regional</p></div></div><Button size="sm" variant="outline" disabled={busy} onClick={()=>void load(true)}><RefreshCw className={"size-4 "+(busy?"animate-spin":"")}/>Atualizar</Button></div>
  <div className="garage-valuation-grid grid gap-2 sm:grid-cols-2">
   <div className="garage-valuation-fipe rounded-lg border border-border bg-background p-3"><p className="text-xs text-muted-foreground">Tabela FIPE · nacional</p><p className="mt-1 text-xl font-semibold tabular-nums">{current.quote?.price??(busy?"Consultando…":"Não vinculada")}</p><p className="text-xs text-muted-foreground">{current.quote?current.quote.referenceMonth+" · "+current.quote.codeFipe:"Vincule a versão exata para consultar"}</p>{current.quote?<p className="text-xs text-muted-foreground">{current.quote.model} · {current.quote.modelYear}{current.quote.fuel?" · "+current.quote.fuel:""}{!fresh(current.checked_at)?" · última cotação salva":""}</p>:null}<button type="button" className="mt-2 text-xs font-medium underline" disabled={busy} onClick={()=>setChoosing(!choosing)}>{choosing?"Fechar seleção":current.quote?"Alterar vínculo FIPE":"Selecionar versão FIPE"}</button></div>
   <div className="garage-valuation-region rounded-lg border border-border bg-background p-3"><p className="text-xs text-muted-foreground">Preço pedido na região · {current.region}</p><p className="mt-1 text-xl font-semibold tabular-nums">{median===null?"Sem amostra suficiente":money(median)}</p><p className="text-xs text-muted-foreground">{median===null?"São necessários 3 anúncios comparáveis recentes.":money(sorted[0]!)+" a "+money(sorted[sorted.length-1]!)+" · "+sorted.length+" anúncios"}</p><p className="mt-1 text-xs text-muted-foreground">Mediana de anúncios informados, não de vendas concluídas.</p></div>
  </div>
  {error?<p role="alert" className="text-xs text-red-600 dark:text-red-300">{error}</p>:null}
  {choosing?<VehicleCatalog type={vehicle.type} color={vehicle.color_hex||"#999"} onPick={v=>void bind(v)}/>:null}
  {current.history.length>0?<details className="rounded-lg border border-border p-2"><summary className="cursor-pointer text-xs font-medium">Histórico FIPE mensal</summary><div className="mt-2 max-h-48 overflow-auto divide-y divide-border">{current.history.map((p,i)=><div key={p.month+i} className="flex justify-between gap-2 py-1.5 text-xs"><span>{p.month}</span><strong>{p.price}</strong></div>)}</div></details>:null}
  <details className="rounded-lg border border-border p-2"><summary className="cursor-pointer text-xs font-medium">Pesquisa regional e anúncios comparáveis</summary><div className="mt-3 space-y-2"><div className="garage-valuation-mobile-region rounded-lg border border-border bg-background p-2"><p className="text-xs text-muted-foreground">{current.region} · preço pedido</p><strong className="text-sm">{median===null?"Sem amostra suficiente":money(median)}</strong><p className="text-xs text-muted-foreground">{median===null?"Inclua 3 anúncios comparáveis recentes.":sorted.length+" anúncios · mediana de preços pedidos"}</p></div>
   <label className="grid gap-1 text-xs">Região de pesquisa<Input value={region??current.region} onChange={e=>setRegion(e.target.value)} maxLength={120}/></label>
   <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={busy||!searchRegion} onClick={()=>{if(searchRegion!==current.region)void persist({...current,region:searchRegion,comparables:[]});}}>Salvar região</Button><a href={search} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-medium underline">Pesquisar anúncios <ExternalLink className="size-3"/></a></div>
   <p className="text-xs text-muted-foreground">Inclua anúncios ativos do mesmo modelo, versão e ano, com quilometragem e estado semelhantes. Alterar a região limpa os comparáveis anteriores.</p>
   <div className="grid grid-cols-2 gap-2"><Input aria-label="Cidade" placeholder="Cidade do anúncio" value={city} onChange={e=>setCity(e.target.value)}/><Input aria-label="Preço anunciado" placeholder="Preço (R$)" inputMode="decimal" value={price} onChange={e=>setPrice(e.target.value)}/><Input className="col-span-2" aria-label="Link do anúncio" placeholder="https://..." value={url} onChange={e=>setUrl(e.target.value)}/></div>
   <Button size="sm" variant="secondary" disabled={busy||searchRegion!==current.region} onClick={()=>void add()}><Plus className="size-4"/>Adicionar comparável</Button>{notice?<p role="status" className="text-xs">{notice}</p>:null}
   {current.comparables.map(x=><div key={x.url} className="flex items-center gap-2 border-t border-border py-2 text-xs"><a className="min-w-0 flex-1 truncate underline" href={x.url} target="_blank" rel="noreferrer">{x.city} · {money(x.price)} · {new Date(x.date).toLocaleDateString("pt-BR")}</a><Button type="button" size="icon" variant="ghost" disabled={busy} aria-label="Remover anúncio" onClick={()=>void persist({...current,comparables:current.comparables.filter(y=>y.url!==x.url)})}><Trash2 className="size-4"/></Button></div>)}
  </div></details>
  <p className="text-[10px] text-muted-foreground">Fonte FIPE: Parallelum. Reconsulta ao abrir o painel e no início de cada mês de uso. Preço real depende de conservação, quilometragem, documentação e negociação.</p>
 </section>;
}
