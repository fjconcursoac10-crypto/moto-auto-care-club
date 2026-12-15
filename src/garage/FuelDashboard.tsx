import { useId, useMemo, useState } from "react";
import { Cell, BarChart, Bar, LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { Fuel, Gauge } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Pager, usePages } from "./Pager";
import { Button } from "@/components/ui/button";
import { Panel, Kpi, Empty } from "./Charts";
import { useActions } from "./Forms";
import { dateBR, money, num, fuelStats, FUEL_TYPES, type Vehicle, type Fueling } from "./lib";

import { tankSpec, classifyFill } from "./tank";
export { tankSpec } from "./tank";
export function TankGraphic({liters,capacity,moto,full=false}:{liters:number;capacity:number|null;moto:boolean;full?:boolean}){
  const id=useId().replace(/:/g,"");
  const ratio=capacity ? Math.min(1,Math.max(0,full?1:liters/capacity)) : 0;
  const shape=moto?"M36 133 Q23 113 48 80 L91 34 Q109 20 162 25 L204 39 Q232 57 242 92 L247 129 Q247 146 220 150 L62 150 Q40 148 36 133Z":"M34 57 Q34 40 54 40 L219 40 Q241 40 246 61 L254 126 Q254 147 233 147 L48 147 Q28 147 28 127Z";
  return <svg viewBox="0 0 280 175" className="mx-auto h-36 w-full sm:h-40" role="img" aria-label={capacity ? full ? "Tanque cheio confirmado no abastecimento" : num(liters,1)+" litros adicionados, "+num(liters/capacity*100,1)+" por cento da capacidade" : "Capacidade não cadastrada"}>
    <defs><clipPath id={id+"clip"}><path d={shape}/></clipPath><linearGradient id={id+"metal"} x1="0" y1="0" x2="0.2" y2="1"><stop stopColor="#64748b"/><stop offset=".38" stopColor="#20242c"/><stop offset="1" stopColor="#09090b"/></linearGradient><linearGradient id={id+"fuel"} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#fcd34d"/><stop offset="1" stopColor="#b45309"/></linearGradient></defs>
    <path d={shape} fill={"url(#"+id+"metal)"} stroke="#a1a1aa" strokeWidth="2"/>
    <g clipPath={"url(#"+id+"clip)"}><g style={{transform:"translateY("+(1-ratio)*125+"px)",transition:"transform 850ms cubic-bezier(.2,.8,.2,1)"}}><path d="M0 26 Q35 19 70 26 T140 26 T210 26 T280 26 V175 H0Z" fill={"url(#"+id+"fuel)"} opacity=".95"/><path d="M0 26 Q35 19 70 26 T140 26 T210 26 T280 26" fill="none" stroke="#fde68a" strokeWidth="2"/></g></g>
    <path d={shape} fill="none" stroke="#d4d4d8" strokeOpacity=".6" strokeWidth="1.5"/>
    <rect x={moto?132:205} y={moto?13:28} width="35" height="13" rx="5" fill="#3f3f46" stroke="#a1a1aa"/>
    <text x="140" y="91" textAnchor="middle" fill="white" fontSize="24" fontWeight="700" stroke="#18181b" strokeWidth="3" paintOrder="stroke">{num(liters,1)} L</text>
    <text x="140" y="110" textAnchor="middle" fill="white" fontSize="11" stroke="#18181b" strokeWidth="2" paintOrder="stroke">{full?"TANQUE CHEIO CONFIRMADO":"VOLUME ADICIONADO"}</text>
  </svg>;
}
type Point = {label:string;value:number;color?:string};
function Trend({title,points,unit,line=false,onInspect}:{title:string;points:Point[];unit:string;line?:boolean;onInspect?:()=>void}){
 const common={dataKey:"value",name:title};
 const fmt=(v:unknown)=>num(Number(v),2)+" "+unit;
 return <Panel title={title}>{points.length===0?<Empty text="Sem registros"/>:<div className="h-32 min-w-0"><ResponsiveContainer width="100%" height="100%">{line?<LineChart data={points} onClick={onInspect?()=>onInspect():undefined}><CartesianGrid stroke="#27272a" vertical={false}/><XAxis dataKey="label" tick={{fontSize:10,fill:"#a1a1aa"}}/><YAxis width={42} tick={{fontSize:10,fill:"#a1a1aa"}}/><Tooltip formatter={fmt} contentStyle={{background:"#18181b",borderColor:"#52525b"}}/><Line {...common} stroke="#fbbf24" strokeWidth={2.5} dot={{r:3}}/></LineChart>:<BarChart data={points} onClick={onInspect?()=>onInspect():undefined}><CartesianGrid stroke="#27272a" vertical={false}/><XAxis dataKey="label" tick={{fontSize:10,fill:"#a1a1aa"}}/><YAxis width={42} tick={{fontSize:10,fill:"#a1a1aa"}}/><Tooltip formatter={fmt} contentStyle={{background:"#18181b",borderColor:"#52525b"}}/><Bar {...common} fill="#f59e0b" maxBarSize={24} radius={[4,4,0,0]}>{points.map((p,i)=><Cell key={i} fill={p.color || "#f59e0b"}/>)}</Bar></BarChart>}</ResponsiveContainer></div>}</Panel>;
}
export function FuelDashboard({vehicle,fuelings,sharedPeriod=false}:{vehicle:Vehicle;fuelings:Fueling[];sharedPeriod?:boolean}){
 const actions=useActions();
 const ordered=useMemo(()=>[...fuelings].sort((a,b)=>a.date.localeCompare(b.date)||a.created_at.localeCompare(b.created_at)||a.km-b.km),[fuelings]);
 const [selected,setSelected]=useState("");
 const [period,setPeriod]=useState("all");
 const [detail,setDetail]=useState(false);
 const filtered=sharedPeriod||period==="all"?ordered:ordered.filter(f=>f.date.startsWith(period));
 const last=filtered[filtered.length-1];
 const current=filtered.find(f=>f.id===selected)||last;
 const tank=tankSpec(vehicle);
 const liters=Number(current?.liters||0);
 const fill=classifyFill(liters,current?.fuel_type==="gnv"?null:tank.capacity);
 const percent=fill.percent;

 const stats=fuelStats(filtered);
 const pages=usePages([...filtered].reverse(),5);
 const months=[...new Set(ordered.map(f=>f.date.slice(0,7)))].reverse();
 const monthly=new Map<string,number>();for(const f of filtered)monthly.set(f.date.slice(0,7),(monthly.get(f.date.slice(0,7))||0)+Number(f.total));
 const recent=filtered.slice(-12);
 const prev=filtered[filtered.length-2], newest=filtered[filtered.length-1];
 const delta=prev&&newest&&Number(prev.price_per_liter)>0?(Number(newest.price_per_liter)/Number(prev.price_per_liter)-1)*100:null;
 const max=filtered.reduce((m,f)=>Math.max(m,Number(f.liters)),0);
 return <div className="space-y-3"><Dialog open={detail} onOpenChange={setDetail}><DialogContent className="border-zinc-700 bg-zinc-950 text-white sm:max-w-2xl"><DialogHeader><DialogTitle>Registros do indicador</DialogTitle><DialogDescription>Os valores calculados são protegidos. Corrija o lançamento de origem para atualizar os gráficos.</DialogDescription></DialogHeader>{pages.items.length?pages.items.map(f=><button key={f.id} type="button" onClick={()=>{setDetail(false);actions.editFueling(f);}} className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/10 p-3 text-left hover:border-amber-400"><span>🔒 {dateBR(f.date)} · {num(Number(f.km))} km<br/>{num(Number(f.liters),2)} {f.fuel_type==="gnv"?"m³":"L"} · {money(Number(f.total))}</span><span className="text-amber-300">Corrigir</span></button>):<p>Nenhum registro neste período.</p>}<Pager {...pages}/></DialogContent></Dialog>
  <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-display text-xl font-bold text-white">Central de abastecimento</h2><div className="flex flex-wrap gap-2">{!sharedPeriod?<select aria-label="Período dos indicadores" value={period} onChange={e=>setPeriod(e.target.value)} className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-sm text-white"><option value="all">Todo o histórico</option>{months.map(m=><option key={m} value={m}>{m.slice(5)}/{m.slice(0,4)}</option>)}</select>:null}<Button onClick={()=>actions.newFueling(vehicle.id)} className="bg-amber-400 text-black hover:bg-amber-300"><Fuel className="size-4"/> Novo abastecimento</Button></div></div>
  <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
   <Panel title="Tanque digital" subtitle="Visualização do volume registrado"><div className="grid items-center gap-2 sm:grid-cols-2"><TankGraphic liters={liters} capacity={current?.fuel_type==="gnv"?null:tank.capacity} moto={vehicle.type==="moto"} full={!!current?.full_tank && current?.fuel_type!=="gnv"}/><div className="space-y-2 text-sm"><div className="flex justify-between gap-2 text-zinc-300">Capacidade <strong className="text-white">{tank.capacity?num(tank.capacity,1)+" L":"Não cadastrada"}</strong></div><div className="flex justify-between gap-2 text-zinc-300">Reserva de referência <strong>{tank.reserve===null?"—":num(tank.reserve,1)+" L"}</strong></div><div className="flex justify-between gap-2 text-zinc-300">Volume / capacidade <strong className="text-amber-300">{percent===null?"—":num(percent,1)+"%"}</strong></div><div className="h-2 overflow-hidden rounded-full bg-zinc-800"><div className="h-full rounded-full bg-amber-400 transition-all duration-700 motion-reduce:transition-none" style={{width:Math.min(100,Math.max(0,percent||0))+"%"}}/></div>{tank.source?<a href={tank.source} target="_blank" rel="noreferrer" className="text-xs text-zinc-300 underline">Manual de referência {vehicle.type==="carro"?"(MY 2015)":""}</a>:null}</div></div>
   {filtered.length?<select aria-label="Escolher abastecimento para visualizar" value={current?.id||""} onChange={e=>setSelected(e.target.value)} className="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-900 p-2 text-sm text-white">{[...filtered].reverse().map(f=><option key={f.id} value={f.id}>{dateBR(f.date)} · {num(Number(f.km),0)} km · {num(Number(f.liters),1)} {f.fuel_type==="gnv"?"m³":"L"} · {FUEL_TYPES[f.fuel_type]?.label}</option>)}</select>:null}
   <div className="mt-2 rounded-lg border border-white/10 p-2 text-sm font-semibold text-amber-300">{!current?"Nenhum abastecimento no período":current.full_tank?"Tanque cheio registrado":fill.label}</div><p className="mt-2 text-xs text-zinc-400">{current?.full_tank?"Tanque cheio informado no registro; nível atual desconhecido.":"Volume adicionado não informa o nível total do tanque."} {percent!==null&&percent>100?"Confira o volume informado.":""}</p></Panel>
   <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
    <Kpi onClick={()=>{pages.setPage(0);setDetail(true);}} label="Gasto em combustível" value={money(stats.totalSpent)} hint={stats.fills+" registros"}/><Kpi onClick={()=>{pages.setPage(0);setDetail(true);}} label="Litros" value={num(stats.totalLiters,1)+" L"}/><Kpi onClick={()=>{pages.setPage(0);setDetail(true);}} label="Preço médio ponderado" value={stats.avgPrice?money(stats.avgPrice)+"/L":"—"}/><Kpi onClick={()=>{pages.setPage(0);setDetail(true);}} label="Consumo médio" value={stats.avgConsumption?num(stats.avgConsumption,1)+" km/l":"—"}/><Kpi onClick={()=>{pages.setPage(0);setDetail(true);}} label="Custo por km" value={stats.costPerKm?money(stats.costPerKm):"—"}/><Kpi onClick={()=>{pages.setPage(0);setDetail(true);}} label="Autonomia nominal" value={tank.capacity&&stats.avgConsumption?num(tank.capacity*stats.avgConsumption,0)+" km":"—"} hint={stats.rejectedSegments?"Confira registros inconsistentes":"Tanque cheio · estimativa"}/><Kpi onClick={()=>{pages.setPage(0);setDetail(true);}} label="Média por abastecimento" value={stats.fills?money(stats.avgSpendPerFill):"—"}/><Kpi onClick={()=>{if(current)actions.editFueling(current);}} label="Odômetro no abastecimento" value={current && current.km != null ? num(Number(current.km),0)+" km":"—"} hint={current?dateBR(current.date):"Nenhum registro no período"}/><Kpi onClick={()=>{pages.setPage(0);setDetail(true);}} label="Último abastecimento" value={last?dateBR(last.date):"—"}/>
   </div>
  </div>
  <div className="grid gap-3 lg:grid-cols-3"><Trend onInspect={()=>{pages.setPage(0);setDetail(true);}} title="Preço por litro" unit="R$/L" line points={recent.map(f=>({label:dateBR(f.date).slice(0,5),value:Number(f.price_per_liter)}))}/><Trend onInspect={()=>{pages.setPage(0);setDetail(true);}} title="Litros por abastecimento" unit="L" points={recent.map(f=>({label:dateBR(f.date).slice(0,5),value:Number(f.liters),color:f.full_tank?"#34d399":"#f59e0b"}))}/><Trend onInspect={()=>{pages.setPage(0);setDetail(true);}} title="Gasto mensal" unit="R$" points={[...monthly].slice(-12).map(([m,value])=>({label:m.slice(5)+"/"+m.slice(2,4),value}))}/></div>
  <div className="grid grid-cols-2 gap-2"><Kpi onClick={()=>{pages.setPage(0);setDetail(true);}} label="Distância entre registros" value={filtered.length>=2 && stats.distance>0?num(stats.distance,0)+" km":"—"} hint="Distância no período, não odômetro"/><Kpi onClick={()=>{pages.setPage(0);setDetail(true);}} label="Tanques cheios registrados" value={String(filtered.filter(f=>f.full_tank).length)} accent="#34d399"/><Kpi onClick={()=>{pages.setPage(0);setDetail(true);}} label="Sem confirmação de tanque cheio" value={String(filtered.filter(f=>!f.full_tank).length)} /></div><p className="text-xs text-zinc-300">Gráfico de litros: verde = tanque cheio registrado; âmbar = sem confirmação de tanque cheio.</p>{stats.rejectedSegments>0?<div role="status" className="rounded-lg border border-amber-400/30 p-2 text-sm text-amber-200">{stats.rejectedSegments} trecho(s) inconsistentes não entram nas médias. Clique no indicador para revisar os lançamentos.</div>:null}<Panel title="Insights dos registros"><div className="grid gap-3 text-sm sm:grid-cols-3"><div><span className="text-zinc-400">Maior abastecimento</span><strong className="block text-lg text-white">{max?num(max,1)+" L":"—"}</strong></div><div><span className="text-zinc-400">Variação do último preço</span><strong className="block text-lg text-white">{delta===null?"—":num(delta,1)+"%"}</strong></div><div className="flex gap-2 text-zinc-300"><Gauge className="size-5 shrink-0 text-amber-400"/>{stats.segments.length?"Consumo calculado entre tanques cheios registrados.":"Registre dois tanques cheios com quilometragens diferentes para calcular consumo."}</div></div></Panel>
 </div>;
}
