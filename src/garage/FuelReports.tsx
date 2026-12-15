import { fillLabel, fuelIntervals, intervalLabel } from "./fillStatus";
import { useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Panel, Kpi } from "./Charts";
import { Pager, usePages } from "./Pager";
import { useActions } from "./Forms";
import { money, num, dateBR, fuelStats, FUEL_TYPES, vehicleName, type Fueling, type Vehicle } from "./lib";
import { defaultFilter, filterFuel, periods, stationKey, stationRanking, type FuelFilter } from "./fuelFilters";

const selectCls="h-10 w-full min-w-0 rounded-lg border border-zinc-700 bg-zinc-900 px-2 text-sm text-zinc-100";
function Choice({label,value,options,onChange}:{label:string;value:string;options:readonly (readonly [string,string])[];onChange:(v:string)=>void}){
 return <label className="min-w-0 space-y-1 text-xs text-zinc-300"><span>{label}</span><select className={selectCls} value={value} onChange={e=>onChange(e.target.value)}>{options.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></label>;
}
const csvCell=(v:unknown)=>{const s=String(v??"");return '"'+(/^[\s]*[=+@-]/.test(s)?"'"+s:s).replace(/"/g,'""')+'"';};
const html=(v:unknown)=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]||c));
function downloadCSV(headers:string[],rows:(string|number)[][]){
 const blob=new Blob(["\uFEFF"+[headers,...rows].map(r=>r.map(csvCell).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"});
 const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="garagem-pro-abastecimentos.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function printReport(headers:string[],rows:(string|number)[][],summary:string){
 const w=window.open("","_blank");if(!w){window.alert("Permita pop-ups para imprimir o relatório.");return;}
 w.opener=null;w.document.write('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Garagem Pro | Relatório</title><style>body{font:12px Arial;color:#202020;padding:24px}h1{font-size:22px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ddd;padding:6px;text-align:left}th{background:#eee}tr{break-inside:avoid}@page{size:landscape;margin:12mm}</style></head><body><h1>GARAGEM PRO · Relatório de abastecimentos</h1><p>'+html(summary)+'</p><table><thead><tr>'+headers.map(x=>'<th>'+html(x)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+html(x)+'</td>').join("")+'</tr>').join("")+'</tbody></table></body></html>');w.document.close();w.focus();w.print();
}
export function FuelReports({fuelings,vehicles,vehicleId,history=fuelings}:{fuelings:Fueling[];vehicles:Vehicle[];vehicleId?:string;history?:Fueling[]}){
 const actions=useActions();
 const [filter,setFilter]=useState<FuelFilter>({...defaultFilter,vehicle:vehicleId||"all"});
 const [group,setGroup]=useState("month");
 const [tab,setTab]=useState("compare");
 const filtered=filterFuel(fuelings,filter);
 const pages=usePages(filtered,5);
 const change=(key:keyof FuelFilter,value:string)=>{setFilter(p=>({...p,[key]:value}));pages.setPage(0);rankPages.setPage(0);};
 const names=new Map(vehicles.map(v=>[v.id,vehicleName(v)]));
 const months=[...new Set(fuelings.map(f=>f.date.slice(0,7)))].sort().reverse();
 const stations=[...new Set(fuelings.map(f=>stationKey(f.station)).filter(Boolean))].sort();
 const spending=filtered.reduce((n,f)=>n+Number(f.total),0);
 const liquid=filtered.filter(f=>f.fuel_type!=="gnv");
 const liters=liquid.reduce((n,f)=>n+Number(f.liters),0);
 const rank=stationRanking(filtered);
 const rankPages=usePages(rank,5);
 const buckets=new Map<string,Record<string,string|number>>();
 const activeVehicles=vehicles.filter(v=>filter.vehicle==="all"||v.id===filter.vehicle);
 for(const f of filtered){const key=f.date.slice(0,group==="year"?4:7);const row=buckets.get(key)||{period:key};row[f.vehicle_id]=Number(row[f.vehicle_id]||0)+Number(f.total);buckets.set(key,row);}
  const chart=[...buckets.values()].sort((a,b)=>String(a["period"]).localeCompare(String(b["period"])));
 const last=chart[chart.length-1],prev=chart[chart.length-2];
 const sum=(r:Record<string,string|number>)=>activeVehicles.reduce((n,v)=>n+Number(r[v.id]||0),0);
  const adjacent=last&&prev&&(group==="year"?Number(last["period"])-Number(prev["period"])===1:(Number(String(last["period"]).slice(0,4))-Number(String(prev["period"]).slice(0,4)))*12+Number(String(last["period"]).slice(5))-Number(String(prev["period"]).slice(5))===1);
 const delta=adjacent&&prev&&sum(prev)>0&&last?(sum(last)/sum(prev)-1)*100:null;
 const headers=["Data","Veículo","Odômetro (km)","Combustível","Volume registrado","Preço unitário (R$)","Total (R$)","Posto","Tipo de abastecimento","Intervalo anterior"];
 const intervals=fuelIntervals(history);
 const rows=filtered.map(f=>[dateBR(f.date),names.get(f.vehicle_id)||f.vehicle_id,num(Number(f.km)),FUEL_TYPES[f.fuel_type]?.label||f.fuel_type,num(Number(f.liters),3)+(f.fuel_type==="gnv"?" m³":" L"),num(Number(f.price_per_liter),3),num(Number(f.total),2),f.station||"—",fillLabel(f),intervalLabel(intervals.get(f.id)?.days)]);
 const summary=filtered.length+" registros · "+money(spending)+" · "+num(liters,2)+" L (sem GNV)";
 const colors=["#f59e0b","#38bdf8","#34d399","#f472b6","#a78bfa"];
 return <div className="space-y-3">
 <Panel title="Análise de abastecimentos" subtitle="Filtros combináveis · dados registrados na garagem">
 <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
 <Choice label="Período" value={filter.period} options={[...periods,...months.map(m=>[m,m.slice(5)+"/"+m.slice(0,4)] as const)]} onChange={v=>change("period",v)}/>
 {!vehicleId?<Choice label="Veículo" value={filter.vehicle} options={[["all","Todos"],...vehicles.map(v=>[v.id,vehicleName(v)] as const)]} onChange={v=>change("vehicle",v)}/>:null}
 <Choice label="Combustível" value={filter.fuel} options={[["all","Todos"],...Object.entries(FUEL_TYPES).map(([k,v])=>[k,v.label] as const)]} onChange={v=>change("fuel",v)}/>
 <Choice label="Posto" value={filter.station} options={[["all","Todos"],...stations.map(s=>[s,s] as const)]} onChange={v=>change("station",v)}/>
 <Choice label="Tanque cheio" value={filter.full} options={[["all","Todos"],["yes","Confirmado"],["no","Sem confirmação"]]} onChange={v=>change("full",v)}/>
 <Choice label="Ordenar histórico" value={filter.sort} options={[["date","Mais recentes"],["price","Menor preço"],["volume","Maior volume"],["km","Maior km"],["cost","Maior gasto"]]} onChange={v=>change("sort",v)}/>
 {filter.period==="custom"?<><label className="text-xs text-zinc-300">De<input type="date" className={selectCls} value={filter.start} onChange={e=>change("start",e.target.value)}/></label><label className="text-xs text-zinc-300">Até<input type="date" className={selectCls} value={filter.end} onChange={e=>change("end",e.target.value)}/></label></>:null}
 </div><div className="mt-2 flex flex-wrap gap-2"><Button variant="secondary" onClick={()=>{setFilter({...defaultFilter,vehicle:vehicleId||"all"});pages.setPage(0);rankPages.setPage(0);}}>Limpar filtros</Button><Button onClick={()=>actions.newFueling(vehicleId||null)} className="bg-amber-400 text-black">Novo abastecimento</Button></div></Panel>
 <div className="grid grid-cols-2 gap-2 lg:grid-cols-4"><Kpi onClick={()=>setTab("history")} label="Gasto filtrado" value={money(spending)}/><Kpi onClick={()=>setTab("history")} label="Volume líquido" value={num(liters,2)+" L"}/><Kpi onClick={()=>setTab("history")} label="Registros" value={String(filtered.length)}/><Kpi onClick={()=>setTab("history")} label="Variação entre períodos" value={delta===null?"—":num(delta,1)+"%"} hint="Últimos períodos consecutivos exibidos"/></div>
 <Tabs value={tab} onValueChange={setTab}><TabsList className="flex h-auto w-full flex-wrap"><TabsTrigger value="compare">Comparativos</TabsTrigger><TabsTrigger value="stations">Ranking de postos</TabsTrigger><TabsTrigger value="history">Histórico e relatórios</TabsTrigger></TabsList>
 <TabsContent value="compare" className="space-y-2"><Panel title="Gastos por veículo" subtitle="Clique em um período para consultar os lançamentos"><Choice label="Agrupar por" value={group} options={[["month","Mês"],["year","Ano"]]} onChange={setGroup}/><div className="h-36 min-w-0"><ResponsiveContainer width="100%" height="100%"><BarChart data={chart.slice(-12)} barCategoryGap="25%" onClick={e=>{const i=e?.activeTooltipIndex;const row=i!=null?chart.slice(-12)[i]:undefined;if(row){change("period",String(row["period"]));setTab("history");}}}><CartesianGrid stroke="#27272a" vertical={false}/><XAxis dataKey="period" tick={{fontSize:11,fill:"#a1a1aa"}}/><YAxis tick={{fontSize:11,fill:"#a1a1aa"}}/><Tooltip formatter={(v)=>money(Number(v))} contentStyle={{background:"#18181b"}}/>{activeVehicles.map((v,i)=><Bar key={v.id} dataKey={v.id} name={vehicleName(v)} fill={colors[i%colors.length]} maxBarSize={26} radius={[4,4,0,0]}/>)}</BarChart></ResponsiveContainer></div><div className="flex flex-wrap gap-3 text-xs text-zinc-300">{activeVehicles.map((v,i)=><span key={v.id}><span style={{color:colors[i%colors.length]}}>● </span>{vehicleName(v)}</span>)}</div></Panel><Panel title="Eficiência por veículo" subtitle="Consumo calculado apenas no recorte temporal contínuo; filtros de posto, combustível ou tanque não alteram o cálculo físico"><div className="grid gap-2 sm:grid-cols-2">{activeVehicles.map(v=>{const st=fuelStats(filterFuel(fuelings,{...filter,vehicle:v.id,station:"all",fuel:"all",full:"all"}));const hasGnv=filterFuel(fuelings,{...filter,vehicle:v.id,station:"all",fuel:"all",full:"all"}).some(f=>f.fuel_type==="gnv");return <div key={v.id} className="rounded-lg border border-white/10 p-3 text-sm text-zinc-200"><strong>{vehicleName(v)}</strong><div>{!hasGnv&&st.avgConsumption?num(st.avgConsumption,1)+" km/l":"Consumo indisponível"} · {!hasGnv&&st.costPerKm?"R$ "+num(st.costPerKm,3)+"/km":"Custo/km indisponível"}</div></div>})}</div></Panel></TabsContent>
 <TabsContent value="stations"><Panel title="Ranking de preços registrados" subtitle="Média ponderada por volume, separada por combustível. Não representa preços atuais de mercado.">{rank.length===0?<p className="text-sm text-zinc-400">Nenhum posto com volume válido neste filtro.</p>:rankPages.items.map(r=><div key={r.station+r.fuel} className="flex flex-wrap justify-between gap-2 border-b border-white/10 py-2 text-sm"><div><strong>{r.station}</strong><div className="text-xs text-zinc-400">{FUEL_TYPES[r.fuel as keyof typeof FUEL_TYPES]?.label||r.fuel} · {r.count} registros</div></div><strong className="text-amber-300">{money(r.price)}/L</strong></div>)}<Pager {...rankPages}/></Panel></TabsContent>
 <TabsContent value="history"><Panel title="Histórico filtrado" subtitle={summary}><div className="mb-2 flex flex-wrap gap-2"><Button variant="secondary" disabled={!rows.length} onClick={()=>downloadCSV(headers,rows)}>Excel (CSV)</Button><Button variant="secondary" disabled={!rows.length} onClick={()=>printReport(headers,rows,summary)}>Imprimir / salvar PDF</Button></div>{pages.items.length===0?<p className="text-sm text-zinc-400">Nenhum registro encontrado.</p>:pages.items.map(f=><div key={f.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 py-2 text-sm"><button type="button" onClick={()=>actions.editFueling(f)} className="min-w-0 flex-1 rounded-lg p-1 text-left hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-amber-400"><strong>🔒 {dateBR(f.date)} · {names.get(f.vehicle_id)}</strong><div className="text-xs text-zinc-400">{num(Number(f.km))} km · {f.station||"Sem posto"} · {num(Number(f.liters),2)} {f.fuel_type==="gnv"?"m³":"L"} · {fillLabel(f)} · {intervalLabel(intervals.get(f.id)?.days)}</div></button><div className="flex flex-wrap items-center gap-2"><strong>{money(Number(f.total))}</strong><Button size="sm" variant="ghost" onClick={()=>actions.editFueling(f)}>Editar</Button><Button size="sm" variant="ghost" className="text-red-300" onClick={()=>actions.remove("fuelings",f.id,"abastecimento de "+dateBR(f.date))}>Excluir</Button></div></div>)}<Pager {...pages}/></Panel></TabsContent>
 </Tabs></div>;
}
