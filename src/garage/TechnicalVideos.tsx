import {useState,useEffect} from "react";
import {Play,ExternalLink,Search,Bookmark} from "lucide-react";
import {Panel,Empty} from "./Charts";
import {type Vehicle,vehicleName} from "./lib";
type Video={id:string;title:string;channel:string;category:string;note:string};
const moto:Video[]=[
{id:"8QskDsjSB3g",title:"Óleo Pro Honda — como interpretar o rótulo",channel:"Honda Motos Brasil",category:"Motor",note:"Orientação oficial sobre lubrificantes."},
{id:"ggO03NGGI9g",title:"Troca de óleo e filtro — CB650R",channel:"Chill Moto Rides",category:"Motor",note:"CB650R 2020, em inglês. Confira especificações da sua 2024."},
{id:"bdEY3QLF444",title:"Troca de óleo — CBR650R",channel:"Mach1 garage",category:"Motor",note:"Modelo relacionado, não idêntico à CB650R. Tutorial em português."},
{id:"uUOfXf7SKI4",title:"Troca de corrente, coroa e pinhão",channel:"Airton Cardoso",category:"Transmissão",note:"Aula geral de mecânica de motos. Use o procedimento e torques do seu modelo."}
];
const car:Video[]=[
{id:"VGIL3SVW5j4",title:"Motor Total Flex, abastecimento e manutenção do Gol",channel:"Volkswagen do Brasil",category:"Manutenção",note:"Material oficial publicado em 2013 sobre o Novo Gol."}
];
const topics={moto:["Troca de óleo e filtro","Bateria e sistema de carga","Estator e regulador","Corrente coroa pinhão","Limpeza e lubrificação corrente","Ajuste folga corrente","Pastilhas de freio","Filtro de ar","Acessórios protetor radiador"],car:["Troca de óleo e filtros","Correia dentada","Bateria e alternador","Sistema de arrefecimento","Velas e ignição","Suspensão","Freios e pastilhas","Acessórios"]};
export function TechnicalVideos({vehicle}:{vehicle:Vehicle}){
 const isMoto=vehicle.type==="moto";
 const model=vehicleName(vehicle);
 const supported=isMoto?/cb\s*650\s*r/i.test(model):/gol/i.test(model);
 const videos=supported?(isMoto?moto:car):[];
 const [q,setQ]=useState("");
 const [selected,setSelected]=useState<string|null>(null);
 const [onlySaved,setOnlySaved]=useState(false);
 const key="garage-videos:"+vehicle.id;
 const [saved,setSaved]=useState<string[]>([]);
 useEffect(()=>{try{const x=JSON.parse(localStorage.getItem(key)||"[]");setSaved(Array.isArray(x)?x.filter((v:unknown)=>typeof v==="string"):[]);}catch{setSaved([]);}},[key]);
 const toggle=(id:string)=>{const next=saved.includes(id)?saved.filter(x=>x!==id):[...saved,id];setSaved(next);try{localStorage.setItem(key,JSON.stringify(next));}catch{}};
 const normalize=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const visible=videos.filter(v=>(!onlySaved||saved.includes(v.id))&&normalize(v.title+" "+v.category+" "+v.channel).includes(normalize(q)));
 return <div className="space-y-2">
 <Panel title={"Videoteca · "+model} subtitle="Tutoriais selecionados e reprodução sob demanda.">
 <div className="flex flex-wrap items-center gap-2"><label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-border bg-background px-2"><Search className="size-4"/><input aria-label="Buscar vídeo" className="h-9 min-w-0 flex-1 bg-transparent text-sm" value={q} onChange={e=>setQ(e.target.value)} placeholder="Buscar manutenção ou componente"/></label><button type="button" aria-pressed={onlySaved} onClick={()=>setOnlySaved(x=>!x)} className="rounded-lg border border-border px-3 py-2 text-xs">{onlySaved?"Mostrar todos":"Favoritos"} ({saved.length})</button></div>
 <div className="mt-3 grid gap-3 md:grid-cols-2">{visible.map(v=><article key={v.id} className="overflow-hidden rounded-xl border border-border bg-card text-card-foreground">
 {selected===v.id?<iframe className="aspect-video w-full" src={"https://www.youtube-nocookie.com/embed/"+v.id} title={v.title} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen/>:<button type="button" onClick={()=>setSelected(v.id)} className="relative block aspect-video w-full bg-zinc-950 text-white" aria-label={"Reproduzir "+v.title}><img loading="lazy" src={"https://i.ytimg.com/vi/"+v.id+"/hqdefault.jpg"} alt="" className="h-full w-full object-cover"/><span className="absolute inset-0 grid place-items-center bg-black/20"><span className="rounded-full bg-red-600 p-3 text-white"><Play className="size-6 fill-current"/></span></span></button>}
 <div className="space-y-1 p-3"><span className="text-xs text-muted-foreground">{v.category} · {v.channel}</span><h4 className="text-sm font-semibold">{v.title}</h4><p className="text-xs text-muted-foreground">{v.note}</p><div className="flex flex-wrap items-center justify-between gap-2 pt-1"><a href={"https://www.youtube.com/watch?v="+v.id} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-300">Abrir no YouTube <ExternalLink className="size-3"/></a><button type="button" onClick={()=>toggle(v.id)} aria-pressed={saved.includes(v.id)} className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs"><Bookmark className={"size-3 "+(saved.includes(v.id)?"fill-current":"")}/>{saved.includes(v.id)?"Salvo":"Salvar"}</button></div></div></article>)}</div>
 {!visible.length?<Empty text="Nenhum vídeo selecionado para este filtro. Utilize a pesquisa por assunto abaixo."/>:null}
 </Panel>
 <Panel title="Pesquisar mais tutoriais" subtitle="Abre resultados do YouTube específicos para o modelo, não vídeos previamente validados."><div className="grid gap-2 sm:grid-cols-2">{topics[isMoto?"moto":"car"].map(t=><a key={t} href={"https://www.youtube.com/results?search_query="+encodeURIComponent(model+" "+vehicle.year+" "+t)} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between rounded-lg border border-border bg-card p-2 text-sm text-card-foreground hover:border-amber-500">{t}<ExternalLink className="size-4 shrink-0"/></a>)}</div></Panel>
 <p className="text-xs text-muted-foreground">Vídeos de terceiros podem ficar indisponíveis ou bloquear reprodução incorporada. Use o link original nesses casos. Confirme procedimentos e peças no manual do seu ano-modelo. Favoritos salvos neste navegador.</p>
 </div>;
}
