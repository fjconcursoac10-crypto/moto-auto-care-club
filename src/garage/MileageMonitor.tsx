import { useState } from "react";
import { BarChart, Bar, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { Panel, Kpi, Seg } from "./Charts";
import { dateBR, num, type Fueling } from "./lib";

export function mileageIntervals(rows: Fueling[], from="", until="") {
 const sorted=[...rows].filter(f=>f.km!=null&&Number.isFinite(Number(f.km))&&Number(f.km)>=0).sort((a,b)=>a.date.localeCompare(b.date)||Number(a.km)-Number(b.km));
 return sorted.slice(1).flatMap((end,i)=>{
 const start=sorted[i]!;
 if((from&&end.date<from)||(until&&end.date>until))return [];
 const km=Number(end.km)-Number(start.km);
 const days=(Date.parse(end.date)-Date.parse(start.date))/86400000;
 return [{start,end,km,days,valid:km>=0&&Number.isFinite(days)&&days>=0}];
 });
}
export function MileageMonitor({fuelings,from,until,currentKm,onEdit,onUpdateKm}:{fuelings:Fueling[];from:string;until:string;currentKm:number;onEdit:(f:Fueling)=>void;onUpdateKm:()=>void}){
 const [metric,setMetric]=useState<"km"|"days">("km");
 const rows=mileageIntervals(fuelings,from,until);
 const valid=rows.filter(r=>r.valid);
 const total=valid.reduce((s,r)=>s+r.km,0);
 const days=valid.reduce((s,r)=>s+r.days,0);
 const last=[...fuelings].filter(f=>f.km!=null&&Number.isFinite(Number(f.km))&&Number(f.km)>=0).sort((a,b)=>b.date.localeCompare(a.date)||Number(b.km)-Number(a.km))[0];
 const since=last&&currentKm>=Number(last.km)?currentKm-Number(last.km):null;
 const points=valid.slice(-12).map(r=>({label:dateBR(r.end.date),km:r.km,days:r.days,id:r.end.id}));
 const recent=valid[valid.length-1];
 return <div className="space-y-2">
 <Panel title="Desde o último abastecimento" subtitle="Histórico completo · odômetro mais recente registrado, não rastreamento ao vivo">
 <div className="grid grid-cols-3 gap-2 text-sm">
 <button type="button" onClick={()=>last&&onEdit(last)} className="rounded-lg border border-white/10 p-2 text-left hover:border-amber-400"><span className="text-xs text-zinc-400">Ponto de referência</span><strong className="block text-lg text-white">{last?num(Number(last.km))+" km":"—"}</strong><span className="text-xs text-zinc-400">{last?dateBR(last.date):"Sem abastecimento"}</span></button>
 <div className="rounded-lg border border-amber-400/20 bg-amber-400/5 p-2"><span className="text-xs text-zinc-400">Rodados desde então</span><strong className="block text-lg text-amber-300">{since===null?"—":num(since)+" km"}</strong></div>
 <button type="button" onClick={onUpdateKm} className="rounded-lg border border-white/10 p-2 text-left hover:border-amber-400"><span className="text-xs text-zinc-400">Odômetro atual registrado</span><strong className="block text-lg text-white">{num(currentKm)} km</strong><span className="text-xs text-amber-300">Atualizar odômetro ›</span></button>
 </div></Panel>
 <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
 <Kpi label="Média por intervalo" value={valid.length?num(total/valid.length,1)+" km":"—"} hint={valid.length+" intervalos válidos"}/>
 <Kpi label="Intervalo médio" value={valid.length?num(days/valid.length,1)+" dias":"—"}/>
 <Kpi label="Média diária" value={days>0?num(total/days,1)+" km/dia":"—"}/>
 <Kpi label="Último intervalo no período" value={recent?num(recent.km)+" km":"—"} hint={recent?num(recent.days)+" dias":"Sem referência anterior"}/>
 </div>
 <Panel title="Evolução entre abastecimentos" subtitle="Intervalos encerrados no período; inclui referência anterior ao filtro" right={<Seg value={metric} onChange={setMetric} options={[{value:"km",label:"Distância"},{value:"days",label:"Dias"}]}/>}>
 {points.length?<div className="h-32"><ResponsiveContainer width="100%" height="100%"><BarChart data={points} onClick={e=>{const i=e?.activeTooltipIndex;const point=i!=null?points[i]:undefined;const f=fuelings.find(x=>x.id===point?.id);if(f)onEdit(f);}}><CartesianGrid stroke="#27272a" vertical={false}/><XAxis dataKey="label" tick={{fill:"#a1a1aa",fontSize:10}}/><YAxis width={42} tick={{fill:"#a1a1aa",fontSize:10}}/><Tooltip formatter={v=>num(Number(v),1)+(metric==="km"?" km":" dias")} contentStyle={{background:"#18181b",borderColor:"#52525b"}}/><Bar dataKey={metric} name={metric==="km"?"Distância":"Intervalo"} fill={metric==="km"?"#38bdf8":"#f59e0b"} maxBarSize={30} radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></div>:<p className="py-3 text-sm text-zinc-400">É necessário um abastecimento anterior para medir o intervalo.</p>}
 {rows.some(r=>!r.valid)?<p className="text-xs text-amber-300">Há odômetros fora de sequência. Corrija os registros para incluí-los nas médias.</p>:null}
 </Panel></div>;
}
