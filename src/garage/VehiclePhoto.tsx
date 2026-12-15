import { useState } from "react";
import { isGol2014, normalizeVehicle } from "./golSelecao";
import type { VehicleType } from "./lib";

// Self-hosted photographic-style artwork, not photographs of the owner's vehicle.
export const EMPTY_GARAGE_ART="/brand/empty-garage-studio.webp?v=gallery2";
const CAR_ART="/brand/gol-g6-studio.webp?v=gallery2";
const MOTO_ART="/brand/cb650r-studio.webp?v=gallery2";

type Identity={type:VehicleType;brand:string;model:string;year:number|string;photo_url?:string|null};
type Picture={src:string;label:string;alt:string;own:boolean};
export function vehicleImageCandidates(vehicle:Identity):Picture[]{
 const title=[vehicle.brand,vehicle.model,vehicle.year||""].filter(Boolean).join(" ");
 const motorcycle=vehicle.type==="moto";
 const exactCB=motorcycle&&normalizeVehicle(vehicle.brand)==="honda"&&/^cb650r/.test(normalizeVehicle(vehicle.model))&&Number(vehicle.year)===2024;
 const exactGol=!motorcycle&&isGol2014(vehicle);
 const modelArt=exactCB||exactGol;
 const kind=motorcycle?"motocicleta":"automóvel";
 const local:Picture={src:motorcycle?MOTO_ART:CAR_ART,
   label:modelArt?"Ilustração do modelo":"Imagem ilustrativa · "+kind,
   alt:modelArt?"Representação artística de "+title+"; cor e acabamento podem variar":"Imagem representativa de "+kind+", não do modelo cadastrado",own:false};
 const own=vehicle.photo_url?.trim();
 return [
   ...(own?[{src:own,label:"Foto cadastrada",alt:title,own:true}]:[]),
   local,
   {src:EMPTY_GARAGE_ART,label:"Imagem representativa · garagem",alt:"Estúdio automotivo ilustrativo",own:false},
 ].filter((item,index,list)=>list.findIndex(x=>x.src===item.src)===index);
}
function ImageSequence({pictures,className="",compact=false}:{pictures:Picture[];className?:string;compact?:boolean}){
 const [index,setIndex]=useState(0);
 const item=pictures[index];
 return <div className={"garage-vehicle-photo "+(compact?"garage-vehicle-photo-compact ":"")+className}>
   {item?<><img key={item.src} src={item.src} alt={item.alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setIndex(n=>n+1)}/><span className="garage-vehicle-photo-label" title={item.alt}>{item.label}</span></>:<div className="garage-vehicle-photo-unavailable" role="img" aria-label="Imagem indisponível">Garagem Pro · Imagem indisponível</div>}
 </div>;
}
export function VehiclePhoto({vehicle,className="",compact=false}:{vehicle:Identity;className?:string;compact?:boolean}){
 const pictures=vehicleImageCandidates(vehicle);
 return <ImageSequence key={JSON.stringify(pictures)} pictures={pictures} className={className} compact={compact}/>;
}
