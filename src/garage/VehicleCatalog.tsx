import {useEffect,useState} from "react";
import {Camera,Car,Bike,Check} from "lucide-react";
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
export function VehicleCatalog({type,onPick}:{type:Kind;color:string;onPick:(v:{brand:string;model:string;year?:string})=>void}){
 const [brand,setBrand]=useState("");const [model,setModel]=useState("");const [year,setYear]=useState("");
 const [photo,setPhoto]=useState("");const [credit,setCredit]=useState("");const [photoError,setPhotoError]=useState(false);
 const root="/"+(type==="moto"?"motorcycles":"cars")+"/brands";
 const brands=useCatalog(root),models=useCatalog(brand?root+"/"+encodeURIComponent(brand)+"/models":""),years=useCatalog(brand&&model?root+"/"+encodeURIComponent(brand)+"/models/"+encodeURIComponent(model)+"/years":"");
 const b=brands.items.find(x=>x.code===brand),m=models.items.find(x=>x.code===model);
 const selectedYear=years.items.find(x=>x.code===year);
 useEffect(()=>{setPhoto("");setCredit("");setPhotoError(false);if(!b||!m)return;const controller=new AbortController();let alive=true;const q=b.name.replace(/VW.*Volkswagen/i,"Volkswagen")+" "+m.name.split(/\s\d\.\d|\s\d{2}V|\sFlex/i)[0];const params=new URLSearchParams({action:"query",generator:"search",gsrsearch:q,gsrnamespace:"6",gsrlimit:"12",prop:"imageinfo",iiprop:"url|extmetadata",iiurlwidth:"640",format:"json",origin:"*"});fetch("https://commons.wikimedia.org/w/api.php?"+params,{signal:controller.signal}).then(r=>r.ok?r.json():null).then(d=>{if(!alive)return;const pages=Object.values(d?.query?.pages||{}) as Array<{title:string;imageinfo?:Array<{thumburl?:string;descriptionurl?:string;extmetadata?:{LicenseShortName?:{value:string}}}>}>;const tokens=q.toLowerCase().match(/[a-z0-9]+/g)||[];const candidate=pages.find(p=>/\.(jpg|jpeg|png|webp)$/i.test(p.title)&&tokens.every(t=>p.title.toLowerCase().replace(/[^a-z0-9]/g,"").includes(t))&&p.imageinfo?.[0]?.thumburl&&/^(CC BY|CC0|Public domain)/i.test(p.imageinfo[0].extmetadata?.LicenseShortName?.value||""));if(candidate){setPhoto(candidate.imageinfo![0].thumburl!);setCredit(candidate.imageinfo![0].descriptionurl||"");}}).catch(()=>{});return()=>{alive=false;controller.abort();};},[b?.name,m?.name]);
 const cls="h-9 w-full rounded-lg border border-border bg-background px-2 text-sm text-foreground";
 const hasPhoto=!!photo&&!photoError;
 return <section className="space-y-2 rounded-xl border border-border bg-background/60 p-3 text-foreground">
 <div className="flex items-center justify-between gap-2"><div><h3 className="text-sm font-semibold">Catálogo brasileiro</h3><p className="text-xs text-muted-foreground">Selecione marca, modelo e ano · FIPE</p></div><span className="rounded-md border border-border px-2 py-1 text-[10px] text-muted-foreground">FIPE</span></div>
 <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
 <div className="flex min-w-0 flex-col justify-center overflow-hidden rounded-lg border border-border bg-muted/30">
 {hasPhoto?<img src={photo} onError={()=>setPhotoError(true)} alt={"Foto de referência de "+b?.name+" "+m?.name} className="h-32 w-full object-contain sm:h-36"/>:<div className="flex h-24 flex-col items-center justify-center gap-2 text-muted-foreground sm:h-36">{!m?(type==="moto"?<Bike className="size-7"/>:<Car className="size-7"/>):<Camera className="size-7"/>}<span className="px-2 text-center text-xs">{m?"Foto de referência indisponível":"Selecione o modelo para ver a foto"}</span></div>}
 {hasPhoto?<div className="px-2 py-1 text-center text-[10px] text-muted-foreground">Foto de referência · versão e ano podem variar {credit?<a href={credit} target="_blank" rel="noreferrer" className="underline">Fonte e licença</a>:null}</div>:null}
 </div>
 <div className="grid min-w-0 gap-2">
 <label className="grid gap-1 text-xs font-medium">Marca<select className={cls} value={brand} disabled={brands.busy} onChange={e=>{setBrand(e.target.value);setModel("");setYear("");}}><option value="">{brands.busy?"Carregando…":"Selecione a marca"}</option>{brands.items.map(x=><option key={x.code} value={x.code}>{x.name}</option>)}</select></label>
 <label className="grid gap-1 text-xs font-medium">Modelo / versão<select className={cls} value={model} disabled={!brand||models.busy} onChange={e=>{setModel(e.target.value);setYear("");}}><option value="">{models.busy?"Carregando…":"Selecione o modelo"}</option>{models.items.map(x=><option key={x.code} value={x.code}>{x.name}</option>)}</select></label>
 <label className="grid gap-1 text-xs font-medium">Ano-modelo<select className={cls} value={year} disabled={!model||years.busy} onChange={e=>setYear(e.target.value)}><option value="">{years.busy?"Carregando…":"Selecione o ano"}</option>{years.items.map(x=><option key={x.code} value={x.code}>{x.name}</option>)}</select></label>
 </div></div>
 {brands.error||models.error||years.error?<div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">Catálogo indisponível. <Button type="button" size="sm" variant="outline" onClick={()=>{if(brands.error)brands.retry();if(models.error)models.retry();if(years.error)years.retry();}}>Tentar novamente</Button></div>:null}
 <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2"><span className="text-xs text-muted-foreground">Não encontrou? Preencha manualmente.</span><Button type="button" size="sm" className="h-9 bg-amber-400 text-black hover:bg-amber-300" disabled={!b||!m||!selectedYear} onClick={()=>{if(!b||!m||!selectedYear)return;const y=selectedYear.name.match(/^\d{4}/)?.[0];onPick({brand:b.name,model:m.name,year:y&&y!=="3200"?y:undefined});}}><Check className="size-4"/>Usar seleção</Button></div>
 </section>;
}
