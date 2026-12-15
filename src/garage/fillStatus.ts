import type { Fueling } from "./lib";
export type FillStatus = "full" | "topup" | "normal" | "unknown";
export const fillLabels: Record<FillStatus,string> = {full:"Tanque cheio",topup:"Completou o tanque",normal:"Abastecimento normal",unknown:"Tipo não informado"};
export const fillColors: Record<FillStatus,string> = {full:"#16a34a",topup:"#0891b2",normal:"#d97706",unknown:"#71717a"};
const marker = /(?:^|\n)\[Garagem Pro: abastecimento=(full|topup|normal|unknown)\]$/;
export function fillStatus(f: Pick<Fueling,"notes"|"full_tank">): FillStatus {
 const match=f.notes?.match(marker);
 return match ? match[1] as FillStatus : f.full_tank ? "unknown" : "unknown";
}
export function fillLabel(f: Pick<Fueling,"notes"|"full_tank">) {
 const status=fillStatus(f);
 return status==="unknown"&&f.full_tank ? "Tanque cheio (registro antigo)" : fillLabels[status];
}
export function cleanFillNotes(notes: string|null) {return (notes||"").replace(marker,"").trim();}
export function encodeFillNotes(notes:string,status:FillStatus) {return [cleanFillNotes(notes),"[Garagem Pro: abastecimento="+status+"]"].filter(Boolean).join("\n");}
export function fuelIntervals(history:Fueling[]) {
 const map=new Map<string,{days:number;previous:Fueling}>();
 const last=new Map<string,Fueling>();
 for(const f of [...history].sort((a,b)=>a.date.localeCompare(b.date)||Number(a.km)-Number(b.km)||a.created_at.localeCompare(b.created_at))){
 const prev=last.get(f.vehicle_id);
 if(prev){const days=(Date.parse(f.date.slice(0,10))-Date.parse(prev.date.slice(0,10)))/86400000;if(Number.isFinite(days)&&days>=0)map.set(f.id,{days,previous:prev});}
 last.set(f.vehicle_id,f);
 }
 return map;
}
export const intervalLabel=(days:number|undefined)=>days===undefined?"Sem registro anterior":days===0?"Mesmo dia":days===1?"1 dia":days+" dias";
