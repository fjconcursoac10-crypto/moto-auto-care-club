import type { Fueling } from "./lib";
export const periods = [["all","Todo histórico"],["today","Hoje"],["week","Esta semana"],["month","Este mês"],["previous","Mês anterior"],["quarter","Este trimestre"],["semester","Este semestre"],["year","Este ano"],["custom","Personalizado"]] as const;
export const stationKey = (s: string | null) => (s || "").trim().replace(/\s+/g," ").toLocaleUpperCase("pt-BR");
const iso = (d:Date) => [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
export function dateRange(period:string, start:string, end:string, now=new Date()):[string,string] {
 const y=now.getFullYear(),m=now.getMonth(),day=now.getDate();
 const today=iso(now);
 if(period==="custom") return [start,end];
 if(period==="today") return [today,today];
 if(period==="week") return [iso(new Date(y,m,day-(now.getDay()+6)%7)),today];
 if(period==="month") return [iso(new Date(y,m,1)),today];
 if(period==="previous") return [iso(new Date(y,m-1,1)),iso(new Date(y,m,0))];
 if(period==="quarter") return [iso(new Date(y,Math.floor(m/3)*3,1)),today];
 if(period==="semester") return [iso(new Date(y,Math.floor(m/6)*6,1)),today];
 if(period==="year") return [iso(new Date(y,0,1)),today];
 if(/^\d{4}$/.test(period)) return [period+"-01-01",period+"-12-31"];
 if(/^\d{4}-S[12]$/.test(period)){const year=period.slice(0,4);return period.endsWith("1")?[year+"-01-01",year+"-06-30"]:[year+"-07-01",year+"-12-31"];}
 if(/^\d{4}-\d{2}$/.test(period)){const [yy,mm]=period.split("-").map(Number);return [period+"-01",iso(new Date(yy!,mm!,0))];}
 return ["",""];
}
export type FuelFilter = {period:string;start:string;end:string;vehicle:string;fuel:string;station:string;full:string;sort:string};
export const defaultFilter:FuelFilter={period:"all",start:"",end:"",vehicle:"all",fuel:"all",station:"all",full:"all",sort:"date"};
export function filterFuel(rows:Fueling[],f:FuelFilter){
 const [start,end]=dateRange(f.period,f.start,f.end);
 return rows.filter(r=>(!start||r.date>=start)&&(!end||r.date<=end)&&(f.vehicle==="all"||r.vehicle_id===f.vehicle)&&(f.fuel==="all"||r.fuel_type===f.fuel)&&(f.station==="all"||stationKey(r.station)===f.station)&&(f.full==="all"||r.full_tank===(f.full==="yes"))).sort((a,b)=>f.sort==="price"?Number(a.price_per_liter)-Number(b.price_per_liter):f.sort==="volume"?Number(b.liters)-Number(a.liters):f.sort==="km"?Number(b.km)-Number(a.km):f.sort==="cost"?Number(b.total)-Number(a.total):b.date.localeCompare(a.date)||Number(b.km)-Number(a.km));
}
export function stationRanking(rows:Fueling[]){
 const groups=new Map<string,{station:string;fuel:string;volume:number;cost:number;count:number}>();
 for(const r of rows){const station=stationKey(r.station);if(!station||Number(r.liters)<=0||r.fuel_type==="gnv")continue;const key=JSON.stringify([station,r.fuel_type]);const g=groups.get(key)||{station,fuel:r.fuel_type,volume:0,cost:0,count:0};g.volume+=Number(r.liters);g.cost+=Number(r.total);g.count++;groups.set(key,g);}
 return [...groups.values()].map(g=>({...g,price:g.cost/g.volume})).sort((a,b)=>a.fuel.localeCompare(b.fuel)||a.price-b.price);
}
