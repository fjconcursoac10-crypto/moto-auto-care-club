// Verified reference entries; independent of the remote brand/model list.
export const normalizeVehicle=(value:string)=>value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
export const isVolkswagen=(brand:string)=>["vw","volkswagen","vwvolkswagen"].includes(normalizeVehicle(brand));
export const isGol2014=(v:{brand:string;model:string;year:number|string;type?:string})=>v.type!=="moto"&&isVolkswagen(v.brand)&&/^gol(?!f)/.test(normalizeVehicle(v.model))&&Number(v.year)===2014;
export const golSelecaoVersions=[
 {name:"Gol Seleção 1.6 Total Flex 8V 2014 · Manual",model:"Gol Seleção 1.6 Total Flex 8V 5p",code:"005363-5",transmission:"Manual de 5 marchas",gasRoad:"13,7",ethanolRoad:"9,4",source:"https://autopapo.com.br/volkswagen/gol-16-vht-selecao-flex-2014/"},
 {name:"Gol Seleção 1.6 Total Flex 8V 2014 · I-Motion",model:"Gol Seleção 1.6 I-Motion T.Flex 8V 5p",code:"005364-3",transmission:"Automatizado I-Motion de 5 marchas",gasRoad:"13,6",ethanolRoad:"9,5",source:"https://autopapo.com.br/volkswagen/gol-16-vht-selecao-imotion-flex-2014/"}
] as const;
export const gol2014Photo={image_url:"https://upload.wikimedia.org/wikipedia/commons/f/fd/2014_Volkswagen_Gol_1.6%2C_Carrefour_San_Mart%C3%ADn.jpg",source_url:"https://commons.wikimedia.org/wiki/File:2014_Volkswagen_Gol_1.6,_Carrefour_San_Mart%C3%ADn.jpg",author:"Maxi-Napo-99",license:"CC BY 4.0",reference_year:2014,family:true};
export function golSelecaoFor(v:{brand:string;model:string;version?:string|null;year:number|string;type?:string}){
 const s=normalizeVehicle(v.model+" "+(v.version||""));
 if(!isGol2014(v)||!s.includes("selecao")||!s.includes("16"))return null;
 return golSelecaoVersions[s.includes("imotion")?1:0];
}
