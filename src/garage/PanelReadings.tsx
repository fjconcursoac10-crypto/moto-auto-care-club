import {useEffect,useState} from "react";
import {Gauge,Save} from "lucide-react";
import {toast} from "sonner";
import {supabase} from "@/integrations/supabase/client";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Panel,Kpi} from "./Charts";
import {dateBR,num,todayISO,vehicleName,type Vehicle} from "./lib";

type Reading={date:string;km:number;tripA:number;averageA:number;tripB:number;averageB:number};
const pattern=/(?:^|\n)\[Garagem Pro: leitura-painel=(\{[^\n]*\})\]$/;
export function readPanel(notes:string|null):Reading|null{
 try{const m=notes?.match(pattern);const raw=m?.[1];if(!raw)return null;const r=JSON.parse(raw);return typeof r.date==="string"&&[r.km,r.tripA,r.averageA,r.tripB,r.averageB].every(x=>typeof x==="number"&&Number.isFinite(x)&&x>=0)&&r.averageA>0&&r.averageB>0?r:null;}catch{return null;}
}
export function cleanPanelNotes(notes:string|null){return (notes||"").replace(pattern,"").trim();}
export function preservePanelNotes(notes:string,original:string|null){const r=readPanel(original);return r?encodePanelNotes(notes,r):notes.trim()||null;}
function encodePanelNotes(notes:string|null,r:Reading){return [cleanPanelNotes(notes),"[Garagem Pro: leitura-painel="+JSON.stringify(r)+"]"].filter(Boolean).join("\n");}
const format=(n:number)=>String(n).replace(".",",");
const parse=(s:string)=>{const v=s.trim();return !v?NaN:Number(v.replace(",","."));};
export function PanelReadings({vehicle,knownKm}:{vehicle:Vehicle;knownKm:number}){
 const existing=readPanel(vehicle.notes);
 const [saved,setSaved]=useState<Reading|null>(existing);
 const [date,setDate]=useState(existing?.date||todayISO());
 const [km,setKm]=useState(String(existing?.km??knownKm));
 const [tripA,setTripA]=useState(existing?format(existing.tripA):"");
 const [avgA,setAvgA]=useState(existing?format(existing.averageA):"");
 const [tripB,setTripB]=useState(existing?format(existing.tripB):"");
 const [avgB,setAvgB]=useState(existing?format(existing.averageB):"");
 const [busy,setBusy]=useState(false);
 useEffect(()=>{setSaved(readPanel(vehicle.notes));},[vehicle.notes]);
 const submit=async(e:React.FormEvent)=>{
 e.preventDefault();if(busy)return;
 const r:Reading={date,km:parse(km),tripA:parse(tripA),averageA:parse(avgA),tripB:parse(tripB),averageB:parse(avgB)};
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>todayISO()||date<"1900-01-01"||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date){toast.error("Informe uma data válida.");return;}
 if(!Number.isSafeInteger(r.km)||r.km<knownKm||![r.tripA,r.tripB,r.averageA,r.averageB].every(Number.isFinite)||r.tripA<0||r.tripB<r.tripA||r.tripB>r.km||r.averageA<=0||r.averageB<=0){toast.error("Confira odômetro, percursos e médias. O odômetro não pode ser menor que o último registro conhecido.");return;}
 if(saved&&date<saved.date){toast.error("A data não pode ser anterior à última leitura salva.");return;}
 setBusy(true);
 try{
 const {data:current,error:readError}=await supabase.from("vehicles").select("notes,current_km").eq("id",vehicle.id).single();
 if(readError||!current)throw readError||new Error("Veículo não encontrado.");
 if(r.km<Number(current.current_km)){toast.error("O odômetro foi atualizado em outra sessão. Revise a leitura.");return;}
 const latest=readPanel(current.notes);
 if(latest&&r.date<latest.date){toast.error("Já existe uma leitura mais recente.");return;}
 let update=supabase.from("vehicles").update({current_km:r.km,notes:encodePanelNotes(current.notes,r)}).eq("id",vehicle.id).eq("current_km",current.current_km);
 update=current.notes===null?update.is("notes",null):update.eq("notes",current.notes);
 const {data,error}=await update.select("id").single();
 if(error||!data)throw error||new Error("Registro não atualizado.");
 setSaved(r);toast.success("Leitura do painel salva.");
 }catch{toast.error("Não foi possível salvar. Atualize a página e tente novamente.");}finally{setBusy(false);}
 };
 return <div className="space-y-3">
 <Panel title={"Leitura do painel · "+vehicleName(vehicle)} subtitle="Dados informados pelo condutor. Não são medições automáticas do aplicativo.">
 <form onSubmit={submit} className="space-y-3">
 <div className="grid grid-cols-2 gap-2"><label className="space-y-1 text-xs text-zinc-300">Data da leitura<Input type="date" required max={todayISO()} value={date} onChange={e=>setDate(e.target.value)}/></label><label className="space-y-1 text-xs text-zinc-300">Odômetro atual (km)<Input required inputMode="numeric" value={km} onChange={e=>setKm(e.target.value)} placeholder="9116"/></label></div>
 <div className="grid gap-2 sm:grid-cols-2">
 <div className="rounded-xl border border-border bg-card p-3 space-y-2"><h4 className="font-semibold text-sm">Desde o último abastecimento</h4><label className="block text-xs space-y-1">Distância (km)<Input required inputMode="decimal" value={tripA} onChange={e=>setTripA(e.target.value)} placeholder="19,8"/></label><label className="block text-xs space-y-1">Média indicada (km/l)<Input required inputMode="decimal" value={avgA} onChange={e=>setAvgA(e.target.value)} placeholder="22"/></label></div>
 <div className="rounded-xl border border-border bg-card p-3 space-y-2"><h4 className="font-semibold text-sm">Desde o penúltimo abastecimento</h4><label className="block text-xs space-y-1">Distância acumulada (km)<Input required inputMode="decimal" value={tripB} onChange={e=>setTripB(e.target.value)} placeholder="201,1"/></label><label className="block text-xs space-y-1">Média indicada (km/l)<Input required inputMode="decimal" value={avgB} onChange={e=>setAvgB(e.target.value)} placeholder="21"/></label></div>
 </div><p className="text-xs text-muted-foreground">Use vírgula ou ponto decimal nos percursos e médias. O odômetro deve ser inteiro, sem separador de milhares. A leitura salva atualiza o odômetro cadastrado, mas não altera abastecimentos antigos.</p>
 <Button type="submit" disabled={busy} className="bg-amber-400 text-black hover:bg-amber-300"><Save className="size-4"/>{busy?"Salvando…":"Salvar leitura do painel"}</Button>
 </form></Panel>
 {saved?<Panel title="Última leitura registrada" subtitle={dateBR(saved.date)+" · Informada pelo condutor"}><div className="grid grid-cols-2 gap-2 lg:grid-cols-4"><Kpi label="Odômetro informado" value={num(saved.km)+" km"}/><Kpi label="Último percurso" value={num(saved.tripA,1)+" km"}/><Kpi label="Média indicada atual" value={num(saved.averageA,1)+" km/l"} info="Média indicada no painel do veículo, não calculada pelos abastecimentos."/><Kpi label="Combustível estimado no percurso" value={num(saved.tripA/saved.averageA,2)+" L"} info="Distância dividida pela média indicada."/><Kpi label="Percurso acumulado" value={num(saved.tripB,1)+" km"}/><Kpi label="Média indicada acumulada" value={num(saved.averageB,1)+" km/l"}/><Kpi label="Entre os dois abastecimentos" value={num(saved.tripB-saved.tripA,1)+" km"} info="Diferença entre os dois percursos informados na mesma leitura."/><Kpi label="Referência estimada anterior" value={num(saved.km-saved.tripA,1)+" km"} info="Odômetro informado menos o percurso desde o último abastecimento; sujeito ao arredondamento do painel."/></div></Panel>:null}
 </div>;
}
